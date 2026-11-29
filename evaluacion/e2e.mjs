// Evaluación de extremo a extremo de AquaPath 2 en un Chrome real contra el backend desplegado.
// Uso: cd evaluacion && npm run e2e   (BASE=https://… para otra dirección; E2E_SECCIONES=movil,ia,… para un subconjunto)
// Salida: evaluacion/salidas/<AAAA-MM-DD_HHMM>/ con capturas PNG, metricas.json, axe.json y resumen.md.
// Código de salida: 0 todo lo crítico bien · 1 algún fallo crítico · 3 evaluación incompleta (secciones sin ejecutar).
// Higiene de datos: todo obstáculo creado lleva «[PRUEBA AUTOMÁTICA]» y se descarta (accion 'rechazar') al terminar.
// El código de gestión se lee de app/.env.local solo para entrar al panel y limpiar: nunca se imprime ni se guarda.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..')
const APP = join(RAIZ, 'app')
const BASE = process.env.BASE || 'http://localhost:4173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const TODAS = ['movil', 'ia', 'aviso', 'panel', 'adversario', 'codigo']
const SECCIONES = (process.env.E2E_SECCIONES || TODAS.join(',')).split(',').map((s) => s.trim()).filter(Boolean)
const ETIQUETA = '[PRUEBA AUTOMÁTICA]'
const FOTO = join(AQUI, 'ia', 'fotos', 'valla-puente-marburg.jpg')
const POS = { latitude: 38.34105, longitude: -0.49395, accuracy: 8 }
const DESTINO = { escrito: 'Mercado Central', resultado: /Mercat Central/ }
const MOVIL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' }
const ESCRITORIO = { viewport: { width: 1440, height: 900 }, locale: 'es-ES' }
const PERFIL_SILLA = { necesidades: ['silla_ruedas'], voz: false, vibracion: true, contrasteAlto: false, textoGrande: false, reducirMovimiento: false, evitarSinConfirmar: false, configurado: true }

const dos = (n) => String(n).padStart(2, '0')
const ahora = new Date()
const SELLO = `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}_${dos(ahora.getHours())}${dos(ahora.getMinutes())}`
const SALIDA = process.env.SALIDA || join(AQUI, 'salidas', SELLO)
mkdirSync(SALIDA, { recursive: true })

// ---------- entorno (sin imprimir secretos) ----------
function leerEntorno() {
  const archivo = join(APP, '.env.local')
  const env = { ...process.env }
  if (existsSync(archivo))
    for (const linea of readFileSync(archivo, 'utf8').split('\n')) {
      const i = linea.indexOf('=')
      if (i > 0 && !linea.trim().startsWith('#')) env[linea.slice(0, i).trim()] ??= linea.slice(i + 1).trim()
    }
  return env
}
const ENV = leerEntorno()
const SUPA = ENV.VITE_SUPABASE_URL
const ANON = ENV.VITE_SUPABASE_ANON_KEY
const CODIGO = ENV.AQUAPATH_CODIGO_GESTION || ''
const oculta = (x) => {
  let t = String(x ?? '')
  for (const s of [CODIGO, ANON].filter((v) => v && v.length > 5)) t = t.split(s).join('«oculto»')
  return t
}

// ---------- registro de comprobaciones ----------
const comprobaciones = []
const metricas = {
  base: BASE,
  fecha: ahora.toISOString(),
  secciones: SECCIONES,
  tiempos_ms: {},
  interacciones_hasta_ruta: null,
  ruta: {},
  ia: {},
  red: { teselas_ok: 0, teselas_fallo: 0, valhalla: 0, photon: 0, supabase: 0, fallidas: [] },
  consola: { errores_flujo_principal: [], excepciones_flujo_principal: [], errores_adversario: [], excepciones_adversario: [] },
  objetivos_tactiles: {},
  compilacion: null,
  apk: null,
  datos_prueba: { creados: [], descartados: 0, restantes: null },
}
const axe = {}
const capturas = []

async function comprobar(seccion, nombre, critica, fn) {
  const t0 = Date.now()
  try {
    const detalle = await fn()
    comprobaciones.push({ seccion, nombre, critica, estado: 'ok', detalle: oculta(detalle ?? '').slice(0, 400), ms: Date.now() - t0 })
    console.log(`  ✔ ${nombre}`)
    return true
  } catch (e) {
    const detalle = oculta(e?.message ?? e).split('\n')[0].slice(0, 400)
    comprobaciones.push({ seccion, nombre, critica, estado: 'fallo', detalle, ms: Date.now() - t0 })
    console.log(`  ✘ ${nombre}${critica ? ' (CRÍTICA)' : ''}: ${detalle}`)
    return false
  }
}
const exigir = (cond, mensaje) => {
  if (!cond) throw new Error(mensaje)
}

// ---------- utilidades geográficas (copia de la lógica de app/src/lib/rutas.ts) ----------
function decodificar(texto, precision = 6) {
  const factor = 10 ** precision
  const puntos = []
  let i = 0
  let lat = 0
  let lon = 0
  while (i < texto.length) {
    for (const eje of [0, 1]) {
      let resultado = 0
      let desplazamiento = 0
      let byte
      do {
        byte = texto.charCodeAt(i++) - 63
        resultado |= (byte & 0x1f) << desplazamiento
        desplazamiento += 5
      } while (byte >= 0x20)
      const delta = resultado & 1 ? ~(resultado >> 1) : resultado >> 1
      if (eje === 0) lat += delta
      else lon += delta
    }
    puntos.push([lon / factor, lat / factor])
  }
  return puntos
}
const aMetros = ([lon, lat], lat0) => [lon * 111_320 * Math.cos((lat0 * Math.PI) / 180), lat * 110_540]
function distanciaALinea(p, linea) {
  const P = aMetros(p, p[1])
  let min = Infinity
  for (let i = 0; i < linea.length - 1; i++) {
    const A = aMetros(linea[i], p[1])
    const B = aMetros(linea[i + 1], p[1])
    const dx = B[0] - A[0]
    const dy = B[1] - A[1]
    const l = dx * dx + dy * dy
    const t = l ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / l)) : 0
    min = Math.min(min, Math.hypot(P[0] - (A[0] + t * dx), P[1] - (A[1] + t * dy)))
  }
  return min
}
function dentro([x, y], anillo) {
  let si = false
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i]
    const [xj, yj] = anillo[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) si = !si
  }
  return si
}
function puntoMedio(linea) {
  const tramos = linea.slice(1).map((b, i) => Math.hypot(...aMetros(b, b[1]).map((v, k) => v - aMetros(linea[i], b[1])[k])))
  const total = tramos.reduce((a, b) => a + b, 0)
  let acumulado = 0
  for (let i = 0; i < tramos.length; i++) {
    acumulado += tramos[i]
    if (acumulado >= total / 2) return linea[i + 1]
  }
  return linea[Math.floor(linea.length / 2)]
}

