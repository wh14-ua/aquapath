// Lógica del escáner en directo (sin dependencias del navegador, con pruebas):
// cuándo mandar un fotograma a la IA, cómo consolidar lo que ve sin duplicados y qué parte falta por mirar.
import { distanciaM } from './obstaculos'
import type { BarreraDetectada, CategoriaBarrera, Caja, Gravedad, LonLat, Necesidad } from './tipos'

// ---------- selección adaptativa de fotogramas para la IA en la nube ----------

export interface EstadoMuestreo {
  ahora: number
  /** Momento del último fotograma enviado (0 si ninguno). */
  ultimoEnvio: number
  enVuelo: number
  /** Envíos en los últimos 60 s. */
  enviosMinuto: number
  nitidez: number
  /** Nitidez mediana reciente: el fotograma tiene que estar a la altura de lo habitual en esa escena. */
  nitidezMediana: number
  brillo: number
  /** Diferencia media con el fotograma anterior (0–255): moverse deprisa emborrona. */
  movimiento: number
  /** Movimiento mediano reciente: si se camina sin parar, se exige estar por debajo de lo habitual, no la quietud total. */
  movimientoMediana?: number
  /** Diferencia con el último fotograma enviado (0–255): ¿la escena es nueva? */
  novedad: number
  /** Proporción de píxeles amarillo/naranja de balizamiento. */
  colorObra: number
  rumbo: number | null
  rumboUltimo: number | null
  posicion: LonLat | null
  posicionUltima: LonLat | null
  /** Giro del móvil (giroscopio, °/s): girando deprisa la foto sale movida aunque la escena parezca nítida. */
  giroGradosS?: number
}

export const MUESTREO = {
  intervaloMinMs: 3500,
  maxPorMinuto: 10,
  brilloMin: 35,
  movimientoMax: 28,
  giroMin: 30,
  desplazamientoMinM: 6,
  novedadMin: 22,
  colorObraMin: 0.035,
  repasoMs: 20000,
  giroMax: 120,
}

export const difAngulo = (a: number, b: number) => {
  const d = Math.abs(((a - b) % 360) + 360) % 360
  return d > 180 ? 360 - d : d
}

/** ¿Merece la pena gastar una llamada a la IA en este fotograma? Siempre se dice por qué. */
export function decidirEnvio(e: EstadoMuestreo, m = MUESTREO): { enviar: boolean; motivo: string } {
  if (e.enVuelo > 0) return { enviar: false, motivo: 'esperando a la IA' }
  if (e.enviosMinuto >= m.maxPorMinuto) return { enviar: false, motivo: 'límite de coste por minuto' }
  if (e.ultimoEnvio && e.ahora - e.ultimoEnvio < m.intervaloMinMs) return { enviar: false, motivo: 'demasiado pronto' }
  if (e.brillo < m.brilloMin) return { enviar: false, motivo: 'poca luz' }
  if ((e.giroGradosS ?? 0) > m.giroMax) return { enviar: false, motivo: 'girando deprisa' }
  const limiteMovimiento = Math.max(m.movimientoMax, 1.25 * (e.movimientoMediana ?? 0))
  if (e.movimiento > limiteMovimiento || (e.nitidezMediana > 0 && e.nitidez < 0.6 * e.nitidezMediana)) return { enviar: false, motivo: 'imagen movida' }
  if (!e.ultimoEnvio) return { enviar: true, motivo: 'primer fotograma' }
  if (e.rumbo != null && e.rumboUltimo != null && difAngulo(e.rumbo, e.rumboUltimo) >= m.giroMin) return { enviar: true, motivo: 'nueva dirección' }
  if (e.posicion && e.posicionUltima && distanciaM(e.posicion, e.posicionUltima) >= m.desplazamientoMinM) return { enviar: true, motivo: 'te has movido' }
  if (e.novedad >= m.novedadMin) return { enviar: true, motivo: 'escena nueva' }
  if (e.colorObra >= m.colorObraMin && e.ahora - e.ultimoEnvio > 2 * m.intervaloMinMs) return { enviar: true, motivo: 'balizamiento a la vista' }
  if (e.ahora - e.ultimoEnvio >= m.repasoMs) return { enviar: true, motivo: 'repaso periódico' }
  return { enviar: false, motivo: 'nada nuevo' }
}

// ---------- consolidación de hallazgos (sin incidencias duplicadas) ----------

