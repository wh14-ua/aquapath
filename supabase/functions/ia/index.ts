// Función «ia» de AquaPath: analiza fotos de obras con un modelo de visión y registra obstáculos.
// La clave del modelo vive en los secretos de Supabase (GEMINI_API_KEY) o en Vault; nunca en la app.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts'
import {
  cadenaModelos, cajaBusqueda, CATEGORIAS, confianzaPorCategoria, describirCabeceras, duplicadoDe, type Existente, filaObstaculo, GRAVEDADES,
  evidenciaValida, ipDe as ipDeCabeceras, NECESIDADES, PLAZO_CADENA_MS, plazoIntento, puntoDeEwkb, radioDuplicado, RESERVA,
} from './reglas.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** Modelos principales en orden de preferencia (el ajuste «modelo_ia» o GEMINI_MODEL van antes); la reserva está en reglas.ts. */
const MODELOS = ['gemini-3-flash-preview']
/** Los únicos que se pueden pedir desde fuera (evaluación comparativa): nunca un modelo caro. */
const PERMITIDOS = new Set(['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest', 'gemini-2.5-flash'])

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
9. Bordillos y escalones: mira siempre dónde se sube o se baja de la acera (pasos de peatones, esquinas, portales). Un bordillo sin rebaje o un escalón es "bordillo_sin_rebaje" o "escalon" y bloquea a silla_ruedas y sin_escaleras. Si no se ve bien si hay rebaje, dilo en desconocido.
10. Las vallas de obra (metálicas, de rejilla o de plástico) son "valla", aunque además causen otra barrera.
11. paso_libre: ¿puede pasar por aquí quien pregunta, con sus necesidades? "si" solo si se ve un paso sin barreras que le bloqueen (si las barreras cortan un camino pero hay otro, di cuál en comentario); "no" si no lo hay; "desconocido" si la foto no permite saberlo.
12. Si no hay barreras, deja barreras vacío y dilo en escena. No exageres: una calle normal no es una barrera.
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

let cabecerasVistas = false
/** IP de quien llama (ver reglas.ts). La primera petición de cada arranque anota qué cabeceras llegan, sin IPs. */
const ipDe = (req: Request) => {
  if (!cabecerasVistas) {
    cabecerasVistas = true
    console.log(describirCabeceras(req.headers))
  }
  return ipDeCabeceras(req.headers)
}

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
  /** Primero este y después los de MODELOS y la reserva. */
  preferido?: string | null
  nivel?: string | null
  /** Resolución con la que el modelo ve la imagen (MEDIUM en el escáner: más rápido y barato). */
  resolucion?: string | null
}