// ---------- backend ----------
const cabeceras = () => ({ apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' })
async function rest(ruta) {
  const r = await fetch(`${SUPA}/rest/v1/${ruta}`, { headers: cabeceras() })
  if (!r.ok) throw new Error(`REST ${ruta.split('?')[0]}: ${r.status}`)
  return r.json()
}
async function funcion(nombre, cuerpo) {
  const r = await fetch(`${SUPA}/functions/v1/${nombre}`, { method: 'POST', headers: cabeceras(), body: JSON.stringify(cuerpo) })
  const datos = await r.json().catch(() => ({}))
  return { status: r.status, datos }
}
const control = (accion, datos = {}) => funcion('control', { codigo: CODIGO, accion, autor: 'evaluación automática', ...datos })

/**
 * Descarta los obstáculos de prueba de ESTA ejecución y los abandonados hace más de 30 min por ejecuciones interrumpidas.
 * No toca los de prueba recientes de otras ejecuciones (otro agente puede estar usándolos). Devuelve cuántos de esta quedan.
 */
const MARCA_EJECUCION = `e2e ${SELLO}`
async function limpiarDatosDePrueba() {
  if (!CODIGO) return null
  const filtro = `obstaculos_mapa?select=id,descripcion,creado&descripcion=ilike.${encodeURIComponent('*PRUEBA AUTOM*')}&estado=in.(detectado,confirmado)`
  const mios = new Set(metricas.datos_prueba.creados.map((c) => c.id))
  const esMio = (o) => mios.has(o.id) || o.descripcion.includes(MARCA_EJECUCION)
  for (const o of await rest(filtro)) {
    if (!esMio(o) && Date.now() - Date.parse(o.creado) < 30 * 60_000) continue
    const r = await control('rechazar', { id: o.id, nota: 'limpieza de la evaluación automática' })
    if (r.status === 200 && esMio(o)) metricas.datos_prueba.descartados++
  }
  const despues = await rest(filtro)
  metricas.datos_prueba.otros_de_prueba_visibles = despues.filter((o) => !esMio(o)).length
  return despues.filter(esMio).length
}

// ---------- navegador ----------
let navegador
const contextos = []
async function nuevoContexto(opciones, { perfil = PERFIL_SILLA, adversario = false, etiqueta = 'contexto' } = {}) {
  const ctx = await navegador.newContext(opciones)
  contextos.push(ctx)
  if (perfil) await ctx.addInitScript((p) => localStorage.setItem('aquapath.perfil', JSON.stringify(p)), perfil)
  const pagina = await ctx.newPage()
  const errores = adversario ? metricas.consola.errores_adversario : metricas.consola.errores_flujo_principal
  const excepciones = adversario ? metricas.consola.excepciones_adversario : metricas.consola.excepciones_flujo_principal
  pagina.on('console', (m) => m.type() === 'error' && errores.push(`[${etiqueta}] ${oculta(m.text()).slice(0, 220)}`))
  pagina.on('pageerror', (e) => excepciones.push(`[${etiqueta}] ${oculta(e.message).slice(0, 220)}`))
  pagina.on('dialog', (d) => {
    excepciones.push(`[${etiqueta}] diálogo inesperado: ${d.type()} ${d.message().slice(0, 80)}`)
    void d.dismiss()
  })
  pagina.on('response', (r) => {
    const u = r.url()
    if (/tiles\.openfreemap\.org|tile\.openstreetmap|\/tiles?\//.test(u) && /\.(pbf|mvt|png|jpg|webp)(\?|$)/.test(u)) r.ok() ? metricas.red.teselas_ok++ : metricas.red.teselas_fallo++
    else if (u.includes('/route?json=')) metricas.red.valhalla++
    else if (u.includes('/api/?q=') || u.includes('/api?q=')) metricas.red.photon++
    else if (SUPA && u.startsWith(SUPA)) metricas.red.supabase++
    if (!adversario && r.status() >= 400 && !u.includes('/functions/v1/control')) metricas.red.fallidas.push(`${r.status()} ${oculta(u).slice(0, 140)}`)
  })
  return { ctx, pagina }
}

/** Espera a que el mapa deje de recibir teselas (máx. 8 s) para que la captura muestre lo que vería la persona. */
async function esperarMapaQuieto(pagina) {
  if (!(await pagina.locator('.maplibregl-canvas').count())) return
  let ultimo = -1
  for (let i = 0; i < 16; i++) {
    const n = metricas.red.teselas_ok + metricas.red.teselas_fallo
    if (n === ultimo) break
    ultimo = n
    await pagina.waitForTimeout(500)
  }
  await pagina.waitForTimeout(700)
}

// Chrome sin pantalla (WebGL por software) a veces pinta en blanco el mapa en una captura de toda la pantalla del móvil,
// aunque el mapa está bien: se captura en dos franjas y se unen con ImageMagick. Sin ImageMagick, captura simple (avisada).
const HAY_CONVERT = spawnSync('convert', ['-version']).status === 0
async function captura(pagina, nombre) {
  await esperarMapaQuieto(pagina)
  const archivo = `${nombre}.png`
  const destino = join(SALIDA, archivo)
  const { width, height } = pagina.viewportSize()
  if (HAY_CONVERT && (await pagina.locator('.maplibregl-canvas').count())) {
    const mitad = Math.ceil(height / 2)
    const partes = [0, mitad].map((y, i) => ({ y, ruta: join(SALIDA, `.${nombre}-${i}.png`) }))
    for (const { y, ruta } of partes) await pagina.screenshot({ path: ruta, clip: { x: 0, y, width, height: Math.min(mitad, height - y) } })
    execFileSync('convert', [...partes.map((x) => x.ruta), '-append', destino])
    partes.forEach((x) => unlinkSync(x.ruta))
  } else await pagina.screenshot({ path: destino })
  capturas.push(archivo)
  return archivo
}

const FUENTE_AXE = readFileSync(join(AQUI, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
async function auditarAxe(pagina, pantalla) {
  await pagina.addScriptTag({ content: FUENTE_AXE })
  const r = await pagina.evaluate(() =>
    window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }),
  )
  axe[pantalla] = r.violations.map((v) => ({
    id: v.id,
    impacto: v.impact,
    ayuda: v.help,
    url: v.helpUrl,
    nodos: v.nodes.length,
    ejemplos: v.nodes.slice(0, 4).map((n) => ({ selector: n.target.join(' '), html: n.html.slice(0, 160) })),
  }))
}

/** Mide los objetivos táctiles visibles (WCAG 2.2: 24 px mínimo; criterio AquaPath: 48 px). */
async function objetivosTactiles(pagina, pantalla) {
  const lista = await pagina.evaluate(() => {
    const out = []
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]'
    for (const el of document.querySelectorAll(sel)) {
      const objetivo = el.matches('input[type=checkbox], input[type=radio]') && el.closest('label') ? el.closest('label') : el
      const r = objetivo.getBoundingClientRect()
      const st = getComputedStyle(el)
      if (!r.width || !r.height || st.visibility === 'hidden' || st.display === 'none' || el.closest('[aria-hidden=true]')) continue
      const texto = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.title || el.tagName).replace(/\s+/g, ' ').trim()
      out.push({ texto: texto.slice(0, 50), ancho: Math.round(r.width), alto: Math.round(r.height) })
    }
    return out
  })
  const pequenos = lista.filter((x) => Math.min(x.ancho, x.alto) < 48)
  metricas.objetivos_tactiles[pantalla] = {
    total: lista.length,
    menores_48: pequenos,
    menores_24: lista.filter((x) => Math.min(x.ancho, x.alto) < 24),
  }
}

const esperarTexto = (pagina, re, timeout = 15_000) => pagina.getByText(re).first().waitFor({ state: 'visible', timeout })

// ---------- arranque del servidor local si hace falta ----------
let servidorPropio = null
async function asegurarServidor() {
  const responde = async () => {
    try {
      return (await fetch(BASE, { signal: AbortSignal.timeout(3000) })).ok
    } catch {
      return false
    }
  }
  if (await responde()) return
  const local = /^http:\/\/(localhost|127\.0\.0\.1):4173\/?$/.test(BASE)
  if (!local || !existsSync(join(APP, 'dist', 'index.html'))) throw new Error(`${BASE} no responde. Arranca la web: cd app && npx vite build && npx vite preview --port 4173 --strictPort`)
  console.log('· Arrancando vite preview en el puerto 4173…')
  servidorPropio = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: APP, stdio: 'ignore', detached: true })
  for (let i = 0; i < 40 && !(await responde()); i++) await new Promise((r) => setTimeout(r, 500))
  if (!(await responde())) throw new Error('No se pudo arrancar vite preview')
}

// ======================= SECCIONES =======================

