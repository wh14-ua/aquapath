// Función «asistente» de AquaPath: entiende lo que pide la persona y decide qué herramienta usar.
// Las herramientas (buscar, calcular la ruta, obstáculos, cámara, avisar) las ejecuta la app con datos reales:
// el modelo nunca inventa calles, medidas ni recorridos. Solo atiende a moverse por Alicante (D-18).
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { cadenaAsistente, describirCabeceras, ipDe, limpiarHistorial, pensamiento, sistema } from './reglas.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const json = (d: unknown, c = 200) => new Response(JSON.stringify(d), { status: c, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })

/** Cada pregunta puede dar varias vueltas (herramientas): ninguna espera al modelo más de 15 s, y todas juntas, 25 s. */
const PLAZO_MODELO_MS = 15_000
const PLAZO_TOTAL_MS = 25_000

const HERRAMIENTAS = [
  {
    name: 'buscar_lugar',
    description: 'Busca un destino real en Alicante (OpenStreetMap). Úsala antes de calcular una ruta. Devuelve hasta 5 lugares con su índice.',
    parameters: { type: 'OBJECT', properties: { texto: { type: 'STRING', description: 'Qué buscar: nombre, tipo de sitio (farmacia, hospital) o dirección.' } }, required: ['texto'] },
  },
  {
    name: 'calcular_ruta',
    description: 'Calcula la ruta peatonal real hasta uno de los lugares de la última búsqueda, con las necesidades de la persona y evitando obras y obstáculos confirmados. La app la muestra en el mapa.',
    parameters: { type: 'OBJECT', properties: { indice_lugar: { type: 'INTEGER', description: 'Índice del lugar en la última búsqueda (0 = el primero).' } }, required: ['indice_lugar'] },
  },
  {
    name: 'obstaculos_cerca',
    description: 'Lista obras y obstáculos registrados cerca de la persona, con su estado (confirmado o sin confirmar) y gravedad.',
    parameters: { type: 'OBJECT', properties: { radio_m: { type: 'INTEGER', description: 'Radio de búsqueda en metros (por defecto 300).' } } },
  },
  {
    name: 'abrir_camara',
    description: 'Abre la cámara para que la IA de visión analice lo que la persona tiene delante («¿qué obstáculo tengo delante?», «¿puedo pasar por aquí?») o para avisar con foto.',
    parameters: { type: 'OBJECT', properties: { modo: { type: 'STRING', enum: ['pasar', 'avisar'] } }, required: ['modo'] },
  },
  {
    name: 'avisar_obstaculo',
    description: 'Registra un aviso sin foto en la posición actual de la persona («no puedo pasar por esta acera»). Queda «sin confirmar» hasta que lo revise el personal de la obra.',
    parameters: {
      type: 'OBJECT',
      properties: {
        categoria: { type: 'STRING', enum: ['acera_cortada', 'valla', 'zanja', 'escalon', 'bordillo_sin_rebaje', 'rampa_pronunciada', 'pavimento_irregular', 'estrechamiento', 'obstaculo_en_itinerario', 'elemento_sobresaliente', 'senalizacion_insuficiente', 'maquinaria', 'sin_paso_alternativo', 'otro'] },
        gravedad: { type: 'STRING', enum: ['bloquea', 'dificulta', 'aviso'] },
        descripcion: { type: 'STRING' },
      },
      required: ['categoria', 'gravedad', 'descripcion'],
    },
  },
]

const ajuste = async (clave: string) => {
  const { data } = await db.rpc('leer_ajuste', { clave })
  return typeof data === 'string' && data ? data : null
}

let cabecerasVistas = false

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Usa POST.' }, 405)
  try {
    const c = await req.json().catch(() => null)
    if (!c) return json({ error: 'Mensaje no válido.' }, 400)
    if (!cabecerasVistas) {
      cabecerasVistas = true
      console.log(describirCabeceras(req.headers))
    }
    const ip = ipDe(req.headers)
    // Límites configurables en privado.ajustes: por IP y hora, y un tope diario para todo el mundo.
    const [porIp, porDia, preferido] = await Promise.all([ajuste('limite_asistente_ip_hora'), ajuste('limite_asistente_dia'), ajuste('modelo_asistente')])
    const { data: libre } = await db.rpc('anotar_uso', { quien: ip, que: 'asistente', maximo: Number(porIp) || 120, ventana: '1 hour' })
    if (libre === false) return json({ error: 'Demasiadas preguntas seguidas. Espera unos minutos.' }, 429)
    const historial = limpiarHistorial(c?.historial)
    if (!historial.length || JSON.stringify(historial).length > 60_000) return json({ error: 'Conversación vacía o demasiado larga.' }, 400)
    const { data: hoy } = await db.rpc('anotar_uso', { quien: 'global', que: 'asistente', maximo: Number(porDia) || 1000, ventana: '1 day' })
    if (hoy === false) return json({ error: 'El asistente ha llegado a su límite de hoy. Busca el destino escribiéndolo arriba.' }, 429)
    const clave = Deno.env.get('GEMINI_API_KEY') ?? ((await db.rpc('leer_secreto', { nombre: 'gemini_api_key' })).data as string | null)
    if (!clave) return json({ error: 'La IA no está configurada.' }, 503)

    const t0 = Date.now()
    let saturado = false
    for (const modelo of cadenaAsistente(preferido)) {
      const queda = PLAZO_TOTAL_MS - (Date.now() - t0)
      if (queda < 4_000) break
      let r: Response
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sistema(c?.contexto) }] },
            contents: historial,
            tools: [{ functionDeclarations: HERRAMIENTAS }],
            toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
            generationConfig: { temperature: 0.2, maxOutputTokens: 1024, thinkingConfig: pensamiento(modelo) },
          }),
          signal: AbortSignal.timeout(Math.min(PLAZO_MODELO_MS, queda)),
        })
      } catch {
        console.warn(`Gemini asistente ${modelo}: sin respuesta a tiempo`)
        continue
      }
      if (!r.ok) {
        console.error(`Gemini asistente ${modelo} ${r.status}: ${(await r.text()).slice(0, 300)}`)
        if (r.status === 429 || r.status === 503) saturado = true
        continue
      }
      const d = await r.json()
      const contenido = d?.candidates?.[0]?.content
      if (!contenido?.parts?.length) {
        console.warn(`Gemini asistente ${modelo}: respuesta vacía (${d?.candidates?.[0]?.finishReason ?? 'sin motivo'})`)
        continue
      }
      return json({ contenido: { role: 'model', parts: contenido.parts }, modelo, duracionMs: Date.now() - t0 })
    }
    return json({ error: saturado ? 'La IA está saturada. Inténtalo en un minuto.' : 'El asistente no está disponible ahora.' }, Date.now() - t0 >= PLAZO_TOTAL_MS - 4_000 ? 504 : 502)
  } catch (e) {
    console.error(e)
    return json({ error: 'Error del servidor.' }, 500)
  }
})
