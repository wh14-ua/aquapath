// Carteles imprimibles de las balizas: SVG y PDF vectoriales (nítidos a cualquier tamaño) y PNG para pantallas.
// El cartel lleva la baliza AprilTag (lo que la app lee de lejos), su número, para qué sirve y un QR de respaldo
// que abre la ficha en cualquier móvil sin la app. El cartel no lleva el mensaje: se cambia sin reimprimir.
import QRCode from 'qrcode'
import { textoTipo, urlBaliza, type TipoBaliza } from './datos'
import { LADO_TAG, TAG36H11 } from './tag36h11'

export type Formato = 'A5' | 'A4' | 'A3' | 'A2'

/** Tamaño de papel (mm, vertical) y lado del cuadrado negro de la baliza que cabe con su borde blanco. */
export const FORMATOS: Record<Formato, { ancho: number; alto: number; tamanoCm: number }> = {
  A5: { ancho: 148, alto: 210, tamanoCm: 11 },
  A4: { ancho: 210, alto: 297, tamanoCm: 16 },
  A3: { ancho: 297, alto: 420, tamanoCm: 22 },
  A2: { ancho: 420, alto: 594, tamanoCm: 32 },
}

/** El formato más pequeño en el que cabe una baliza de ese tamaño (si no cabe en ninguno, A2). */
export function formatoPara(tamanoCm: number): Formato {
  return (Object.keys(FORMATOS) as Formato[]).find((f) => FORMATOS[f].tamanoCm >= tamanoCm - 0.01) ?? 'A2'
}

export interface DatosCartel {
  numero: number
  titulo: string
  tipo: TipoBaliza
  /** Lado del cuadrado negro impreso (cm). Debe coincidir con el guardado en la baliza para medir bien la distancia. */
  tamanoCm: number
}

// ---------- Geometría común del cartel (en mm) ----------

interface Rect {
  x: number
  y: number
  w: number
  h: number
  color: string
}
interface Texto {
  x: number
  y: number
  tam: number
  negrita: boolean
  texto: string
  color: string
}

const AMARILLO = '#ffc20e'
const NEGRO = '#000000'
const TINTA = '#102a43'

/** Celdas negras de la baliza agrupadas por filas (menos rectángulos que dibujar). */
export function celdasNegras(numero: number): { fila: number; col: number; largo: number }[] {
  const bits = TAG36H11[numero]
  if (!bits) throw new Error(`No existe la baliza ${numero}`)
  const tramos: { fila: number; col: number; largo: number }[] = []
  for (let f = 0; f < LADO_TAG; f++) {
    let c = 0
    while (c < LADO_TAG) {
      if (bits[f * LADO_TAG + c] !== '1') {
        c++
        continue
      }
      const inicio = c
      while (c < LADO_TAG && bits[f * LADO_TAG + c] === '1') c++
      tramos.push({ fila: f, col: inicio, largo: c - inicio })
    }
  }
  return tramos
}

/** Corta un texto en líneas que quepan en «ancho» mm (anchura media aproximada de Helvetica). */
function partir(texto: string, tam: number, ancho: number, negrita: boolean, maxLineas: number): string[] {
  const porLetra = tam * (negrita ? 0.58 : 0.53)
  const max = Math.max(4, Math.floor(ancho / porLetra))
  const lineas: string[] = []
  let actual = ''
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra
    if (prueba.length <= max) actual = prueba
    else {
      if (actual) lineas.push(actual)
      actual = palabra.length > max ? `${palabra.slice(0, max - 1)}…` : palabra
    }
    if (lineas.length === maxLineas) break
  }
  if (actual && lineas.length < maxLineas) lineas.push(actual)
  if (lineas.length === maxLineas && texto.length > lineas.join(' ').length + 1) lineas[maxLineas - 1] = `${lineas[maxLineas - 1].replace(/…$/, '').slice(0, max - 1)}…`
  return lineas
}