/** Ciudadana en el móvil: perfil, mapa, búsqueda, ruta con su evidencia, obstáculo en la ruta y navegación. */
async function seccionMovil() {
  const S = 'movil'
  console.log('\n[movil] Persona en silla de ruedas en el móvil')
  const { ctx, pagina: p } = await nuevoContexto({ ...MOVIL, geolocation: POS, permissions: ['geolocation'] }, { perfil: null, etiqueta: 'móvil' })
  const valhalla = []
  p.on('response', async (r) => {
    if (!r.url().includes('/route?json=')) return
    try {
      const cuerpo = JSON.parse(new URL(r.url()).searchParams.get('json'))
      const j = await r.json()
      valhalla.push({ status: r.status(), cuerpo, geometria: (j.trip?.legs ?? []).flatMap((l) => decodificar(l.shape)) })
    } catch {
      valhalla.push({ status: r.status(), cuerpo: null, geometria: [] })
    }
  })

  let t0 = Date.now()
  if (!(await comprobar(S, 'La app carga y pregunta qué necesita la persona', true, async () => {
    await p.goto(BASE, { waitUntil: 'load' })
    await p.getByRole('button', { name: /Voy en silla de ruedas/ }).waitFor({ timeout: 20_000 })
    metricas.tiempos_ms.carga_hasta_perfil = Date.now() - t0
    const nav = await p.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0]
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]
      const bytes = performance.getEntriesByType('resource').reduce((s, x) => s + (x.transferSize || 0), n?.transferSize || 0)
      return { dom_listo: Math.round(n?.domContentLoadedEventEnd ?? 0), carga: Math.round(n?.loadEventEnd ?? 0), primer_pintado: Math.round(fcp?.startTime ?? 0), bytes_transferidos: bytes }
    })
    Object.assign(metricas.tiempos_ms, { dom_listo: nav.dom_listo, evento_load: nav.carga, primer_pintado_con_contenido: nav.primer_pintado })
    metricas.red.bytes_transferidos_carga = nav.bytes_transferidos
    return `${metricas.tiempos_ms.carga_hasta_perfil} ms hasta la pantalla de necesidades`
  }))) return
  await captura(p, '01-perfil')
  await auditarAxe(p, '01-perfil')
  await objetivosTactiles(p, '01-perfil')

  await comprobar(S, 'Perfil multidiscapacidad (movilidad, visión, audición, cognitiva…)', true, async () => {
    const textos = await p.locator('.necesidades button').allInnerTexts()
    const claves = [/silla de ruedas/i, /escaleras/i, /Veo poco/i, /Oigo poco/i, /sencillas/i, /ruido/i]
    const faltan = claves.filter((re) => !textos.some((t) => re.test(t)))
    exigir(textos.length >= 6 && !faltan.length, `necesidades: ${textos.length}, faltan ${faltan.join(', ')}`)
    return `${textos.length} necesidades combinables`
  })

  if (!(await comprobar(S, 'Guardar el perfil y llegar al mapa', true, async () => {
    await p.getByRole('button', { name: /Voy en silla de ruedas/ }).click()
    await p.getByRole('button', { name: 'Guardar y empezar' }).click()
    await p.getByRole('button', { name: /Llévame a un sitio/ }).waitFor({ timeout: 10_000 })
  }))) return

  await comprobar(S, 'Mapa real: teselas de OpenFreeMap/OpenStreetMap cargadas', true, async () => {
    for (let i = 0; i < 40 && metricas.red.teselas_ok < 4; i++) await p.waitForTimeout(500)
    exigir(await p.locator('.maplibregl-canvas').count(), 'no hay lienzo de MapLibre')
    exigir(metricas.red.teselas_ok >= 4, `solo ${metricas.red.teselas_ok} teselas`)
    return `${metricas.red.teselas_ok} teselas recibidas`
  })
  await comprobar(S, 'GPS real: la app usa la geolocalización del aparato', true, async () => {
    await p.getByRole('button', { name: 'Centrar en mi ubicación' }).waitFor({ timeout: 10_000 })
    const aviso = await p.locator('.aviso-flotante').allInnerTexts()
    exigir(!aviso.some((t) => /Sin permiso|no disponible/i.test(t)), `aviso: ${aviso.join(' | ')}`)
    return 'posición recibida (botón «Centrar en mi ubicación» visible)'
  })
  await p.waitForTimeout(1500)
  await captura(p, '02-inicio')
  await auditarAxe(p, '02-inicio')
  await objetivosTactiles(p, '02-inicio')

  let interacciones = 0
  const buscarYElegir = async () => {
    await p.getByRole('searchbox', { name: '¿A dónde vas?' }).click()
    interacciones++
    t0 = Date.now()
    await p.getByRole('searchbox', { name: '¿A dónde vas?' }).fill(DESTINO.escrito)
    interacciones++
    await p.getByRole('button', { name: DESTINO.resultado }).first().waitFor({ timeout: 20_000 })
    const busqueda = Date.now() - t0
    const antes = valhalla.length
    t0 = Date.now()
    await p.getByRole('button', { name: DESTINO.resultado }).first().click()
    interacciones++
    await p.getByRole('button', { name: 'Empezar' }).waitFor({ timeout: 30_000 })
    for (let i = 0; i < 20 && valhalla.length === antes; i++) await p.waitForTimeout(100)
    return { busqueda, ruta: Date.now() - t0, respuesta: valhalla[valhalla.length - 1] }
  }

  let primera
  if (!(await comprobar(S, 'Búsqueda real de destinos (Photon) y ruta real (Valhalla) para silla de ruedas', true, async () => {
    primera = await buscarYElegir()
    metricas.tiempos_ms.busqueda = primera.busqueda
    metricas.tiempos_ms.ruta = primera.ruta
    metricas.interacciones_hasta_ruta = interacciones
    exigir(primera.respuesta?.status === 200, `Valhalla respondió ${primera.respuesta?.status}`)
    const tipo = primera.respuesta.cuerpo?.costing_options?.pedestrian?.type
    exigir(tipo === 'wheelchair', `coste peatonal «${tipo}» en vez de wheelchair`)
    exigir(primera.respuesta.geometria.length > 10, 'ruta sin geometría')
    metricas.ruta = {
      tiempo: await p.locator('.resumen-ruta .tiempo').first().innerText(),
      distancia: await p.locator('.resumen-ruta .dist').first().innerText(),
      alternativas: await p.locator('.resumen-ruta').count(),
      vertices: primera.respuesta.geometria.length,
      coste: tipo,
    }
    return `${metricas.ruta.tiempo}, ${metricas.ruta.distancia}; ${interacciones} interacciones; búsqueda ${primera.busqueda} ms, ruta ${primera.ruta} ms`
  }))) return
  await p.waitForTimeout(1200)
  await captura(p, '03-ruta')
  await auditarAxe(p, '03-ruta')
  await objetivosTactiles(p, '03-ruta')

  const obras = await rest('obras_mapa?select=id,nombre,estado,zona,inspeccionada_en').catch(() => [])
  await comprobar(S, 'Seguridad: la ruta no atraviesa ninguna obra activa', true, async () => {
    const activas = obras.filter((o) => o.estado === 'activa' && o.zona?.type === 'Polygon')
    const dentroDe = activas.filter((o) => primera.respuesta.geometria.some((pt) => dentro(pt, o.zona.coordinates[0])))
    exigir(!dentroDe.length, `pasa por dentro de: ${dentroDe.map((o) => o.nombre).join(', ')}`)
    return `${activas.length} obras activas comprobadas`
  })
  await comprobar(S, 'Seguridad: no se presenta como «comprobada en persona» sin inspección reciente', true, async () => {
    const etiqueta = (await p.locator('.evidencia').first().getAttribute('aria-label')) ?? ''
    const pct = Number(etiqueta.match(/Comprobado en persona: (\d+)/)?.[1] ?? NaN)
    const recientes = obras.filter((o) => o.inspeccionada_en && Date.now() - Date.parse(o.inspeccionada_en) < 48 * 3600_000)
    exigir(Number.isFinite(pct), `barra de evidencia sin porcentaje: «${etiqueta}»`)
    if (!recientes.length) exigir(pct === 0, `dice ${pct} % comprobado sin ninguna inspección en 48 h`)
    exigir(await p.getByText(/puede tener cambios/).count(), 'falta la advertencia sobre los datos de OpenStreetMap')
    metricas.ruta.evidencia = etiqueta
    return etiqueta
  })
  await comprobar(S, 'Instrucciones en español sin restos en inglés', false, async () => {
    await p.getByText(/Ver todos los pasos/).click()
    const pasos = await p.locator('details ol li').allInnerTexts()
    const ingles = pasos.filter((x) => /\b(walk|turn|left|right|continue|the|onto|toward)\b/i.test(x))
    exigir(pasos.length > 1, 'sin pasos')
    exigir(!ingles.length, `en inglés: ${ingles.slice(0, 2).join(' | ')}`)
    metricas.ruta.pasos = pasos.length
    return `${pasos.length} pasos; primero: «${pasos[0]}»`
  })

  // Obstáculo confirmado justo en mitad de la ruta: la nueva ruta debe esquivarlo (propiedad central del producto).
  if (CODIGO) {
    const medio = puntoMedio(primera.respuesta.geometria)
    let idObstaculo = null
    await comprobar(S, 'Seguridad: un obstáculo confirmado que bloquea la ruta hace que la ruta lo esquive', true, async () => {
      const r = await control('crear_obstaculo', {
        obstaculo: { categoria: 'zanja', gravedad: 'bloquea', posicion: medio, radioM: 6, necesidades: [], descripcion: `${ETIQUETA} e2e ${SELLO}: zanja simulada en mitad de la ruta` },
      })
      exigir(r.status === 200 && r.datos.id, `crear_obstaculo respondió ${r.status} ${r.datos.error ?? ''}`)
      idObstaculo = r.datos.id
      metricas.datos_prueba.creados.push({ id: idObstaculo, via: 'control.crear_obstaculo' })
      const t = Date.now()
      const llego = await esperarTexto(p, /información nueva de obstáculos/, 15_000).then(() => true, () => false)
      metricas.tiempos_ms.tiempo_real_obstaculo_al_movil = llego ? Date.now() - t : null
      if (!llego) {
        // Sin tiempo real, se recarga para comprobar al menos el cálculo de la ruta con datos frescos.
        await p.reload({ waitUntil: 'load' })
        await p.getByRole('button', { name: /Llévame a un sitio/ }).waitFor()
      } else {
        await p.getByRole('button', { name: 'Cerrar ruta' }).click()
      }
      await p.waitForTimeout(800)
      const segunda = await buscarYElegir()
      exigir(segunda.respuesta?.status === 200, `Valhalla respondió ${segunda.respuesta?.status}`)
      const excluidas = segunda.respuesta.cuerpo?.exclude_polygons?.length ?? 0
      const d = distanciaALinea(medio, segunda.respuesta.geometria)
      metricas.ruta.distancia_al_obstaculo_m = Math.round(d)
      exigir(d >= 6, `la nueva ruta pasa a ${d.toFixed(1)} m del obstáculo (radio 6 m)`)
      const transparencia = await p.getByText(/Evitamos: zanja/).count()
      return `nueva ruta a ${Math.round(d)} m del obstáculo; ${excluidas} zonas excluidas; ${transparencia ? 'lo dice («Evitamos: zanja»)' : 'NO lo dice en la tarjeta'}; tiempo real ${llego ? 'sí' : 'NO (hizo falta recargar)'}`
    })
    await comprobar(S, 'Tiempo real: el móvil recibe el obstáculo confirmado sin recargar', false, async () => {
      exigir(metricas.tiempos_ms.tiempo_real_obstaculo_al_movil != null, 'no llegó el aviso de cambio en 15 s')
      return `${metricas.tiempos_ms.tiempo_real_obstaculo_al_movil} ms`
    })
    await captura(p, '04-ruta-esquiva-obstaculo')
    if (idObstaculo) await control('rechazar', { id: idObstaculo, nota: 'fin de la prueba automática' }).then((r) => r.status === 200 && metricas.datos_prueba.descartados++)
  }

  const hayRuta = await p.getByRole('button', { name: 'Empezar' }).count()
  if (hayRuta)
    await comprobar(S, 'Navegación paso a paso con instrucción visible y anunciada', true, async () => {
      await p.getByRole('button', { name: 'Empezar' }).click()
      const ins = p.locator('.instruccion[role=status]')
      await ins.waitFor({ timeout: 8000 })
      const texto = (await ins.innerText()).replace(/\s+/g, ' ').trim()
      exigir(texto.length > 5, 'instrucción vacía')
      metricas.ruta.primera_instruccion = texto
      await p.waitForTimeout(800)
      await captura(p, '05-navegando')
      await auditarAxe(p, '05-navegando')
      await objetivosTactiles(p, '05-navegando')
      await p.getByRole('button', { name: 'Terminar' }).click()
      return texto
    })
  await ctx.close()
}