async function preguntarGemini(clave: string, imagenB64: string, contexto: string, op: OpcionesModelo = {}) {
  const preferido = op.preferido ?? Deno.env.get('GEMINI_MODEL') ?? null
  // Preferido → principales → reserva (la estable, la última). Toda la cadena cabe en PLAZO_CADENA_MS.
  const candidatos = op.solo ? [op.solo] : cadenaModelos(preferido, MODELOS, RESERVA)
  const nivel = op.nivel ?? Deno.env.get('GEMINI_PENSAMIENTO') ?? null
  const inicio = Date.now()
  const fallos: string[] = []
  let saturada = false
  for (const [i, modelo] of candidatos.entries()) {
    // Evaluación de un solo modelo: sin reserva, se le da todo el plazo.
    const plazo = op.solo ? PLAZO_CADENA_MS : plazoIntento(Date.now() - inicio, candidatos.length - 1 - i)
    if (plazo == null) break
    const t0 = Date.now()
    let r: Response
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SISTEMA }] },
          contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: imagenB64 } }, { text: contexto }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: ESQUEMA, temperature: 0.2, maxOutputTokens: 4096, thinkingConfig: pensamiento(modelo, nivel), ...(op.resolucion ? { mediaResolution: op.resolucion } : {}) },
        }),
        signal: AbortSignal.timeout(plazo),
      })
    } catch {
      console.warn(`Gemini ${modelo}: sin respuesta en ${Math.round(plazo / 1000)} s`)
      fallos.push(`${modelo}: tiempo agotado`)
      continue
    }
    if (!r.ok) {
      const detalle = (await r.text()).slice(0, 300)
      // Cuota agotada (429) o modelo saturado (503): cada modelo tiene su propia cuota, se prueba el siguiente.
      // Modelo inexistente (404) o cualquier otro fallo del proveedor: también se prueba el siguiente.
      if (r.status === 429 || r.status === 503) saturada = true
      console.warn(`Gemini ${modelo} ${r.status} en ${Date.now() - t0} ms: ${detalle.replace(/\s+/g, ' ').slice(0, 160)}`)
      fallos.push(`${modelo}: ${r.status}`)
      continue
    }
    const datos = await r.json()
    const texto = datos?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? ''
    try {
      const bruto = JSON.parse(texto)
      if (fallos.length) console.log(`Gemini: respondió ${modelo} en ${Date.now() - t0} ms tras ${fallos.join(', ')} (${Date.now() - inicio} ms en total)`)
      return normalizar(bruto, modelo, Date.now() - t0)
    } catch {
      console.warn(`Gemini ${modelo}: análisis no válido (${datos?.candidates?.[0]?.finishReason ?? 'sin motivo'})`)
      fallos.push(`${modelo}: respuesta no válida`)
    }
  }
  console.error(`Gemini: ningún modelo respondió en ${Date.now() - inicio} ms (${fallos.join(', ')})`)
  // Si la cadena se ha comido el plazo, no merece la pena que la app reintente: se ofrece avisar sin foto.
  if (Date.now() - inicio >= PLAZO_CADENA_MS - 10_000) throw new Fallo(504, 'La IA no responde ahora mismo. Inténtalo en un minuto o avisa sin foto.')
  throw new Fallo(502, saturada ? 'La IA está saturada ahora mismo. Inténtalo en un minuto.' : 'El modelo de visión ha fallado. Inténtalo en un minuto o avisa sin foto.')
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

/**
 * Escáner en directo: un fotograma clave cada pocos segundos. Límite propio (no gasta el de las fotos de la ciudadanía),
 * razonamiento bajo y resolución media para ir más rápido y barato. El fotograma solo se guarda, difuminado, si tiene
 * barreras que sirvan de evidencia; si no, no queda ni registro.
 */
