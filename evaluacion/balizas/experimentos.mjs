// Experimentos reproducibles de las balizas de AquaPath 2. `npm run experimentos` (desde evaluacion/balizas).
// Escenas SIMULADAS (renderizador de escena.mjs sobre fotogramas reales) + falsos positivos sobre vídeos REALES +
// latencia del detector REAL (el mismo WebAssembly y el mismo envoltorio que la app). Escribe resultados/*.json.
// Opciones: --solo=sinteticos|alcance|fp|latencia (coma para varias) · --rapido (menos semillas, para probar).
import { Worker } from 'node:worker_threads'
import { writeFileSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { performance } from 'node:perf_hooks'
import os from 'node:os'
import path from 'node:path'
import { AQUI, BALIZAS, RESULTADOS, cargaFin, cargaInicio, cargarApp, cuantil, fotogramas, listaVideos, mediana, redondear } from './comun.mjs'

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]))
const SOLO = args.solo ? new Set(String(args.solo).split(',')) : null
const hacer = (k) => !SOLO || SOLO.has(k)
const RAPIDO = !!args.rapido
const SEMILLAS = RAPIDO ? 2 : 6
const SEMILLAS_ALCANCE = RAPIDO ? 4 : 10
const RES = [[1920, 1080], [1280, 720]]
const TAMANOS = ['A5', 'A4', 'A3', 'A2']
const DISTANCIAS = [1, 3, 5, 10, 15, 20]
const inicio = performance.now()
const log = (...a) => console.log(`[${((performance.now() - inicio) / 1000).toFixed(0)} s]`, ...a)
const guardar = (nombre, datos) => {
  writeFileSync(path.join(RESULTADOS, nombre), JSON.stringify(datos, null, 1))
  log('escrito', nombre)
}

// ---------- Fondos reales compartidos y conjunto de hilos ----------
function cargarFondos() {
  const fondos = {}
  for (const [W, H] of RES) {
    fondos[`${W}x${H}`] = []
    for (const v of listaVideos()) {
      for (const f of fotogramas(v, W, H, 20)) {
        const sab = new SharedArrayBuffer(W * H)
        new Uint8Array(sab).set(f)
        fondos[`${W}x${H}`].push(sab)
      }
    }
  }
  return fondos
}

function crearConjunto(fondos, n) {
  const hilos = []
  const cola = []
  const pendientes = new Map()
  let siguiente = 1
  const libres = []
  const despachar = () => {
    while (libres.length && cola.length) {
      const w = libres.pop()
      const { id, tarea } = cola.shift()
      w.postMessage({ id, tarea })
    }
  }
  const listos = []
  for (let i = 0; i < n; i++) {
    const w = new Worker(new URL('./trabajador.mjs', import.meta.url), { workerData: { fondos } })
    listos.push(new Promise((ok) => w.once('message', ok)))
    w.on('message', (m) => {
      if (m.listo) return
      const fn = pendientes.get(m.id)
      pendientes.delete(m.id)
      libres.push(w)
      despachar()
      if (m.error) fn.mal(new Error(m.error))
      else fn.ok(m.r)
    })
    w.on('error', (e) => console.error('hilo', e))
    hilos.push(w)
  }
  return {
    listo: Promise.all(listos).then(() => libres.push(...hilos)),
    hacer(tarea) {
      return new Promise((ok, mal) => {
        const id = siguiente++
        pendientes.set(id, { ok, mal })
        cola.push({ id, tarea })
        despachar()
      })
    },
    cerrar: () => Promise.all(hilos.map((w) => w.terminate())),
  }
}

// ---------- Agregados ----------
const pct = (a, b) => (b ? redondear((100 * a) / b, 0) : null)
function resumirBalizas(resultados, dz) {
  let n = 0, enc = 0, val = 0, escenas = 0, conAjena = 0, ajenasValidas = 0
  const err = []
  for (const r of resultados) {
    const d = r.diezmados[dz]
    escenas++
    if (d.ajenas.length) conAjena++
    ajenasValidas += d.ajenas.filter((a) => a.valida).length
    for (const b of d.balizas) {
      n++
      if (b.encontrada) {
        enc++
        if (b.valida) val++
        if (b.estimada != null) err.push((100 * (b.estimada - b.distancia)) / b.distancia)
      }
    }
  }
  return {
    balizas: n, detectadas: enc, pctDeteccion: pct(enc, n), pctValidasApp: pct(val, n),
    escenasConNumeroAjeno: conAjena, ajenasValidas,
    errorDistMedianaAbsPct: redondear(mediana(err.map(Math.abs)), 1), errorDistP90AbsPct: redondear(cuantil(err.map(Math.abs), 0.9), 1), sesgoDistMedianoPct: redondear(mediana(err), 1),
    escenas,
  }
}
const resumirQR = (resultados, lector) => {
  const ok = resultados.filter((r) => r.qr[lector].ok).length
  return { escenas: resultados.length, leidos: ok, pctLectura: pct(ok, resultados.length), pxModulo: redondear(resultados[0]?.pxModulo, 2), modulos: resultados[0]?.modulosQr, ladoQrMm: redondear(resultados[0]?.ladoQrM * 1000, 1) }
}

