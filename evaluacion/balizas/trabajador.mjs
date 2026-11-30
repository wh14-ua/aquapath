// Hilo de trabajo: recibe la descripción de una escena, la renderiza (SIMULADA), pasa el detector REAL de la app
// (AprilTag 3 en WebAssembly, con su envoltorio apriltag.ts) y los lectores de QR (zxing-wasm y jsQR) y devuelve
// lo que ha leído cada uno. También procesa vídeos reales completos para los falsos positivos.
import { parentPort, workerData } from 'node:worker_threads'
import { performance } from 'node:perf_hooks'
import { readFileSync } from 'node:fs'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import jsQR from 'jsqr'
import { azar, cargarApp, fotogramas, urlBaliza } from './comun.mjs'
import { componer, camara, lamina, pose, proyectar, homografia, FORMATOS } from './escena.mjs'

const app = await cargarApp()
// zxing-wasm con su .wasm local (sin red): lector de QR de referencia (zxing-cpp).
await prepareZXingModule({ overrides: { wasmBinary: readFileSync(new URL('./node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', import.meta.url)) }, fireImmediately: true })
const detector = await app.crearDetector() // 2 bits corregidos, como la app
const regla = new app.Seguimiento()
const fondos = Object.fromEntries(Object.entries(workerData.fondos).map(([k, lista]) => [k, lista.map((sab) => new Uint8Array(sab))]))

function aRGBA(gris) {
  const rgba = new Uint8ClampedArray(gris.length * 4)
  for (let i = 0, j = 0; i < gris.length; i++, j += 4) {
    rgba[j] = rgba[j + 1] = rgba[j + 2] = gris[i]
    rgba[j + 3] = 255
  }
  return rgba
}

function detectar(gris, W, H, diezmado) {
  detector.ajustar({ diezmado, sigma: 0, refinar: true, nitidez: 0.25 }) // los mismos ajustes que detector.ts
  const t0 = performance.now()
  const r = detector.detectar(gris, W, H, 'gris', app.camaraTipica(W, H, 66))
  return { r, ms: performance.now() - t0 }
}

/** Construye los objetos de la escena a partir de su descripción. */
function construir(e) {
  const rnd = azar(e.semilla * 104729 + 7)
  const cam = camara(e.W, e.H, e.campo ?? 66)
  const lista = fondos[`${e.W}x${e.H}`]
  const fondo = lista[Math.floor(rnd() * lista.length)]
  const objetos = []
  const nivel = () => ({ blanco: rnd.entre(170, 230), negro: rnd.entre(20, 40) })
  const colocar = (formato, numero, variante, mira, distancia, yaw, px, py) => {
    const lam = lamina(formato, numero, app.TAG36H11, variante, mira)
    const p = pose(cam, px, py, distancia, yaw + rnd.entre(-2, 2), rnd.entre(-4, 4), rnd.entre(-4, 4))
    objetos.push({ lam, pose: p, numero, formato, distancia, variante, mira, ...nivel() })
  }
  if (e.tipo === 'multi') {
    // 4–6 carteles en celdas distintas de una rejilla 3×2, a distancias y ángulos distintos.
    const n = 4 + Math.floor(rnd() * 3)
    const celdas = [0, 1, 2, 3, 4, 5].sort(() => rnd() - 0.5).slice(0, n)
    celdas.forEach((c, i) => {
      const px = ((c % 3) + 0.5 + rnd.entre(-0.15, 0.15)) * (e.W / 3)
      const py = (Math.floor(c / 3) + 0.5 + rnd.entre(-0.1, 0.1)) * (e.H / 2)
      const formato = ['A4', 'A3'][Math.floor(rnd() * 2)]
      colocar(formato, 10 + 37 * i + Math.floor(rnd() * 30), 'baliza', 'baliza', rnd.entre(e.dMin ?? 2, e.dMax ?? 10), rnd.entre(-50, 50), px, py)
    })
  } else if (e.tipo !== 'vacio') {
    let px = e.W / 2 + rnd.entre(-0.04, 0.04) * e.W
    let py = e.H / 2 + rnd.entre(-0.04, 0.04) * e.H
    if (e.posicion === 'esquina') {
      const der = rnd() < 0.5
      const abajo = rnd() < 0.5
      px = e.W * (der ? 0.88 : 0.12)
      py = e.H * (abajo ? 0.85 : 0.15)
    }
    const variante = e.tipo === 'qr-mismo-lado' ? 'qr-mismo-lado' : 'baliza'
    const mira = e.tipo === 'baliza' ? 'baliza' : 'qr'
    colocar(e.formato, e.numero, variante, mira, e.distancia, e.yaw ?? 0, px, py)
  }
  return { cam, fondo, objetos }
}

