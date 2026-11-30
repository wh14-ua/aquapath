// Renderizador sintético: cámara estenopeica de móvil, cartel plano en 3D proyectado con homografía sobre un
// fotograma real, supermuestreo, desenfoque óptico, desenfoque de movimiento, poca luz, ruido y redondeo a 8 bits.
// Todo en gris (lo que analiza el detector). Lo que sale de aquí es SIMULADO.
import QRCode from '../../app/node_modules/qrcode/lib/index.js'
import { azar, formatos, urlBaliza } from './comun.mjs'

const FORMATOS = formatos()
const AMARILLO = 0.78 // gris relativo de la franja amarilla (#FFD400 → Y ≈ 200/255)
const TINTA = 0.08 // tinta azul oscura del QR (#102a43), algo más clara que el negro

export function camara(W, H, campoGrados = 66) {
  const f = Math.max(W, H) / 2 / Math.tan(((campoGrados / 2) * Math.PI) / 180)
  return { fx: f, fy: f, cx: W / 2, cy: H / 2 }
}

const qrCache = new Map()
function qrDe(numero) {
  if (!qrCache.has(numero)) {
    const q = QRCode.create(urlBaliza(numero), { errorCorrectionLevel: 'M' })
    qrCache.set(numero, { n: q.modules.size, datos: q.modules.data, version: q.version })
  }
  return qrCache.get(numero)
}

/**
 * Lámina = cartel en papel con la maqueta de cartel.ts (franja amarilla, baliza con su borde blanco, QR abajo a la derecha;
 * los textos no se dibujan). variante: 'baliza' (el cartel real) o 'qr-mismo-lado' (un QR del lado del cuadrado negro en
 * lugar de la baliza, sin el QR pequeño). mira: punto al que se apunta y cuya distancia se fija ('baliza' o 'qr').
 * valor(u, v) en metros desde el punto de mira → reflectancia 0..1 (0 = negro) o -1 fuera del papel.
 */
export function lamina(formato, numero, tags, variante = 'baliza', mira = 'baliza') {
  const f = FORMATOS[formato]
  const s = f.ancho / 210
  const celda = (f.tamanoCm * 10) / 8
  const lado = celda * 10
  const x0 = (f.ancho - lado) / 2
  const y0 = 23 * s + 3 * s
  const qrLado = 36 * s
  const qrX = f.ancho - 8 * s - qrLado
  const qrY = f.alto - 8 * s - qrLado - 6 * s
  const bits = tags[numero]
  const q = qrDe(numero)
  // QR grande: mismo lado que el cuadrado negro (8 celdas), centrado donde iría la baliza.
  const gLado = f.tamanoCm * 10
  const gX = x0 + celda
  const gY = y0 + celda
  const [ou, ov] = mira === 'qr' ? (variante === 'qr-mismo-lado' ? [gX + gLado / 2, gY + gLado / 2] : [qrX + qrLado / 2, qrY + qrLado / 2]) : [x0 + lado / 2, y0 + lado / 2]
  const mq = qrLado / q.n
  const mg = gLado / q.n
  const valor = (u, v) => {
    const X = ou + u * 1000
    const Y = ov + v * 1000
    if (X < 0 || Y < 0 || X >= f.ancho || Y >= f.alto) return -1
    if (Y < 23 * s) return AMARILLO
    if (variante === 'baliza') {
      if (X >= x0 && X < x0 + lado && Y >= y0 && Y < y0 + lado) {
        const c = Math.floor((X - x0) / celda)
        const r = Math.floor((Y - y0) / celda)
        return bits.charCodeAt(r * 10 + c) === 49 ? 0 : 1
      }
      if (X >= qrX && X < qrX + qrLado && Y >= qrY && Y < qrY + qrLado) {
        const c = Math.floor((X - qrX) / mq)
        const r = Math.floor((Y - qrY) / mq)
        return q.datos[r * q.n + c] ? TINTA : 1
      }
      return 1
    }
    if (X >= gX && X < gX + gLado && Y >= gY && Y < gY + gLado) {
      const c = Math.floor((X - gX) / mg)
      const r = Math.floor((Y - gY) / mg)
      return q.datos[r * q.n + c] ? TINTA : 1
    }
    return 1
  }
  // Esquinas del papel en metros respecto al punto de mira.
  const esquinas = [
    [-ou / 1000, -ov / 1000],
    [(f.ancho - ou) / 1000, -ov / 1000],
    [(f.ancho - ou) / 1000, (f.alto - ov) / 1000],
    [-ou / 1000, (f.alto - ov) / 1000],
  ]
  return { valor, esquinas, tamanoM: f.tamanoCm / 100, ladoQrM: (variante === 'qr-mismo-lado' ? gLado : qrLado) / 1000, modulosQr: q.n, versionQr: q.version }
}