export interface Hallazgo {
  id: string
  categoria: CategoriaBarrera
  gravedad: Gravedad
  necesidades: Necesidad[]
  confianza: number
  descripcion: string
  recomendacion: string
  evidencia: { inspeccionId: string | null; fotoUrl: string | null; caja: Caja | null }
  /** Posición del móvil cuando se vio (aproximada: no es la posición exacta del obstáculo). */
  posicion: LonLat | null
  rumbo: number | null
  /** Última vez que se vio: al recorrer una valla larga, cada vista nueva se compara con la anterior. */
  ultimaPosicion: LonLat | null
  ultimoRumbo: number | null
  /** Sin GPS, situado en el centro de la obra elegida (se envía con un radio mayor y se dice). */
  aproximado?: boolean
  /** Aviso de la cola sin conexión que lo lleva. */
  idCola?: string
  /** El servidor lo rechazó por sus datos: no se reintenta. */
  rechazado?: boolean
  vistas: number
  primera: number
  ultima: number
  backendId: string | null
  /** en_cola: guardado en el móvil hasta que vuelva la conexión (no está en el panel). sin_ubicacion: no se puede situar. */
  sync: 'local' | 'enviando' | 'enviado' | 'en_cola' | 'error' | 'sin_ubicacion'
}

export interface Avistamiento {
  barrera: BarreraDetectada
  inspeccionId: string | null
  fotoUrl: string | null
  posicion: LonLat | null
  rumbo: number | null
  hora: number
}

const ORDEN: Record<Gravedad, number> = { aviso: 0, dificulta: 1, bloquea: 2 }

/** Barreras que ocupan un tramo (una zanja, una valla, la acera cortada, las máquinas): se ven desde lejos y desde muchos sitios. */
const EXTENSAS: CategoriaBarrera[] = ['zanja', 'valla', 'acera_cortada', 'maquinaria', 'senalizacion_insuficiente', 'sin_paso_alternativo', 'estrechamiento']
/** Distancia máxima entre vistas para que sean la misma barrera: 20 m las extensas, 12 m las puntuales (un escalón, un bordillo). */
export const radioMismo = (c: CategoriaBarrera) => (EXTENSAS.includes(c) ? 20 : 12)

/**
 * Misma barrera si es del mismo tipo, vista desde cerca (radioMismo) y mirando más o menos hacia el mismo lado que la
 * primera vez o que la última: así, al recorrer una valla o una zanja larga, no se parte en trozos.
 */
export function mismoHallazgo(h: Hallazgo, a: Avistamiento): boolean {
  if (h.categoria !== a.barrera.categoria) return false
  if (a.posicion) {
    const cerca = [h.posicion, h.ultimaPosicion].filter((p): p is LonLat => p != null)
    if (cerca.length && cerca.every((p) => distanciaM(p, a.posicion!) > radioMismo(h.categoria))) return false
  }
  if (a.rumbo != null) {
    const rumbos = [h.rumbo, h.ultimoRumbo].filter((r): r is number => r != null)
    if (rumbos.length && rumbos.every((r) => difAngulo(r, a.rumbo!) > 70)) return false
  }
  return true
}

export function consolidar(hallazgos: Hallazgo[], a: Avistamiento, nuevoId: () => string): { hallazgos: Hallazgo[]; nuevo: boolean; hallazgo: Hallazgo } {
  const i = hallazgos.findIndex((h) => mismoHallazgo(h, a))
  const b = a.barrera
  if (i < 0) {
    const h: Hallazgo = {
      id: nuevoId(),
      categoria: b.categoria,
      gravedad: b.gravedad,
      necesidades: [...b.necesidades],
      confianza: b.confianza,
      descripcion: b.descripcion,
      recomendacion: b.recomendacion,
      evidencia: { inspeccionId: a.inspeccionId, fotoUrl: a.fotoUrl, caja: b.caja },
      posicion: a.posicion,
      rumbo: a.rumbo,
      ultimaPosicion: a.posicion,
      ultimoRumbo: a.rumbo,
      vistas: 1,
      primera: a.hora,
      ultima: a.hora,
      backendId: null,
      sync: 'local',
    }
    return { hallazgos: [...hallazgos, h], nuevo: true, hallazgo: h }
  }
  const viejo = hallazgos[i]
  const mejor = b.confianza > viejo.confianza
  const h: Hallazgo = {
    ...viejo,
    gravedad: ORDEN[b.gravedad] > ORDEN[viejo.gravedad] ? b.gravedad : viejo.gravedad,
    necesidades: [...new Set([...viejo.necesidades, ...b.necesidades])],
    confianza: Math.max(viejo.confianza, b.confianza),
    descripcion: mejor ? b.descripcion : viejo.descripcion,
    recomendacion: mejor && b.recomendacion ? b.recomendacion : viejo.recomendacion,
    evidencia: mejor ? { inspeccionId: a.inspeccionId, fotoUrl: a.fotoUrl, caja: b.caja } : viejo.evidencia,
    vistas: viejo.vistas + 1,
    ultima: a.hora,
    ultimaPosicion: a.posicion ?? viejo.ultimaPosicion,
    ultimoRumbo: a.rumbo ?? viejo.ultimoRumbo,
  }
  return { hallazgos: hallazgos.map((x, k) => (k === i ? h : x)), nuevo: false, hallazgo: h }
}

