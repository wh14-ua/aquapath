// Prueba funcional del panel de gestión AUTENTICADO en un móvil de 360 px: todas las acciones del personal, de verdad,
// contra el servidor, pero SOLO con datos de prueba marcados «[PRUEBA AUTOMÁTICA]» (los reales no se tocan).
// Al acabar, el obstáculo queda descartado, la obra finalizada y la baliza desactivada (y se pueden borrar).
// El código de gestión se lee de app/.env.local y nunca se imprime.
// Uso: BASE=http://localhost:4173/ node evaluacion/panel-movil-acciones.mjs → evaluacion/salidas/panel-movil-acciones/
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from './node_modules/playwright-core/index.mjs'

const BASE = (process.env.BASE ?? 'http://localhost:4173/').replace(/\/?$/, '/')
const ANCHO = Number(process.env.ANCHO ?? 360)
const SALIDA = process.env.SALIDA ?? path.join(import.meta.dirname, 'salidas', 'panel-movil-acciones')
const env = Object.fromEntries(
  fs.readFileSync(path.join(import.meta.dirname, '..', 'app', '.env.local'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
)
const { VITE_SUPABASE_URL: SUPA, VITE_SUPABASE_ANON_KEY: ANON, AQUAPATH_CODIGO_GESTION: CODIGO } = env
if (!CODIGO) throw new Error('Falta AQUAPATH_CODIGO_GESTION en app/.env.local')
fs.mkdirSync(SALIDA, { recursive: true })
const MARCA = '[PRUEBA AUTOMÁTICA]'
/** Identifica lo creado por esta ejecución: la prueba solo abre y cambia sus propios datos. */
const EJECUCION = `ejecución ${Date.now()}`
const cab = { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }
const rest = async (ruta) => (await fetch(`${SUPA}/rest/v1/${ruta}`, { headers: cab })).json()
const control = async (accion, datos) => {
  const r = await fetch(`${SUPA}/functions/v1/control`, { method: 'POST', headers: cab, body: JSON.stringify({ codigo: CODIGO, accion, autor: 'Prueba automática del panel móvil', ...datos }) })
  const j = await r.json()
  if (!r.ok) throw new Error(`${accion}: ${r.status} ${j.error}`)
  return j
}
const resultados = []
const comprobar = (que, ok, detalle = '') => {
  resultados.push({ que, ok, detalle })
  console.log(`${ok ? 'OK ' : 'FALLO'} ${que}${detalle ? ` (${detalle})` : ''}`)
}

// ---- Preparación: un obstáculo de prueba «por revisar» (creado por gestión y reabierto) ----
const { id: obstaculoId } = await control('crear_obstaculo', {
  obstaculo: { categoria: 'senalizacion_insuficiente', gravedad: 'aviso', posicion: [-0.4795, 38.3502], radioM: 3, descripcion: `${MARCA} obstáculo de la prueba del panel móvil, ${EJECUCION}` },
})
await control('reabrir', { id: obstaculoId, nota: MARCA })
const estadoObstaculo = async () => (await rest(`obstaculos_mapa?id=eq.${obstaculoId}&select=estado,recomendacion`))[0]
/** Espera (hasta 12 s) a que el servidor refleje el cambio: es la prueba de verdad, no el mensaje de la pantalla. */
const esperarEstado = async (fn) => {
  for (let i = 0; i < 24; i++) {
    if (fn(await estadoObstaculo())) return true
    await new Promise((ok) => setTimeout(ok, 500))
  }
  return false
}
comprobar('preparado obstáculo de prueba por revisar', (await estadoObstaculo())?.estado === 'detectado')

const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true })
const ctx = await navegador.newContext({ viewport: { width: ANCHO, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' })
const p = await ctx.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(e.message))
let n = 0
const foto = async (nombre) => {
  await p.waitForTimeout(400)
  const desborde = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth)
  await p.screenshot({ path: path.join(SALIDA, `${String(++n).padStart(2, '0')}-${nombre}.png`) })
  if (desborde > 0) comprobar(`sin desborde en «${nombre}»`, false, `${desborde}px`)
}
const vista = async (re) => p.locator('.vistas-panel button').filter({ hasText: re }).first().click()
const pestana = async (re) => {
  await vista(/^Lista/)
  await p.getByRole('tab', { name: re }).first().click()
}
const aviso = async (re) => {
  try {
    await p.locator('.panel-aviso').filter({ hasText: re }).first().waitFor({ timeout: 15_000 })
    return true
  } catch {
    return false
  }
}
/** Abre el obstáculo de ESTA ejecución (puede haber otros de prueba con la misma categoría). */
const abrirObstaculoDePrueba = async () => {
  const candidatos = p.locator('.panel-lista .lista-boton').filter({ hasText: /Falta señalización/ }).filter({ hasText: /gestión/ })
  await candidatos.first().waitFor({ timeout: 20_000 })
  const n = await candidatos.count()
  for (let i = 0; i < n; i++) {
    await candidatos.nth(i).click()
    try {
      await p.locator('.panel-detalle').getByText(EJECUCION).first().waitFor({ timeout: 4000 })
      return
    } catch {
      if (process.env.DEPURAR) console.log('detalle:', (await p.locator('.panel-detalle').innerText()).slice(0, 300).replace(/\n/g, ' | '), '| vista', await p.locator('.panel').getAttribute('data-vista'))
      await vista(/^Lista/)
    }
  }
  throw new Error('No aparece el obstáculo de prueba de esta ejecución')
}

try {
  await p.goto(`${BASE}#/control`, { waitUntil: 'networkidle' })
  await p.fill('input[autocomplete="one-time-code"]', CODIGO)
  await p.getByRole('button', { name: /^entrar$/i }).click()
  await p.locator('.vistas-panel').waitFor()
  await p.getByLabel(/Tu nombre/).fill('Prueba automática del panel móvil')
  await p.waitForTimeout(1500)
  await foto('panel')

  // ---- Obstáculos: revisar → confirmar → editar → resolver → reabrir → descartar ----
  await pestana(/por revisar/i)
  await abrirObstaculoDePrueba()
  await foto('obstaculo-por-revisar')
  await p.getByRole('button', { name: /^confirmar$/i }).click()
  comprobar('confirmar desde el móvil', await esperarEstado((o) => o.estado === 'confirmado'), (await aviso(/Confirmado/)) ? 'con aviso en pantalla' : 'sin aviso visible')
  await foto('obstaculo-confirmado')

  await pestana(/confirmados/i)
  await abrirObstaculoDePrueba()
  const nueva = `${MARCA} recomendación editada desde el móvil ${Date.now()}`
  await p.locator('.panel-detalle textarea').first().fill(nueva)
  await p.getByRole('button', { name: /guardar cambios/i }).click()
  comprobar('editar información desde el móvil', await esperarEstado((o) => o.recomendacion === nueva), (await aviso(/Cambios guardados/)) ? 'con aviso en pantalla' : 'sin aviso visible')
  await p.getByRole('button', { name: /resuelto en la calle/i }).click()
  comprobar('resolver desde el móvil', await esperarEstado((o) => o.estado === 'resuelto'), (await aviso(/resuelto/i)) ? 'con aviso en pantalla' : 'sin aviso visible')
  await foto('obstaculo-resuelto')

  await pestana(/resueltos/i)
  await abrirObstaculoDePrueba()
  await p.getByRole('button', { name: /^reabrir$/i }).click()
  comprobar('reabrir desde el móvil', await esperarEstado((o) => o.estado === 'detectado'), (await aviso(/Reabierto/)) ? 'con aviso en pantalla' : 'sin aviso visible')

  await pestana(/por revisar/i)
  await abrirObstaculoDePrueba()
  await p.getByRole('button', { name: /^descartar$/i }).click()
  comprobar('descartar desde el móvil', await esperarEstado((o) => o.estado === 'rechazado'), (await aviso(/Descartado/)) ? 'con aviso en pantalla' : 'sin aviso visible')
  await foto('obstaculo-descartado')

  // ---- Obras: registrar en el mapa → inspeccionar (itinerario) → finalizar ----
  await pestana(/^obras/i)
  await p.getByRole('button', { name: /registrar una obra/i }).click()
  await p.locator('.panel-mapa canvas').first().waitFor()
  const caja = await p.locator('.panel-mapa').boundingBox()
  for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.25], [0.75, 0.7], [0.25, 0.7]]) {
    await p.touchscreen.tap(caja.x + caja.width * fx, caja.y + caja.height * fy)
    await p.waitForTimeout(250)
  }
  await foto('obra-dibujada')
  const nombreObra = `${MARCA} Obra de la prueba del panel móvil`
  await p.getByLabel(/^Nombre/).fill(nombreObra)
  await p.getByLabel(/Qué se hace/).fill(`${MARCA} sin efecto en la calle`)
  await p.getByRole('button', { name: /guardar obra/i }).click()
  const creada = (await aviso(/Obra registrada/)) && (await rest(`obras_mapa?nombre=eq.${encodeURIComponent(nombreObra)}&select=id,estado`))
  const obraId = creada?.[0]?.id
  comprobar('registrar una obra dibujándola en el mapa desde el móvil', Boolean(obraId))
  if (obraId) {
    await pestana(/^obras/i)
    await p.locator('.panel-lista .lista-boton').filter({ hasText: MARCA }).first().click()
    await foto('obra-detalle')
    await p.getByRole('button', { name: /registrar itinerario comprobado/i }).click()
    const caja2 = await p.locator('.panel-mapa').boundingBox()
    for (const [fx, fy] of [[0.3, 0.5], [0.7, 0.5]]) {
      await p.touchscreen.tap(caja2.x + caja2.width * fx, caja2.y + caja2.height * fy)
      await p.waitForTimeout(250)
    }
    await foto('obra-itinerario')
    await p.getByRole('button', { name: /guardar inspección/i }).click()
    const ins = (await aviso(/Inspección registrada/)) && (await rest(`obras_mapa?id=eq.${obraId}&select=inspeccionada_en`))[0]?.inspeccionada_en
    comprobar('inspeccionar la obra (itinerario) desde el móvil', Boolean(ins))
    await p.getByRole('button', { name: /finalizar obra/i }).first().click()
    await foto('obra-dialogo-finalizar')
    await p.getByRole('button', { name: /sí, finalizar/i }).click()
    comprobar('finalizar la obra desde el móvil', (await aviso(/Obra finalizada/)) && (await rest(`obras_mapa?id=eq.${obraId}&select=estado`))[0]?.estado === 'finalizada')
  }

  // ---- Balizas: crear → editar mensaje → desactivar ----
  await pestana(/balizas/i)
  await p.getByRole('button', { name: /nueva baliza/i }).first().click()
  const tituloBaliza = `${MARCA} Baliza móvil`
  await p.getByLabel(/^Título/).fill(tituloBaliza)
  await p.getByLabel(/^Mensaje/).fill(`${MARCA} mensaje inicial`)
  await foto('baliza-nueva')
  await p.getByRole('button', { name: /^crear baliza$/i }).click()
  await p.waitForTimeout(2500)
  const bal = (await rest(`balizas_mapa?titulo=eq.${encodeURIComponent(tituloBaliza)}&select=id,numero,mensaje,activa`))[0]
  comprobar('crear una baliza desde el móvil', Boolean(bal), bal ? `número ${bal.numero}` : '')
  if (bal) {
    await p.getByLabel(/^Mensaje/).fill(`${MARCA} mensaje editado`)
    await p.getByRole('button', { name: /^guardar cambios$/i }).click()
    await p.waitForTimeout(2500)
    comprobar('editar el mensaje de la baliza sin reimprimir', (await rest(`balizas_mapa?id=eq.${bal.id}&select=mensaje`))[0]?.mensaje === `${MARCA} mensaje editado`)
    await p.getByRole('button', { name: /desactivar baliza/i }).click()
    await p.waitForTimeout(2500)
    await foto('baliza-desactivada')
    comprobar('desactivar la baliza', (await rest(`balizas_mapa?id=eq.${bal.id}&select=activa`))[0]?.activa === false)
  }
} catch (e) {
  comprobar('el recorrido terminó sin errores', false, e.message.split('\n')[0])
  await foto('error').catch(() => {})
}
await navegador.close()
// Lo creado por esta ejecución queda descartado (protocolo de datos de prueba), también si la prueba falló a medias.
await control('rechazar', { id: obstaculoId, nota: MARCA }).catch(() => {})
for (const o of await rest(`obras_mapa?nombre=eq.${encodeURIComponent(`${MARCA} Obra de la prueba del panel móvil`)}&estado=neq.finalizada&select=id`)) await control('finalizar_obra', { id: o.id, nota: MARCA }).catch(() => {})
for (const b of await rest(`balizas_mapa?titulo=eq.${encodeURIComponent(`${MARCA} Baliza móvil`)}&activa=eq.true&select=id`)) await control('desactivar_baliza', { id: b.id }).catch(() => {})
comprobar('sin errores de JavaScript en la página', !errores.length, errores.slice(0, 3).join(' | '))
fs.writeFileSync(path.join(SALIDA, 'resultados.json'), JSON.stringify({ fecha: new Date().toISOString(), ancho: ANCHO, obstaculoId, resultados }, null, 2))
const fallos = resultados.filter((r) => !r.ok).length
console.log(`\n${resultados.length - fallos}/${resultados.length} comprobaciones superadas`)
process.exit(fallos ? 1 : 0)
