// Función «ia» de AquaPath: analiza fotos de obras con un modelo de visión y registra obstáculos.
// La clave del modelo vive en los secretos de Supabase (GEMINI_API_KEY) o en Vault; nunca en la app.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const CATEGORIAS = [
  'acera_cortada', 'valla', 'zanja', 'escalon', 'bordillo_sin_rebaje', 'rampa_pronunciada', 'pavimento_irregular',
  'estrechamiento', 'obstaculo_en_itinerario', 'elemento_sobresaliente', 'senalizacion_insuficiente', 'maquinaria',
  'sin_paso_alternativo', 'otro',
] as const
const NECESIDADES = ['silla_ruedas', 'sin_escaleras', 'paso_lento', 'paso_ancho', 'vision', 'audicion', 'lectura_facil', 'evitar_ruido'] as const
const GRAVEDADES = ['bloquea', 'dificulta', 'aviso'] as const

/** Modelos en orden de preferencia; GEMINI_MODEL manda si está definido. */
const MODELOS = ['gemini-3-flash-preview']
/** Los únicos que se pueden pedir desde fuera (evaluación comparativa): nunca un modelo caro. */
const PERMITIDOS = new Set(['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'])

const SISTEMA = `Eres el inspector de accesibilidad de AquaPath. Analizas una foto tomada en una calle de Alicante (España), normalmente junto a una obra, para detectar barreras para peatones con discapacidad.
Reglas:
1. Informa solo de lo que se ve. Si deduces algo que no se ve (por ejemplo, que no hay rampa fuera del encuadre), marca evidencia "inferido".
2. box_2d es [ymin, xmin, ymax, xmax] normalizado de 0 a 1000 sobre la imagen. Una caja ajustada por barrera.
3. No inventes medidas. anchura_libre_cm solo si en la imagen hay una referencia de tamaño conocido (puerta, baldosa, bordillo, valla estándar de 2 m, persona); si no, null. Siempre es una estimación.
4. gravedad: "bloquea" si impide pasar a quien tiene esa necesidad; "dificulta" si se pasa con riesgo o esfuerzo; "aviso" si solo conviene saberlo.
5. necesidades: a quién afecta (silla_ruedas, sin_escaleras, paso_lento, paso_ancho, vision, audicion, lectura_facil, evitar_ruido). Lista vacía significa que afecta a todo el mundo.
6. recomendacion: una actuación física concreta y realista para el responsable de la obra, con medidas de referencia cuando aplique (itinerario peatonal accesible: 1,80 m libres, mínimo 1,50 m en estrechamientos puntuales; vallas estables, continuas y detectables con bastón; rampas provisionales con pendiente máxima del 10 % en tramos cortos).
7. privacidad: cajas de todas las caras de personas y matrículas legibles, para difuminarlas.
8. desconocido: lo que la foto no permite saber (por ejemplo, la pendiente real o si el paso sigue más allá de la valla).
9. Si no hay barreras, deja barreras vacío y dilo en escena. No exageres: una calle normal no es una barrera.
Responde en español de España con frases cortas y claras.`

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    escena: { type: 'STRING', description: 'Qué se ve, en una o dos frases.' },
    paso_libre: {
      type: 'OBJECT',
      properties: {
        existe: { type: 'STRING', enum: ['si', 'no', 'desconocido'] },
        comentario: { type: 'STRING' },
      },
      required: ['existe', 'comentario'],
    },
    barreras: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          categoria: { type: 'STRING', enum: [...CATEGORIAS] },
          descripcion: { type: 'STRING' },
          box_2d: { type: 'ARRAY', items: { type: 'INTEGER' } },
          gravedad: { type: 'STRING', enum: [...GRAVEDADES] },
          necesidades: { type: 'ARRAY', items: { type: 'STRING', enum: [...NECESIDADES] } },
          confianza: { type: 'NUMBER' },
          evidencia: { type: 'STRING', enum: ['observado', 'inferido'] },
          anchura_libre_cm: { type: 'INTEGER', nullable: true },
          recomendacion: { type: 'STRING' },
        },
        required: ['categoria', 'descripcion', 'box_2d', 'gravedad', 'necesidades', 'confianza', 'evidencia', 'recomendacion'],
      },
    },
    privacidad: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { tipo: { type: 'STRING', enum: ['cara', 'matricula'] }, box_2d: { type: 'ARRAY', items: { type: 'INTEGER' } } },
        required: ['tipo', 'box_2d'],
      },
    },
    desconocido: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['escena', 'paso_libre', 'barreras', 'privacidad', 'desconocido'],
}