/**
 * Se envía al panel una sola vez y cuando hay base suficiente: visto en dos fotogramas, o que bloquea el paso con
 * confianza alta (eso no puede esperar). Lo visto una sola vez que solo dificulta espera a una segunda vista.
 */
export const listoParaEnviar = (h: Hallazgo) => !h.backendId && h.sync !== 'enviando' && (h.vistas >= 2 || (h.gravedad === 'bloquea' && h.confianza >= 0.8))

/**
 * Hallazgos listos que pueden ir juntos en un solo aviso: los del mismo fotograma comparten posición y evidencia.
 * Un aviso por fotograma (y no uno por barrera) para no agotar el límite de avisos por hora.
 */
export function agruparParaEnviar(hallazgos: Hallazgo[]): Hallazgo[][] {
  const grupos = new Map<string, Hallazgo[]>()
  for (const h of hallazgos) {
    if (!listoParaEnviar(h) || !h.posicion || h.sync === 'error' || h.sync === 'sin_ubicacion') continue
    const clave = `${h.evidencia.inspeccionId ?? '-'}|${h.posicion.join(',')}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), h].slice(0, 12))
  }
  return [...grupos.values()]
}

/** Centro aproximado de la zona de una obra (media de sus vértices). */
export function centroDe(zona: LonLat[]): LonLat | null {
  const puntos = zona.length > 1 && zona[0][0] === zona[zona.length - 1][0] && zona[0][1] === zona[zona.length - 1][1] ? zona.slice(0, -1) : zona
  if (!puntos.length) return null
  return [puntos.reduce((a, p) => a + p[0], 0) / puntos.length, puntos.reduce((a, p) => a + p[1], 0) / puntos.length]
}

// ---------- cobertura: hacia dónde se ha mirado ----------

export const SECTORES = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'] as const

export const sectorDe = (rumbo: number) => Math.round((((rumbo % 360) + 360) % 360) / 45) % 8

export function faltan(cubiertos: Set<number>): string[] {
  return SECTORES.filter((_, i) => !cubiertos.has(i)) as unknown as string[]
}

// ---------- coste ----------

/** Coste estimado de una llamada de análisis (dólares), con precios de pago de Gemini Flash: ≈1.900 tokens de entrada y ≈800 de salida. */
export const COSTE_POR_FOTOGRAMA_USD = 0.0034

export const costeMinuto = (enviados: number, duracionMs: number) => (duracionMs > 0 ? (enviados * COSTE_POR_FOTOGRAMA_USD) / (duracionMs / 60000) : 0)

// ---------- a quién afecta ----------

const AFECTA: Record<Necesidad, string> = {
  silla_ruedas: 'silla de ruedas',
  sin_escaleras: 'quien evita escalones',
  paso_lento: 'paso lento',
  paso_ancho: 'paso ancho o acompañado',
  vision: 'visión',
  audicion: 'audición',
  lectura_facil: 'lectura fácil',
  evitar_ruido: 'sensibilidad al ruido',
  distancia_corta: 'distancias cortas',
}

/** «silla de ruedas, visión» o «todo el mundo» si la IA no limita a quién afecta. */
export const textoAfecta = (n: Necesidad[]) => (n.length ? n.map((x) => AFECTA[x] ?? x).join(', ') : 'todo el mundo')