/** «¿Puedo pasar por aquí?» con una foto real de una obra vallada (Marburg, CC BY-SA 4.0). */
async function seccionIA() {
  const S = 'ia'
  console.log('\n[ia] ¿Puedo pasar por aquí? con una foto real')
  const { ctx, pagina: p } = await nuevoContexto({ ...MOVIL, geolocation: POS, permissions: ['geolocation'] }, { etiqueta: 'móvil-ia' })
  await p.goto(BASE, { waitUntil: 'load' })
  await p.getByRole('button', { name: /Puedo pasar por aquí/ }).click()
  await captura(p, '06-pasar-antes')
  let respuesta = null
  let intentos = 0
  await comprobar(S, 'IA real: la función «ia» analiza la foto con un modelo de visión', true, async () => {
    let r
    let t0
    // Como haría una persona: si la IA está saturada, cierra, espera y lo intenta una vez más.
    for (intentos = 1; intentos <= 2; intentos++) {
      const espera = p.waitForResponse((x) => x.url().includes('/functions/v1/ia') && x.request().method() === 'POST', { timeout: 90_000 })
      t0 = Date.now()
      await p.locator('input[type=file]').setInputFiles(FOTO)
      r = await espera
      respuesta = await r.json().catch(() => null)
      metricas.ia[`intento_${intentos}`] = `${r.status()} ${respuesta?.error ?? ''}`.trim()
      if (r.status() === 200 || intentos === 2 || ![429, 502, 503].includes(r.status())) break
      await captura(p, '06-pasar-error-ia')
      metricas.ia.reintento_sin_boton = !(await p.getByRole('button', { name: /otra foto|Reintentar|Volver a intentar/i }).count())
      await p.waitForTimeout(45_000)
      await p.getByRole('button', { name: 'Cerrar', exact: true }).click()
      await p.getByRole('button', { name: /Puedo pasar por aquí/ }).click()
    }
    exigir(r.status() === 200, `la función respondió ${r.status()}: ${respuesta?.error ?? ''}`)
    await p.locator('section[aria-labelledby="titulo-avisar"] [role=alert]').first().waitFor({ timeout: 20_000 })
    metricas.tiempos_ms.ia_total = Date.now() - t0
    const a = respuesta.analisis
    Object.assign(metricas.ia, { modelo: a.modelo, duracion_servidor_ms: a.duracionMs, barreras: a.barreras.map((b) => `${b.categoria}/${b.gravedad}/${b.confianza}`), paso_libre: a.pasoLibre, privacidad: a.privacidad.length, foto_guardada: Boolean(respuesta.fotoUrl) })
    exigir(/gemini|gpt|claude|vision/i.test(a.modelo ?? ''), `modelo desconocido «${a.modelo}»`)
    exigir(a.duracionMs > 300, `duración sospechosa (${a.duracionMs} ms)`)
    return `${a.modelo}: ${a.barreras.length} barreras en ${(a.duracionMs / 1000).toFixed(1)} s (total ${(metricas.tiempos_ms.ia_total / 1000).toFixed(1)} s)${intentos > 1 ? ', al segundo intento' : ''}`
  })
  await comprobar(S, 'IA disponible al primer intento', false, async () => {
    exigir(metricas.ia.intento_1, 'no llegó ninguna respuesta de la función')
    exigir(metricas.ia.intento_1.startsWith('200'), `primer intento: ${metricas.ia.intento_1}${metricas.ia.reintento_sin_boton ? '; tras el error no hay botón para reintentar: hay que cerrar y volver a empezar' : ''}`)
    return 'respondió a la primera'
  })
  if (respuesta?.analisis) {
    await comprobar(S, 'Seguridad: ante una obra vallada no dice «No vemos barreras»', false, async () => {
      const v = (await p.locator('section[aria-labelledby="titulo-avisar"] [role=alert]').first().innerText()).replace(/\s+/g, ' ')
      metricas.ia.veredicto = v
      exigir(!/No vemos barreras/i.test(v), `veredicto: ${v}`)
      return v
    })
    await comprobar(S, 'La IA «detecta» y el personal «confirma»: se dice al resultado', false, async () => {
      exigir(await p.getByText(/el personal de la obra la confirma/).count(), 'no se aclara que es una propuesta')
      return 'aviso de propuesta presente'
    })
    await p.waitForTimeout(800)
    await captura(p, '06-pasar-resultado')
    await auditarAxe(p, '06-pasar')
    await objetivosTactiles(p, '06-pasar')
  } else {
    await captura(p, '06-pasar-error-final')
    for (const nombre of ['Seguridad: ante una obra vallada no dice «No vemos barreras»', 'La IA «detecta» y el personal «confirma»: se dice al resultado'])
      comprobaciones.push({ seccion: S, nombre, critica: false, estado: 'omitida', detalle: 'sin análisis de la IA' })
  }
  await ctx.close()
}