const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

class Fallo extends Error {
  constructor(public codigo: number, mensaje: string) {
    super(mensaje)
  }
}

function json(datos: unknown, codigo = 200) {
  return new Response(JSON.stringify(datos), { status: codigo, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })
}

const ipDe = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'desconocida'

async function limitar(db: ReturnType<typeof admin>, quien: string, que: string, maximo: number, ventana: string) {
  const { data, error } = await db.rpc('anotar_uso', { quien, que, maximo, ventana })
  if (error) throw new Fallo(500, 'No se pudo comprobar el límite de uso.')
  if (data === false) throw new Fallo(429, 'Demasiadas peticiones seguidas. Espera unos minutos.')
}

async function claveGemini(db: ReturnType<typeof admin>) {
  const env = Deno.env.get('GEMINI_API_KEY')
  if (env) return env
  const { data } = await db.rpc('leer_secreto', { nombre: 'gemini_api_key' })
  if (typeof data === 'string' && data) return data
  throw new Fallo(503, 'La IA no está configurada: falta la clave del modelo.')
}

async function ajuste(db: ReturnType<typeof admin>, clave: string) {
  const { data } = await db.rpc('leer_ajuste', { clave })
  return typeof data === 'string' && data ? data : null
}

const num = (x: unknown, min: number, max: number) => {
  const n = Number(x)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null
}

function caja(x: unknown): [number, number, number, number] | null {
  if (!Array.isArray(x) || x.length !== 4) return null
  const c = x.map((v) => num(v, 0, 1000)) as number[]
  if (c.some((v) => v === null)) return null
  const [y0, x0, y1, x1] = c
  if (y1 <= y0 || x1 <= x0) return null
  return [y0, x0, y1, x1]
}

/** Normaliza la respuesta del modelo: nada fuera de las listas, números acotados, textos recortados. */
function normalizar(bruto: any, modelo: string, duracionMs: number) {
  const texto = (s: unknown, n: number) => String(s ?? '').trim().slice(0, n)
  const barreras = (Array.isArray(bruto?.barreras) ? bruto.barreras : [])
    .filter((b: any) => CATEGORIAS.includes(b?.categoria))
    .slice(0, 12)
    .map((b: any) => ({
      categoria: b.categoria,
      descripcion: texto(b.descripcion, 300),
      caja: caja(b.box_2d),
      gravedad: GRAVEDADES.includes(b.gravedad) ? b.gravedad : 'aviso',
      necesidades: (Array.isArray(b.necesidades) ? b.necesidades : []).filter((n: string) => NECESIDADES.includes(n as any)),
      confianza: num(b.confianza, 0, 1) ?? 0.5,
      evidencia: b.evidencia === 'inferido' ? 'inferido' : 'observado',
      anchuraLibreCm: b.anchura_libre_cm == null ? null : num(b.anchura_libre_cm, 0, 2000),
      metodoMedida: b.anchura_libre_cm == null ? 'desconocida' : 'estimacion_ia',
      recomendacion: texto(b.recomendacion, 400),
    }))
  const existe = bruto?.paso_libre?.existe
  return {
    modelo,
    escena: texto(bruto?.escena, 400),
    barreras,
    pasoLibre: { existe: existe === 'si' ? true : existe === 'no' ? false : null, comentario: texto(bruto?.paso_libre?.comentario, 300) },
    desconocido: (Array.isArray(bruto?.desconocido) ? bruto.desconocido : []).slice(0, 8).map((s: unknown) => texto(s, 200)),
    privacidad: (Array.isArray(bruto?.privacidad) ? bruto.privacidad : []).map((p: any) => caja(p?.box_2d)).filter(Boolean),
    duracionMs,
  }
}

