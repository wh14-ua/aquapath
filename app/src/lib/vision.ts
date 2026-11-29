// Visión local en el propio móvil (MediaPipe, WebAssembly): detección continua, seguimiento entre fotogramas y
// métricas de imagen. No usa servicios de Google ni internet: el modelo y el motor van dentro de la app.
import type { ObjectDetector } from '@mediapipe/tasks-vision'

/** Objetos COCO que importan en una acera: qué son para AquaPath. El resto se ignora. */
export const CLASES: Record<string, { texto: string; tipo: 'persona' | 'vehiculo' | 'objeto' | 'senal' }> = {
  person: { texto: 'Persona', tipo: 'persona' },
  bicycle: { texto: 'Bicicleta', tipo: 'objeto' },
  motorcycle: { texto: 'Moto', tipo: 'vehiculo' },
  car: { texto: 'Coche', tipo: 'vehiculo' },
  truck: { texto: 'Camión', tipo: 'vehiculo' },
  bus: { texto: 'Autobús', tipo: 'vehiculo' },
  'traffic light': { texto: 'Semáforo', tipo: 'senal' },
  'stop sign': { texto: 'Señal', tipo: 'senal' },
  'fire hydrant': { texto: 'Hidrante', tipo: 'objeto' },
  'parking meter': { texto: 'Parquímetro', tipo: 'objeto' },
  bench: { texto: 'Banco', tipo: 'objeto' },
  'potted plant': { texto: 'Maceta', tipo: 'objeto' },
  chair: { texto: 'Silla', tipo: 'objeto' },
}

export interface DeteccionLocal {
  clase: string
  confianza: number
  /** Caja en píxeles del vídeo: x, y, ancho, alto. */
  caja: [number, number, number, number]
}

let detector: ObjectDetector | null = null
let delegado: 'GPU' | 'CPU' | null = null
let iniciando: Promise<'GPU' | 'CPU'> | null = null

/**
 * iPhone y iPad: en WebKit, WebGL depende de un proceso gráfico que, si se cae varias veces, hace que iOS cierre la página.
 * La visión local va por CPU (WebAssembly SIMD, rápida en los chips de Apple) y WebGL queda solo para el mapa, que se
 * protege solo (ver Mapa.tsx).
 */
const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** GPU por software (SwiftShader, llvmpipe: emuladores, máquinas sin gráfica): ahí la CPU va mejor y no congela la pantalla. */
function gpuPorSoftware(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null
    if (!gl) return true
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const nombre = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return /swiftshader|llvmpipe|software|basic render/i.test(nombre)
  } catch {
    return true
  }
}

const url = (ruta: string) => new URL(ruta, document.baseURI).href

/**
 * Prepara el detector (una sola vez aunque se pida a la vez desde la precarga y desde «Empezar»). Prueba la GPU
 * (WebGL) y, si no hay o es por software, la CPU; `soloCpu` cuando la GPU resulta lenta.
 */
export function iniciarDetector(soloCpu = false): Promise<'GPU' | 'CPU'> {
  if (detector && delegado && (!soloCpu || delegado === 'CPU')) return Promise.resolve(delegado)
  if (iniciando && !soloCpu) return iniciando
  iniciando = crearDetector(soloCpu || esIOS() || gpuPorSoftware()).finally(() => (iniciando = null))
  return iniciando
}

async function crearDetector(soloCpu: boolean): Promise<'GPU' | 'CPU'> {
  cerrarDetector()
  const { FilesetResolver, ObjectDetector } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(url('./mediapipe/wasm'))
  let ultimo: unknown = null
  for (const d of soloCpu ? (['CPU'] as const) : (['GPU', 'CPU'] as const)) {
    try {
      detector = await ObjectDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: url('./mediapipe/efficientdet_lite0.tflite'), delegate: d },
        runningMode: 'VIDEO',
        // Por debajo del 45 % salen detecciones dudosas (carteles como «persona»): en pantalla solo lo claro.
        scoreThreshold: 0.45,
        maxResults: 12,
      })
      delegado = d
      return d
    } catch (e) {
      ultimo = e
    }
  }
  throw new Error(`No se pudo iniciar la visión local en este móvil (${(ultimo as Error)?.message ?? 'sin detalle'})`)
}

/** Una primera detección sobre una imagen vacía: compila el modelo antes de abrir la cámara (sin tirón al empezar). */
export function calentarDetector() {
  if (!detector) return
  const lienzo = document.createElement('canvas')
  lienzo.width = 320
  lienzo.height = 240
  lienzo.getContext('2d')?.fillRect(0, 0, 320, 240)
  try {
    detector.detectForVideo(lienzo, performance.now())
  } catch {
    // sin importancia: la primera detección real lo compilará
  }
}

/** El modelo trabaja a 320 px: se le da el fotograma ya reducido (convertir el de 720p entero cuesta CPU). */
const reducido = document.createElement('canvas')