async function escena(e) {
  const t0 = performance.now()
  const { cam, fondo, objetos } = construir(e)
  const gris = componer({ W: e.W, H: e.H, cam, fondo, objetos, movimiento: e.movimiento ?? 0, ruido: e.ruido ?? (e.exposicion < 1 ? 6 : 2), exposicion: e.exposicion ?? 1, semilla: e.semilla })
  const res = { msRender: performance.now() - t0, verdad: objetos.map((o) => ({ numero: o.numero, formato: o.formato, distancia: o.distancia })) }
  if (e.tipo === 'baliza' || e.tipo === 'multi' || e.tipo === 'vacio') {
    const numeros = new Set(objetos.map((o) => o.numero))
    res.diezmados = {}
    for (const dz of e.diezmados ?? [1, 2]) {
      const { r, ms } = detectar(gris, e.W, e.H, dz)
      const camApp = app.camaraTipica(e.W, e.H, 66)
      const balizas = objetos.map((o) => {
        const H = homografia(cam, o.pose)
        const [cx, cy] = proyectar(H, 0, 0)
        const cand = r.filter((d) => d.numero === o.numero).sort((a, b) => Math.hypot(a.centro[0] - cx, a.centro[1] - cy) - Math.hypot(b.centro[0] - cx, b.centro[1] - cy))[0]
        if (!cand) return { numero: o.numero, distancia: o.distancia, encontrada: false }
        const m = app.medir(cand, camApp, FORMATOS[o.formato].tamanoCm)
        return { numero: o.numero, distancia: o.distancia, encontrada: true, valida: regla.valida(cand), hamming: cand.hamming, margen: Math.round(cand.margen), estimada: m.distanciaM, ladoPx: m.ladoPx }
      })
      const ajenas = r.filter((d) => !numeros.has(d.numero)).map((d) => ({ numero: d.numero, hamming: d.hamming, margen: Math.round(d.margen), valida: regla.valida(d) }))
      res.diezmados[dz] = { ms, balizas, ajenas }
    }
  }
  if (e.tipo === 'qr-cartel' || e.tipo === 'qr-mismo-lado') {
    const url = urlBaliza(e.numero)
    const rgba = aRGBA(gris)
    res.qr = {}
    for (const lector of e.lectores ?? ['zxing']) {
      const t1 = performance.now()
      let ok = false
      if (lector === 'zxing') {
        const r = await readBarcodes({ data: rgba, width: e.W, height: e.H }, { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 1 })
        ok = r.some((x) => x.isValid && x.text === url)
      } else {
        const r = jsQR(rgba, e.W, e.H, { inversionAttempts: 'dontInvert' })
        ok = !!r && r.data === url
      }
      res.qr[lector] = { ok, ms: performance.now() - t1 }
    }
    res.modulosQr = objetos[0].lam.modulosQr
    res.ladoQrM = objetos[0].lam.ladoQrM
    // Píxeles por módulo del QR en la imagen (de frente): f · lado / (n · distancia).
    res.pxModulo = (cam.fx * res.ladoQrM) / (res.modulosQr * e.distancia)
  }
  if (e.devolverImagen) res.imagen = gris
  return res
}

/** Todos los fotogramas de un vídeo real (sin balizas): cuenta detecciones y aplica la regla de la app. */
function falsosPositivos(t) {
  const frames = fotogramas(t.video, t.W, t.H)
  const crudas = { 1: [], 2: [] }
  const ms = { 1: [], 2: [] }
  for (let i = 0; i < frames.length; i++) {
    for (const dz of [1, 2]) {
      const { r, ms: m } = detectar(frames[i], t.W, t.H, dz)
      ms[dz].push(m)
      for (const d of r) crudas[dz].push({ fotograma: i, numero: d.numero, hamming: d.hamming, margen: Math.round(d.margen * 10) / 10, valida: regla.valida(d) })
    }
  }
  // Regla completa de la app (Seguimiento): 2 lecturas válidas en 1,5 s. El vídeo va a 10 fps (100 ms por fotograma).
  const anunciar = (elegir) => {
    const s = new app.Seguimiento()
    const cam = app.camaraTipica(t.W, t.H, 66)
    const anuncios = []
    for (let i = 0; i < frames.length; i++) {
      const dz = elegir(i)
      const dets = crudas[dz].filter((c) => c.fotograma === i).map((c) => ({ numero: c.numero, hamming: c.hamming, margen: c.margen, esquinas: [[0, 0], [10, 0], [10, 10], [0, 10]], centro: [5, 5], t: null, errorPose: null, normal: null }))
      for (const ev of s.actualizar(dets, cam, i * 100)) if (ev.tipo === 'nueva') anuncios.push({ fotograma: i, numero: ev.numero })
    }
    return anuncios
  }
  return {
    video: t.video, W: t.W, H: t.H, fotogramas: frames.length, crudas, ms,
    anuncios: { soloD1: anunciar(() => 1), soloD2: anunciar(() => 2), alterno: anunciar((i) => (i % 2 === 0 ? 2 : 1)) },
  }
}

parentPort.on('message', async ({ id, tarea }) => {
  try {
    const r = tarea.tipo === 'fp' ? falsosPositivos(tarea) : await escena(tarea)
    parentPort.postMessage({ id, r })
  } catch (error) {
    parentPort.postMessage({ id, error: String(error?.stack ?? error) })
  }
})
parentPort.postMessage({ listo: true })