function componer(c: DatosCartel, formato?: Formato) {
  const f = FORMATOS[formato ?? formatoPara(c.tamanoCm)]
  const s = f.ancho / 210
  const celda = (c.tamanoCm * 10) / 8
  const lado = celda * LADO_TAG
  if (lado > f.ancho - 8) throw new Error(`Una baliza de ${c.tamanoCm} cm no cabe en este papel`)
  const rects: Rect[] = []
  const textos: Texto[] = []
  // Franja de cabecera.
  const cabecera = 23 * s
  rects.push({ x: 0, y: 0, w: f.ancho, h: cabecera, color: AMARILLO })
  textos.push({ x: 8 * s, y: cabecera * 0.66, tam: 9.5 * s, negrita: true, texto: 'BALIZA ACCESIBLE · AquaPath', color: NEGRO })
  // La baliza (con su borde blanco de una celda, que ya forma parte del dibujo).
  const x0 = (f.ancho - lado) / 2
  const y0 = cabecera + 3 * s
  for (const t of celdasNegras(c.numero)) rects.push({ x: x0 + t.col * celda, y: y0 + t.fila * celda, w: t.largo * celda, h: celda, color: NEGRO })
  // Textos de abajo a la izquierda y QR de respaldo a la derecha.
  const yTexto = y0 + lado + 4 * s
  const qrLado = 36 * s
  const anchoTexto = f.ancho - 16 * s - qrLado - 6 * s
  let y = yTexto + 9 * s
  for (const l of partir(c.titulo, 9 * s, anchoTexto, true, 2)) {
    textos.push({ x: 8 * s, y, tam: 9 * s, negrita: true, texto: l, color: TINTA })
    y += 10.5 * s
  }
  textos.push({ x: 8 * s, y: y + 1 * s, tam: 6 * s, negrita: true, texto: `Baliza nº ${c.numero} · ${textoTipo(c.tipo)}`, color: TINTA })
  y += 9 * s
  for (const l of partir('Con la app AquaPath, el móvil la lee desde lejos y te la dice en voz alta. No hace falta apuntar.', 4.6 * s, anchoTexto, false, 3)) {
    textos.push({ x: 8 * s, y, tam: 4.6 * s, negrita: false, texto: l, color: TINTA })
    y += 6 * s
  }
  const url = urlBaliza(c.numero)
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const qrX = f.ancho - 8 * s - qrLado
  const qrY = f.alto - 8 * s - qrLado - 6 * s
  const modulo = qrLado / n
  for (let fila = 0; fila < n; fila++) {
    let col = 0
    while (col < n) {
      if (!qr.modules.get(fila, col)) {
        col++
        continue
      }
      const inicio = col
      while (col < n && qr.modules.get(fila, col)) col++
      rects.push({ x: qrX + inicio * modulo, y: qrY + fila * modulo, w: (col - inicio) * modulo, h: modulo, color: TINTA })
    }
  }
  textos.push({ x: qrX, y: qrY + qrLado + 4.5 * s, tam: 3.4 * s, negrita: true, texto: 'Sin app: escanea el QR', color: TINTA })
  textos.push({ x: 8 * s, y: f.alto - 8 * s, tam: 3.4 * s, negrita: false, texto: url.replace(/^https:\/\//, ''), color: TINTA })
  return { f, rects, textos, lado, celda, x0, y0 }
}

/** Agrupa los rectángulos por color: cada color se rellena como un solo trazado, sin juntas claras entre celdas. */
function porColor(rects: Rect[]): [string, Rect[]][] {
  const m = new Map<string, Rect[]>()
  for (const r of rects) m.set(r.color, [...(m.get(r.color) ?? []), r])
  return [...m]
}

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const r2 = (n: number) => Math.round(n * 100) / 100

/** Cartel completo en SVG con medidas reales (mm): imprimir al 100 %, sin ajustar a la página. */
export function svgCartel(c: DatosCartel, formato?: Formato): string {
  const { f, rects, textos } = componer(c, formato)
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f.ancho}mm" height="${f.alto}mm" viewBox="0 0 ${f.ancho} ${f.alto}" shape-rendering="crispEdges">`,
    `<title>Baliza AquaPath ${c.numero}: ${xml(c.titulo)}</title>`,
    `<rect width="${f.ancho}" height="${f.alto}" fill="#ffffff"/>`,
    ...porColor(rects).map(([color, rs]) => `<path fill="${color}" d="${rs.map((r) => `M${r2(r.x)} ${r2(r.y)}h${r2(r.w)}v${r2(r.h)}h${r2(-r.w)}z`).join('')}"/>`),
    ...textos.map((t) => `<text x="${r2(t.x)}" y="${r2(t.y)}" font-family="Atkinson Hyperlegible Next, Arial, Helvetica, sans-serif" font-size="${r2(t.tam)}" font-weight="${t.negrita ? 700 : 400}" fill="${t.color}">${xml(t.texto)}</text>`),
    '</svg>',
  ]
  return partes.join('\n')
}

/** Solo la baliza (con su borde blanco), para pegatinas o para componer otros carteles. ladoMm = cuadrado negro. */
export function svgBaliza(numero: number, ladoMm = 160): string {
  const celda = ladoMm / 8
  const total = celda * LADO_TAG
  const d = celdasNegras(numero).map((t) => `M${r2(t.col * celda)} ${r2(t.fila * celda)}h${r2(t.largo * celda)}v${r2(celda)}h${r2(-t.largo * celda)}z`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${r2(total)}mm" height="${r2(total)}mm" viewBox="0 0 ${r2(total)} ${r2(total)}" shape-rendering="crispEdges"><rect width="${r2(total)}" height="${r2(total)}" fill="#fff"/><path fill="#000" d="${d.join('')}"/></svg>`
}

// ---------- PDF vectorial (sin dependencias) ----------

const WINANSI: Record<string, number> = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95 }
function aWinAnsi(s: string): string {
  let r = ''
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    const b = WINANSI[ch] ?? (c < 256 ? c : 0x3f)
    const letra = String.fromCharCode(b)
    r += letra === '(' || letra === ')' || letra === '\\' ? `\\${letra}` : letra
  }
  return r
}
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return `${(((n >> 16) & 255) / 255).toFixed(3)} ${(((n >> 8) & 255) / 255).toFixed(3)} ${((n & 255) / 255).toFixed(3)}`
}

