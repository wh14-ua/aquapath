// Datos compartidos entre móviles y panel: Supabase (Postgres + PostGIS, almacenamiento y tiempo real).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { config, hayNube } from './config'
import type { AnalisisFoto, BarreraDetectada, LonLat, Obra, Obstaculo } from './tipos'

let cliente: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  if (!hayNube()) throw new Error('Sin servidor configurado')
  cliente ??= createClient(config.supabaseUrl, config.supabaseClave, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 5 } },
  })
  return cliente
}

export const urlFoto = (path?: string | null) =>
  path ? `${config.supabaseUrl}/storage/v1/object/public/evidencias/${path}` : null

const anillo = (g: any): LonLat[] => (g?.type === 'Polygon' ? g.coordinates[0] : [])
const lineas = (g: any): LonLat[][] => (g?.type === 'MultiLineString' ? g.coordinates : g?.type === 'LineString' ? [g.coordinates] : [])

function aObra(f: any): Obra {
  return {
    id: f.id,
    nombre: f.nombre,
    descripcion: f.descripcion,
    entidad: f.entidad,
    estado: f.estado,
    zona: anillo(f.zona),
    inicio: f.inicio,
    fin: f.fin,
    fuente: f.fuente,
    pasosVerificados: lineas(f.pasos_verificados),
    inspeccionadaEn: f.inspeccionada_en,
    creado: f.creado,
  }
}

function aObstaculo(f: any): Obstaculo {
  return {
    id: f.id,
    categoria: f.categoria,
    descripcion: f.descripcion,
    posicion: [f.lon, f.lat],
    radioM: f.radio_m,
    gravedad: f.gravedad,
    estado: f.estado,
    necesidades: f.necesidades ?? [],
    confianza: f.confianza,
    origen: f.origen,
    fotoUrl: urlFoto(f.foto_path),
    analisis: f.analisis,
    anchuraLibreCm: f.anchura_libre_cm,
    metodoMedida: f.metodo_medida,
    recomendacion: f.recomendacion,
    obraId: f.obra_id,
    creado: f.creado,
    actualizado: f.actualizado,
    validadoPor: f.validado_por,
  }
}

export async function leerObras(): Promise<Obra[]> {
  const { data, error } = await supabase().from('obras_mapa').select('*').neq('estado', 'finalizada')
  if (error) throw error
  return (data ?? []).map(aObra)
}

/** Obstáculos vigentes (y resueltos recientes para el panel). */
export async function leerObstaculos(incluirResueltos = false): Promise<Obstaculo[]> {
  let q = supabase().from('obstaculos_mapa').select('*').order('creado', { ascending: false }).limit(500)
  if (!incluirResueltos) q = q.in('estado', ['detectado', 'confirmado'])
  const { data, error } = await q
  if (error) throw error
  return (data ?? []).map(aObstaculo)
}

export async function leerInspecciones(limite = 30) {
  const { data, error } = await supabase()
    .from('inspecciones')
    .select('id, obra_id, estado, foto_path, resultado, error, modelo, duracion_ms, creado, rumbo')
    .order('creado', { ascending: false })
    .limit(limite)
  if (error) throw error
  return data ?? []
}

export async function leerHistorial(obstaculoId: string) {
  const { data, error } = await supabase().from('historial').select('*').eq('obstaculo_id', obstaculoId).order('creado')
  if (error) throw error
  return data ?? []
}

/** Avisa cuando cambia cualquier obra u obstáculo (otro móvil, el panel…). Las inspecciones no se emiten: llevan la posición de quien hizo la foto. */
export function alCambiar(fn: (tabla: string) => void): () => void {
  if (!hayNube()) return () => {}
  const canal = supabase()
    .channel('aquapath-cambios')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'obstaculos' }, () => fn('obstaculos'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'obras' }, () => fn('obras'))
    .subscribe((estado, error) => {
      if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') console.warn('Tiempo real no disponible:', estado, error?.message ?? '')
    })
  return () => {
    void supabase().removeChannel(canal)
  }
}

/** Nada se queda esperando para siempre: la IA tiene 70 s; el resto, 25 s. */
const LIMITE_MS: Record<string, number> = { ia: 70_000, asistente: 30_000, control: 25_000 }

