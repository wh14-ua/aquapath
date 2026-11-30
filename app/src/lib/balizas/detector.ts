// Detector de balizas para la app: toma el fotograma del vídeo, lo pasa al Worker (o al hilo principal si no hay
// Workers) y devuelve lo detectado con el modelo de cámara usado. Alterna diezmado 2 (rápido, cerca) y 1 (lejos).
import type { AjustesDetector, DeteccionCruda, Detector } from './apriltag'
import { camaraTipica, type Camara } from './camara'

/** Sin Worker, el detector se carga aparte y solo entonces (el Worker ya lleva su propia copia del WebAssembly). */
const crearDetectorLocal = () => import('./apriltag').then((m) => m.crearDetector())

export interface Analisis {
  detecciones: DeteccionCruda[]
  /** Tiempo de detección (sin contar la copia del fotograma). */
  ms: number
  /** Tiempo total desde que se pidió (copia + detección). */
  totalMs: number
  ancho: number
  alto: number
  camara: Camara
  diezmado: number
}

export interface OpcionesAnalisis {
  /** Lado largo máximo que se analiza (más = más alcance y más lento). */
  ladoMax?: number
  /** 'auto' alterna 2 y 1. */
  diezmado?: number | 'auto'
  /** Campo de visión supuesto en el lado largo (grados). */
  campoGrados?: number
}

type Fuente = HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap

export class DetectorBalizas {
  private worker: Worker | null = null
  private local: Promise<Detector> | null = null
  private pendientes = new Map<number, (r: { detecciones?: DeteccionCruda[]; ms?: number; error?: string }) => void>()
  private siguiente = 1
  private lienzo = document.createElement('canvas')
  private ctx = this.lienzo.getContext('2d', { willReadFrequently: true })!
  private vuelta = 0

  private constructor() {
    try {
      this.worker = new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (e) => {
        const fn = this.pendientes.get(e.data.id)
        this.pendientes.delete(e.data.id)
        fn?.(e.data)
      }
      this.worker.onerror = () => this.pasarALocal()
    } catch {
      this.pasarALocal()
    }
  }

  /** Sin Worker (o si falla al cargar), la detección corre en el hilo principal. */
  private pasarALocal() {
    this.worker?.terminate()
    this.worker = null
    this.local ??= crearDetectorLocal()
    for (const [id, fn] of this.pendientes) {
      this.pendientes.delete(id)
      fn({ error: 'reintentar' })
    }
  }

  static async crear(): Promise<DetectorBalizas> {
    const d = new DetectorBalizas()
    // Calienta el módulo con una imagen vacía: así el primer fotograma real no paga la carga del WebAssembly.
    const vacio = document.createElement('canvas')
    vacio.width = 64
    vacio.height = 64
    await d.analizar(vacio).catch(() => {})
    return d
  }

  async analizar(fuente: Fuente, o: OpcionesAnalisis = {}): Promise<Analisis> {
    const t0 = performance.now()
    const anchoFuente = fuente instanceof HTMLVideoElement ? fuente.videoWidth : fuente instanceof HTMLImageElement ? fuente.naturalWidth : fuente.width
    const altoFuente = fuente instanceof HTMLVideoElement ? fuente.videoHeight : fuente instanceof HTMLImageElement ? fuente.naturalHeight : fuente.height
    if (!anchoFuente || !altoFuente) throw new Error('La cámara aún no da imagen')
    const escala = Math.min(1, (o.ladoMax ?? 1920) / Math.max(anchoFuente, altoFuente))
    const ancho = Math.round(anchoFuente * escala)
    const alto = Math.round(altoFuente * escala)
    if (this.lienzo.width !== ancho || this.lienzo.height !== alto) {
      this.lienzo.width = ancho
      this.lienzo.height = alto
    }
    this.ctx.drawImage(fuente, 0, 0, ancho, alto)
    const imagen = this.ctx.getImageData(0, 0, ancho, alto)
    const camara = camaraTipica(ancho, alto, o.campoGrados)
    const diezmado = o.diezmado === 'auto' || o.diezmado == null ? (this.vuelta++ % 2 === 0 ? 2 : 1) : o.diezmado
    const ajustes: AjustesDetector = { diezmado, sigma: 0, refinar: true, nitidez: 0.25 }
    const r = await this.detectar(imagen, camara, ajustes)
    return { detecciones: r.detecciones, ms: r.ms, totalMs: performance.now() - t0, ancho, alto, camara, diezmado }
  }

  private async detectar(imagen: ImageData, camara: Camara, ajustes: AjustesDetector): Promise<{ detecciones: DeteccionCruda[]; ms: number }> {
    if (this.worker) {
      const id = this.siguiente++
      const r = await new Promise<{ detecciones?: DeteccionCruda[]; ms?: number; error?: string }>((ok) => {
        this.pendientes.set(id, ok)
        this.worker!.postMessage({ id, pixeles: imagen.data.buffer, ancho: imagen.width, alto: imagen.height, camara, ajustes }, [imagen.data.buffer])
      })
      if (!r.error) return { detecciones: r.detecciones ?? [], ms: r.ms ?? 0 }
      if (r.error !== 'reintentar') throw new Error(r.error)
    }
    const d = await (this.local ??= crearDetectorLocal())
    d.ajustar(ajustes)
    const t0 = performance.now()
    // Si el búfer se transfirió al Worker antes de fallar, se vuelve a leer el fotograma.
    const datos = imagen.data.byteLength ? imagen.data : this.ctx.getImageData(0, 0, imagen.width, imagen.height).data
    return { detecciones: d.detectar(datos, imagen.width, imagen.height, 'rgba', camara), ms: performance.now() - t0 }
  }

  cerrar() {
    this.worker?.terminate()
    this.worker = null
    this.pendientes.clear()
  }
}
