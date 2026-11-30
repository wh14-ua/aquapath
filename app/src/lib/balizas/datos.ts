// Qué dice cada baliza. El cartel impreso solo lleva su número; el mensaje vive en el servidor y el personal lo
// cambia sin reimprimir. El móvil guarda la última lista para que, sin conexión, la baliza siga diciendo algo.
import { hayNube } from '../config'
import { control, supabase } from '../datos'
import type { LonLat } from '../tipos'

export type TipoBaliza = 'obra' | 'obstaculo' | 'entrada' | 'salida' | 'desvio' | 'ruta_accesible' | 'informacion'

export const TIPOS_BALIZA: { id: TipoBaliza; texto: string; ejemplo: string }[] = [
  { id: 'obra', texto: 'Obra', ejemplo: 'Obra de Aguas de Alicante: acera cortada hasta el viernes.' },
  { id: 'obstaculo', texto: 'Obstáculo', ejemplo: 'Zanja abierta en la acera, protegida con valla.' },
  { id: 'entrada', texto: 'Entrada', ejemplo: 'Entrada accesible al paso protegido.' },
  { id: 'salida', texto: 'Salida', ejemplo: 'Salida del paso protegido hacia la calle principal.' },
  { id: 'desvio', texto: 'Desvío', ejemplo: 'Desvío peatonal: cruza por el paso de cebra de tu derecha.' },
  { id: 'ruta_accesible', texto: 'Ruta accesible', ejemplo: 'Itinerario sin escalones comprobado por el personal.' },
  { id: 'informacion', texto: 'Información', ejemplo: 'Punto de información de la obra.' },
]
export const textoTipo = (t: TipoBaliza) => TIPOS_BALIZA.find((x) => x.id === t)?.texto ?? 'Baliza'

/** Números posibles: familia AprilTag tag36h11 (587 marcadores distintos). */
export const NUMERO_MAXIMO = 586
export const URL_PUBLICA = 'https://wh14-ua.github.io/aquapath/'
/** Enlace del QR de respaldo impreso junto a la baliza: abre la ficha en cualquier móvil, sin instalar nada. */
export const urlBaliza = (numero: number) => `${URL_PUBLICA}#/b/${numero}`

export interface Baliza {
  id: string
  numero: number
  tipo: TipoBaliza
  titulo: string
  /** Lo que se dice al detectarla. */
  mensaje: string
  /** Cómo seguir: «la entrada accesible está 20 m a tu derecha, siguiendo la valla». */
  indicaciones: string
  obraId: string | null
  obstaculoId: string | null
  /** Dónde está el cartel. */
  posicion: LonLat | null
  /** Adónde lleva (desvío, entrada, ruta): la app puede calcular la ruta hasta ahí. */
  destino: LonLat | null
  /** Lado del cuadrado negro impreso, en centímetros: con él se estima la distancia. */
  tamanoCm: number
  activa: boolean
  creado: string
  actualizado: string
}

/** Lo que el panel envía para crear o editar (el número se asigna solo si no se indica). */
export interface DatosBaliza {
  numero?: number
  tipo: TipoBaliza
  titulo: string
  mensaje?: string
  indicaciones?: string
  obraId?: string | null
  obstaculoId?: string | null
  posicion?: LonLat | null
  destino?: LonLat | null
  tamanoCm?: number
  activa?: boolean
}

const par = (lon: unknown, lat: unknown): LonLat | null => (lon == null || lat == null ? null : [Number(lon), Number(lat)])

export function aBaliza(f: any): Baliza {
  return {
    id: f.id,
    numero: f.numero,
    tipo: f.tipo,
    titulo: f.titulo,
    mensaje: f.mensaje ?? '',
    indicaciones: f.indicaciones ?? '',
    obraId: f.obra_id ?? null,
    obstaculoId: f.obstaculo_id ?? null,
    posicion: par(f.lon, f.lat),
    destino: par(f.destino_lon, f.destino_lat),
    tamanoCm: Number(f.tamano_cm) || 16,
    activa: f.activa !== false,
    creado: f.creado,
    actualizado: f.actualizado,
  }
}

/** Todas las balizas (también las desactivadas: así la app puede decir «esta baliza ya no está en uso»). */
export async function leerBalizas(): Promise<Baliza[]> {
  const { data, error } = await supabase().from('balizas_mapa').select('*').order('numero').abortSignal(AbortSignal.timeout(10_000))
  if (error) throw error
  return (data ?? []).map(aBaliza)
}

// ---------- Copia en el móvil ----------

const CLAVE = 'aquapath.balizas'
export interface ListaBalizas {
  balizas: Baliza[]
  /** Cuándo se descargaron (ms). */
  hora: number
  /** true si no se ha podido descargar y es la copia guardada. */
  desdeCopia: boolean
  /** Por qué no está al día (sin conexión, sin servidor…). */
  error: string | null
}

export function balizasGuardadas(): ListaBalizas | null {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    return g && Array.isArray(g.balizas) ? { balizas: g.balizas, hora: g.hora, desdeCopia: true, error: null } : null
  } catch {
    return null
  }
}

/** Descarga la lista y la guarda; sin conexión devuelve la copia del móvil y dice desde cuándo. */
export async function cargarBalizas(): Promise<ListaBalizas> {
  if (!hayNube()) return { ...(balizasGuardadas() ?? { balizas: [], hora: 0, desdeCopia: true }), desdeCopia: true, error: 'Esta versión no tiene servidor configurado.' }
  try {
    const balizas = await leerBalizas()
    const hora = Date.now()
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ balizas, hora }))
    } catch {
      // sin sitio: se usa igualmente la lista descargada
    }
    return { balizas, hora, desdeCopia: false, error: null }
  } catch {
    const g = balizasGuardadas()
    return { balizas: g?.balizas ?? [], hora: g?.hora ?? 0, desdeCopia: true, error: 'Sin conexión con el servidor.' }
  }
}

export const porNumero = (lista: Baliza[], numero: number) => lista.find((b) => b.numero === numero) ?? null

// ---------- Gestión (con el código de gestión) ----------

export const crearBaliza = (codigo: string, baliza: DatosBaliza, autor?: string) => control<{ id: string; numero: number }>(codigo, 'crear_baliza', { baliza, autor })
export const editarBaliza = (codigo: string, id: string, cambios: Partial<DatosBaliza>, autor?: string) => control<{ ok: true }>(codigo, 'editar_baliza', { id, cambios, autor })
export const activarBaliza = (codigo: string, id: string, activa: boolean, autor?: string) => control<{ ok: true }>(codigo, activa ? 'activar_baliza' : 'desactivar_baliza', { id, autor })

/** Avisa cuando el personal cambia cualquier baliza (tiempo real): el escáner recarga la lista sin reiniciar. */
export function alCambiarBalizas(fn: () => void): () => void {
  if (!hayNube()) return () => {}
  const canal = supabase()
    // Un canal por suscripción: supabase-js devuelve el mismo objeto si se repite el nombre (al volver a montar).
    .channel(`aquapath-balizas-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'balizas' }, () => fn())
    .subscribe()
  return () => {
    void supabase().removeChannel(canal)
  }
}