export function detectar(video: HTMLVideoElement, ahora: number): DeteccionLocal[] {
  if (!detector || !video.videoWidth) return []
  const escala = Math.min(1, 320 / Math.max(video.videoWidth, video.videoHeight))
  const ancho = Math.round(video.videoWidth * escala)
  const alto = Math.round(video.videoHeight * escala)
  if (reducido.width !== ancho || reducido.height !== alto) {
    reducido.width = ancho
    reducido.height = alto
  }
  reducido.getContext('2d')?.drawImage(video, 0, 0, ancho, alto)
  const r = detector.detectForVideo(reducido, ahora)
  const k = 1 / escala
  return r.detections
    .map((d) => {
      const c = d.categories[0]
      const b = d.boundingBox
      // Las cajas vuelven a las coordenadas del vídeo original.
      return c && b ? { clase: c.categoryName, confianza: c.score, caja: [b.originX * k, b.originY * k, b.width * k, b.height * k] as [number, number, number, number] } : null
    })
    .filter((d): d is DeteccionLocal => Boolean(d && CLASES[d.clase]))
}

export function cerrarDetector() {
  detector?.close()
  detector = null
  delegado = null
}

// ---------- seguimiento entre fotogramas ----------

export interface Pista {
  id: number
  clase: string
  caja: [number, number, number, number]
  confianza: number
  /** Fotogramas en los que se ha visto. Se enseña a partir de 3: así no parpadean falsas detecciones. */
  vistas: number
  perdidos: number
}

export function iou(a: [number, number, number, number], b: [number, number, number, number]) {
  const x1 = Math.max(a[0], b[0])
  const y1 = Math.max(a[1], b[1])
  const x2 = Math.min(a[0] + a[2], b[0] + b[2])
  const y2 = Math.min(a[1] + a[3], b[1] + b[3])
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
  const union = a[2] * a[3] + b[2] * b[3] - inter
  return union > 0 ? inter / union : 0
}

/** Asocia las detecciones nuevas a las pistas existentes (mayor solapamiento, misma clase). */
export function seguir(pistas: Pista[], dets: DeteccionLocal[], siguienteId: () => number): Pista[] {
  const libres = new Set(dets.map((_, i) => i))
  const salida: Pista[] = []
  for (const p of pistas) {
    let mejor = -1
    let mejorIou = 0.25
    for (const i of libres) {
      if (dets[i].clase !== p.clase) continue
      const v = iou(p.caja, dets[i].caja)
      if (v > mejorIou) {
        mejorIou = v
        mejor = i
      }
    }
    if (mejor >= 0) {
      libres.delete(mejor)
      const d = dets[mejor]
      // Suavizado: la caja no salta de un fotograma a otro.
      const caja = p.caja.map((v, k) => v * 0.4 + d.caja[k] * 0.6) as [number, number, number, number]
      salida.push({ ...p, caja, confianza: d.confianza, vistas: p.vistas + 1, perdidos: 0 })
    } else if (p.perdidos < 8) {
      salida.push({ ...p, perdidos: p.perdidos + 1 })
    }
  }
  for (const i of libres) salida.push({ id: siguienteId(), clase: dets[i].clase, caja: dets[i].caja, confianza: dets[i].confianza, vistas: 1, perdidos: 0 })
  return salida
}

// ---------- métricas de imagen (sobre una miniatura de 160×90) ----------

export interface Metricas {
  nitidez: number
  brillo: number
  movimiento: number
  novedad: number
  colorObra: number
}

const ANCHO = 160
const ALTO = 90

export class Analizador {
  private lienzo = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private anterior: Float32Array | null = null
  private referencia: Float32Array | null = null

  constructor() {
    this.lienzo.width = ANCHO
    this.lienzo.height = ALTO
    this.ctx = this.lienzo.getContext('2d', { willReadFrequently: true })!
  }

  medir(fuente: CanvasImageSource): Metricas {
    this.ctx.drawImage(fuente, 0, 0, ANCHO, ALTO)
    const px = this.ctx.getImageData(0, 0, ANCHO, ALTO).data
    const gris = new Float32Array(ANCHO * ALTO)
    let suma = 0
    let obra = 0
    for (let i = 0, j = 0; i < px.length; i += 4, j++) {
      const r = px[i]
      const g = px[i + 1]
      const b = px[i + 2]
      const y = 0.299 * r + 0.587 * g + 0.114 * b
      gris[j] = y
      suma += y
      // Amarillo o naranja saturado, el de vallas, conos y balizas.
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max > 120 && max - min > 90 && r >= g && g > b + 40 && r - b > 110) obra++
    }
    // Varianza del laplaciano: alta en imágenes nítidas, baja en movidas o desenfocadas.
    let lap = 0
    let lap2 = 0
    let n = 0
    for (let y = 1; y < ALTO - 1; y++)
      for (let x = 1; x < ANCHO - 1; x++) {
        const k = y * ANCHO + x
        const v = 4 * gris[k] - gris[k - 1] - gris[k + 1] - gris[k - ANCHO] - gris[k + ANCHO]
        lap += v
        lap2 += v * v
        n++
      }
    const media = lap / n
    const dif = (a: Float32Array | null) => {
      if (!a) return 255
      let s = 0
      for (let k = 0; k < gris.length; k++) s += Math.abs(gris[k] - a[k])
      return s / gris.length
    }
    const m: Metricas = {
      nitidez: lap2 / n - media * media,
      brillo: suma / gris.length,
      movimiento: this.anterior ? dif(this.anterior) : 0,
      novedad: dif(this.referencia),
      colorObra: obra / gris.length,
    }
    this.anterior = gris
    return m
  }

  /** El fotograma actual pasa a ser la referencia de «escena ya enviada». */
  marcarEnviado() {
    this.referencia = this.anterior
  }
}