/** Cartel en PDF (una página, tamaño real). Devuelve los bytes. */
export const pdfCartel = (c: DatosCartel, formato?: Formato): Uint8Array => pdfCarteles([c], formato)

/** Varios carteles en un PDF, uno por página (cada uno en su formato si no se fija uno). */
export function pdfCarteles(lista: DatosCartel[], formato?: Formato): Uint8Array {
  const pt = 72 / 25.4
  const objetos: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
  const paginas: number[] = []
  for (const c of lista) {
    const { f, rects, textos } = componer(c, formato)
    const W = f.ancho * pt
    const H = f.alto * pt
    const ops: string[] = []
    for (const [color, rs] of porColor(rects)) {
      ops.push(`${rgb(color)} rg`)
      for (const r of rs) ops.push(`${(r.x * pt).toFixed(2)} ${(H - (r.y + r.h) * pt).toFixed(2)} ${(r.w * pt).toFixed(2)} ${(r.h * pt).toFixed(2)} re`)
      ops.push('f')
    }
    for (const t of textos) ops.push(`${rgb(t.color)} rg BT /${t.negrita ? 'F2' : 'F1'} ${(t.tam * pt).toFixed(2)} Tf ${(t.x * pt).toFixed(2)} ${(H - t.y * pt).toFixed(2)} Td (${aWinAnsi(t.texto)}) Tj ET`)
    const contenido = ops.join('\n')
    objetos.push(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`)
    const nContenido = objetos.length
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${nContenido} 0 R >>`)
    paginas.push(objetos.length)
  }
  objetos[1] = `<< /Type /Pages /Kids [${paginas.map((n) => `${n} 0 R`).join(' ')}] /Count ${paginas.length} >>`
  objetos.push(`<< /Title (${aWinAnsi(lista.length === 1 ? `Baliza AquaPath ${lista[0].numero}` : 'Balizas AquaPath')}) /Creator (AquaPath) >>`)
  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
  const posiciones: number[] = []
  objetos.forEach((o, i) => {
    posiciones.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info ${objetos.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff
  return bytes
}

// ---------- En el navegador: PNG y descarga ----------

/** Pasa un SVG a PNG (por defecto, A4 a 300 ppp). */
export function pngDeSvg(svg: string, anchoPx = 2480): Promise<Blob> {
  return new Promise((ok, mal) => {
    const img = new Image()
    img.onload = () => {
      const alto = Math.round((anchoPx * img.naturalHeight) / img.naturalWidth) || anchoPx
      const lienzo = document.createElement('canvas')
      lienzo.width = anchoPx
      lienzo.height = alto
      const ctx = lienzo.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, anchoPx, alto)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img, 0, 0, anchoPx, alto)
      lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear el PNG'))), 'image/png')
    }
    img.onerror = () => mal(new Error('No se pudo dibujar el cartel'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** Descarga un archivo. En el móvil (APK), si el navegador no descarga, ofrece compartirlo. */
export async function descargar(nombre: string, datos: Blob) {
  const archivo = new File([datos], nombre, { type: datos.type })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  const esApp = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())
  if (esApp && nav.canShare?.({ files: [archivo] })) {
    await nav.share({ files: [archivo], title: nombre })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(datos)
  a.download = nombre
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export const nombreArchivo = (c: Pick<DatosCartel, 'numero' | 'titulo'>, ext: 'svg' | 'png' | 'pdf') =>
  `baliza-${String(c.numero).padStart(3, '0')}-${c.titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'aquapath'}.${ext}`