// ---------- Geometría ----------
const mul = (A, B) => A.map((fila, i) => B[0].map((_, j) => fila.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)))
const rotY = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]
const rotX = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]
const rotZ = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]]
const rad = (g) => (g * Math.PI) / 180

/** Rotación mínima que lleva el eje óptico (0,0,1) al rayo r (el cartel mira de frente a la cámara). */
function haciaRayo(r) {
  const [x, y, z] = r
  const yaw = Math.atan2(x, z)
  const pitch = -Math.atan2(y, Math.hypot(x, z))
  return mul(rotY(yaw), rotX(pitch))
}

function inversa3(m) {
  const [a, b, c, d, e, f, g, h, i] = m
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g
  const det = a * A + b * B + c * C
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det]
}

/** Coloca un objeto: punto de mira a `distancia` m en la dirección del píxel (px, py), girado yaw/pitch/roll (grados). */
export function pose(cam, px, py, distancia, yaw, pitch = 0, roll = 0) {
  const r0 = [(px - cam.cx) / cam.fx, (py - cam.cy) / cam.fy, 1]
  const n = Math.hypot(...r0)
  const ray = r0.map((x) => x / n)
  const R = mul(mul(mul(haciaRayo(ray), rotY(rad(yaw))), rotX(rad(pitch))), rotZ(rad(roll)))
  const C = ray.map((x) => x * distancia)
  return { R, C }
}

export function homografia(cam, { R, C }) {
  const K = [[cam.fx, 0, cam.cx], [0, cam.fy, cam.cy], [0, 0, 1]]
  const M = [[R[0][0], R[0][1], C[0]], [R[1][0], R[1][1], C[1]], [R[2][0], R[2][1], C[2]]]
  return mul(K, M).flat()
}
export function proyectar(H, u, v) {
  const w = H[6] * u + H[7] * v + H[8]
  return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w]
}

// ---------- Rasterizado ----------
/** Pinta la lámina sobre `img` (Float32, valores 0..255) con supermuestreo s×s. negro/blanco: niveles del cartel. */
export function pintar(img, W, H, cam, lam, p, negro, blanco) {
  if (p.C[2] <= 0.05) return
  const Hm = homografia(cam, p)
  const Hi = inversa3(Hm)
  const pts = lam.esquinas.map(([u, v]) => proyectar(Hm, u, v))
  let x0 = Math.floor(Math.min(...pts.map((q) => q[0]))) - 1
  let x1 = Math.ceil(Math.max(...pts.map((q) => q[0]))) + 1
  let y0 = Math.floor(Math.min(...pts.map((q) => q[1]))) - 1
  let y1 = Math.ceil(Math.max(...pts.map((q) => q[1]))) + 1
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1)
  if (x1 < x0 || y1 < y0) return
  const area = (x1 - x0 + 1) * (y1 - y0 + 1)
  const s = area < 250_000 ? 4 : area < 1_000_000 ? 3 : 2
  const s2 = s * s
  const rango = blanco - negro
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let acc = 0
      let cnt = 0
      for (let j = 0; j < s; j++) {
        const yy = y + (j + 0.5) / s
        for (let i = 0; i < s; i++) {
          const xx = x + (i + 0.5) / s
          const w = Hi[6] * xx + Hi[7] * yy + Hi[8]
          const u = (Hi[0] * xx + Hi[1] * yy + Hi[2]) / w
          const v = (Hi[3] * xx + Hi[4] * yy + Hi[5]) / w
          const r = lam.valor(u, v)
          if (r >= 0) {
            acc += negro + r * rango
            cnt++
          }
        }
      }
      if (cnt) {
        const k = y * W + x
        img[k] = (acc + (s2 - cnt) * img[k]) / s2
      }
    }
  }
}

