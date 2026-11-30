// El panel de gestión dentro del APK real, en el emulador de Android: entra con el código (leído de app/.env.local,
// nunca impreso), recorre las vistas con distintos tamaños de pantalla y de letra del sistema (Ajustes → Tamaño de
// fuente) y guarda capturas reales de la pantalla del emulador (adb screencap). No cambia datos.
// Requisitos: emulador arrancado (adb devices) con el APK instalado (es.aquapath.app, compilación de depuración).
// Uso: PANTALLA=1080x2400 DENSIDAD=440 FUENTES=1,1.3,2 node evaluacion/panel-movil-android.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ADB = process.env.ADB ?? path.join(os.homedir(), 'Android/Sdk/platform-tools/adb')
const PANTALLA = process.env.PANTALLA ?? '1080x2400'
const DENSIDAD = process.env.DENSIDAD ?? '440'
const FUENTES = (process.env.FUENTES ?? '1,1.3,2').split(',').map(Number)
const SALIDA = process.env.SALIDA ?? path.join(import.meta.dirname, 'salidas', 'panel-movil-android')
const CODIGO = fs.readFileSync(path.join(import.meta.dirname, '..', 'app', '.env.local'), 'utf8').match(/^AQUAPATH_CODIGO_GESTION=(.*)$/m)?.[1]?.trim()
if (!CODIGO) throw new Error('Falta AQUAPATH_CODIGO_GESTION en app/.env.local')
fs.mkdirSync(SALIDA, { recursive: true })
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }).trim()
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))

const medir = () => {
  const W = document.documentElement.clientWidth
  const desborde = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - W
  const fuera = [...document.querySelectorAll('body *')].filter((el) => {
    if (el.closest('.maplibregl-canvas-container, .maplibregl-control-container, .solo-lector')) return false
    const r = el.getBoundingClientRect()
    return r.width && r.height && (r.right > W + 1 || r.left < -1)
  })
  const pequenos = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=tab], summary')].filter((el) => {
    if (el.closest('.maplibregl-ctrl, .maplibregl-canvas-container')) return false
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return false
    if (/^(checkbox|radio)$/.test(el.type) && (el.closest('label')?.getBoundingClientRect().height ?? 0) >= 44) return false
    const r = el.getBoundingClientRect()
    return r.width && r.height && (r.height < 44 || r.width < 44)
  })
  return { anchoCss: W, desborde, fuera: fuera.filter((el) => !fuera.includes(el.parentElement)).slice(0, 6).map((el) => `${el.tagName.toLowerCase()}.${el.className}`), pequenos: pequenos.length, escalaLetra: getComputedStyle(document.body).fontSize }
}

const informe = { pantalla: PANTALLA, densidad: DENSIDAD, android: adb('shell', 'getprop', 'ro.build.version.release'), capturas: [] }
adb('shell', 'wm', 'size', PANTALLA)
adb('shell', 'wm', 'density', DENSIDAD)
for (const escala of FUENTES) {
  adb('shell', 'settings', 'put', 'system', 'font_scale', String(escala))
  adb('shell', 'am', 'force-stop', 'es.aquapath.app')
  adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', 'aquapath://control', 'es.aquapath.app')
  await espera(4000)
  // DevTools del WebView de la app (solo en la compilación de depuración).
  const pid = adb('shell', 'pidof', 'es.aquapath.app')
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`)
  // Cliente mínimo del protocolo de DevTools (Playwright no admite el WebView de Android).
  const objetivo = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page')
  const ws = new WebSocket(objetivo.webSocketDebuggerUrl)
  const pendientes = new Map()
  let n = 0
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    pendientes.get(m.id)?.(m)
    pendientes.delete(m.id)
  }
  await new Promise((ok) => (ws.onopen = ok))
  const cdp = (method, params = {}) => new Promise((ok) => { const i = ++n; pendientes.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })) })
  const js = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value
  const pagina = {
    evaluate: (fn) => js(`(${fn.toString()})()`),
    pulsar: (selector, texto) => js(`(() => { const re = ${texto ? texto.toString() : 'null'}; const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.offsetParent !== null && (!re || re.test(e.textContent.trim()))); if (el) el.click(); return Boolean(el) })()`),
    hay: (selector) => js(`Boolean(document.querySelector(${JSON.stringify(selector)}))`),
  }
  await js(`location.hash.startsWith('#/control') || (location.hash = '#/control')`)
  await espera(1500)
  const captura = async (nombre) => {
    await espera(900)
    const m = await pagina.evaluate(medir)
    const archivo = `android-${PANTALLA}-letra${Math.round(escala * 100)}-${nombre}.png`
    fs.writeFileSync(path.join(SALIDA, archivo), execFileSync(ADB, ['exec-out', 'screencap', '-p']))
    informe.capturas.push({ escalaLetra: escala, pantalla: nombre, archivo, ...m })
    console.log(`letra ${escala * 100}% ${nombre}: ${m.anchoCss} px CSS, desborde ${m.desborde}px, fuera ${m.fuera.length}, pequeños ${m.pequenos}`)
  }
  if (await pagina.hay('input[autocomplete="one-time-code"]')) {
    await captura('acceso')
    // El código va del archivo al WebView del emulador sin pasar por la salida.
    await js(`(() => { const i = document.querySelector('input[autocomplete="one-time-code"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(CODIGO)}); i.dispatchEvent(new Event('input', { bubbles: true })) })()`)
    await espera(300)
    await pagina.pulsar('button', /^Entrar$/i)
  }
  for (let i = 0; i < 40 && !(await pagina.hay('.vistas-panel')); i++) await espera(500)
  await espera(2500)
  const vista = (re) => pagina.pulsar('.vistas-panel button', re)
  const pestana = async (re) => {
    await vista(/^Lista/)
    await espera(300)
    await pagina.pulsar('[role=tab]', re)
  }
  await pestana(/^Por revisar/i)
  await captura('lista-por-revisar')
  await pagina.pulsar('.panel-lista .lista-boton')
  await captura('detalle-obstaculo')
  await pestana(/^Obras/i)
  await captura('lista-obras')
  await pagina.pulsar('.panel-lista .lista-boton')
  await captura('detalle-obra')
  await vista(/^Mapa/)
  await captura('mapa')
  if (escala === 1) {
    await pestana(/^Balizas/i)
    await captura('lista-balizas')
    await pagina.pulsar('button', /^Nueva baliza$/i)
    await captura('nueva-baliza')
  }
  ws.close()
}
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0')
fs.writeFileSync(path.join(SALIDA, `informe-${PANTALLA}.json`), JSON.stringify(informe, null, 2))
const malas = informe.capturas.filter((c) => c.desborde > 0 || c.fuera.length)
console.log(`\n${informe.capturas.length} capturas reales del APK; con desbordamiento: ${malas.length}`)
process.exit(malas.length ? 1 : 0)
