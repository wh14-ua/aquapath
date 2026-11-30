// Latencia del detector REAL (app/src/lib/balizas/apriltag-wasm.mjs) dentro de Chrome sin cabeza, con los mismos
// fotogramas que la medida en Node: 16 fotogramas reales sin balizas y 16 escenas SIMULADAS con 4–6 balizas.
// La página llama al módulo igual que apriltag.ts (reservar memoria, copiar el gris, _ap_detectar). Ejecutar con la
// máquina sin otra carga: `npm run navegador`.
import http from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { BALIZAS, RESULTADOS, cargaFin, cargaInicio, fotogramas, listaVideos, mediana, cuantil, redondear } from './comun.mjs'

const RES = [[1280, 720], [1920, 1080]]
const imagenes = new Map() // ruta → bytes
const lotes = []
for (const [W, H] of RES) {
  const sin = listaVideos().flatMap((v) => fotogramas(v, W, H, 40)).slice(0, 16)
  const fondos = { [`${W}x${H}`]: listaVideos().flatMap((v) => fotogramas(v, W, H, 20)).map((f) => { const s = new SharedArrayBuffer(f.length); new Uint8Array(s).set(f); return s }) }
  const w = new Worker(new URL('./trabajador.mjs', import.meta.url), { workerData: { fondos } })
  await new Promise((ok) => w.once('message', ok))
  const con = []
  for (let i = 0; i < 16; i++) {
    const m = await new Promise((ok) => { w.once('message', ok); w.postMessage({ id: i, tarea: { W, H, tipo: 'multi', dMin: 2, dMax: 10, diezmados: [2], devolverImagen: true, semilla: 501 + i } }) })
    con.push(m.r.imagen)
  }
  await w.terminate()
  for (const [nombre, lista] of [['sin', sin], ['con', con]]) {
    const rutas = lista.map((img, i) => { const r = `/img/${W}x${H}-${nombre}-${i}.gris`; imagenes.set(r, Buffer.from(img)); return r })
    lotes.push({ W, H, escena: nombre === 'sin' ? 'fondo real sin balizas' : 'fondo real con 4–6 balizas', rutas })
  }
}

const pagina = `<!doctype html><meta charset="utf-8"><title>latencia</title><script type="module">
import crear from '/apriltag-wasm.mjs'
window.medir = async (lotes) => {
  const m = await crear()
  m._ap_iniciar(2)
  const filas = []
  for (const l of lotes) {
    const imgs = await Promise.all(l.rutas.map(async (r) => new Uint8Array(await (await fetch(r)).arrayBuffer())))
    const f = Math.max(l.W, l.H) / 2 / Math.tan((33 * Math.PI) / 180)
    for (const dz of [1, 2]) {
      m._ap_ajustes(dz, 0, 1, 0.25, 0, 0)
      const una = (img) => { const p = m._ap_memoria(img.length); m.HEAPU8.set(img, p); return m._ap_detectar(l.W, l.H, f, f, l.W / 2, l.H / 2) }
      una(imgs[0])
      const ms = []
      let det = 0
      for (let rep = 0; rep < 3; rep++) for (const img of imgs) { const t0 = performance.now(); const n = una(img); ms.push(performance.now() - t0); if (rep === 0) det += n }
      filas.push({ res: l.W + 'x' + l.H, escena: l.escena, diezmado: dz, ms, detecciones: det })
    }
  }
  return { filas, memoriaWasmMB: m.HEAPU8.byteLength / 2 ** 20, agente: navigator.userAgent, aislado: self.crossOriginIsolated }
}
window.listo = true
</script>`

const servidor = http.createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(pagina)
  if (req.url === '/apriltag-wasm.mjs') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(path.join(BALIZAS, 'apriltag-wasm.mjs')))
  if (imagenes.has(req.url)) return res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(imagenes.get(req.url))
  res.writeHead(404).end()
})
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok))
const puerto = servidor.address().port
const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true })
const version = navegador.version()
const p = await navegador.newPage()
await p.goto(`http://127.0.0.1:${puerto}/`)
await p.waitForFunction(() => window.listo === true)
const c0 = cargaInicio()
const r = await p.evaluate((l) => window.medir(l), lotes.map(({ W, H, escena, rutas }) => ({ W, H, escena, rutas })))
const carga = cargaFin(c0) // aquí «otros procesos» incluye a Chrome, que es quien mide
await navegador.close()
servidor.close()
const filas = r.filas.map((f) => ({ res: f.res, escena: f.escena, diezmado: f.diezmado, medidas: f.ms.length, msMediana: redondear(mediana(f.ms), 1), msP95: redondear(cuantil(f.ms, 0.95), 1), msMin: redondear(Math.min(...f.ms), 1), deteccionesPorImagen: redondear(f.detecciones / (f.ms.length / 3), 2) }))
for (const f of filas) console.log(f.res, f.escena, 'd' + f.diezmado, f.msMediana, 'ms (p95', f.msP95 + ')')
writeFileSync(path.join(RESULTADOS, 'latencia-navegador.json'), JSON.stringify({ notas: 'REAL: el mismo apriltag-wasm.mjs de la app en Chrome sin cabeza (hilo principal de la página, sin Worker), mismo ordenador que la medida en Node. Escenas «con balizas» SIMULADAS.', chrome: version, agente: r.agente, carga, memoriaWasmMB: redondear(r.memoriaWasmMB, 1), filas }, null, 1))