/** Configuración de razonamiento: bajo = respuesta rápida. Cada familia de modelos lo expresa de una forma. */
function pensamiento(modelo: string, nivel: string | null) {
  if (!nivel) return undefined
  if (modelo.startsWith('gemini-2.5')) return { thinkingBudget: nivel === 'bajo' ? 0 : 2048 }
  return { thinkingLevel: nivel === 'bajo' ? 'low' : 'high' }
}

interface OpcionesModelo {
  /** Solo este modelo (evaluación comparativa). */
  solo?: string | null
  /** Primero este y, si no existe, los de MODELOS. */
  preferido?: string | null
  nivel?: string | null
}

async function preguntarGemini(clave: string, imagenB64: string, contexto: string, op: OpcionesModelo = {}) {
  const preferido = op.preferido ?? Deno.env.get('GEMINI_MODEL') ?? null
  const candidatos = op.solo ? [op.solo] : preferido ? [preferido, ...MODELOS.filter((m) => m !== preferido)] : [...MODELOS]
  const nivel = op.nivel ?? Deno.env.get('GEMINI_PENSAMIENTO') ?? null
  /** Modelos de reserva si el principal agota su cuota por minuto. */
  const reserva = ['gemini-3.5-flash', 'gemini-3.1-flash-lite'].filter((m) => !candidatos.includes(m))
  let ultimo = ''
  for (let i = 0; i < candidatos.length; i++) {
    const modelo = candidatos[i]
    /** ¿Queda otro modelo que probar (en la lista o en la reserva)? */
    const otro = () => {
      if (op.solo) return false
      if (reserva.length) candidatos.push(reserva.shift()!)
      return i < candidatos.length - 1
    }
    const t0 = Date.now()
    let r: Response
    try {
      // Cada intento tiene 20 s (tres modelos como mucho: 60 s, dentro de los 70 s que espera la app).
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SISTEMA }] },
          contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: imagenB64 } }, { text: contexto }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0.2, maxOutputTokens: 4096, thinkingConfig: pensamiento(modelo, nivel) },
        }),
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      console.warn(`Gemini ${modelo}: sin respuesta en 20 s`)
      if (otro()) {
        ultimo = `${modelo}: tiempo agotado`
        continue
      }
      throw new Fallo(504, 'La IA no responde ahora mismo. Inténtalo en un minuto o avisa sin foto.')
    }
    if (!r.ok) {
      const detalle = (await r.text()).slice(0, 300)
      // Modelo inexistente: se prueba el siguiente. Cualquier otro fallo se explica.
      if (r.status === 404 || /not found|not supported|unsupported model/i.test(detalle)) {
        ultimo = `${modelo}: ${r.status}`
        continue
      }
      // Cuota agotada (429) o modelo saturado (503): cada modelo tiene su propia cuota, se prueba la reserva.
      if ((r.status === 429 || r.status === 503) && otro()) {
        console.warn(`Gemini ${modelo} ${r.status}: se pasa al siguiente modelo`)
        ultimo = `${modelo}: ${r.status}`
        continue
      }
      console.error(`Gemini ${modelo} ${r.status}: ${detalle}`)
      throw new Fallo(502, r.status === 429 || r.status === 503 ? 'La IA está saturada ahora mismo. Inténtalo en un minuto.' : `El modelo de visión ha fallado (${r.status}).`)
    }
    const datos = await r.json()
    const texto = datos?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? ''
    let bruto
    try {
      bruto = JSON.parse(texto)
    } catch {
      throw new Fallo(502, 'El modelo no ha devuelto un análisis válido.')
    }
    return normalizar(bruto, modelo, Date.now() - t0)
  }
  throw new Fallo(502, `Ningún modelo de visión disponible. ${ultimo}`)
}

/** Pixela caras y matrículas antes de guardar la foto. Si no se puede, la foto no se guarda. */
async function difuminar(jpeg: Uint8Array, cajas: [number, number, number, number][]) {
  const img = await Image.decode(jpeg)
  for (const [y0, x0, y1, x1] of cajas) {
    const margen = 0.15
    const ancho = ((x1 - x0) / 1000) * img.width
    const alto = ((y1 - y0) / 1000) * img.height
    const x = Math.max(0, Math.floor((x0 / 1000) * img.width - ancho * margen))
    const y = Math.max(0, Math.floor((y0 / 1000) * img.height - alto * margen))
    const w = Math.min(img.width - x, Math.ceil(ancho * (1 + 2 * margen)))
    const h = Math.min(img.height - y, Math.ceil(alto * (1 + 2 * margen)))
    if (w < 2 || h < 2) continue
    const trozo = img.clone().crop(x, y, w, h)
    trozo.resize(Math.max(1, Math.round(w / 14)), Math.max(1, Math.round(h / 14)))
    trozo.resize(w, h)
    img.composite(trozo, x, y)
  }
  return await img.encodeJPEG(82)
}

