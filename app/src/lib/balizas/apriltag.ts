// Detector de balizas: AprilTag 3 (familia tag36h11, 587 números) compilado a WebAssembly.
// El mismo código corre en el navegador, en el APK, en el iPhone y en Node (pruebas y experimentos). Sin conexión.
import crearAprilTag, { type ModuloAprilTag } from './apriltag-wasm.mjs'

import type { Camara } from './camara'
export type { Camara } from './camara'

export interface AjustesDetector {
  /** 1 = máximo alcance; 2 = unas 3–4 veces más rápido pero con la mitad de alcance. */
  diezmado?: number
  /** Desenfoque previo (0 = ninguno). Algo de desenfoque ayuda con ruido de poca luz. */
  sigma?: number
  refinar?: boolean
  nitidez?: number
}

export interface DeteccionCruda {
  numero: number
  /** Bits corregidos (0 = lectura perfecta). */
  hamming: number
  /** Margen de decisión: contraste medio entre celdas blancas y negras (más alto = lectura más segura). */
  margen: number
  /** Esquinas en píxeles, en el orden de AprilTag. */
  esquinas: [number, number][]
  centro: [number, number]
  /** Traslación de la baliza respecto a la cámara para una baliza de 1 m (x derecha, y abajo, z delante). */
  t: [number, number, number] | null
  errorPose: number | null
  /** Normal de la baliza en coordenadas de cámara. */
  normal: [number, number, number] | null
}

export interface Detector {
  ajustar(a: AjustesDetector): void
  /** Analiza una imagen RGBA (la de un canvas) o en gris. */
  detectar(pixeles: Uint8Array | Uint8ClampedArray, ancho: number, alto: number, formato: 'rgba' | 'gris', camara?: Camara | null): DeteccionCruda[]
}

export { camaraTipica } from './camara'

export async function crearDetector(bitsCorregidos = 2): Promise<Detector> {
  // AprilTag escribe avisos internos de la pose («more than one new minimum found») por stderr: no son errores de la app.
  const m: ModuloAprilTag = await crearAprilTag({ printErr: () => {}, print: () => {} })
  m._ap_iniciar(bitsCorregidos)
  const campos = m._ap_campos()
  const ajustar = (a: AjustesDetector) => m._ap_ajustes(a.diezmado ?? 2, a.sigma ?? 0, a.refinar === false ? 0 : 1, a.nitidez ?? 0.25, 0, 0)
  return {
    ajustar,
    detectar(pixeles, ancho, alto, formato, camara) {
      const bytes = formato === 'rgba' ? ancho * alto * 4 : ancho * alto
      if (pixeles.length < bytes) throw new Error('Imagen incompleta')
      const ptr = m._ap_memoria(bytes)
      if (!ptr) throw new Error('Sin memoria para la imagen')
      // HEAPU8 cambia si la memoria crece: se lee después de reservar.
      m.HEAPU8.set(pixeles.length === bytes ? pixeles : pixeles.subarray(0, bytes), ptr)
      if (formato === 'rgba') m._ap_rgba_a_gris(ancho, alto)
      const n = m._ap_detectar(ancho, alto, camara?.fx ?? 0, camara?.fy ?? 0, camara?.cx ?? 0, camara?.cy ?? 0)
      const base = m._ap_resultados() / 8
      const r = m.HEAPF64
      const salida: DeteccionCruda[] = []
      for (let i = 0; i < n; i++) {
        const o = base + i * campos
        const conPose = Number.isFinite(r[o + 15])
        salida.push({
          numero: r[o],
          hamming: r[o + 1],
          margen: r[o + 2],
          esquinas: [0, 1, 2, 3].map((k) => [r[o + 3 + 2 * k], r[o + 4 + 2 * k]] as [number, number]),
          centro: [r[o + 11], r[o + 12]],
          t: conPose ? [r[o + 13], r[o + 14], r[o + 15]] : null,
          errorPose: conPose ? r[o + 16] : null,
          normal: conPose ? [r[o + 17], r[o + 18], r[o + 19]] : null,
        })
      }
      return salida
    },
  }
}
