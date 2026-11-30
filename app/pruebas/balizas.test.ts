// Balizas AquaPath: detector AprilTag en WebAssembly, carteles imprimibles, geometría y seguimiento.
import { beforeAll, describe, expect, it } from 'vitest'
import { camaraTipica, crearDetector, type DeteccionCruda, type Detector } from '../src/lib/balizas/apriltag'
import { celdasNegras, FORMATOS, formatoPara, pdfCartel, pdfCarteles, svgBaliza, svgCartel } from '../src/lib/balizas/cartel'
import { aBaliza, type Baliza } from '../src/lib/balizas/datos'
import { categoriaDireccion, medir, textoDireccion, textoDistancia, textoReloj } from '../src/lib/balizas/geometria'
import { fraseDeteccion, indicacionHacia, Seguimiento } from '../src/lib/balizas/guia'
import { LADO_TAG, TAG36H11 } from '../src/lib/balizas/tag36h11'

const W = 1280
const H = 720

/** Imagen gris con balizas pintadas «como impresas» a partir de los mismos rectángulos que el cartel. */
function escena(balizas: { numero: number; x: number; y: number; celda: number }[], fondo = 190): Uint8Array {
  const img = new Uint8Array(W * H).fill(fondo)
  for (const b of balizas) {
    for (let y = 0; y < LADO_TAG * b.celda; y++) for (let x = 0; x < LADO_TAG * b.celda; x++) img[(b.y + y) * W + b.x + x] = 235
    for (const t of celdasNegras(b.numero))
      for (let y = t.fila * b.celda; y < (t.fila + 1) * b.celda; y++)
        for (let x = t.col * b.celda; x < (t.col + t.largo) * b.celda; x++) img[(b.y + y) * W + b.x + x] = 25
  }
  return img
}

let detector: Detector
beforeAll(async () => {
  detector = await crearDetector()
})

describe('detector AprilTag (WebAssembly)', () => {
  it('lee el número exacto de cada baliza, también varias a la vez y pequeñas', () => {
    detector.ajustar({ diezmado: 1 })
    const r = detector.detectar(escena([{ numero: 7, x: 60, y: 60, celda: 24 }, { numero: 123, x: 600, y: 300, celda: 8 }, { numero: 586, x: 1100, y: 80, celda: 3 }]), W, H, 'gris', camaraTipica(W, H))
    expect(r.map((d) => d.numero).sort((a, b) => a - b)).toEqual([7, 123, 586])
    expect(r.every((d) => d.hamming === 0)).toBe(true)
  })

  it('el dibujo de los carteles se lee para cualquier número', () => {
    detector.ajustar({ diezmado: 2 })
    for (const numero of [0, 1, 8, 42, 300, 586]) {
      const r = detector.detectar(escena([{ numero, x: 400, y: 150, celda: 30 }]), W, H, 'gris', null)
      expect(r.map((d) => d.numero)).toEqual([numero])
    }
  })

  it('acepta RGBA (lo que da un canvas) igual que gris', () => {
    const gris = escena([{ numero: 42, x: 300, y: 200, celda: 12 }])
    const rgba = new Uint8ClampedArray(W * H * 4)
    for (let i = 0; i < W * H; i++) rgba.set([gris[i], gris[i], gris[i], 255], i * 4)
    detector.ajustar({ diezmado: 1 })
    expect(detector.detectar(rgba, W, H, 'rgba', null).map((d) => d.numero)).toEqual([42])
  })

  it('estima la distancia con la pose: 16 cm a 160 px de lado con f≈985 px son ≈ 0,98 m', () => {
    detector.ajustar({ diezmado: 1 })
    const camara = camaraTipica(W, H)
    const [d] = detector.detectar(escena([{ numero: 9, x: 500, y: 200, celda: 20 }]), W, H, 'gris', camara)
    const m = medir(d, camara, 16)
    expect(m.distanciaM).toBeGreaterThan((camara.fx * 0.16) / 160 - 0.05)
    expect(m.distanciaM).toBeLessThan((camara.fx * 0.16) / 160 + 0.05)
    expect(m.inclinacion).toBeLessThan(5)
  })

  it('no ve balizas en ruido ni en una imagen lisa', () => {
    detector.ajustar({ diezmado: 1 })
    let semilla = 7
    const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648) * 255
    const ruido = Uint8Array.from({ length: W * H }, azar)
    expect(detector.detectar(ruido, W, H, 'gris', null)).toEqual([])
    expect(detector.detectar(new Uint8Array(W * H).fill(128), W, H, 'gris', null)).toEqual([])
  })
})

describe('carteles imprimibles', () => {
  it('las celdas negras son exactamente las del dibujo de AprilTag', () => {
    for (const numero of [1, 77, 586]) {
      const negras = celdasNegras(numero).reduce((s, t) => s + t.largo, 0)
      expect(negras).toBe([...TAG36H11[numero]].filter((c) => c === '1').length)
    }
  })

  it('cada formato tiene el tamaño de baliza que cabe con su borde blanco', () => {
    for (const f of Object.values(FORMATOS)) expect((f.tamanoCm * 10 * LADO_TAG) / 8).toBeLessThanOrEqual(f.ancho - 8)
    expect(formatoPara(16)).toBe('A4')
    expect(formatoPara(22)).toBe('A3')
    expect(formatoPara(12)).toBe('A4')
  })

  it('SVG y PDF con medidas reales, número, URL de respaldo y sin el mensaje', () => {
    const c = { numero: 12, titulo: 'Obra en Reyes Católicos «acera sur»', tipo: 'obra' as const, tamanoCm: 16 }
    const svg = svgCartel(c)
    expect(svg).toContain('width="210mm"')
    expect(svg).toContain('Baliza nº 12')
    expect(svg).toContain('#/b/12')
    expect(svg).toContain('«acera sur»')
    expect(svgBaliza(12, 100)).toContain('width="125mm"')
    const pdf = new TextDecoder('latin1').decode(pdfCartel(c))
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
    const xref = Number(pdf.match(/startxref\n(\d+)/)![1])
    expect(pdf.slice(xref, xref + 4)).toBe('xref')
    expect(pdf).toContain('Cat\xf3licos')
    const varias = new TextDecoder('latin1').decode(pdfCarteles([c, { ...c, numero: 13, tamanoCm: 22 }]))
    expect(varias).toContain('/Count 2')
  })
})