async function lote(conjunto, base, semillas, desde = 1) {
  return Promise.all(Array.from({ length: semillas }, (_, i) => conjunto.hacer({ ...base, semilla: desde + i })))
}

// ---------- Experimentos sintéticos ----------
async function sinteticos(conjunto) {
  const salida = { semillasPorCaso: SEMILLAS, notas: 'SIMULADO: renderizador estenopeico 66° sobre fotogramas reales escalados; desenfoque óptico σ=0,7 px; ruido σ=2 (σ=6 con poca luz); detector y regla de validez REALES de la app (2 bits corregidos; válida = margen ≥ 20 y, si corrige 2 bits, margen ≥ 40).' }
  const tareas = []
  const casos = []
  const caso = (grupo, clave, base, semillas = SEMILLAS) => {
    const p = lote(conjunto, base, semillas).then((rs) => casos.push({ grupo, clave, base, rs }))
    tareas.push(p)
  }
  for (const [W, H] of RES) {
    const res = `${W}x${H}`
    for (const formato of TAMANOS) {
      for (const distancia of DISTANCIAS) {
        const comun = { W, H, formato, numero: 123, distancia, yaw: 0 }
        caso('rejilla', { res, formato, distancia }, { ...comun, tipo: 'baliza', diezmados: [1, 2] })
        caso('rejillaQrMismoLado', { res, formato, distancia }, { ...comun, tipo: 'qr-mismo-lado', lectores: ['zxing', 'jsqr'] })
        caso('rejillaQrCartel', { res, formato, distancia }, { ...comun, tipo: 'qr-cartel', lectores: ['zxing', 'jsqr'] })
      }
    }
    for (const yaw of [0, 30, 45, 60, 70]) for (const distancia of [3, 5, 10, 15]) caso('angulo', { res, yaw, distancia }, { W, H, tipo: 'baliza', formato: 'A4', numero: 123, distancia, yaw, diezmados: [1, 2] })
    for (const movimiento of [0, 5, 10, 20]) for (const distancia of [3, 5, 10]) caso('movimiento', { res, movimiento, distancia }, { W, H, tipo: 'baliza', formato: 'A4', numero: 123, distancia, movimiento, diezmados: [1, 2] })
    for (const exposicion of [1, 0.25, 0.1]) for (const distancia of [3, 5, 10]) caso('pocaLuz', { res, exposicion, distancia }, { W, H, tipo: 'baliza', formato: 'A4', numero: 123, distancia, exposicion, diezmados: [1, 2] })
    for (const posicion of ['centro', 'esquina']) for (const distancia of [3, 5, 10, 15]) caso('fueraCentro', { res, posicion, distancia }, { W, H, tipo: 'baliza', formato: 'A4', numero: 123, distancia, posicion, diezmados: [1, 2] })
    for (const [dMin, dMax] of [[2, 6], [6, 12]]) caso('simultaneas', { res, dMin, dMax }, { W, H, tipo: 'multi', dMin, dMax, diezmados: [1, 2] }, SEMILLAS * 2)
  }
  for (const campo of [60, 66, 75]) for (const distancia of [3, 5, 10]) caso('campoReal', { res: '1920x1080', campo, distancia }, { W: 1920, H: 1080, tipo: 'baliza', formato: 'A4', numero: 123, distancia, campo, diezmados: [1] })
  // Ángulo también para el QR del mismo lado (¿se lee de lado?).
  for (const yaw of [0, 30, 45, 60, 70]) caso('anguloQrMismoLado', { res: '1920x1080', yaw, distancia: 2 }, { W: 1920, H: 1080, tipo: 'qr-mismo-lado', formato: 'A4', numero: 123, distancia: 2, yaw, lectores: ['zxing'] })
  log('sintéticos:', tareas.length, 'casos')
  await Promise.all(tareas)
  for (const c of casos) {
    const fila = { ...c.clave }
    if (c.rs[0].diezmados) for (const dz of Object.keys(c.rs[0].diezmados)) fila[`d${dz}`] = resumirBalizas(c.rs, dz)
    if (c.rs[0].qr) for (const l of Object.keys(c.rs[0].qr)) fila[l] = resumirQR(c.rs, l)
    fila.msRenderMediano = redondear(mediana(c.rs.map((r) => r.msRender)), 0)
    ;(salida[c.grupo] ??= []).push(fila)
  }
  guardar('sinteticos.json', salida)
}