async function escanear(req: Request, cuerpo: any) {
  const db = admin()
  const ip = ipDe(req)
  const imagen = String(cuerpo?.imagen ?? '').replace(/^data:image\/\w+;base64,/, '')
  if (!imagen || imagen.length > 1_400_000) throw new Fallo(400, 'Falta el fotograma o pesa demasiado (máximo 1 MB).')
  const lat = num(cuerpo?.lat, -90, 90)
  const lon = num(cuerpo?.lon, -180, 180)
  const [porIp, porIpDia, porDia] = await Promise.all([ajuste(db, 'limite_escaneo_ip_hora'), ajuste(db, 'limite_escaneo_ip_dia'), ajuste(db, 'limite_escaneo_dia')])
  await limitar(db, ip, 'escanear', Number(porIp) || 600, '1 hour')
  // Una sola IP no puede gastar el cupo diario de todos (≈40 min de escaneo seguido como mucho; hacen falta 6 IP).
  await limitar(db, ip, 'escanear_dia', Number(porIpDia) || 400, '1 day')
  await limitar(db, 'global', 'escanear', Number(porDia) || 2400, '1 day')
  const clave = await claveGemini(db)
  const contexto = [
    lat != null && lon != null ? `Ubicación aproximada: ${lat.toFixed(5)}, ${lon.toFixed(5)} (Alicante).` : 'Sin ubicación.',
    cuerpo?.rumbo != null ? `La cámara mira hacia ${Math.round(Number(cuerpo.rumbo))}° (0 = norte).` : '',
    'Fotograma de un escaneo en directo de una obra: la cámara se mueve. Informa solo de barreras claras y visibles.',
  ]
    .filter(Boolean)
    .join(' ')
  const preferido = (await ajuste(db, 'modelo_escaneo')) ?? (await ajuste(db, 'modelo_ia'))
  const analisis = await preguntarGemini(clave, imagen, contexto, { preferido, nivel: 'bajo', resolucion: 'MEDIA_RESOLUTION_MEDIUM' })
  if (!analisis.barreras.length) return { inspeccionId: null, fotoPath: null, fotoUrl: null, analisis }
  const { data: insp, error } = await db
    .from('inspecciones')
    .insert({ estado: 'lista', resultado: analisis, posicion: lat != null && lon != null ? `SRID=4326;POINT(${lon} ${lat})` : null, rumbo: num(cuerpo?.rumbo, 0, 360), obra_id: cuerpo?.obraId ?? null, modelo: analisis.modelo, duracion_ms: analisis.duracionMs })
    .select('id')
    .single()
  if (error) throw new Fallo(500, 'No se pudo registrar el fotograma.')
  let fotoPath: string | null = null
  try {
    const limpia = await difuminar(b64aBytes(imagen), analisis.privacidad as any)
    fotoPath = `inspecciones/${insp.id}.jpg`
    const { error: e2 } = await db.storage.from('evidencias').upload(fotoPath, limpia, { contentType: 'image/jpeg', upsert: true })
    if (e2) fotoPath = null
  } catch {
    fotoPath = null // sin difuminado no se guarda la foto
  }
  if (fotoPath) await db.from('inspecciones').update({ foto_path: fotoPath }).eq('id', insp.id)
  const fotoUrl = fotoPath ? db.storage.from('evidencias').getPublicUrl(fotoPath).data.publicUrl : null
  return { inspeccionId: insp.id, fotoPath, fotoUrl, analisis }
}

/**
 * ¿Lleva un código de gestión válido? Mismas reglas que la función «control»: 8 códigos fallidos en 15 min
 * bloquean la IP (entonces ni se comprueba). Un código incorrecto no impide el aviso: se guarda como ciudadano.
 */
async function esGestion(db: ReturnType<typeof admin>, ip: string, codigo: unknown) {
  if (typeof codigo !== 'string' || !codigo.trim()) return false
  const { data: fallidos } = await db.rpc('contar_uso', { quien: ip, que: 'codigo_fallido', ventana: '15 minutes' })
  if (Number(fallidos ?? 0) >= 8) return false
  const { data: ok } = await db.rpc('comprobar_pin', { pin: codigo.trim().toUpperCase() })
  if (ok === true) return true
  await db.rpc('anotar_uso', { quien: ip, que: 'codigo_fallido', maximo: 1000, ventana: '15 minutes' })
  return false
}

/**
 * Crea obstáculos «detectados» a partir de un análisis (o de un aviso sin foto). Nunca los da por confirmados.
 * Sin código de gestión el aviso es ciudadano: ni «inspección» ni «medido con cinta», y la confianza sale del
 * análisis guardado. Si ya hay uno activo igual a 10 m o menos, no se duplica: se anota «visto de nuevo» y se
 * devuelve su id (en «ids» y en «reutilizados»).
 */