/** Aviso ciudadano sin foto → aparece en el panel en tiempo real → el personal lo descarta → desaparece en el móvil. */
async function seccionAviso() {
  const S = 'aviso'
  console.log('\n[aviso] Del aviso ciudadano al panel del personal')
  if (!CODIGO) return comprobaciones.push({ seccion: S, nombre: 'Sección aviso', critica: true, estado: 'omitida', detalle: 'sin AQUAPATH_CODIGO_GESTION' })
  const { ctx: cp, pagina: panel } = await nuevoContexto(ESCRITORIO, { perfil: null, etiqueta: 'panel' })
  let porRevisar = 0
  if (!(await comprobar(S, 'Entrar al panel con el código de gestión', true, async () => {
    await panel.goto(`${BASE}#/control`, { waitUntil: 'load' })
    await panel.getByLabel('Código de gestión').waitFor()
    await captura(panel, '07-control-acceso')
    await auditarAxe(panel, '07-control-acceso')
    const t0 = Date.now()
    await panel.getByLabel('Código de gestión').fill(CODIGO)
    await panel.getByRole('button', { name: 'Entrar' }).click()
    const pestana = panel.getByRole('tab', { name: /Por revisar \(\d+\)/ })
    await pestana.waitFor({ timeout: 20_000 })
    await panel.waitForTimeout(2500)
    metricas.tiempos_ms.entrada_panel = Date.now() - t0
    porRevisar = Number((await pestana.innerText()).match(/\((\d+)\)/)[1])
    return `${porRevisar} avisos por revisar`
  }))) return
  await captura(panel, '08-control-panel')
  await auditarAxe(panel, '08-control-panel')
  await objetivosTactiles(panel, '08-control-panel')

  const { ctx: cm, pagina: movil } = await nuevoContexto({ ...MOVIL, geolocation: POS, permissions: ['geolocation'] }, { etiqueta: 'móvil-aviso' })
  await movil.goto(BASE, { waitUntil: 'load' })
  const nota = `${ETIQUETA} e2e ${SELLO}: aviso sin foto desde el móvil`
  let enviadoEn = 0
  if (!(await comprobar(S, 'Aviso ciudadano sin foto guardado en el servidor', true, async () => {
    await movil.getByRole('button', { name: /Avisar de un obstáculo/ }).click()
    await movil.getByRole('button', { name: 'Avisar sin foto' }).click()
    await movil.getByRole('button', { name: /Valla de obra/ }).click()
    await movil.getByRole('button', { name: 'No', exact: true }).click()
    await movil.getByLabel('Cuéntalo (opcional)').fill(nota)
    await captura(movil, '09-aviso-formulario')
    await auditarAxe(movil, '09-aviso')
    await objetivosTactiles(movil, '09-aviso')
    const t0 = Date.now()
    await movil.getByRole('button', { name: 'Enviar aviso' }).click()
    await esperarTexto(movil, /Aviso enviado/, 15_000)
    enviadoEn = Date.now()
    metricas.tiempos_ms.envio_aviso = enviadoEn - t0
    const filas = await rest(`obstaculos_mapa?select=id,estado,origen,descripcion&descripcion=eq.${encodeURIComponent(nota)}`)
    exigir(filas.length === 1, `filas en el servidor: ${filas.length}`)
    exigir(filas[0].estado === 'detectado' && filas[0].origen === 'ciudadano', `estado ${filas[0].estado}, origen ${filas[0].origen}`)
    metricas.datos_prueba.creados.push({ id: filas[0].id, via: 'app.avisar_sin_foto' })
    return `guardado como «detectado» en ${metricas.tiempos_ms.envio_aviso} ms`
  }))) return
  await captura(movil, '10-aviso-enviado')

  // Otros agentes pueden estar creando avisos de prueba a la vez: se espera a que cambie el contador y se busca el nuestro.
  await comprobar(S, 'Compartición entre aparatos en tiempo real: el aviso llega al panel sin recargar', true, async () => {
    await panel.waitForFunction(
      (n) => {
        const t = [...document.querySelectorAll('[role=tab]')].find((x) => x.textContent.startsWith('Por revisar'))
        const m = t?.textContent.match(/\((\d+)\)/)
        return m && Number(m[1]) !== n
      },
      porRevisar,
      { timeout: 20_000 },
    )
    metricas.tiempos_ms.tiempo_real_aviso_al_panel = Date.now() - enviadoEn
    exigir(await abrirEnPanel(panel, nota), 'el contador cambió pero el aviso no está en «Por revisar»')
    return `${metricas.tiempos_ms.tiempo_real_aviso_al_panel} ms, sin recargar`
  })
  const vecinos = () => movil.getByText(/avisado por un vecino/).count()
  let antes = 0
  await comprobar(S, 'El móvil lo muestra como «sin confirmar», no como confirmado', false, async () => {
    await movil.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await esperarTexto(movil, /avisado por un vecino/, 10_000)
    antes = await vecinos()
    return 'aparece en «Cerca de ti» como «Sin confirmar · avisado por un vecino»'
  })
  await comprobar(S, 'El personal abre el aviso en el panel y lo descarta', false, async () => {
    exigir(await abrirEnPanel(panel, nota), 'no se encuentra el aviso en la lista «Por revisar»')
    await captura(panel, '11-control-detalle-aviso')
    await auditarAxe(panel, '11-control-detalle')
    await panel.getByRole('button', { name: 'Descartar' }).click()
    await esperarTexto(panel, /Descartado/, 10_000)
    metricas.datos_prueba.descartados++
    return 'descartado desde la interfaz'
  })
  await comprobar(S, 'El descarte llega al móvil en tiempo real (≤ 15 s) y el aviso desaparece', false, async () => {
    const t0 = Date.now()
    // Se mide hasta 70 s: la app recarga los datos cada 60 s aunque falle el tiempo real.
    while (Date.now() - t0 < 70_000 && (await vecinos()) >= antes) await movil.waitForTimeout(500)
    const s = Math.round((Date.now() - t0) / 1000)
    metricas.tiempos_ms.descarte_al_movil = (await vecinos()) < antes ? Date.now() - t0 : null
    exigir((await vecinos()) < antes, 'sigue en «Cerca de ti» 70 s después')
    exigir(s <= 15, `no llega en tiempo real: desaparece a los ${s} s (recarga periódica)`)
    return `desaparece a los ${s} s sin recargar`
  })
  await cm.close()
  await cp.close()
}

async function abrirEnPanel(panel, texto) {
  await panel.getByRole('tab', { name: /Por revisar/ }).click()
  const botones = panel.locator('section[aria-label="Avisos y obras"] ul.lista button.lista-boton')
  const n = await botones.count()
  for (let i = 0; i < n; i++) {
    await botones.nth(i).click()
    await panel.waitForTimeout(250)
    if ((await panel.locator('section[aria-label="Detalle"]').innerText()).includes(texto)) return true
  }
  return false
}

/** Panel en escritorio: obras, prioridades y exportación para Aguas de Alicante. */
async function seccionPanel() {
  const S = 'panel'
  console.log('\n[panel] Panel del personal en escritorio')
  if (!CODIGO) return comprobaciones.push({ seccion: S, nombre: 'Sección panel', critica: false, estado: 'omitida', detalle: 'sin AQUAPATH_CODIGO_GESTION' })
  const { ctx, pagina: p } = await nuevoContexto(ESCRITORIO, { perfil: null, etiqueta: 'panel-obras' })
  await p.goto(`${BASE}#/control`, { waitUntil: 'load' })
  await p.getByLabel('Código de gestión').fill(CODIGO)
  await p.getByRole('button', { name: 'Entrar' }).click()
  await p.getByRole('tab', { name: /Obras \(\d+\)/ }).waitFor({ timeout: 20_000 })
  await comprobar(S, 'El panel muestra las obras con su detalle y qué cambiar', false, async () => {
    await p.getByRole('tab', { name: /Obras/ }).click()
    const obras = p.locator('section[aria-label="Avisos y obras"] ul.lista button.lista-boton')
    exigir((await obras.count()) > 0, 'sin obras registradas')
    await obras.first().click()
    await p.getByRole('heading', { name: 'Qué cambiar en esta obra' }).waitFor({ timeout: 5000 })
    await p.waitForTimeout(1500)
    await captura(p, '12-control-obra')
    await auditarAxe(p, '12-control-obra')
    return `${await obras.count()} obras`
  })
  await comprobar(S, 'Exportación GeoJSON válida para Aguas de Alicante', false, async () => {
    const descarga = p.waitForEvent('download', { timeout: 10_000 })
    await p.getByRole('button', { name: 'Exportar GeoJSON' }).click()
    const d = await descarga
    const fc = JSON.parse(readFileSync(await d.path(), 'utf8'))
    exigir(fc.type === 'FeatureCollection' && Array.isArray(fc.features), 'no es un FeatureCollection')
    return `${fc.features.length} elementos (${d.suggestedFilename()})`
  })
  await ctx.close()
}

