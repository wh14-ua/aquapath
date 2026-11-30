// Depuración: renderiza unas escenas y las guarda como PGM en /tmp/balizas-dbg para mirarlas (no forma parte de los resultados).
import { Worker } from 'node:worker_threads'
import { writeFileSync } from 'node:fs'
import { fotogramas, listaVideos } from './comun.mjs'
const W = 1920, H = 1080
const fondos = { [`${W}x${H}`]: listaVideos().flatMap((v) => fotogramas(v, W, H, 50)).map((f) => { const s = new SharedArrayBuffer(f.length); new Uint8Array(s).set(f); return s }) }
const w = new Worker(new URL('./trabajador.mjs', import.meta.url), { workerData: { fondos } })
await new Promise((ok) => w.once('message', ok))
const pedir = (tarea) => new Promise((ok) => { w.once('message', (m) => ok(m)); w.postMessage({ id: 1, tarea }) })
const escenas = JSON.parse(process.argv[2] ?? '[]')
for (const [i, e] of escenas.entries()) {
  const t0 = performance.now()
  const m = await pedir({ W, H, numero: 123, semilla: 3, devolverImagen: true, ...e })
  if (m.error) { console.log(m.error); continue }
  const { imagen, ...resto } = m.r
  console.log(JSON.stringify(e), (performance.now() - t0).toFixed(0), 'ms', JSON.stringify(resto).slice(0, 600))
  writeFileSync(`/tmp/balizas-dbg/e${i}.pgm`, Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), Buffer.from(imagen)]))
}
await w.terminate()
