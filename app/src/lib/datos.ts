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

/** Avisa cuando cambia cualquier obra, obstáculo o inspección (otro móvil, el panel…). */
export function alCambiar(fn: (tabla: string) => void): () => void {
  if (!hayNube()) return () => {}
  const canal = supabase()
    .channel('aquapath-cambios')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'obstaculos' }, () => fn('obstaculos'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'obras' }, () => fn('obras'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'inspecciones' }, () => fn('inspecciones'))
    .subscribe()
  return () => {
    void supabase().removeChannel(canal)
  }
}

async function invocar<T>(funcion: string, cuerpo: unknown, senal?: AbortSignal): Promise<T> {
  const r = await fetch(`${config.supabaseUrl}/functions/v1/${funcion}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: config.supabaseClave, Authorization: `Bearer ${config.supabaseClave}` },
    body: JSON.stringify(cuerpo),
    signal: senal,
  }).catch(() => {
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
      pensar: p.inspector ? 'alto' : undefined,
    },
    senal,
  )

export const reportar = (p: { posicion: LonLat; barreras: Partial<BarreraDetectada>[]; inspeccionId?: string | null; origen?: 'ciudadano' | 'inspeccion'; radioM?: number }) =>
  invocar<{ ids: string[] }>('ia', { accion: 'reportar', lon: p.posicion[0], lat: p.posicion[1], barreras: p.barreras, inspeccionId: p.inspeccionId, origen: p.origen, radioM: p.radioM })

// ---------- Gestión (código de acceso) ----------

export const control = <T = unknown>(codigo: string, accion: string, datos: Record<string, unknown> = {}) =>
  invocar<T>('control', { codigo, accion, ...datos })