describe('dirección y distancia', () => {
  it('textos de dirección y reloj', () => {
    expect(textoDireccion(0)).toBe('justo delante')
    expect(textoDireccion(-10)).toBe('un poco a la izquierda')
    expect(textoDireccion(25)).toBe('a tu derecha')
    expect(categoriaDireccion(5)).toBe(0)
    expect(textoReloj(0)).toBe('a las 12')
    expect(textoReloj(30)).toBe('a la una')
    expect(textoReloj(-60)).toBe('a las 10')
  })
  it('distancias redondeadas sin falsa precisión', () => {
    expect(textoDistancia(0.6)).toBe('a menos de un metro')
    expect(textoDistancia(3.4)).toBe('a unos 3 metros')
    expect(textoDistancia(12.9)).toBe('a unos 12 metros')
    expect(textoDistancia(null)).toBe('a una distancia que no conozco')
  })
})

const det = (numero: number, cx: number, margen = 80, hamming = 0): DeteccionCruda => ({
  numero,
  hamming,
  margen,
  esquinas: [[cx - 20, 340], [cx + 20, 340], [cx + 20, 380], [cx - 20, 380]],
  centro: [cx, 360],
  t: null,
  errorPose: null,
  normal: null,
})

describe('seguimiento y frases', () => {
  const camara = camaraTipica(W, H)
  it('solo anuncia tras 2 lecturas en 1,5 s y avisa al perderla', () => {
    const s = new Seguimiento({}, () => 16)
    expect(s.actualizar([det(4, 640)], camara, 0)).toEqual([])
    expect(s.actualizar([det(4, 640)], camara, 200)).toEqual([{ tipo: 'nueva', numero: 4 }])
    expect(s.pistas()[0].distanciaM).toBeGreaterThan(3)
    expect(s.actualizar([], camara, 2500)).toEqual([{ tipo: 'perdida', numero: 4 }])
    expect(s.actualizar([det(4, 640)], camara, 3000)).toEqual([{ tipo: 'recuperada', numero: 4 }])
  })
  it('una lectura suelta o dudosa no se anuncia', () => {
    const s = new Seguimiento()
    s.actualizar([det(5, 640)], camara, 0)
    expect(s.actualizar([det(5, 640)], camara, 2000)).toEqual([])
    expect(s.actualizar([det(6, 640, 10), det(7, 640, 30, 2)], camara, 2100)).toEqual([])
    expect(s.actualizar([det(6, 640, 10), det(7, 640, 30, 2)], camara, 2200)).toEqual([])
  })
  it('varias a la vez, de la más cercana a la más lejana', () => {
    const s = new Seguimiento({}, (n) => (n === 1 ? 32 : 11))
    s.actualizar([det(1, 300), det(2, 900)], camara, 0)
    s.actualizar([det(1, 300), det(2, 900)], camara, 100)
    expect(s.pistas().map((p) => p.numero)).toEqual([2, 1])
  })
  it('las frases dicen de dónde sale la información', () => {
    const b: Baliza = aBaliza({ id: 'x', numero: 3, tipo: 'entrada', titulo: 'Entrada al paso protegido', mensaje: 'Sin escalones.', indicaciones: 'Sigue la valla.', tamano_cm: 16, activa: true })
    const p = { numero: 3, primeraVez: 0, ultimaVez: 0, vistas: 2, confirmada: true, visible: true, distanciaM: 4.2, anguloH: -20, anguloV: 0, inclinacion: 0, ladoPx: 40, margen: 80, hamming: 0 }
    const base = { hayLista: true, desdeCopia: false, horaLista: 0, ahora: 0 }
    expect(fraseDeteccion(p, { ...base, baliza: b })).toBe('Entrada al paso protegido. A tu izquierda, a unos 4 metros. Sin escalones. Sigue la valla.')
    expect(fraseDeteccion(p, { ...base, baliza: { ...b, activa: false } })).toContain('desactivado')
    expect(fraseDeteccion(p, { ...base, baliza: null })).toContain('No tiene información registrada')
    expect(fraseDeteccion(p, { ...base, hayLista: false, baliza: null })).toContain('no hay conexión')
    expect(fraseDeteccion(p, { ...base, desdeCopia: true, horaLista: 0, ahora: 3 * 3600_000, baliza: b })).toContain('hace 3 horas')
    expect(indicacionHacia(p).texto).toBe('Gira a la izquierda, a unos 4 metros.')
    expect(indicacionHacia({ ...p, distanciaM: 0.8 }).llegado).toBe(true)
    expect(indicacionHacia({ ...p, visible: false }).texto).toContain('He perdido')
  })
})