async function reportar(req: Request, cuerpo: any) {
  const db = admin()
  const ip = ipDe(req)
  const lat = num(cuerpo?.lat, -90, 90)
  const lon = num(cuerpo?.lon, -180, 180)
  if (lat == null || lon == null) throw new Fallo(400, 'Falta la ubicación del obstáculo.')
  const lista = (Array.isArray(cuerpo?.barreras) ? cuerpo.barreras : []).slice(0, 12)
  if (!lista.length) throw new Fallo(400, 'No hay ningún obstáculo que registrar.')
  const gestion = await esGestion(db, ip, cuerpo?.codigo)
  let inspeccionId: string | null = null
  let fotoPath: string | null = null
  let confianzaIa: Map<string, number> | null = null
  let evidenciaReciente = false
  if (typeof cuerpo?.inspeccionId === 'string') {
    const { data } = await db.from('inspecciones').select('id, foto_path, resultado, creado, posicion').eq('id', cuerpo.inspeccionId).maybeSingle()
    // Solo vale como evidencia un análisis reciente y hecho cerca del aviso (ver evidenciaValida).
    if (data && evidenciaValida({ creado: data.creado, posicion: puntoDeEwkb(data.posicion) }, lon, lat)) {
      inspeccionId = data.id
      fotoPath = data.foto_path
      confianzaIa = confianzaPorCategoria(data.resultado)
      evidenciaReciente = Date.now() - new Date(data.creado).getTime() < 3_600_000
    }
  }
  // El personal recorre las obras y avisa de muchas cosas seguidas: tiene su propio límite, más alto. Los avisos que
  // llevan la evidencia de un análisis del servidor de la última hora (el escáner en directo) también: crear esa
  // evidencia ya gasta una llamada a la IA con su propio límite, y no deben agotar el cupo de los avisos ciudadanos.
  const [bolsa, maximo] = gestion ? ['reportar_gestion', 300] : evidenciaReciente ? ['reportar_evidencia', 120] : ['reportar', 30]
  await limitar(db, ip, bolsa as string, maximo as number, '1 hour')
  const contexto = { lon, lat, radioM: cuerpo?.radioM, gestion, origenPedido: cuerpo?.origen, inspeccionId, fotoPath, confianzaIa }
  const filas = lista.map((b: any) => filaObstaculo(b, contexto)).filter((f: ReturnType<typeof filaObstaculo>) => f != null) as NonNullable<ReturnType<typeof filaObstaculo>>[]
  if (!filas.length) throw new Fallo(400, 'Ningún obstáculo tiene una categoría válida.')
  const origen = filas[0].origen

  // Obstáculos activos de las mismas categorías alrededor del punto (si la consulta falla, se guarda igual).
  const caja = cajaBusqueda(lon, lat)
  const { data: cerca, error: e1 } = await db
    .from('obstaculos_mapa')
    .select('id, categoria, gravedad, necesidades, estado, descripcion, lon, lat')
    .in('estado', ['detectado', 'confirmado'])
    .in('categoria', [...new Set(filas.map((f) => f.categoria))])
    .gte('lon', caja.lonMin)
    .lte('lon', caja.lonMax)
    .gte('lat', caja.latMin)
    .lte('lat', caja.latMax)
    .limit(100)
  if (e1) console.warn(`reportar: no se pudo buscar duplicados (${e1.message})`)
  const existentes = (cerca ?? []) as Existente[]
  const repetidos = filas.map((f) => duplicadoDe(f, [lon, lat], existentes))
  const nuevas = filas.filter((_, i) => !repetidos[i])

  let creados: { id: string }[] = []
  if (nuevas.length) {
    const { data, error } = await db.from('obstaculos').insert(nuevas).select('id')
    if (error || !data) throw new Fallo(500, 'No se pudo guardar el aviso.')
    creados = data
  }
  const pendientes = [...creados]
  const ids = filas.map((_, i) => repetidos[i]?.id ?? pendientes.shift()!.id)
  const historial = [
    ...creados.map((o) => ({ obstaculo_id: o.id, accion: 'detectado', autor: origen, detalle: { inspeccionId } })),
    ...filas.flatMap((f, i) => {
      const e = repetidos[i]
      return e ? [{ obstaculo_id: e.id, accion: 'visto_de_nuevo', autor: origen, detalle: { inspeccionId, gravedad: f.gravedad, descripcion: f.descripcion.slice(0, 200), radioDuplicadoM: radioDuplicado(f.categoria) } }] : []
    }),
  ]
  const { error: e2 } = await db.from('historial').insert(historial)
  if (e2) console.warn(`reportar: no se pudo anotar el historial (${e2.message})`)
  return { ids, reutilizados: [...new Set(repetidos.filter((e) => e).map((e) => e!.id))], nuevos: creados.length, gestion }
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
      case 'escanear':
        return json(await escanear(req, cuerpo))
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
