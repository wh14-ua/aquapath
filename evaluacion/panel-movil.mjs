// Auditoría del panel de gestión AUTENTICADO en anchos de móvil (320, 360, 390, 430) y con texto ampliado.
// Entra con el código de gestión real (se lee de app/.env.local y nunca se imprime) y NO cambia datos: solo navega,
// abre formularios y los cancela. Mide desbordamiento horizontal, elementos que se salen o se cortan y objetivos
// táctiles pequeños, y guarda una captura de cada pantalla.
// Uso: BASE=http://localhost:4173/ node evaluacion/panel-movil.mjs   → evaluacion/salidas/panel-movil/
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from './node_modules/playwright-core/index.mjs'

const BASE = (process.env.BASE ?? 'http://localhost:4173/').replace(/\/?$/, '/')
const ANCHOS = (process.env.ANCHOS ?? '320,360,390,430').split(',').map(Number)
const ZOOMS = (process.env.ZOOMS ?? '1,1.3,2').split(',').map(Number)
const SALIDA = process.env.SALIDA ?? path.join(import.meta.dirname, 'salidas', 'panel-movil')
const env = fs.readFileSync(path.join(import.meta.dirname, '..', 'app', '.env.local'), 'utf8')
const CODIGO = env.match(/^AQUAPATH_CODIGO_GESTION=(.*)$/m)?.[1]?.trim()
if (!CODIGO) throw new Error('Falta AQUAPATH_CODIGO_GESTION en app/.env.local')
fs.mkdirSync(SALIDA, { recursive: true })