async function invocar<T>(funcion: string, cuerpo: unknown, senal?: AbortSignal): Promise<T> {
  const limite = AbortSignal.timeout(LIMITE_MS[funcion] ?? 25_000)
  const r = await fetch(`${config.supabaseUrl}/functions/v1/${funcion}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: config.supabaseClave, Authorization: `Bearer ${config.supabaseClave}` },
    body: JSON.stringify(cuerpo),
    signal: senal ? AbortSignal.any([senal, limite]) : limite,
  }).catch((e) => {
    if (senal?.aborted) throw e
    if (limite.aborted) throw new Error('La IA está tardando demasiado (más de 70 s). Inténtalo de nuevo o avisa sin foto.')
    throw new Error('Sin conexión. Comprueba los datos móviles e inténtalo de nuevo.')
  })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(datos.error ?? `Error ${r.status}`)
  return datos as T
}

export interface ResultadoAnalisis {
  inspeccionId: string
  fotoUrl: string | null
  analisis: AnalisisFoto
}

/** Reintenta cuando la IA está saturada (429): espera 4 s y 10 s. */
export async function conReintentos<T>(fn: () => Promise<T>, intentos = [4000, 10000]): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= intentos.length || !/saturada|Demasiadas/i.test((e as Error).message)) throw e
      await new Promise((ok) => setTimeout(ok, intentos[i]))
    }
  }
}

export const analizarFoto = (p: { imagen: string; posicion?: LonLat | null; rumbo?: number | null; nota?: string; necesidades?: string[]; inspector?: boolean; obraId?: string | null }, senal?: AbortSignal) =>
  invocar<ResultadoAnalisis>(
    'ia',
    {
      accion: 'analizar',
      imagen: p.imagen,
      lon: p.posicion?.[0],
      lat: p.posicion?.[1],
      rumbo: p.rumbo ?? undefined,
      nota: p.nota,
      necesidades: p.necesidades,
      obraId: p.obraId ?? undefined,
      // El inspector espera un poco más a cambio de un análisis más minucioso.
      // Razonamiento rápido también para inspección: con la IA saturada, el minucioso supera los 70 s.
      pensar: undefined,
    },
    senal,
  )

/**
 * Escáner en directo: un fotograma clave (límite propio; el servidor solo lo guarda si tiene barreras, así que
 * `inspeccionId` puede ser null). Si el servidor aún no tiene la acción «escanear», se analiza como una foto.
 */
export async function analizarFotograma(
  p: { imagen: string; posicion?: LonLat | null; rumbo?: number | null; obraId?: string | null },
  senal?: AbortSignal,
): Promise<{ inspeccionId: string | null; fotoUrl: string | null; analisis: AnalisisFoto }> {
  const cuerpo = { imagen: p.imagen, lon: p.posicion?.[0], lat: p.posicion?.[1], rumbo: p.rumbo ?? undefined, obraId: p.obraId ?? undefined }
  try {
    return await invocar('ia', { accion: 'escanear', ...cuerpo }, senal)
  } catch (e) {
    if (!/Acción desconocida/i.test((e as Error).message)) throw e
    return invocar('ia', { accion: 'analizar', ...cuerpo, nota: 'Fotograma de un escaneo en directo de la obra: la cámara se mueve. Informa solo de barreras claras.' }, senal)
  }
}

export interface Reporte {
  posicion: LonLat
  barreras: Partial<BarreraDetectada>[]
  inspeccionId?: string | null
  origen?: 'ciudadano' | 'inspeccion'
  radioM?: number
}

const cuerpoReporte = (p: Reporte) => ({ accion: 'reportar', lon: p.posicion[0], lat: p.posicion[1], barreras: p.barreras, inspeccionId: p.inspeccionId, origen: p.origen, radioM: p.radioM })

export const reportar = (p: Reporte) => invocar<{ ids: string[] }>('ia', cuerpoReporte(p))

// ---------- Avisos sin conexión: se guardan en el móvil y se envían al volver la cobertura ----------

const COLA = 'aquapath.pendientes'
const leerCola = (): Reporte[] => {
  try {
    return JSON.parse(localStorage.getItem(COLA) ?? '[]')
  } catch {
    return []
  }
}
const escribirCola = (c: Reporte[]) => {
  try {
    localStorage.setItem(COLA, JSON.stringify(c.slice(-30)))
  } catch {
    // sin almacenamiento: el aviso se pierde y se dice al usuario
  }
}
export const pendientes = () => leerCola().length

/** Envía el aviso; sin conexión lo guarda y devuelve 'en_cola'. */
export async function reportarOGuardar(p: Reporte): Promise<{ ids: string[] } | 'en_cola'> {
  try {
    return await reportar(p)
  } catch (e) {
    if (!/Sin conexión/.test((e as Error).message)) throw e
    escribirCola([...leerCola(), p])
    return 'en_cola'
  }
}

/** Reintenta los avisos guardados. Devuelve cuántos se han enviado. */
export async function enviarPendientes(): Promise<number> {
  const cola = leerCola()
  if (!cola.length) return 0
  const quedan: Reporte[] = []
  let enviados = 0
  for (const r of cola) {
    try {
      await reportar(r)
      enviados++
    } catch (e) {
      if (/Sin conexión/.test((e as Error).message)) quedan.push(r)
      // un aviso rechazado por el servidor (datos no válidos) no se reintenta
    }
  }
  escribirCola(quedan)
  return enviados
}

// ---------- Gestión (código de acceso) ----------

export const control = <T = unknown>(codigo: string, accion: string, datos: Record<string, unknown> = {}) =>
  invocar<T>('control', { codigo, accion, ...datos })
