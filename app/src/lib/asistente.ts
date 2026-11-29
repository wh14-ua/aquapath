// Asistente conversacional: el modelo decide qué herramienta usar y la app la ejecuta con datos reales.
import { config } from './config'
import type { LonLat, Necesidad } from './tipos'

interface Parte {
  text?: string
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string }
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string }
  thoughtSignature?: string
}
interface Contenido {
  role: 'user' | 'model'
  parts: Parte[]
}

export type Herramientas = Record<string, (args: Record<string, unknown>) => Promise<Record<string, unknown>>>

export interface PasoAsistente {
  herramienta: string
  args: Record<string, unknown>
  resultado: Record<string, unknown>
}

export async function preguntarAsistente(
  texto: string,
  contexto: { necesidades: Necesidad[]; posicion: LonLat | null },
  herramientas: Herramientas,
  alPaso?: (p: PasoAsistente) => void,
): Promise<{ respuesta: string; pasos: PasoAsistente[] }> {
  const historial: Contenido[] = [{ role: 'user', parts: [{ text: texto }] }]
  const pasos: PasoAsistente[] = []
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const r = await fetch(`${config.supabaseUrl}/functions/v1/asistente`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: config.supabaseClave, Authorization: `Bearer ${config.supabaseClave}` },
      body: JSON.stringify({ historial, contexto }),
    }).catch(() => {
      throw new Error('Sin conexión con el asistente.')
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d.error ?? 'El asistente no está disponible.')
    const contenido = d.contenido as Contenido
    // Se devuelve tal cual (con su firma de razonamiento): el modelo la necesita en la siguiente vuelta.
    historial.push(contenido)
    const llamadas = contenido.parts.filter((p) => p.functionCall)
    if (!llamadas.length) return { respuesta: contenido.parts.map((p) => p.text ?? '').join('').trim(), pasos }
    const respuestas: Parte[] = []
    for (const { functionCall } of llamadas) {
      const fn = herramientas[functionCall!.name]
      let resultado: Record<string, unknown>
      try {
        resultado = fn ? await fn(functionCall!.args ?? {}) : { error: 'Herramienta desconocida' }
      } catch (e) {
        resultado = { error: (e as Error).message }
      }
      const paso = { herramienta: functionCall!.name, args: functionCall!.args ?? {}, resultado }
      pasos.push(paso)
      alPaso?.(paso)
      respuestas.push({ functionResponse: { name: functionCall!.name, response: resultado, ...(functionCall!.id ? { id: functionCall!.id } : {}) } })
    }
    historial.push({ role: 'user', parts: respuestas })
  }
  return { respuesta: 'No he podido terminar. Prueba a preguntarlo de otra forma.', pasos }
}