function b64aBytes(b64: string) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function analizar(req: Request, cuerpo: any) {
  const db = admin()
  const ip = ipDe(req)
  const imagen = String(cuerpo?.imagen ?? '').replace(/^data:image\/\w+;base64,/, '')
  if (!imagen || imagen.length > 2_800_000) throw new Fallo(400, 'Falta la foto o pesa demasiado (máximo 2 MB).')
  const lat = num(cuerpo?.lat, -90, 90)
  const lon = num(cuerpo?.lon, -180, 180)
  // Límites configurables en la base de datos (una sala con wifi compartida usa una sola IP).
  const [porIp, porDia] = await Promise.all([ajuste(db, 'limite_ia_ip_hora'), ajuste(db, 'limite_ia_dia')])
  await limitar(db, ip, 'analizar', Number(porIp) || 150, '1 hour')
  await limitar(db, 'global', 'analizar', Number(porDia) || 1500, '1 day')
  const clave = await claveGemini(db)

  const nota = String(cuerpo?.nota ?? '').slice(0, 300)
  const necesidades = (Array.isArray(cuerpo?.necesidades) ? cuerpo.necesidades : []).filter((n: string) => NECESIDADES.includes(n as any))
  const contexto = [
    lat != null && lon != null ? `Ubicación aproximada: ${lat.toFixed(5)}, ${lon.toFixed(5)} (Alicante).` : 'Sin ubicación.',
    cuerpo?.rumbo != null ? `La cámara mira hacia ${Math.round(Number(cuerpo.rumbo))}° (0 = norte).` : '',
    nota ? `Nota de quien hace la foto: «${nota}».` : '',
    necesidades.length ? `La persona que pregunta necesita: ${necesidades.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ')

  const { data: insp, error: e1 } = await db
    .from('inspecciones')
    .insert({ estado: 'analizando', posicion: lat != null && lon != null ? `SRID=4326;POINT(${lon} ${lat})` : null, rumbo: num(cuerpo?.rumbo, 0, 360), obra_id: cuerpo?.obraId ?? null })
    .select('id')
    .single()
  if (e1) throw new Fallo(500, 'No se pudo registrar la inspección.')

  try {
    const solo = typeof cuerpo?.modelo === 'string' && PERMITIDOS.has(cuerpo.modelo) ? cuerpo.modelo : null
    const pedido = cuerpo?.pensar === 'bajo' || cuerpo?.pensar === 'alto' ? cuerpo.pensar : null
    // El modelo y el nivel de razonamiento se cambian en la base de datos, sin volver a desplegar.
    const [preferido, nivelConf] = await Promise.all([ajuste(db, 'modelo_ia'), ajuste(db, 'pensamiento_ia')])
    const analisis = await preguntarGemini(clave, imagen, contexto, { solo, preferido, nivel: pedido ?? nivelConf })
    let fotoPath: string | null = null
    try {
      const limpia = await difuminar(b64aBytes(imagen), analisis.privacidad as any)
      fotoPath = `inspecciones/${insp.id}.jpg`
      const { error } = await db.storage.from('evidencias').upload(fotoPath, limpia, { contentType: 'image/jpeg', upsert: true })
      if (error) fotoPath = null
    } catch {
      fotoPath = null // sin difuminado no se guarda la foto
    }
    await db
      .from('inspecciones')
      .update({ estado: 'lista', resultado: analisis, foto_path: fotoPath, modelo: analisis.modelo, duracion_ms: analisis.duracionMs })
      .eq('id', insp.id)
    const fotoUrl = fotoPath ? db.storage.from('evidencias').getPublicUrl(fotoPath).data.publicUrl : null
    return { inspeccionId: insp.id, fotoPath, fotoUrl, analisis }
  } catch (e) {
    await db.from('inspecciones').update({ estado: 'error', error: (e as Error).message.slice(0, 300) }).eq('id', insp.id)
    throw e
  }
}

/** Crea obstáculos «detectados» a partir de un análisis (o de un aviso sin foto). Nunca los da por confirmados. */
async function reportar(req: Request, cuerpo: any) {
  const db = admin()
  await limitar(db, ipDe(req), 'reportar', 30, '1 hour')
  const lat = num(cuerpo?.lat, -90, 90)
  const lon = num(cuerpo?.lon, -180, 180)
  if (lat == null || lon == null) throw new Fallo(400, 'Falta la ubicación del obstáculo.')
  const lista = (Array.isArray(cuerpo?.barreras) ? cuerpo.barreras : []).slice(0, 12)
  if (!lista.length) throw new Fallo(400, 'No hay ningún obstáculo que registrar.')
  const origen = cuerpo?.origen === 'inspeccion' ? 'inspeccion' : 'ciudadano'
  let inspeccionId: string | null = null
  let fotoPath: string | null = null
  if (typeof cuerpo?.inspeccionId === 'string') {
    const { data } = await db.from('inspecciones').select('id, foto_path').eq('id', cuerpo.inspeccionId).maybeSingle()
    if (data) {
      inspeccionId = data.id
      fotoPath = data.foto_path
    }
  }
  const filas = lista
    .filter((b: any) => CATEGORIAS.includes(b?.categoria))
    .map((b: any) => ({
      categoria: b.categoria,
      descripcion: String(b.descripcion ?? '').slice(0, 600),
      posicion: `SRID=4326;POINT(${lon} ${lat})`,
      radio_m: num(cuerpo?.radioM ?? b.radioM, 1, 80) ?? 6,
      gravedad: GRAVEDADES.includes(b.gravedad) ? b.gravedad : 'aviso',
      estado: 'detectado',
      necesidades: (Array.isArray(b.necesidades) ? b.necesidades : []).filter((n: string) => NECESIDADES.includes(n as any)),
      confianza: b.confianza == null ? null : num(b.confianza, 0, 1),
      origen,
      foto_path: fotoPath,
      analisis: b.caja ? { caja: b.caja, evidencia: b.evidencia ?? 'observado' } : null,
      anchura_libre_cm: b.anchuraLibreCm == null ? null : num(b.anchuraLibreCm, 0, 2000),
      metodo_medida: b.anchuraLibreCm == null ? 'desconocida' : b.metodoMedida === 'medida_manual' ? 'medida_manual' : 'estimacion_ia',
      recomendacion: b.recomendacion ? String(b.recomendacion).slice(0, 600) : null,
      inspeccion_id: inspeccionId,
    }))
  if (!filas.length) throw new Fallo(400, 'Ningún obstáculo tiene una categoría válida.')
  const { data, error } = await db.from('obstaculos').insert(filas).select('id')
  if (error) throw new Fallo(500, 'No se pudo guardar el aviso.')
  await db.from('historial').insert(data.map((o: { id: string }) => ({ obstaculo_id: o.id, accion: 'detectado', autor: origen, detalle: { inspeccionId } })))
  return { ids: data.map((o: { id: string }) => o.id) }
}

async function modelos() {
  const db = admin()
  const clave = await claveGemini(db)
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': clave } })
  if (!r.ok) throw new Fallo(502, `No se pudo consultar la lista de modelos (${r.status}).`)
  const d = await r.json()
  return {
    modelos: (d.models ?? [])
      .filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m: any) => m.name.replace('models/', '')),
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Usa POST.' }, 405)
  try {
    const cuerpo = await req.json().catch(() => {
      throw new Fallo(400, 'Mensaje no válido.')
    })
    switch (cuerpo?.accion) {
      case 'analizar':
        return json(await analizar(req, cuerpo))
      case 'reportar':
        return json(await reportar(req, cuerpo), 201)
      case 'modelos':
        return json(await modelos())
      default:
        throw new Fallo(400, 'Acción desconocida.')
    }
  } catch (e) {
    const codigo = e instanceof Fallo ? e.codigo : 500
    if (codigo === 500) console.error(e)
    return json({ error: codigo === 500 ? 'Error del servidor.' : (e as Error).message }, codigo)
  }
})