/** Se ejecuta en la página: qué se sale por los lados, qué texto se corta y qué controles son pequeños. */
function medir() {
  const W = document.documentElement.clientWidth
  const desborde = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - W
  const fuera = []
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.maplibregl-canvas-container, .maplibregl-control-container, dialog:not([open])')) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    if (r.right > W + 1 || r.left < -1) fuera.push(el)
  }
  // Solo los más externos: si el padre ya se sale, el hijo no aporta.
  const raiz = fuera.filter((el) => !fuera.includes(el.parentElement))
  const describir = (el) => ({
    el: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''}`,
    texto: (el.innerText ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 50),
    izquierda: Math.round(el.getBoundingClientRect().left),
    derecha: Math.round(el.getBoundingClientRect().right),
  })
  const cortados = []
  // (Los campos de texto desplazan su propio contenido al escribir; .solo-lector está recortado a propósito para lectores de pantalla.)
  for (const el of document.querySelectorAll('button, a, label, h1, h2, h3, p, span, strong, li, select, summary')) {
    if (el.closest('.maplibregl-map, .solo-lector')) continue
    const cs = getComputedStyle(el)
    if (el.scrollWidth > el.clientWidth + 2 && /hidden|clip|auto|scroll/.test(cs.overflowX) && el.clientWidth > 0) cortados.push(el)
  }
  const objetivos = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=tab], summary')].filter((el) => {
    if (el.closest('.maplibregl-ctrl, .maplibregl-canvas-container')) return false
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return false
    // Enlaces dentro de un párrafo: la norma permite objetivos en línea con el texto.
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return false
    // Casillas dentro de una etiqueta alta: se pulsa toda la etiqueta.
    if (/^(checkbox|radio)$/.test(el.type) && (el.closest('label')?.getBoundingClientRect().height ?? 0) >= 44) return false
    return r.height < 44 || r.width < 44
  })
  return {
    ancho: W,
    desborde,
    fuera: raiz.slice(0, 12).map(describir),
    cortados: cortados.slice(0, 8).map(describir),
    pequenos: objetivos.slice(0, 10).map((el) => ({ ...describir(el), alto: Math.round(el.getBoundingClientRect().height), anchoEl: Math.round(el.getBoundingClientRect().width) })),
    nPequenos: objetivos.length,
  }
}

const informe = []
const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true })
for (const ancho of ANCHOS) {
  const ctx = await navegador.newContext({
    viewport: { width: ancho, height: 760 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 15; 25113PN0EG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
    locale: 'es-ES',
  })
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  const zoom = async (z) => p.evaluate((z) => (document.documentElement.style.fontSize = `${z * 100}%`), z)
  // En el móvil el panel enseña una vista cada vez: «Lista», «Mapa» o «Detalle».
  const irA = async (re) => {
    const b = p.locator('.vistas-panel button').filter({ hasText: re }).first()
    if ((await b.count()) && (await b.isVisible())) await b.click()
  }
  const foto = async (nombre, z = 1) => {
    await p.waitForTimeout(350)
    const m = await p.evaluate(medir)
    const archivo = `${String(ancho)}-${nombre}${z !== 1 ? `-texto${Math.round(z * 100)}` : ''}.png`
    await p.screenshot({ path: path.join(SALIDA, archivo), fullPage: true })
    informe.push({ ancho, pantalla: nombre, zoomTexto: z, archivo, ...m })
    console.log(`${ancho}px ${nombre}${z !== 1 ? ` texto ${z * 100}%` : ''}: desborde ${m.desborde}px, fuera ${m.fuera.length}, cortados ${m.cortados.length}, pequeños ${m.nPequenos}`)
  }
  // ---- Acceso ----
  await p.goto(`${BASE}#/control`, { waitUntil: 'networkidle' })
  await foto('acceso')
  await p.fill('input[autocomplete="one-time-code"]', CODIGO)
  await p.getByRole('button', { name: /^entrar$/i }).click()
  await p.getByText(/AquaPath Control/).first().waitFor()
  await p.waitForTimeout(1500)
  // ---- Pantallas del panel ----
  const pantallas = [
    ['revisar', /por revisar/i],
    ['confirmados', /confirmados/i],
    ['obras', /^obras/i],
    ['resueltos', /resueltos/i],
    ['balizas', /balizas/i],
  ]
  for (const z of ZOOMS) {
    await zoom(z)
    for (const [nombre, re] of pantallas) {
      if (z !== 1 && !['revisar', 'obras'].includes(nombre)) continue
      await irA(/^Lista/)
      const tab = p.getByRole('tab', { name: re }).first()
      if (await tab.count()) await tab.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
      await foto(`pestana-${nombre}`, z)
    }
    // Detalle de la primera obra.
    await irA(/^Lista/)
    const tabObras = p.getByRole('tab', { name: /^obras/i }).first()
    if (await tabObras.count()) await tabObras.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
    const obra = p.locator('.panel-lista .lista-boton').first()
    if (await obra.count()) {
      await obra.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
      await foto('detalle-obra', z)
      // Diálogo de finalizar (se cancela: no cambia nada).
      const fin = p.getByRole('button', { name: /finalizar/i }).first()
      if (z === 1 && (await fin.count())) {
        await fin.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
        await foto('dialogo-finalizar', z)
        const cancelar = p.getByRole('button', { name: /^cancelar$/i }).first()
        if (await cancelar.count()) await cancelar.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
      }
    }
    if (z === 1) {
      // El mapa a pantalla completa en el móvil.
      await irA(/^Mapa/)
      await foto('mapa', z)
      // Formulario de registrar obra (se cancela).
      await irA(/^Lista/)
      const tabO = p.getByRole('tab', { name: /^obras/i }).first()
      if (await tabO.count()) await tabO.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
      const registrar = p.getByRole('button', { name: /registrar una obra/i }).first()
      if (await registrar.count()) {
        await registrar.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
        await foto('registrar-obra', z)
        const cancelar = p.getByRole('button', { name: /cancelar/i }).first()
        if (await cancelar.count()) await cancelar.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
      }
      // Nueva baliza (se cancela) y detalle de una baliza.
      await irA(/^Lista/)
      const tabB = p.getByRole('tab', { name: /balizas/i }).first()
      if (await tabB.count()) {
        await tabB.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
        const nueva = p.getByRole('button', { name: /nueva baliza/i }).first()
        if (await nueva.count()) {
          await nueva.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
          await foto('nueva-baliza', z)
          const cancelar = p.getByRole('button', { name: /cancelar/i }).first()
          if (await cancelar.count()) await cancelar.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
        }
        await irA(/^Lista/)
        const b = p.locator('.panel-lista .lista-boton').first()
        if (await b.count()) {
          await b.click({ force: true, timeout: 5000 }).catch((e) => informe.push({ ancho, error: e.message.split('\n')[0] }))
          await foto('detalle-baliza', z)
        }
      }
    }
  }
  if (errores.length) informe.push({ ancho, erroresJs: errores.slice(0, 5) })
  await ctx.close()
}
await navegador.close()
fs.writeFileSync(path.join(SALIDA, 'informe.json'), JSON.stringify(informe, null, 2))
const peor = informe.filter((x) => x.desborde > 0 || x.fuera?.length || x.cortados?.length)
console.log(`\n${informe.length} pantallas; con problemas de anchura: ${peor.length}; objetivos pequeños (total): ${informe.reduce((s, x) => s + (x.nPequenos ?? 0), 0)}`)
process.exit(peor.length ? 1 : 0)