// ---------- Alcance máximo: mayor distancia con ≥ 80 % de lecturas (búsqueda en escalera ×1,5 y bisección) ----------
async function alcance(conjunto) {
  const metodos = {
    'baliza-d1': { tipo: 'baliza', diezmados: [1], exito: (r) => r.diezmados[1].balizas[0].encontrada && r.diezmados[1].balizas[0].valida, d0: 2 },
    'baliza-d2': { tipo: 'baliza', diezmados: [2], exito: (r) => r.diezmados[2].balizas[0].encontrada && r.diezmados[2].balizas[0].valida, d0: 2 },
    'qr-mismo-lado-zxing': { tipo: 'qr-mismo-lado', lectores: ['zxing'], exito: (r) => r.qr.zxing.ok, d0: 0.6 },
    'qr-cartel-zxing': { tipo: 'qr-cartel', lectores: ['zxing'], exito: (r) => r.qr.zxing.ok, d0: 0.2 },
    'qr-mismo-lado-jsqr': { tipo: 'qr-mismo-lado', lectores: ['jsqr'], exito: (r) => r.qr.jsqr.ok, d0: 0.6 },
    'qr-cartel-jsqr': { tipo: 'qr-cartel', lectores: ['jsqr'], exito: (r) => r.qr.jsqr.ok, d0: 0.2 },
  }
  const UMBRAL = 0.8
  const filas = []
  const buscar = async (res, formato, nombre) => {
    const m = metodos[nombre]
    const [W, H] = res.split('x').map(Number)
    const tasa = async (d) => {
      const rs = await lote(conjunto, { W, H, formato, numero: 123, distancia: d, yaw: 0, tipo: m.tipo, diezmados: m.diezmados, lectores: m.lectores }, SEMILLAS_ALCANCE, 1001)
      return rs.filter(m.exito).length / rs.length
    }
    const vistos = []
    let lo = null, hi = null, d = m.d0 * (formato === 'A5' ? 0.7 : formato === 'A3' ? 1.4 : formato === 'A2' ? 2 : 1)
    while (lo == null || hi == null) {
      const t = await tasa(d)
      vistos.push({ d: redondear(d, 3), tasa: t })
      if (t >= UMBRAL) {
        lo = d
        if (hi == null) d *= 1.5
      } else {
        hi = d
        if (lo == null) d /= 1.5
      }
      if (d < 0.08 || d > 200) break
    }
    if (lo != null && hi != null) {
      for (let i = 0; i < 5; i++) {
        const mid = Math.sqrt(lo * hi)
        const t = await tasa(mid)
        vistos.push({ d: redondear(mid, 3), tasa: t })
        if (t >= UMBRAL) lo = mid
        else hi = mid
      }
    }
    filas.push({ res, formato, metodo: nombre, alcanceM: redondear(lo, 2), primeraDistanciaQueFallaM: redondear(hi, 2), puntos: vistos.sort((a, b) => a.d - b.d) })
    log('alcance', res, formato, nombre, redondear(lo, 2), 'm')
  }
  const todas = []
  for (const res of RES.map(([W, H]) => `${W}x${H}`)) for (const formato of TAMANOS) for (const nombre of Object.keys(metodos)) todas.push(buscar(res, formato, nombre))
  await Promise.all(todas)
  const razones = []
  for (const res of RES.map(([W, H]) => `${W}x${H}`)) {
    for (const formato of TAMANOS) {
      const a = (n) => filas.find((f) => f.res === res && f.formato === formato && f.metodo === n)?.alcanceM
      razones.push({ res, formato, balizaD1: a('baliza-d1'), balizaD2: a('baliza-d2'), qrMismoLado: a('qr-mismo-lado-zxing'), qrCartel: a('qr-cartel-zxing'), razonD1vsQrMismoLado: redondear(a('baliza-d1') / a('qr-mismo-lado-zxing'), 1), razonD1vsQrCartel: redondear(a('baliza-d1') / a('qr-cartel-zxing'), 1), qrMismoLadoJsqr: a('qr-mismo-lado-jsqr'), qrCartelJsqr: a('qr-cartel-jsqr') })
    }
  }
  guardar('alcance.json', { umbral: UMBRAL, semillasPorDistancia: SEMILLAS_ALCANCE, criterio: 'baliza: número correcto y lectura válida para la app; QR: texto exacto de la URL. Escalera ×1,5 desde una distancia inicial y 5 pasos de bisección geométrica (precisión ≈ 1,3 %). SIMULADO.', resumen: razones, detalle: filas })
}

