// Función «voz» de AquaPath: voz para móviles sin los servicios de Google (ROM china de Xiaomi, Huawei…) o sin voz en
// español instalada. «transcribir»: audio grabado en el móvil → texto. «hablar»: texto → audio WAV. La clave nunca sale del servidor.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** Modelos en orden de preferencia (el primero que responda). */
const TRANSCRIBIR = ['gemini-3.5-transcribe', 'gemini-3.1-flash-lite']
const HABLAR = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts']
const TIPOS_AUDIO = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/wav']
const PARECE_IP = /^[0-9a-fA-F:.]{3,45}$/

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

/** IP para los límites: la que fija Cloudflare delante de Supabase (el cliente no la puede falsear). */
function ipDe(req: Request) {
  const cf = req.headers.get('cf-connecting-ip')?.trim() ?? ''
  if (PARECE_IP.test(cf)) return cf
  const primera = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
  return PARECE_IP.test(primera) ? primera : 'desconocida'
}

async function limitar(db: ReturnType<typeof admin>, quien: string, que: string, maximo: number, ventana: string) {
  const { data, error } = await db.rpc('anotar_uso', { quien, que, maximo, ventana })
  if (error) throw new Fallo(500, 'No se pudo comprobar el límite de uso.')
  if (data === false) throw new Fallo(429, 'Demasiadas peticiones de voz seguidas. Espera unos minutos.')
}

async function claveGemini(db: ReturnType<typeof admin>) {
  const env = Deno.env.get('GEMINI_API_KEY')
  if (env) return env
  const { data } = await db.rpc('leer_secreto', { nombre: 'gemini_api_key' })
  if (typeof data === 'string' && data) return data
  throw new Fallo(503, 'La voz no está configurada: falta la clave del modelo.')
}

async function gemini(clave: string, modelos: string[], cuerpo: unknown) {
  let ultimo = ''
  for (const modelo of modelos) {
    let r: Response
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(12_000),
      })
    } catch {
      ultimo = `${modelo}: sin respuesta`
      continue
    }
    if (r.ok) return { modelo, datos: await r.json() }
    ultimo = `${modelo}: ${r.status}`
    console.warn(`voz ${ultimo} ${(await r.text()).slice(0, 200)}`)
  }
  throw new Fallo(502, `La voz no responde ahora mismo (${ultimo}).`)
}

/** PCM de 16 bits mono → WAV (cabecera de 44 bytes). */
function wav(pcm: Uint8Array, frecuencia: number) {
  const cab = new DataView(new ArrayBuffer(44))
  const texto = (o: number, t: string) => [...t].forEach((c, i) => cab.setUint8(o + i, c.charCodeAt(0)))
  texto(0, 'RIFF')
  cab.setUint32(4, 36 + pcm.length, true)
  texto(8, 'WAVE')
  texto(12, 'fmt ')
  cab.setUint32(16, 16, true)
  cab.setUint16(20, 1, true)
  cab.setUint16(22, 1, true)
  cab.setUint32(24, frecuencia, true)
  cab.setUint32(28, frecuencia * 2, true)
  cab.setUint16(32, 2, true)
  cab.setUint16(34, 16, true)
  texto(36, 'data')
  cab.setUint32(40, pcm.length, true)
  const salida = new Uint8Array(44 + pcm.length)
  salida.set(new Uint8Array(cab.buffer), 0)
  salida.set(pcm, 44)
  return salida
}

const aBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
function aBase64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

async function transcribir(req: Request, cuerpo: any) {
  const audio = String(cuerpo?.audio ?? '')
  const tipo = String(cuerpo?.tipo ?? '').split(';')[0]
  if (!audio || audio.length > 1_600_000) throw new Fallo(400, 'Falta el audio o es demasiado largo (máximo un minuto).')
  if (!TIPOS_AUDIO.includes(tipo)) throw new Fallo(400, 'Formato de audio no admitido.')
  const db = admin()
  await limitar(db, ipDe(req), 'voz', 120, '1 hour')
  await limitar(db, 'global', 'voz', 3000, '1 day')
  const { modelo, datos } = await gemini(await claveGemini(db), TRANSCRIBIR, {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: tipo, data: audio } },
          { text: 'Transcribe literalmente, en español, lo que dice la persona (puede pedir un destino en Alicante). Devuelve solo el texto, sin comillas ni comentarios. Si no se entiende nada, devuelve una cadena vacía.' },
        ],
      },
    ],
    generationConfig: { temperature: 0, maxOutputTokens: 200 },
  })
  const texto = String(datos?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '').trim().slice(0, 300)
  return { texto, modelo }
}

async function hablar(req: Request, cuerpo: any) {
  const texto = String(cuerpo?.texto ?? '').trim().slice(0, 400)
  if (!texto) throw new Fallo(400, 'Falta el texto.')
  const db = admin()
  await limitar(db, ipDe(req), 'voz', 120, '1 hour')
  await limitar(db, 'global', 'voz', 3000, '1 day')
  const { modelo, datos } = await gemini(await claveGemini(db), HABLAR, {
    // Solo el texto: los modelos ligeros de voz leen en alto cualquier instrucción de estilo que se les ponga delante.
    contents: [{ role: 'user', parts: [{ text: texto }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } },
  })
  const parte = datos?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data)
  if (!parte) throw new Fallo(502, 'El modelo de voz no ha devuelto audio.')
  const frecuencia = Number(/rate=(\d+)/.exec(parte.inlineData.mimeType ?? '')?.[1] ?? 24000)
  return { audio: aBase64(wav(aBytes(parte.inlineData.data), frecuencia)), tipo: 'audio/wav', modelo }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Usa POST.' }, 405)
  try {
    const cuerpo = await req.json().catch(() => {
      throw new Fallo(400, 'Mensaje no válido.')
    })
    switch (cuerpo?.accion) {
      case 'transcribir':
        return json(await transcribir(req, cuerpo))
      case 'hablar':
        return json(await hablar(req, cuerpo))
      default:
        throw new Fallo(400, 'Acción desconocida.')
    }
  } catch (e) {
    const codigo = e instanceof Fallo ? e.codigo : 500
    if (codigo === 500) console.error(e)
    return json({ error: codigo === 500 ? 'Error del servidor.' : (e as Error).message }, codigo)
  }
})