/** Condiciones adversas: sin GPS, GPS impreciso, sin red, servidor caído, textos enormes, XSS, subida enorme. */
async function seccionAdversario() {
  const S = 'adversario'
  console.log('\n[adversario] Condiciones adversas')
  {
    const { ctx, pagina: p } = await nuevoContexto({ ...MOVIL }, { adversario: true, etiqueta: 'sin-gps' })
    await p.goto(BASE, { waitUntil: 'load' })
    await comprobar(S, 'GPS denegado: lo explica y deja marcar la salida en el mapa para obtener ruta', true, async () => {
      await esperarTexto(p, /Sin permiso de ubicación/, 10_000)
      await captura(p, '13-gps-denegado')
      await p.waitForTimeout(1500)
      await p.mouse.click(195, 250)
      let marcado = await esperarTexto(p, /Punto de salida marcado/, 4000).then(() => true, () => false)
      if (!marcado) {
        await p.touchscreen.tap(195, 250)
        marcado = await esperarTexto(p, /Punto de salida marcado/, 4000).then(() => true, () => false)
      }
      exigir(marcado, 'tocar el mapa no marca el punto de salida')
      await p.getByRole('searchbox', { name: '¿A dónde vas?' }).fill(DESTINO.escrito)
      await p.getByRole('button', { name: DESTINO.resultado }).first().click({ timeout: 20_000 })
      await p.getByRole('button', { name: 'Empezar' }).waitFor({ timeout: 30_000 })
      return 'ruta calculada desde el punto tocado'
    })
    await comprobar(S, 'Sin conexión al pedir la ruta: mensaje claro, sin colgarse', true, async () => {
      await p.getByRole('button', { name: 'Cerrar ruta' }).click()
      await p.getByRole('searchbox', { name: '¿A dónde vas?' }).fill(DESTINO.escrito)
      await p.getByRole('button', { name: DESTINO.resultado }).first().waitFor({ timeout: 20_000 })
      await ctx.setOffline(true)
      await p.getByRole('button', { name: DESTINO.resultado }).first().click()
      await esperarTexto(p, /Sin conexión con el servicio de rutas/, 15_000)
      await captura(p, '14-sin-conexion')
      await ctx.setOffline(false)
      return 'avisa «Sin conexión con el servicio de rutas» y ofrece alternativas'
    })
    await comprobar(S, 'Textos enormes: el campo del aviso limita la longitud', false, async () => {
      await p.getByRole('button', { name: 'Cerrar ruta' }).click()
      await p.getByRole('button', { name: /Avisar de un obstáculo/ }).click()
      await p.getByRole('button', { name: 'Avisar sin foto' }).click()
      await p.getByLabel('Cuéntalo (opcional)').fill('x'.repeat(5000))
      const largo = (await p.getByLabel('Cuéntalo (opcional)').inputValue()).length
      exigir(largo <= 600, `acepta ${largo} caracteres`)
      return `limitado a ${largo} caracteres`
    })
    await ctx.close()
  }
  {
    const { ctx, pagina: p } = await nuevoContexto({ ...MOVIL, geolocation: { ...POS, accuracy: 150 }, permissions: ['geolocation'] }, { adversario: true, etiqueta: 'gps-impreciso' })
    await p.goto(BASE, { waitUntil: 'load' })
    await comprobar(S, 'GPS impreciso (±150 m): lo advierte', false, async () => {
      await esperarTexto(p, /poco precisa/, 10_000)
      await captura(p, '15-gps-impreciso')
      return (await p.locator('.aviso-flotante').first().innerText()).trim()
    })
    await ctx.close()
  }
  {
    const { ctx, pagina: p } = await nuevoContexto({ ...MOVIL, geolocation: POS, permissions: ['geolocation'] }, { adversario: true, etiqueta: 'servidor-caido' })
    await ctx.route((u) => Boolean(SUPA) && u.href.startsWith(SUPA), (r) => r.abort('connectionrefused'))
    await ctx.routeWebSocket((u) => Boolean(SUPA) && u.host === new URL(SUPA).host, (ws) => ws.close())
    await p.goto(BASE, { waitUntil: 'load' })
    await comprobar(S, 'Servidor caído: lo dice y la búsqueda y las rutas siguen funcionando', false, async () => {
      await esperarTexto(p, /No se pueden cargar los datos/, 15_000)
      await p.getByRole('searchbox', { name: '¿A dónde vas?' }).fill(DESTINO.escrito)
      await p.getByRole('button', { name: DESTINO.resultado }).first().click({ timeout: 20_000 })
      await p.getByRole('button', { name: 'Empezar' }).waitFor({ timeout: 30_000 })
      await captura(p, '16-servidor-caido')
      return 'avisa en el inicio y calcula la ruta (sin obras ni obstáculos del servidor)'
    })
    await comprobar(S, 'Seguridad: con el servidor caído, la ruta avisa de que no tiene en cuenta obras ni obstáculos', true, async () => {
      exigir(await p.getByRole('button', { name: 'Empezar' }).count(), 'no se llegó a mostrar la ruta')
      const texto = (await p.locator('.hoja').innerText()).replace(/\s+/g, ' ')
      const avisa = /no se (han )?pod(ido|ían?) cargar|no hemos podido|sin datos de (obras|obst)|sin conexi[oó]n con el servidor|no (se )?pued(e|en) cargar|no tiene en cuenta (las )?obras/i
      exigir(avisa.test(texto), `la vista de ruta no advierte de que faltan las obras y los obstáculos: «${texto.slice(0, 160)}…»`)
      return 'advierte en la propia ruta'
    })
    await comprobar(S, 'Servidor caído: la foto no se analiza y se explica por qué', false, async () => {
      await p.getByRole('button', { name: 'Cerrar ruta' }).click()
      await p.getByRole('button', { name: /Puedo pasar por aquí/ }).click()
      await p.locator('input[type=file]').setInputFiles(FOTO)
      await esperarTexto(p, /Sin conexión|No se pudo/, 15_000)
      return (await p.locator('section[aria-labelledby="titulo-avisar"] .alerta').first().innerText()).trim()
    })
    await ctx.close()
  }
  await comprobar(S, 'Subida enorme (3 MB en base64): el servidor la rechaza con 400', false, async () => {
    const r = await funcion('ia', { accion: 'analizar', imagen: 'A'.repeat(3_000_000), nota: `${ETIQUETA} subida enorme` })
    exigir(r.status === 400, `respondió ${r.status}`)
    return `${r.status}: ${r.datos.error}`
  })
  if (CODIGO) {
    const marca = `${ETIQUETA} e2e ${SELLO} XSS`
    let id = null
    await comprobar(S, 'Texto enorme por la API: el servidor lo recorta', false, async () => {
      const descripcion = `${marca} <img src=x onerror="window.__xss=1"><script>window.__xss=1</script> ${'relleno '.repeat(1500)}`
      const r = await funcion('ia', { accion: 'reportar', lat: POS.latitude, lon: POS.longitude, barreras: [{ categoria: 'otro', gravedad: 'aviso', descripcion }] })
      exigir(r.status === 201 && r.datos.ids?.length === 1, `reportar respondió ${r.status} ${r.datos.error ?? ''}`)
      id = r.datos.ids[0]
      metricas.datos_prueba.creados.push({ id, via: 'ia.reportar (XSS)' })
      const [fila] = await rest(`obstaculos_mapa?select=descripcion&id=eq.${id}`)
      exigir(fila.descripcion.length <= 600, `guardó ${fila.descripcion.length} caracteres`)
      return `guardados ${fila.descripcion.length} de ${descripcion.length} caracteres`
    })
    if (id) {
      const { ctx, pagina: p } = await nuevoContexto(ESCRITORIO, { perfil: null, adversario: true, etiqueta: 'panel-xss' })
      await comprobar(S, 'Sin XSS: el texto malicioso se muestra como texto en el panel', true, async () => {
        await p.goto(`${BASE}#/control`, { waitUntil: 'load' })
        await p.getByLabel('Código de gestión').fill(CODIGO)
        await p.getByRole('button', { name: 'Entrar' }).click()
        await p.getByRole('tab', { name: /Por revisar \(\d+\)/ }).waitFor({ timeout: 20_000 })
        await p.waitForTimeout(1500)
        exigir(await abrirEnPanel(p, marca), 'no se encuentra el aviso con XSS en el panel')
        const r = await p.evaluate(() => ({ xss: window.__xss === 1, imagenes: document.querySelectorAll('section[aria-label="Detalle"] img[src="x"]').length }))
        exigir(!r.xss && !r.imagenes, `se ejecutó o se insertó HTML: ${JSON.stringify(r)}`)
        return 'se muestra escapado'
      })
      await ctx.close()
    }
  }
}

