// Profundidad relativa en el propio móvil (Depth Anything V2 small, ONNX cuantizado, ≈27 MB la primera vez).
// No da medidas: dice qué está más cerca y qué más lejos. Experimental.
import type { Caja } from './tipos'

let tuberia: Promise<any> | null = null

export interface Profundidad {
  /** Imagen en color: cálido = cerca, frío = lejos. */
  url: string
  /** Cercanía relativa (0 lejos … 1 cerca) de una zona de la foto. */
  cercania: (caja: Caja) => number
  duracionMs: number
}

/** Paleta continua de frío (lejos) a cálido (cerca), legible también en gris. */
function color(t: number): [number, number, number] {
  const r = Math.round(255 * Math.min(1, Math.max(0, 1.6 * t - 0.25)))
  const g = Math.round(255 * Math.min(1, Math.max(0, 1.4 - Math.abs(1.6 * t - 0.9))))
  const b = Math.round(255 * Math.min(1, Math.max(0, 1.1 - 1.6 * t)))
  return [r, g, b]
}

export async function estimarProfundidad(urlFoto: string, alProgreso?: (texto: string) => void): Promise<Profundidad> {
  const t0 = performance.now()
  alProgreso?.('Cargando el modelo de profundidad (la primera vez descarga unos 27 MB)…')
  const { pipeline, env } = await import('@huggingface/transformers')
  env.allowLocalModels = false
  tuberia ??= pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: any) => p?.status === 'progress' && p.file?.endsWith('.onnx') && alProgreso?.(`Descargando el modelo… ${Math.round(p.progress ?? 0)} %`),
  })
  const estimar = await tuberia
  alProgreso?.('Calculando la profundidad en el móvil…')
  const salida = await estimar(urlFoto)
  const mapa = salida.depth as { data: Uint8Array | Uint8ClampedArray; width: number; height: number }
  const { width: w, height: h, data } = mapa
  const lienzo = document.createElement('canvas')
  lienzo.width = w
  lienzo.height = h
  const ctx = lienzo.getContext('2d')!
  const img = ctx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = color(data[i] / 255)
    img.data.set([r, g, b, 255], i * 4)
  }
  ctx.putImageData(img, 0, 0)
  const cercania = ([y0, x0, y1, x1]: Caja) => {
    const xa = Math.floor((x0 / 1000) * w)
    const xb = Math.max(xa + 1, Math.floor((x1 / 1000) * w))
    const ya = Math.floor((y0 / 1000) * h)
    const yb = Math.max(ya + 1, Math.floor((y1 / 1000) * h))
    const valores: number[] = []
    for (let y = ya; y < yb; y += 2) for (let x = xa; x < xb; x += 2) valores.push(data[y * w + x])
    valores.sort((a, b) => a - b)
    return (valores[Math.floor(valores.length * 0.75)] ?? 0) / 255
  }
  return { url: lienzo.toDataURL('image/jpeg', 0.85), cercania, duracionMs: Math.round(performance.now() - t0) }
}

export const textoCercania = (c: number) => (c > 0.66 ? 'cerca' : c > 0.4 ? 'a media distancia' : 'lejos')