function desenfoqueGauss(img, W, H, sigma) {
  const rad = Math.max(1, Math.ceil(3 * sigma))
  const k = []
  for (let i = -rad; i <= rad; i++) k.push(Math.exp(-(i * i) / (2 * sigma * sigma)))
  const suma = k.reduce((a, b) => a + b, 0)
  for (let i = 0; i < k.length; i++) k[i] /= suma
  const tmp = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const fila = y * W
    for (let x = 0; x < W; x++) {
      let a = 0
      for (let i = -rad; i <= rad; i++) a += k[i + rad] * img[fila + Math.min(W - 1, Math.max(0, x + i))]
      tmp[fila + x] = a
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let a = 0
      for (let i = -rad; i <= rad; i++) a += k[i + rad] * tmp[Math.min(H - 1, Math.max(0, y + i)) * W + x]
      img[y * W + x] = a
    }
  }
}

/** Desenfoque de movimiento: núcleo lineal de `largo` px en la dirección `angulo` (muestreo bilineal). */
function desenfoqueMovimiento(img, W, H, largo, angulo) {
  const src = img.slice()
  const dx = Math.cos(angulo)
  const dy = Math.sin(angulo)
  const n = Math.max(2, Math.round(largo))
  const offs = []
  for (let k = 0; k < n; k++) {
    const t = (k / (n - 1) - 0.5) * largo
    offs.push([t * dx, t * dy])
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let a = 0
      for (let k = 0; k < n; k++) {
        let xx = x + offs[k][0]
        let yy = y + offs[k][1]
        xx = xx < 0 ? 0 : xx > W - 1.001 ? W - 1.001 : xx
        yy = yy < 0 ? 0 : yy > H - 1.001 ? H - 1.001 : yy
        const xi = xx | 0
        const yi = yy | 0
        const fx = xx - xi
        const fy = yy - yi
        const o = yi * W + xi
        a += (src[o] * (1 - fx) + src[o + 1] * fx) * (1 - fy) + (src[o + W] * (1 - fx) + src[o + W + 1] * fx) * fy
      }
      img[y * W + x] = a / n
    }
  }
}

/**
 * Escena completa. objetos: [{ lam, pose, negro, blanco }] (se pintan del más lejano al más cercano).
 * Devuelve la imagen en gris de 8 bits.
 */
export function componer({ W, H, cam, fondo, objetos, movimiento = 0, sigmaOptica = 0.7, ruido = 2, exposicion = 1, semilla = 1 }) {
  const rnd = azar(semilla * 7919 + 17)
  const img = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) img[i] = fondo[i]
  for (const o of [...objetos].sort((a, b) => b.pose.C[2] - a.pose.C[2])) pintar(img, W, H, cam, o.lam, o.pose, o.negro, o.blanco)
  if (movimiento > 0) desenfoqueMovimiento(img, W, H, movimiento, rnd() * Math.PI)
  if (sigmaOptica > 0) desenfoqueGauss(img, W, H, sigmaOptica)
  const salida = new Uint8Array(W * H)
  if (exposicion < 1) {
    // Poca luz: la escena (lineal, gamma 2,2) recibe ×exposición, el sensor suma ruido gaussiano σ=ruido (en niveles
    // lineales de 8 bits) y la imagen vuelve a gamma: el ruido se amplifica en las sombras, como en un móvil.
    for (let i = 0; i < W * H; i++) {
      const lin = 255 * Math.pow(Math.max(0, img[i]) / 255, 2.2) * exposicion + rnd.normal() * ruido
      const v = 255 * Math.pow(Math.max(0, lin) / 255, 1 / 2.2)
      salida[i] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v)
    }
  } else {
    for (let i = 0; i < W * H; i++) {
      const v = img[i] + rnd.normal() * ruido
      salida[i] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v)
    }
  }
  return salida
}

export { FORMATOS }