/** Código de gestión incorrecto: 401 y mensaje claro. Un único intento (8 fallos en 15 min bloquean la IP). */
async function seccionCodigo() {
  const S = 'codigo'
  console.log('\n[codigo] Código de gestión incorrecto')
  const { ctx, pagina: p } = await nuevoContexto(ESCRITORIO, { perfil: null, adversario: true, etiqueta: 'codigo-malo' })
  await p.goto(`${BASE}#/control`, { waitUntil: 'load' })
  await comprobar(S, 'Código incorrecto → 401 y «Código de gestión incorrecto»', true, async () => {
    await p.getByLabel('Código de gestión').fill('PRUEBA-MALA-0000')
    const espera = p.waitForResponse((r) => r.url().includes('/functions/v1/control'), { timeout: 15_000 })
    await p.getByRole('button', { name: 'Entrar' }).click()
    const r = await espera
    await p.getByRole('alert').first().waitFor({ timeout: 10_000 })
    const texto = (await p.getByRole('alert').first().innerText()).trim()
    await captura(p, '17-codigo-incorrecto')
    if (r.status() === 429) return `429 (bloqueo por intentos fallidos activo): ${texto}`
    exigir(r.status() === 401, `respondió ${r.status()}`)
    exigir(/incorrecto/i.test(texto), `mensaje: ${texto}`)
    exigir(!(await p.getByRole('tab', { name: /Por revisar/ }).count()), 'entró en el panel')
    return `401: ${texto}`
  })
  await ctx.close()
}

// ---------- artefactos ----------
function medirCompilacion() {
  const dist = join(APP, 'dist')
  if (!existsSync(dist)) return null
  const archivos = []
  const recorrer = (d) => {
    for (const f of readdirSync(d)) {
      const ruta = join(d, f)
      if (statSync(ruta).isDirectory()) recorrer(ruta)
      else archivos.push(ruta)
    }
  }
  recorrer(dist)
  const js = archivos.filter((f) => f.endsWith('.js'))
  const suma = (fs) => fs.reduce((s, f) => s + statSync(f).size, 0)
  const mayor = [...js].sort((a, b) => statSync(b).size - statSync(a).size)[0]
  return {
    nota: 'medido en app/dist (la compilación local, que puede no ser la de BASE)',
    total_bytes: suma(archivos),
    js_bytes: suma(js),
    js_gzip_bytes: js.reduce((s, f) => s + gzipSync(readFileSync(f)).length, 0),
    css_bytes: suma(archivos.filter((f) => f.endsWith('.css'))),
    archivos: archivos.length,
    js_mayor: mayor ? { archivo: relative(dist, mayor), bytes: statSync(mayor).size, gzip_bytes: gzipSync(readFileSync(mayor)).length } : null,
  }
}
function medirApk() {
  const apk = join(APP, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
  if (!existsSync(apk)) return { existe: false }
  const s = statSync(apk)
  return { existe: true, ruta: relative(RAIZ, apk), bytes: s.size, fecha: s.mtime.toISOString(), mas_antiguo_que_dist: existsSync(join(APP, 'dist')) && s.mtimeMs < statSync(join(APP, 'dist', 'index.html')).mtimeMs }
}

// ---------- informe ----------
const icono = { ok: '✅', fallo: '❌', omitida: '⏭️' }
function escribirInforme(duracionS) {
  const criticasFallidas = comprobaciones.filter((c) => c.critica && c.estado === 'fallo')
  const noEjecutadas = TODAS.filter((s) => !SECCIONES.includes(s))
  const omitidas = comprobaciones.filter((c) => c.estado === 'omitida')
  const veredicto = criticasFallidas.length ? 'FALLO CRÍTICO' : noEjecutadas.length || omitidas.length ? 'INCOMPLETA' : 'SUPERADA'
  const totalAxe = (imp) => Object.values(axe).flat().filter((v) => v.impacto === imp).reduce((s, v) => s + v.nodos, 0)
  metricas.veredicto = veredicto
  metricas.duracion_s = duracionS
  metricas.axe_resumen = { criticas: totalAxe('critical'), graves: totalAxe('serious'), moderadas: totalAxe('moderate'), leves: totalAxe('minor'), pantallas: Object.keys(axe).length }
  writeFileSync(join(SALIDA, 'metricas.json'), JSON.stringify({ ...metricas, comprobaciones }, null, 2))
  writeFileSync(join(SALIDA, 'axe.json'), JSON.stringify(axe, null, 2))
  const t = metricas.tiempos_ms
  const seg = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(1)} s`)
  const kb = (b) => (b == null ? '—' : `${Math.round(b / 1024)} KB`)
  const L = []
  L.push(`# Evaluación e2e de AquaPath 2 — ${SELLO.replace('_', ' ')}`, '')
  L.push(`- Base evaluada: ${BASE} · compilación ${(metricas.compilacion_servida ?? []).join(', ') || '¿?'}`, `- Navegador: Chrome ${navegador?.version?.() ?? '?'} (headless, WebGL por software)`, `- Secciones: ${SECCIONES.join(', ')}${noEjecutadas.length ? ` · **sin ejecutar: ${noEjecutadas.join(', ')}**` : ''}`, `- Duración: ${duracionS} s`, '')
  L.push(`## Veredicto: ${veredicto === 'SUPERADA' ? '✅' : veredicto === 'INCOMPLETA' ? '⚠️' : '❌'} ${veredicto}`, '')
  L.push(`${comprobaciones.filter((c) => c.estado === 'ok').length}/${comprobaciones.length} comprobaciones superadas · críticas fallidas: ${criticasFallidas.length}.`, '')
  L.push('## Comprobaciones', '', '| Sección | Comprobación | Crítica | Resultado | Detalle |', '|---|---|---|---|---|')
  for (const c of comprobaciones) L.push(`| ${c.seccion} | ${c.nombre} | ${c.critica ? 'sí' : 'no'} | ${icono[c.estado]} | ${String(c.detalle).replace(/\|/g, '/').replace(/\n/g, ' ')} |`)
  L.push('', '## Métricas objetivas', '')
  L.push(`| Métrica | Valor |`, `|---|---|`)
  L.push(`| Carga hasta la primera pantalla útil | ${seg(t.carga_hasta_perfil)} (primer pintado ${seg(t.primer_pintado_con_contenido)}) |`)
  L.push(`| Búsqueda («${DESTINO.escrito}») | ${seg(t.busqueda)} |`, `| Cálculo de la ruta | ${seg(t.ruta)} |`, `| Interacciones hasta tener ruta | ${metricas.interacciones_hasta_ruta ?? '—'} |`)
  L.push(`| Ruta | ${metricas.ruta.tiempo ?? '—'} · ${metricas.ruta.distancia ?? '—'} · ${metricas.ruta.pasos ?? '—'} pasos · coste ${metricas.ruta.coste ?? '—'} |`)
  L.push(`| IA «¿Puedo pasar?» (total / servidor) | ${seg(t.ia_total)} / ${seg(metricas.ia.duracion_servidor_ms)} · ${metricas.ia.modelo ?? '—'} |`)
  L.push(`| Aviso: envío / llegada al panel | ${seg(t.envio_aviso)} / ${seg(t.tiempo_real_aviso_al_panel)} |`, `| Obstáculo confirmado → móvil / descarte → móvil | ${seg(t.tiempo_real_obstaculo_al_movil)} / ${seg(t.descarte_al_movil)} |`)
  L.push(`| Bytes transferidos en la carga | ${kb(metricas.red.bytes_transferidos_carga)} |`)
  if (metricas.compilacion) L.push(`| Compilación app/dist | total ${kb(metricas.compilacion.total_bytes)} · JS ${kb(metricas.compilacion.js_bytes)} (gzip ${kb(metricas.compilacion.js_gzip_bytes)}) · CSS ${kb(metricas.compilacion.css_bytes)} |`)
  L.push(`| APK de depuración | ${metricas.apk?.existe ? `${kb(metricas.apk.bytes)} · ${metricas.apk.fecha}${metricas.apk.mas_antiguo_que_dist ? ' · **más antiguo que app/dist**' : ''}` : 'no encontrado'} |`)
  L.push(`| Red | ${metricas.red.teselas_ok} teselas (${metricas.red.teselas_fallo} fallidas) · ${metricas.red.photon} Photon · ${metricas.red.valhalla} Valhalla · ${metricas.red.supabase} Supabase |`)
  L.push(`| Consola (flujo principal) | ${metricas.consola.errores_flujo_principal.length} errores · ${metricas.consola.excepciones_flujo_principal.length} excepciones |`)
  L.push('', '## Accesibilidad automática (axe-core, WCAG 2.0/2.1/2.2 A y AA)', '', '| Pantalla | Críticas | Graves | Moderadas | Leves | Reglas |', '|---|---|---|---|---|---|')
  for (const [pantalla, vs] of Object.entries(axe)) {
    const n = (imp) => vs.filter((v) => v.impacto === imp).reduce((s, v) => s + v.nodos, 0)
    L.push(`| ${pantalla} | ${n('critical')} | ${n('serious')} | ${n('moderate')} | ${n('minor')} | ${vs.map((v) => `${v.id} (${v.nodos})`).join(', ') || '—'} |`)
  }
  L.push('', 'axe solo detecta una parte de los problemas: no sustituye la prueba con lector de pantalla ni con personas.', '')
  L.push('## Objetivos táctiles menores de 48 px', '')
  for (const [pantalla, o] of Object.entries(metricas.objetivos_tactiles))
    L.push(`- ${pantalla}: ${o.menores_48.length}/${o.total} por debajo de 48 px${o.menores_24.length ? ` (**${o.menores_24.length} por debajo de 24 px**, WCAG 2.5.8)` : ''}${o.menores_48.length ? `: ${o.menores_48.slice(0, 6).map((x) => `«${x.texto}» ${x.ancho}×${x.alto}`).join('; ')}` : ''}`)
  const errores = [...metricas.consola.excepciones_flujo_principal, ...metricas.consola.errores_flujo_principal]
  L.push('', '## Consola del flujo principal', '', ...(errores.length ? errores.slice(0, 15).map((e) => `- ${e}`) : ['- Sin errores.']))
  if (metricas.red.fallidas.length) L.push('', '## Peticiones fallidas (flujo principal)', '', ...metricas.red.fallidas.slice(0, 10).map((e) => `- ${e}`))
  L.push('', '## Capturas', '', HAY_CONVERT ? 'Las pantallas con mapa se capturan en dos franjas (evita un artefacto de Chrome sin pantalla que pinta el mapa en blanco).' : '**Sin ImageMagick: captura simple; si el mapa sale en blanco es un artefacto de Chrome sin pantalla, no de la app.**', '', ...capturas.map((c) => `- [${c}](${c})`))
  L.push('', '## Datos de prueba', '', `Creados ${metricas.datos_prueba.creados.length} · descartados ${metricas.datos_prueba.descartados} · quedan visibles ${metricas.datos_prueba.restantes ?? '¿?'}. Todos llevan «${ETIQUETA}».`, '')
  writeFileSync(join(SALIDA, 'resumen.md'), L.join('\n'))
  return { veredicto, criticasFallidas, noEjecutadas, omitidas }
}

