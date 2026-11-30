// Memoria del detector en un proceso limpio (lo llama experimentos.mjs): antes de cargarlo, tras crearlo y tras
// analizar un fotograma real de 1920×1080 con diezmado 1. Escribe un JSON por la salida estándar.
import { cargarApp, fotogramas } from './comun.mjs'
const mb = (x) => Math.round((x / 2 ** 20) * 10) / 10
const foto = () => { const m = process.memoryUsage(); return { rssMB: mb(m.rss), heapUsadoMB: mb(m.heapUsed), externaMB: mb(m.external), arrayBuffersMB: mb(m.arrayBuffers) } }
const img = fotogramas('desarrollo_hof_bismarckstrasse', 1920, 1080, 50)[0]
const antes = foto()
const app = await cargarApp()
const det = await app.crearDetector()
const creado = foto()
det.ajustar({ diezmado: 1, sigma: 0, refinar: true, nitidez: 0.25 })
for (let i = 0; i < 5; i++) det.detectar(img, 1920, 1080, 'gris', app.camaraTipica(1920, 1080, 66))
const rgba = new Uint8Array(1920 * 1080 * 4)
det.detectar(rgba, 1920, 1080, 'rgba', app.camaraTipica(1920, 1080, 66))
const tras = foto()
console.log(JSON.stringify({ antes, creado, tras1080pGrisYRgba: tras }))
