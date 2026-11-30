// La app real (compilada) en Chrome con la cámara simulada: abre el escáner de balizas, pulsa «Empezar» y registra
// qué se dice y cuándo, y el rendimiento que enseña la propia app. Lo que mide es el producto, no una simulación del
// detector: el vídeo sí es sintético o compuesto (ver el script que lo genera).
// Uso: BASE=http://localhost:4173/ VIDEO=/ruta/video.y4m SEGUNDOS=20 node evaluacion/balizas/app-chrome.mjs
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '../node_modules/playwright-core/index.mjs'

const BASE = process.env.BASE ?? 'http://localhost:4173/'
const VIDEO = process.env.VIDEO ?? '/home/wentaohu/Descargas/aquapath-senales-build/acercamiento.y4m'
const SEGUNDOS = Number(process.env.SEGUNDOS ?? 20)
const SALIDA = process.env.SALIDA ?? path.join(import.meta.dirname, 'resultados')
if (!fs.existsSync(VIDEO)) throw new Error(`No existe el vídeo ${VIDEO}`)
fs.mkdirSync(SALIDA, { recursive: true })

const navegador = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`, '--autoplay-policy=no-user-gesture-required'],
})
const pagina = await navegador.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 })
const consola = []
pagina.on('console', (m) => consola.push(`${m.type()}: ${m.text()}`))
pagina.on('pageerror', (e) => consola.push(`pageerror: ${e.message}`))
// Registra todo lo que la app dice con la voz del navegador y lo que publica en las regiones aria-live.
await pagina.addInitScript(() => {
  const w = window
  w.__dichos = []
  w.__t0 = performance.now()
  if ('speechSynthesis' in w) {
    const original = speechSynthesis.speak.bind(speechSynthesis)
    speechSynthesis.speak = (u) => {
      w.__dichos.push({ ms: Math.round(performance.now() - w.__t0), texto: u.text, via: 'voz' })
      try {
        original(u)
      } catch {}
    }
  }
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      const el = c.target.nodeType === 1 ? c.target : c.target.parentElement
      const vivo = el?.closest?.('[aria-live]')
      if (vivo && vivo.textContent?.trim()) w.__dichos.push({ ms: Math.round(performance.now() - w.__t0), texto: vivo.textContent.trim(), via: 'aria-live' })
    }
  }).observe(document, { subtree: true, childList: true, characterData: true })
  // Perfil ya configurado con necesidad de visión (si la app lo lee de localStorage).
  try {
    localStorage.setItem('aquapath.perfil', JSON.stringify({ necesidades: ['vision'], voz: true, vibracion: true, contrasteAlto: false, textoGrande: false, reducirMovimiento: false, evitarSinConfirmar: false, configurado: true }))
  } catch {}
})
const t0 = Date.now()
await pagina.goto(`${BASE}#/balizas`, { waitUntil: 'networkidle' })
const empezar = pagina.getByRole('button', { name: /empezar/i }).first()
await empezar.click({ timeout: 15_000 })
const inicio = Date.now()
await pagina.waitForTimeout(SEGUNDOS * 1000)
const dichos = await pagina.evaluate(() => window.__dichos)
const texto = await pagina.evaluate(() => document.body.innerText)
await pagina.screenshot({ path: path.join(SALIDA, 'app-chrome.png'), fullPage: false })
await navegador.close()

const rendimiento = texto.match(/[^\n]*(imágenes? por segundo|ms por imagen|fps)[^\n]*/i)?.[0] ?? null
const numeros = [...new Set([...texto.matchAll(/[Bb]aliza (?:n[ºo.]* ?|número )?(\d{1,3})/g)].map((m) => Number(m[1])))]
const resultado = {
  fecha: new Date().toISOString(),
  base: BASE,
  video: path.basename(VIDEO),
  segundosEscaneando: SEGUNDOS,
  cargaHastaEmpezarMs: inicio - t0,
  primerAnuncioMs: dichos.find((d) => d.via === 'voz')?.ms ?? null,
  anuncios: dichos.filter((d, i, a) => a.findIndex((x) => x.texto === d.texto) === i).slice(0, 40),
  numerosEnPantalla: numeros,
  rendimientoQueEnsenaLaApp: rendimiento,
  erroresConsola: consola.filter((c) => /error/i.test(c)).slice(0, 20),
}
fs.writeFileSync(path.join(SALIDA, `app-chrome-${path.basename(VIDEO, '.y4m')}.json`), JSON.stringify(resultado, null, 2))
console.log(JSON.stringify(resultado, null, 2))
