// Lógica de los sensores, sin depender del aparato. Umbrales de partida, a calibrar.
import type { Sensor } from './tipos'

/** Tramo que vigila un sensor: el suyo o, en el de valla, la propia clave (DF-64). */
export const tramoDeSensor = (clave: string, s: Sensor) => s.tramo ?? clave

/** Todos los sensores de un tramo, con su clave. */
export const sensoresDelTramo = (sensores: Record<string, Sensor>, tramo: string) =>
  Object.entries(sensores).filter(([clave, s]) => tramoDeSensor(clave, s) === tramo)

export interface Vector {
  x: number
  y: number
  z: number
}

const modulo = (v: Vector) => Math.hypot(v.x, v.y, v.z)

/** Ángulo en grados entre la gravedad en reposo y la actual. */
export function inclinacion(reposo: Vector, actual: Vector): number {
  const d = modulo(reposo) * modulo(actual)
  if (!d) return 0
  const cos = (reposo.x * actual.x + reposo.y * actual.y + reposo.z * actual.z) / d
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI
}

/** Golpe: aceleración (con gravedad, en m/s²) que se aparta más de 1,5 g del reposo. */
export function esGolpe(reposo: Vector, actual: Vector): boolean {
  return Math.abs(modulo(actual) - modulo(reposo)) > 1.5 * 9.81
}

export interface Lectura {
  /** Segundos desde el inicio. */
  t: number
  /** null = lectura no válida. */
  cm: number | null
}

/**
 * Sensor de anchura (en prueba): avisa solo si la lectura se aparta de la
 * referencia durante 10 s seguidos. Nunca declara que el paso esté libre.
 */
export function evaluarAnchura(
  lecturas: Lectura[],
  referenciaCm: number,
  margenCm = 10,
  persistenciaS = 10,
): 'estrechamiento' | 'anchura_no_fiable' | null {
  let desde: number | null = null
  let tipo: 'estrechamiento' | 'anchura_no_fiable' | null = null
  for (const l of lecturas) {
    const ahora =
      l.cm === null || l.cm >= referenciaCm + margenCm
        ? 'anchura_no_fiable'
        : l.cm <= referenciaCm - margenCm
          ? 'estrechamiento'
          : null
    if (ahora !== tipo) {
      tipo = ahora
      desde = l.t
    }
    if (tipo && desde !== null && l.t - desde >= persistenciaS) return tipo
  }
  return null
}