// ---------- Falsos positivos en vídeos reales ----------
async function falsosPositivos(conjunto) {
  const tareas = []
  for (const v of listaVideos()) for (const [W, H] of [[640, 360], [1280, 720], [1920, 1080]]) tareas.push(conjunto.hacer({ tipo: 'fp', video: v, W, H }))
  const rs = await Promise.all(tareas)
  const filas = rs.map((r) => ({
    video: r.video, res: `${r.W}x${r.H}`, fotogramas: r.fotogramas,
    detD1: r.crudas[1].length, detD2: r.crudas[2].length,
    validasD1: r.crudas[1].filter((c) => c.valida).length, validasD2: r.crudas[2].filter((c) => c.valida).length,
    anunciosSoloD1: r.anuncios.soloD1.length, anunciosSoloD2: r.anuncios.soloD2.length, anunciosAlterno: r.anuncios.alterno.length,
    msMedianoD1: redondear(mediana(r.ms[1]), 1), msMedianoD2: redondear(mediana(r.ms[2]), 1),
    ejemplos: [...r.crudas[1], ...r.crudas[2]].slice(0, 10),
  }))
  const total = (k) => filas.reduce((s, f) => s + f[k], 0)
  guardar('falsos-positivos.json', {
    notas: 'REAL: todos los fotogramas de los 4 vídeos de calle (640×360, 10 fps; 1280×720 y 1920×1080 son los mismos fotogramas escalados con ffmpeg). Detector de la app con 2 bits corregidos. Regla de anuncio: Seguimiento de guia.ts (válida + 2 lecturas en 1,5 s), con 100 ms por fotograma; «alterno» = diezmado 2 y 1 alternos, como detector.ts.',
    totales: { fotogramasPorResolucion: filas.filter((f) => f.res === '640x360').reduce((s, f) => s + f.fotogramas, 0), analisis: total('fotogramas') * 2, detD1: total('detD1'), detD2: total('detD2'), validasD1: total('validasD1'), validasD2: total('validasD2'), anunciosSoloD1: total('anunciosSoloD1'), anunciosSoloD2: total('anunciosSoloD2'), anunciosAlterno: total('anunciosAlterno') },
    filas,
  })
}


