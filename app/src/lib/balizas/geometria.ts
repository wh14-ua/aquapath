// Dirección y distancia aproximadas de una baliza a partir de lo que ve la cámara (sin calibrar: son estimaciones).
import type { Camara, DeteccionCruda } from './apriltag'

export interface Medida {
  /** Distancia aproximada en metros (null si no se conoce el tamaño impreso). */
  distanciaM: number | null
  /** Ángulo horizontal en grados respecto al centro de la imagen: negativo a la izquierda, positivo a la derecha. */
  anguloH: number
  /** Ángulo vertical en grados: negativo arriba, positivo abajo. */
  anguloV: number
  /** Cuánto se ve de lado la baliza (0° = de frente). */
  inclinacion: number | null
  /** Lado medio del cuadrado negro en píxeles (para saber si está lejos o cerca sin tamaño). */
  ladoPx: number
}

const grados = (r: number) => (r * 180) / Math.PI
const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function ladoEnPixeles(d: Pick<DeteccionCruda, 'esquinas'>): number {
  const e = d.esquinas
  return (dist(e[0], e[1]) + dist(e[1], e[2]) + dist(e[2], e[3]) + dist(e[3], e[0])) / 4
}

/**
 * Mide una detección. tamanoCm es el lado del cuadrado negro impreso (lo que guarda cada baliza).
 * Con la pose de AprilTag (calculada para 1 m) la distancia sale de escalar la traslación; si no hay pose,
 * se usa el tamaño aparente (lado medio en píxeles), que falla más cuando se ve muy de lado.
 */
export function medir(d: DeteccionCruda, camara: Camara, tamanoCm: number | null): Medida {
  const anguloH = grados(Math.atan2(d.centro[0] - camara.cx, camara.fx))
  const anguloV = grados(Math.atan2(d.centro[1] - camara.cy, camara.fy))
  const ladoPx = ladoEnPixeles(d)
  let distanciaM: number | null = null
  let inclinacion: number | null = null
  if (tamanoCm && tamanoCm > 0) {
    const m = tamanoCm / 100
    if (d.t && Number.isFinite(d.t[2]) && d.t[2] > 0) distanciaM = Math.hypot(d.t[0], d.t[1], d.t[2]) * m
    else if (ladoPx > 0) distanciaM = (camara.fx * m) / ladoPx
  }
  if (d.normal && d.t) {
    const n = Math.hypot(...d.t)
    const coseno = Math.abs((d.normal[0] * d.t[0] + d.normal[1] * d.t[1] + d.normal[2] * d.t[2]) / n)
    inclinacion = grados(Math.acos(Math.min(1, coseno)))
  }
  return { distanciaM, anguloH, anguloV, inclinacion, ladoPx }
}

/** -2 muy a la izquierda, -1 un poco a la izquierda, 0 delante, 1 un poco a la derecha, 2 a la derecha. */
export function categoriaDireccion(anguloH: number): -2 | -1 | 0 | 1 | 2 {
  const a = Math.abs(anguloH)
  const lado = anguloH < 0 ? -1 : 1
  if (a <= 6) return 0
  if (a <= 15) return (lado * 1) as -1 | 1
  return (lado * 2) as -2 | 2
}

export function textoDireccion(anguloH: number): string {
  return { [-2]: 'a tu izquierda', [-1]: 'un poco a la izquierda', 0: 'justo delante', 1: 'un poco a la derecha', 2: 'a tu derecha' }[categoriaDireccion(anguloH)]
}

/** Posición en la esfera del reloj (12 = delante), como se enseña en orientación y movilidad. */
export function textoReloj(anguloH: number): string {
  const hora = Math.round(anguloH / 30)
  const h = ((12 + hora - 1) % 12) + 1
  return h === 1 ? 'a la una' : `a las ${h}`
}

export function textoDistancia(m: number | null): string {
  if (m == null || !Number.isFinite(m)) return 'a una distancia que no conozco'
  if (m < 1.2) return 'a menos de un metro'
  if (m < 10) {
    const n = Math.round(m)
    return n === 1 ? 'a un metro' : `a unos ${n} metros`
  }
  return `a unos ${Math.round(m / 2) * 2} metros`
}

/** Distancia corta para pantalla: «4 m», «0,8 m». */
export function distanciaCorta(m: number | null): string {
  if (m == null || !Number.isFinite(m)) return '¿? m'
  return m < 10 ? `${m.toFixed(1).replace('.', ',')} m` : `${Math.round(m)} m`
}
