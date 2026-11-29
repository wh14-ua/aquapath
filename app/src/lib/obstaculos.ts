// Qué obstáculos afectan a cada persona y qué zonas debe evitar el motor de rutas.
import { buffer, circle, distance, point, pointToLineDistance, polygon, lineString } from '@turf/turf'
import type { CategoriaBarrera, LonLat, Necesidad, Obra, Obstaculo, Perfil } from './tipos'

export const NOMBRE_CATEGORIA: Record<CategoriaBarrera, string> = {
  acera_cortada: 'Acera cortada',
  valla: 'Valla de obra',
  zanja: 'Zanja',
  escalon: 'Escalón',
  bordillo_sin_rebaje: 'Bordillo sin rebaje',
  rampa_pronunciada: 'Rampa muy inclinada',
  pavimento_irregular: 'Suelo irregular',
  estrechamiento: 'Paso estrecho',
  obstaculo_en_itinerario: 'Obstáculo en el paso',
  elemento_sobresaliente: 'Objeto que sobresale',
  senalizacion_insuficiente: 'Falta señalización',
  maquinaria: 'Maquinaria',
  sin_paso_alternativo: 'Sin paso alternativo',
  otro: 'Otro problema',
}

/** A quién afecta cada tipo de barrera cuando nadie lo ha precisado. Vacío: a todo el mundo. */
export const AFECTA_POR_DEFECTO: Record<CategoriaBarrera, Necesidad[]> = {
  acera_cortada: [],
  valla: [],
  zanja: [],
  sin_paso_alternativo: [],
  escalon: ['silla_ruedas', 'sin_escaleras', 'paso_ancho'],
  bordillo_sin_rebaje: ['silla_ruedas', 'sin_escaleras', 'paso_ancho'],
  rampa_pronunciada: ['silla_ruedas', 'paso_lento', 'sin_escaleras'],
  pavimento_irregular: ['silla_ruedas', 'paso_lento', 'vision', 'sin_escaleras'],
  estrechamiento: ['silla_ruedas', 'paso_ancho'],
  obstaculo_en_itinerario: ['vision', 'silla_ruedas', 'paso_ancho'],
  elemento_sobresaliente: ['vision'],
  senalizacion_insuficiente: ['vision', 'lectura_facil'],
  maquinaria: ['evitar_ruido', 'audicion', 'vision'],
  otro: [],
}

export function afectaA(o: Obstaculo, perfil: Perfil): boolean {
  if (!o.necesidades.length) return true
  return o.necesidades.some((n) => perfil.necesidades.includes(n))
}

export const vigente = (o: Obstaculo) => o.estado === 'confirmado' || o.estado === 'detectado'

/**
 * Obstáculos que la ruta debe esquivar. «estricto» evita también lo que solo dificulta;
 * si así no hay ruta, se reintenta sin estricto y se avisa de lo que queda en el camino.
 */
export function aEvitar(obstaculos: Obstaculo[], perfil: Perfil, estricto: boolean): Obstaculo[] {
  return obstaculos.filter((o) => {
    if (!afectaA(o, perfil)) return false
    const fiable = o.estado === 'confirmado' || (perfil.evitarSinConfirmar && o.estado === 'detectado')
    if (!fiable) return false
    return o.gravedad === 'bloquea' || (estricto && o.gravedad === 'dificulta')
  })
}

/** Círculo de exclusión alrededor del obstáculo, como anillo [lon, lat] para Valhalla. */
export function anillo(o: Obstaculo, margenM = 2): LonLat[] {
  const c = circle(o.posicion, (o.radioM + margenM) / 1000, { steps: 12, units: 'kilometers' })
  return c.geometry.coordinates[0] as LonLat[]
}

/** Zona vallada de la obra, ampliada si la persona quiere alejarse del ruido. */
export function anilloObra(obra: Obra, margenM: number): LonLat[] {
  if (margenM <= 0) return obra.zona
  const b = buffer(polygon([obra.zona]), margenM / 1000, { units: 'kilometers', steps: 4 })
  const g = b?.geometry
  if (!g) return obra.zona
  return (g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0]) as LonLat[]
}

/** Distancia en metros de un punto a una línea. */
export function distanciaALineaM(p: LonLat, linea: LonLat[]): number {
  if (linea.length < 2) return linea.length ? distance(point(p), point(linea[0]), { units: 'meters' }) : Infinity
  return pointToLineDistance(point(p), lineString(linea), { units: 'meters' })
}

export const distanciaM = (a: LonLat, b: LonLat) => distance(point(a), point(b), { units: 'meters' })

export function textoGravedad(o: Pick<Obstaculo, 'gravedad'>): string {
  return o.gravedad === 'bloquea' ? 'No se puede pasar' : o.gravedad === 'dificulta' ? 'Se pasa con dificultad' : 'Conviene saberlo'
}

/** La confianza que da un modelo de lenguaje no está calibrada: se dice en palabras, no en porcentaje exacto. */
export const textoConfianza = (c: number) => (c >= 0.8 ? 'alta' : c >= 0.5 ? 'media' : 'baja')

export function textoEstado(o: Pick<Obstaculo, 'estado' | 'origen' | 'confianza'>): string {
  switch (o.estado) {
    case 'confirmado':
      return 'Confirmado por el personal de la obra'
    case 'detectado':
      return o.confianza != null ? `Sin confirmar · detectado por la IA (confianza ${textoConfianza(o.confianza)})` : 'Sin confirmar · avisado por un vecino'
    case 'resuelto':
      return 'Resuelto'
    default:
      return 'Descartado'
  }
}

const PESO: Record<Obstaculo['gravedad'], number> = { bloquea: 3, dificulta: 2, aviso: 1 }

/**
 * Prioridad de actuación (más alta, antes): gravedad × a cuántos colectivos afecta × fiabilidad del dato.
 * Un obstáculo que afecta a todo el mundo cuenta como 4 colectivos.
 */
export function prioridad(o: Obstaculo): number {
  const colectivos = o.necesidades.length ? o.necesidades.length : 4
  const fiabilidad = o.estado === 'confirmado' ? 1 : 0.5 + 0.3 * (o.confianza ?? 0.5)
  return Math.round(PESO[o.gravedad] * (1 + 0.5 * colectivos) * fiabilidad * 10) / 10
}

/** Obstáculos de una obra: los enlazados y los que están dentro de su zona o a menos de 15 m. */
export function deLaObra(obra: Obra, obstaculos: Obstaculo[]): Obstaculo[] {
  return obstaculos.filter((o) => o.obraId === obra.id || distanciaALineaM(o.posicion, obra.zona) < 15)
}