// ---------- Latencia y recursos (en este hilo, con el resto parado) ----------
async function latencia(imagenesConBalizas) {
  const app = await cargarApp()
  const det = await app.crearDetector()
  const filas = []
  const c0 = cargaInicio()
  for (const [W, H] of RES) {
    const sin = listaVideos().flatMap((v) => fotogramas(v, W, H, 40)).slice(0, 16)
    const con = imagenesConBalizas[`${W}x${H}`]
    for (const [nombre, imgs] of [['fondo real sin balizas', sin], ['fondo real con 4–6 balizas', con]]) {
      for (const dz of [1, 2]) {
        det.ajustar({ diezmado: dz, sigma: 0, refinar: true, nitidez: 0.25 })
        const cam = app.camaraTipica(W, H, 66)
        det.detectar(imgs[0], W, H, 'gris', cam) // calentamiento
        const ms = []
        let detectadas = 0
        for (let rep = 0; rep < 3; rep++) {
          for (const img of imgs) {
            const t0 = performance.now()
            const r = det.detectar(img, W, H, 'gris', cam)
            ms.push(performance.now() - t0)
            if (rep === 0) detectadas += r.length
          }
        }
        // Con RGBA (lo que entrega un canvas), incluida la conversión a gris dentro del WebAssembly: las mismas
        // imágenes, una vez cada una.
        const msRgba = []
        const rgba = new Uint8Array(W * H * 4)
        for (const img of imgs) {
          for (let i = 0; i < W * H; i++) {
            rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = img[i]
            rgba[i * 4 + 3] = 255
          }
          const t0 = performance.now()
          det.detectar(rgba, W, H, 'rgba', cam)
          msRgba.push(performance.now() - t0)
        }
        filas.push({ res: `${W}x${H}`, escena: nombre, diezmado: dz, imagenes: imgs.length, medidas: ms.length, msMediana: redondear(mediana(ms), 1), msP95: redondear(cuantil(ms, 0.95), 1), msMin: redondear(Math.min(...ms), 1), msMedianaRgba: redondear(mediana(msRgba), 1), deteccionesPorImagen: redondear(detectadas / imgs.length, 2) })
        log('latencia', W, H, nombre, 'd' + dz, redondear(mediana(ms), 1), 'ms')
      }
    }
  }
  const carga = cargaFin(c0)
  // Tamaño del .wasm: va dentro del .mjs (SINGLE_FILE); se captura el binario al instanciarlo.
  let wasm = null
  const instanciar = WebAssembly.instantiate
  WebAssembly.instantiate = function (bin, ...resto) {
    if (bin instanceof ArrayBuffer || ArrayBuffer.isView(bin)) wasm = Buffer.from(bin instanceof ArrayBuffer ? bin : bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength))
    return instanciar.call(this, bin, ...resto)
  }
  const raw = await import(path.join(BALIZAS, 'apriltag-wasm.mjs'))
  const m = await raw.default()
  WebAssembly.instantiate = instanciar
  m._ap_iniciar(2)
  m._ap_ajustes(1, 0, 1, 0.25, 0, 0)
  const img = imagenesConBalizas['1920x1080'][0]
  const ptr = m._ap_memoria(img.length)
  m.HEAPU8.set(img, ptr)
  m._ap_detectar(1920, 1080, 1478, 1478, 960, 540)
  // Memoria en un proceso limpio (sin los fondos ni las imágenes de este script).
  const memoria = JSON.parse(execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', path.join(AQUI, 'memoria.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').pop())
  guardar('latencia.json', {
    entorno: { node: process.version, cpu: os.cpus()[0]?.model, nucleos: os.cpus().length, plataforma: `${os.platform()} ${os.release()}` },
    notas: 'REAL (detector y WebAssembly de la app) en Node, un solo hilo, sin otra carga. Imágenes en gris; msMedianaRgba incluye la conversión RGBA→gris. Las imágenes «con balizas» son escenas SIMULADAS.',
    filas,
    carga,
    memoria: { ...memoria, memoriaWasmTras1080pMB: redondear(m.HEAPU8.byteLength / 2 ** 20, 1) },
    tamanos: { mjsBytes: statSync(path.join(BALIZAS, 'apriltag-wasm.mjs')).size, mjsGzipBytes: gzipSync(readFileSync(path.join(BALIZAS, 'apriltag-wasm.mjs'))).length, wasmBytes: wasm?.length ?? null, wasmGzipBytes: wasm ? gzipSync(wasm).length : null, wasmEsValido: !!wasm && wasm.subarray(0, 4).toString('hex') === '0061736d' },
  })
}

// ---------- Principal ----------
const necesitaHilos = hacer('sinteticos') || hacer('alcance') || hacer('fp') || hacer('latencia')
const n = Math.max(2, Math.min(os.cpus().length - 1, 11))
log('cargando fondos reales…')
const fondos = cargarFondos()
log('fondos:', Object.entries(fondos).map(([k, v]) => `${k}: ${v.length}`).join(', '), '· hilos:', n)
const conjunto = necesitaHilos ? crearConjunto(fondos, n) : null
await conjunto?.listo
const trabajos = []
if (hacer('fp')) trabajos.push(falsosPositivos(conjunto))
if (hacer('sinteticos')) trabajos.push(sinteticos(conjunto))
if (hacer('alcance')) trabajos.push(alcance(conjunto))
let imagenes = null
if (hacer('latencia')) {
  imagenes = {}
  for (const [W, H] of RES) imagenes[`${W}x${H}`] = (await lote(conjunto, { W, H, tipo: 'multi', dMin: 2, dMax: 10, diezmados: [2], devolverImagen: true }, 16, 501)).map((r) => r.imagen)
}
await Promise.all(trabajos)
await conjunto?.cerrar()
if (imagenes) await latencia(imagenes)
log('fin')