// ======================= PRINCIPAL =======================
const inicio = Date.now()
let codigoSalida = 1
try {
  console.log(`AquaPath 2 · evaluación e2e · ${BASE} → ${relative(RAIZ, SALIDA)}`)
  if (!SUPA || !ANON) throw new Error('Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (app/.env.local o entorno)')
  if (!CODIGO) console.log('· Sin AQUAPATH_CODIGO_GESTION: se omiten el panel y la limpieza automática.')
  await asegurarServidor()
  metricas.compilacion = medirCompilacion()
  // Identifica la compilación evaluada por los nombres con huella de sus archivos (la web cambia mientras se trabaja).
  metricas.compilacion_servida = [...new Set((await (await fetch(BASE)).text()).match(/assets\/[\w.-]+\.(?:js|css)/g) ?? [])]
  metricas.apk = medirApk()
  const previos = await limpiarDatosDePrueba().catch(() => null)
  if (previos) console.log(`· Quedaban ${previos} obstáculos de prueba de una ejecución anterior.`)
  navegador = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const funciones = { movil: seccionMovil, ia: seccionIA, aviso: seccionAviso, panel: seccionPanel, adversario: seccionAdversario, codigo: seccionCodigo }
  for (const s of SECCIONES) {
    if (!funciones[s]) throw new Error(`Sección desconocida: ${s}. Válidas: ${TODAS.join(', ')}`)
    try {
      await funciones[s]()
    } catch (e) {
      comprobaciones.push({ seccion: s, nombre: `Sección ${s} interrumpida`, critica: true, estado: 'fallo', detalle: oculta(e.message).split('\n')[0].slice(0, 300) })
      console.log(`  ✘ Sección ${s} interrumpida: ${oculta(e.message).split('\n')[0]}`)
    }
  }
  await comprobar('general', 'La compilación servida no cambió durante la evaluación', false, async () => {
    const final = [...new Set((await (await fetch(BASE)).text()).match(/assets\/[\w.-]+\.(?:js|css)/g) ?? [])]
    exigir(final.join() === metricas.compilacion_servida.join(), `cambió de ${metricas.compilacion_servida.join(', ')} a ${final.join(', ')}: resultados mezclados, repetir`)
    return final.join(', ')
  })
  if (!Object.keys(axe).length) comprobaciones.push({ seccion: 'general', nombre: 'Accesibilidad automática (axe)', critica: true, estado: 'omitida', detalle: 'ninguna pantalla auditada en estas secciones' })
  else
    await comprobar('general', 'Sin violaciones axe críticas ni graves en las pantallas auditadas', true, async () => {
      const graves = Object.entries(axe).flatMap(([pantalla, vs]) => vs.filter((v) => ['critical', 'serious'].includes(v.impacto)).map((v) => `${pantalla}: ${v.id}`))
      exigir(!graves.length, graves.join('; '))
      return `${Object.keys(axe).length} pantallas sin críticas ni graves`
    })
  await comprobar('general', 'Sin excepciones JavaScript en el flujo principal', true, async () => {
    exigir(!metricas.consola.excepciones_flujo_principal.length, metricas.consola.excepciones_flujo_principal.slice(0, 3).join(' | '))
    return `${metricas.consola.errores_flujo_principal.length} errores de consola (sin excepciones)`
  })
} catch (e) {
  comprobaciones.push({ seccion: 'general', nombre: 'Preparación de la evaluación', critica: true, estado: 'fallo', detalle: oculta(e.message).split('\n')[0] })
  console.error(`✘ ${oculta(e.message)}`)
} finally {
  for (const c of contextos) await c.close().catch(() => {})
  await navegador?.close().catch(() => {})
  try {
    metricas.datos_prueba.restantes = await limpiarDatosDePrueba()
  } catch (e) {
    metricas.datos_prueba.restantes = `error al limpiar: ${oculta(e.message)}`
  }
  if (CODIGO && metricas.datos_prueba.restantes !== 0)
    comprobaciones.push({ seccion: 'general', nombre: 'Limpieza de los datos de prueba', critica: true, estado: 'fallo', detalle: `quedan ${metricas.datos_prueba.restantes}` })
  if (servidorPropio) process.kill(-servidorPropio.pid)
  const { veredicto, criticasFallidas, noEjecutadas, omitidas } = escribirInforme(Math.round((Date.now() - inicio) / 1000))
  console.log(`\nVeredicto: ${veredicto} · informe en ${relative(process.cwd(), join(SALIDA, 'resumen.md'))}`)
  codigoSalida = criticasFallidas.length ? 1 : noEjecutadas.length || omitidas.length ? 3 : 0
}
process.exit(codigoSalida)
