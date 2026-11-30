// Web Worker: analiza los fotogramas fuera del hilo principal para que la pantalla y el lector de pantalla no se traben.
import { crearDetector, type AjustesDetector, type Camara, type Detector } from './apriltag'

let detector: Promise<Detector> | null = null

self.onmessage = async (e: MessageEvent<{ id: number; pixeles: ArrayBuffer; ancho: number; alto: number; camara: Camara; ajustes: AjustesDetector }>) => {
  const { id, pixeles, ancho, alto, camara, ajustes } = e.data
  try {
    detector ??= crearDetector()
    const d = await detector
    d.ajustar(ajustes)
    const t0 = performance.now()
    const detecciones = d.detectar(new Uint8ClampedArray(pixeles), ancho, alto, 'rgba', camara)
    ;(self as unknown as Worker).postMessage({ id, detecciones, ms: performance.now() - t0 })
  } catch (error) {
    ;(self as unknown as Worker).postMessage({ id, error: String((error as Error)?.message ?? error) })
  }
}
