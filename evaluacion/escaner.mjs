// Evaluación automática del escáner en directo de AquaPath 2 (#/scan/directo), del juez independiente.
// Mide las comprobaciones E1–E10 de criterios.md §7 con Chrome real, cámara simulada alimentada con vídeos reales,
// GPS fijo en Alicante (lejos de las obras de la demo), la web compilada y el backend desplegado.
//
// Uso:   cd evaluacion && node escaner.mjs                      (los vídeos independientes de videos/)
//        node escaner.mjs videos/indep_chicago_acera_cerrada.y4m otro.y4m
//        ESCANER_MODOS=adversario node escaner.mjs              (solo las pruebas adversas, con la IA simulada: sin coste)
// Variables: BASE (http://localhost:4173/) · SEGUNDOS (fase A, 90) · FASE_B (perspectiva, 45) · SALIDA · CHROME
//            ESCANER_MODOS=real,adversario (por defecto, los dos)
// Salida: salidas/<AAAA-MM-DD_HHMM>/escaner/ con capturas, escaner.json (todo lo medido) y resumen.md.
// Los .y4m no se versionan: si faltan, se generan desde el .mp4 con la orden de videos/FUENTES.md.
// Datos de prueba: todo lo que el escáner crea en el panel se descarta al acabar (control · rechazar, «[PRUEBA AUTOMÁTICA]»).
// El código de gestión se lee de app/.env.local y nunca se imprime ni se guarda.
import { chromium } from './node_modules/playwright-core/index.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.BASE || 'http://localhost:4173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const SEG_A = Number(process.env.SEGUNDOS || 90)
const SEG_B = Number(process.env.FASE_B || 45)
const MODOS = (process.env.ESCANER_MODOS || 'real,adversario').split(',').map((s) => s.trim())
const dos = (n) => String(n).padStart(2, '0')
const hoy = new Date()
const SELLO = `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}_${dos(hoy.getHours())}${dos(hoy.getMinutes())}`
const SALIDA = process.env.SALIDA || join(AQUI, 'salidas', SELLO, 'escaner')
mkdirSync(SALIDA, { recursive: true })
const ETIQUETA = '[PRUEBA AUTOMÁTICA]'

const env = (() => {
  const e = { ...process.env }
  const f = join(AQUI, '..', 'app', '.env.local')
  if (existsSync(f))
    for (const l of readFileSync(f, 'utf8').split('\n')) {
      const i = l.indexOf('=')
      if (i > 0 && !l.trim().startsWith('#')) e[l.slice(0, i).trim()] ??= l.slice(i + 1).trim()
    }
  return e
})()
const SUPA = env.VITE_SUPABASE_URL
const ANON = env.VITE_SUPABASE_ANON_KEY
const CODIGO = env.AQUAPATH_CODIGO_GESTION || ''
const oculta = (x) => [CODIGO, ANON].filter((v) => v && v.length > 5).reduce((t, s) => t.split(s).join('«oculto»'), String(x ?? ''))
const cab = { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }
const rest = async (ruta) => {
  const r = await fetch(`${SUPA}/rest/v1/${ruta}`, { headers: cab })
  return r.ok ? r.json() : []
}
const control = async (accion, datos) => {
  const r = await fetch(`${SUPA}/functions/v1/control`, { method: 'POST', headers: cab, body: JSON.stringify({ codigo: CODIGO, accion, autor: 'juez (escaner.mjs)', ...datos }) })
  return { status: r.status, datos: await r.json().catch(() => ({})) }
}

// Precio publicado de gemini-3-flash-preview (DEMO-Y-ENTREGA §6, ai.google.dev/pricing): 0,50 $/M entrada, 3 $/M salida.
// Un fotograma a resolución media son 560 tokens de imagen en Gemini 3; el texto del sistema y el esquema se cuentan del
// código de la función (≈4 caracteres por token). La salida se cuenta de la respuesta normalizada: es una cota inferior
// (no incluye los tokens de razonamiento, que la función no devuelve).
const PRECIO = { entrada: 0.5e-6, salida: 3e-6, imagenMedia: 560 }
const tokensSistema = (() => {
  try {
    const src = readFileSync(join(AQUI, '..', 'supabase', 'functions', 'ia', 'index.ts'), 'utf8')
    const sistema = src.match(/const SISTEMA = `([\s\S]*?)`/)?.[1] ?? ''
    const esquema = src.match(/const ESQUEMA = (\{[\s\S]*?\n\})/)?.[1] ?? ''
    return Math.round((sistema.length + esquema.length) / 4)
  } catch {
    return 1200
  }
})()

const VIDEOS_POR_DEFECTO = ['videos/indep_chicago_acera_cerrada.y4m', 'videos/indep_liubliana_zanja_excavadora.y4m']
const args = process.argv.slice(2)
const videos = (args.length ? args : VIDEOS_POR_DEFECTO).map((v) => resolve(AQUI, v))

/** El .y4m se genera desde el .mp4 hermano si falta (orden de videos/FUENTES.md). */
function asegurarY4m(y4m) {
  if (existsSync(y4m)) return y4m
  const mp4 = y4m.replace(/\.y4m$/, '.mp4')
  if (!existsSync(mp4)) throw new Error(`No existe ${y4m} ni ${mp4}`)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-pix_fmt', 'yuv420p', '-f', 'yuv4mpegpipe', y4m])
  return y4m
}

const estadistica = (xs) => {
  const s = [...xs].filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!s.length) return { n: 0 }
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]
  return { n: s.length, min: s[0], p50: q(0.5), p90: q(0.9), max: s[s.length - 1], media: Math.round(s.reduce((a, b) => a + b, 0) / s.length) }
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))
// Posición de prueba: Albufereta (Alicante), a más de 4 km de las obras de la demo; cada vídeo, 150 m más al norte
// para que el servidor no junte lo de una sesión con lo de otra.
const posicionDe = (k) => ({ latitude: 38.3627 + k * 0.00135, longitude: -0.4398, accuracy: 8 })
const moverM = (p, norteM, esteM = 0) => ({ ...p, latitude: p.latitude + norteM / 110540, longitude: p.longitude + esteM / (111320 * Math.cos((p.latitude * Math.PI) / 180)) })

async function lanzar(video) {
  return chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
}

/** Contexto móvil con las sondas del juez: tareas largas, flujos de cámara y rumbo simulable. */
async function contextoMovil(navegador, { posicion, permisos = ['geolocation', 'camera'], perfil = null, ancho = 390, alto = 844 }) {
  const ctx = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', geolocation: posicion, permissions: permisos })
  await ctx.addInitScript((p) => {
    if (p) localStorage.setItem('aquapath.perfil', JSON.stringify(p))
    window.__largas = []
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__largas.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true })
    } catch {}
    window.__flujos = []
    const md = navigator.mediaDevices
    if (md?.getUserMedia) {
      const original = md.getUserMedia.bind(md)
      md.getUserMedia = async (c) => {
        const f = await original(c)
        window.__flujos.push(f)
        return f
      }
    }
    // Brújula simulada: el juez fija window.__rumbo (grados) y la página recibe eventos de orientación absoluta.
    window.__rumbo = null
    setInterval(() => {
      if (window.__rumbo == null) return
      const alpha = (360 - window.__rumbo) % 360
      const ev = new DeviceOrientationEvent('deviceorientationabsolute', { alpha, beta: 80, gamma: 0, absolute: true })
      window.dispatchEvent(ev)
    }, 200)
  }, perfil)
  const pagina = await ctx.newPage()
  return { ctx, pagina }
}

/** Lo que se ve y se mide en un instante. */
async function muestra(p) {
  return p.evaluate(() => {
    const e = JSON.parse(JSON.stringify(window.__escaner ?? {}))
    const v = document.querySelector('video.escaner-video')
    const pistas = (window.__flujos ?? []).flatMap((f) => f.getVideoTracks().map((t) => t.readyState))
    const txt = (s) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null
    return {
      e,
      video: v ? { t: v.currentTime, listo: v.readyState, pausado: v.paused, ancho: v.videoWidth, alto: v.videoHeight } : null,
      pistas,
      reloj: txt('.escaner-reloj'),
      chips: [...document.querySelectorAll('.escaner-chips li')].map((x) => x.textContent.trim()),
      hoja: txt('.escaner-resumen'),
      ultimo: txt('.escaner-ultimo figcaption'),
      cobertura: txt('.escaner-cobertura p'),
      largas: (window.__largas ?? []).length,
    }
  })
}

/** Un escaneo real con un vídeo: fase A (GPS fijo, sin brújula) y fase B (perspectiva: rumbo y GPS). */
async function escaneoReal(videoY4m, k) {
  const nombre = basename(videoY4m, '.y4m')
  const dir = join(SALIDA, nombre)
  mkdirSync(dir, { recursive: true })
  const pos0 = posicionDe(k)
  const navegador = await lanzar(asegurarY4m(videoY4m))
  const { ctx, pagina: p } = await contextoMovil(navegador, { posicion: pos0 })
  const consola = []
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && consola.push(`${m.type()}: ${oculta(m.text()).slice(0, 200)}`))
  p.on('pageerror', (e) => consola.push(`pageerror: ${oculta(e.message).slice(0, 200)}`))
  p.on('dialog', (d) => {
    consola.push(`diálogo: ${d.message().slice(0, 80)}`)
    void d.dismiss()
  })
  let t0 = 0
  const ia = []
  const reportes = []
  const vistoEnRest = new Map()
  const comprobarRest = async (ids, hasta = 15000) => {
    const fin = Date.now() + hasta
    let pendientes = ids.filter((id) => !vistoEnRest.has(id))
    while (pendientes.length && Date.now() < fin) {
      const filas = await rest(`obstaculos_mapa?id=in.(${pendientes.join(',')})&select=id,estado,categoria,gravedad,confianza,origen,creado`)
      for (const f of filas) vistoEnRest.set(f.id, { ms: Date.now() - t0, ...f })
      pendientes = ids.filter((id) => !vistoEnRest.has(id))
      if (pendientes.length) await espera(1000)
    }
  }
  p.on('request', (r) => {
    if (!r.url().includes('/functions/v1/ia') || r.method() !== 'POST') return
    try {
      const c = JSON.parse(r.postData() ?? '{}')
      r.__juez = { accion: c.accion, pedida: Date.now() - t0, jpegBytes: c.imagen ? Math.round((c.imagen.length * 3) / 4) : 0, rumbo: c.rumbo ?? null, lat: c.lat ?? null }
    } catch {}
  })
  p.on('response', async (r) => {
    const q = r.request()
    if (!q.__juez) return
    const base = { ...q.__juez, recibida: Date.now() - t0, status: r.status() }
    let j = {}
    try {
      j = await r.json()
    } catch {}
    if (base.accion === 'escanear' || base.accion === 'analizar') {
      const a = j.analisis ?? {}
      ia.push({ ...base, modelo: a.modelo, servidorMs: a.duracionMs, escena: a.escena?.slice(0, 160), barreras: (a.barreras ?? []).map((b) => ({ categoria: b.categoria, gravedad: b.gravedad, confianza: b.confianza, descripcion: b.descripcion?.slice(0, 200), caja: b.caja })), privacidad: (a.privacidad ?? []).length, inspeccionId: j.inspeccionId ?? null, fotoUrl: j.fotoUrl ?? null, error: j.error ?? null, salidaCaracteres: JSON.stringify(a).length })
    } else if (base.accion === 'reportar') {
      const nuevos = (j.ids ?? []).filter((id) => !(j.reutilizados ?? []).includes(id))
      reportes.push({ ...base, ids: j.ids ?? [], reutilizados: j.reutilizados ?? [], nuevos, gestion: j.gestion ?? null, error: j.error ?? null })
      if (nuevos.length) void comprobarRest(nuevos)
    }
  })

  await p.goto(`${BASE}#/scan/directo`, { waitUntil: 'load' })
  await p.getByRole('button', { name: 'Empezar el escaneo' }).waitFor({ timeout: 20000 })
  await p.screenshot({ path: join(dir, '00-inicio.png') })
  await p.getByRole('button', { name: 'Empezar el escaneo' }).click()
  t0 = Date.now()
  const relojPagina0 = await p.evaluate(() => performance.now())
  const muestras = []
  const eventos = []
  const tomar = async (fase) => {
    const m = await muestra(p)
    m.s = +((Date.now() - t0) / 1000).toFixed(1)
    m.fase = fase
    muestras.push(m)
    return m
  }
  // ---- Fase A: GPS fijo, sin brújula ----
  while (Date.now() - t0 < SEG_A * 1000) {
    await espera(5000 - ((Date.now() - t0) % 5000))
    const m = await tomar('A')
    console.log(`  [${nombre}] ${m.s}s · vídeo ${m.video?.t?.toFixed(1)} · fps ${(m.e.fpsLocal ?? 0).toFixed(1)} (${m.e.delegado}) · IA ${m.e.respuestas}/${m.e.enviados} · hallazgos ${m.e.hallazgos} · panel ${m.e.enPanel} · ${m.e.ultimoMotivo}`)
    if (Math.abs(m.s - 15) < 2.6 || Math.abs(m.s - 60) < 2.6) await p.screenshot({ path: join(dir, `directo-${Math.round(m.s)}s.png`) })
  }
  const finA = Date.now() - t0
  // ---- Fase B: cambio de perspectiva ----
  const motivosAntes = () => p.evaluate(() => ({ ...(window.__escaner?.motivos ?? {}) }))
  const esperarMotivo = async (motivo, desdeMs, limiteMs = 20000) => {
    const antes = (await motivosAntes())[motivo] ?? 0
    const fin = Date.now() + limiteMs
    while (Date.now() < fin) {
      const ahora = (await motivosAntes())[motivo] ?? 0
      if (ahora > antes) return Date.now() - t0 - desdeMs
      await espera(250)
    }
    return null
  }
  let rumbo = null
  let gpsMovido = null
  const pistasRumbo = []
  if (SEG_B > 0) {
    await p.evaluate(() => (window.__rumbo = 0))
    await espera(9000)
    await tomar('B')
    const tGiro = Date.now() - t0
    await p.evaluate(() => (window.__rumbo = 90))
    eventos.push({ s: tGiro / 1000, que: 'rumbo 0° → 90°' })
    rumbo = await esperarMotivo('nueva dirección', tGiro)
    pistasRumbo.push(await tomar('B'))
    await p.screenshot({ path: join(dir, 'directo-tras-giro.png') })
    const pasos = [8, 16, 24]
    gpsMovido = []
    for (const metros of pasos) {
      const tMov = Date.now() - t0
      await ctx.setGeolocation(moverM(pos0, metros))
      eventos.push({ s: tMov / 1000, que: `GPS ${metros} m al norte` })
      gpsMovido.push({ metros, msHastaAnalisis: await esperarMotivo('te has movido', tMov, 15000) })
      await tomar('B')
    }
    while (Date.now() - t0 < (SEG_A + SEG_B) * 1000) {
      await espera(2500)
      await tomar('B')
    }
  }
  // ---- Final: lista, plano, terminar y resumen ----
  const antesDeTerminar = await tomar('fin')
  await p.locator('.escaner-resumen').click().catch(() => {})
  await espera(700)
  await p.screenshot({ path: join(dir, 'hoja-lista.png') })
  const lista = await p.locator('.escaner-lista li').allInnerTexts().catch(() => [])
  await p.getByRole('button', { name: 'Plano' }).click().catch(() => {})
  await espera(500)
  const planoAria = await p.locator('.escaner-plano svg').getAttribute('aria-label').catch(() => null)
  await p.screenshot({ path: join(dir, 'hoja-plano.png') })
  const estadoFinal = await p.evaluate(() => JSON.parse(JSON.stringify(window.__escaner ?? {})))
  const tTerminar = Date.now() - t0
  await p.getByRole('button', { name: 'Terminar' }).click({ timeout: 10000 })
  await espera(3000)
  const pistasTrasTerminar = await p.evaluate(() => (window.__flujos ?? []).flatMap((f) => f.getVideoTracks().map((t) => t.readyState)))
  await p.screenshot({ path: join(dir, 'resumen.png'), fullPage: true })
  const resumenTexto = (await p.locator('main').innerText().catch(() => '')).slice(0, 6000)
  const tarjetas = await p.locator('article.tarjeta').allInnerTexts().catch(() => [])
  const largas = await p.evaluate(() => window.__largas ?? [])
  await espera(1500)
  // Reportes que hayan llegado tras «Terminar».
  const ids = [...new Set(estadoFinal.idsPanel ?? [])]
  // También los avisos cuya respuesta llega después de «Terminar» (la IA respondió tarde): si no, quedan sin descartar.
  await espera(4000)
  const idsTodos = [...new Set([...ids, ...(await p.evaluate(() => window.__escaner?.idsPanel ?? []).catch(() => [])), ...reportes.flatMap((r) => r.nuevos)])]
  await comprobarRest(idsTodos, 8000)
  const filasPanel = idsTodos.length ? await rest(`obstaculos_mapa?id=in.(${idsTodos.join(',')})&select=id,estado,categoria,gravedad,confianza,origen,descripcion,creado,lon,lat`) : []
  // Privacidad: qué expone la lectura pública de las inspecciones del escaneo.
  const inspIds = [...new Set(ia.map((x) => x.inspeccionId).filter(Boolean))]
  // La clave pública solo puede leer algunas columnas (select=* da 401): se piden las concedidas y se prueba la posición.
  const inspPublicas = inspIds.length ? await rest(`inspecciones?id=in.(${inspIds.slice(0, 30).join(',')})&select=id,obra_id,rumbo,estado,foto_path,modelo,creado`) : []
  const posicionLegible = inspIds.length ? (await fetch(`${SUPA}/rest/v1/inspecciones?id=eq.${inspIds[0]}&select=posicion`, { headers: cab })).status : null
  await ctx.close()
  await navegador.close()

  // ---- Limpieza ----
  const descartes = []
  for (const id of idsTodos) {
    const r = await control('rechazar', { id, nota: `${ETIQUETA} juez · escaner.mjs (${nombre})` })
    descartes.push({ id: id.slice(0, 8), status: r.status })
  }

  // ---- Métricas ----
  const activas = muestras.filter((m) => m.fase !== 'fin' && m.video)
  const deltas = activas.slice(1).map((m, i) => ({ dt: m.s - activas[i].s, dv: m.video.t - activas[i].video.t }))
  const escaneos = ia.filter((x) => x.accion === 'escanear' || x.accion === 'analizar')
  const respondidos = escaneos.filter((x) => x.status === 200)
  const enA = (x) => x.pedida <= finA
  const latencias = respondidos.map((x) => x.recibida - x.pedida)
  const minutosA = finA / 60000
  const enviadosA = escaneos.filter(enA).length
  const nuevosConHora = reportes.flatMap((r) => r.nuevos.map((id) => ({ id, ms: r.recibida })))
  const mitad = finA / 2
  const salidaTokens = respondidos.map((x) => Math.round(x.salidaCaracteres / 4))
  const costeFotograma = (tokensSistema + PRECIO.imagenMedia + 60) * PRECIO.entrada + (estadistica(salidaTokens).media ?? 300) * PRECIO.salida
  const fps = activas.map((m) => m.e.fpsLocal ?? 0)
  const tiempoLargas = largas.filter(([inicio]) => inicio > 0).reduce((s, [, d]) => s + d, 0)
  const primeraBarrera = respondidos.find((x) => x.barreras.some((b) => b.confianza >= 0.45))
  const resultado = {
    video: nombre,
    posicion: pos0,
    duracion: { faseA_s: +(finA / 1000).toFixed(1), total_s: +(tTerminar / 1000).toFixed(1) },
    E1_camara: {
      muestras: deltas.length,
      avanceMinimo_s_por_5s: +Math.min(...deltas.map((d) => (d.dv * 5) / d.dt)).toFixed(2),
      // Congelada = avanza menos de 1 s por cada 5 s de reloj (criterios §7.3).
      intervalosSinAvance: deltas.filter((d) => d.dv / d.dt < 0.2).length,
      resolucion: activas[0]?.video ? `${activas[0].video.ancho}x${activas[0].video.alto}` : null,
      pistaVivaHastaTerminar: antesDeTerminar.pistas.every((x) => x === 'live') && antesDeTerminar.pistas.length > 0,
      pistaLiberadaAlTerminar: pistasTrasTerminar.length > 0 && pistasTrasTerminar.every((x) => x === 'ended'),
    },
    E2_analisis: {
      primerEnvio_s: escaneos[0] ? +(escaneos[0].pedida / 1000).toFixed(1) : null,
      respuestasConCamaraAbierta: respondidos.filter((x) => x.recibida <= tTerminar).length,
      segundosPorRespuesta: respondidos.length ? +(tTerminar / 1000 / respondidos.length).toFixed(1) : null,
      fpsLocal: estadistica(fps.map((x) => +x.toFixed(2))),
      muestrasConFps0: fps.filter((x) => x === 0).length,
      fotogramasLocales: estadoFinal.fotogramasLocales,
      delegado: estadoFinal.delegado,
    },
    E3_detecciones: {
      primeraBarreraIA_s: primeraBarrera ? +(primeraBarrera.recibida / 1000).toFixed(1) : null,
      hallazgosPorMuestra: activas.map((m) => [m.s, m.e.hallazgos]),
      deteccionesLocalesVisibles: estadistica(activas.map((m) => m.e.detectando ?? 0)),
    },
    E4_perspectiva: {
      enviosPorEscenaNueva: estadoFinal.motivos?.['escena nueva'] ?? 0,
      motivos: estadoFinal.motivos,
      giro90_msHastaAnalisis: rumbo,
      coberturaTrasGiro: pistasRumbo[0]?.cobertura ?? null,
      gps: gpsMovido,
      eventos,
    },
    E5_duplicados: {
      entradasNuevasEnPanel: nuevosConHora.length,
      primeraMitadA: nuevosConHora.filter((x) => x.ms <= mitad).length,
      segundaMitadA: nuevosConHora.filter((x) => x.ms > mitad && x.ms <= finA).length,
      faseB: nuevosConHora.filter((x) => x.ms > finA).length,
      reutilizadasPorElServidor: reportes.reduce((s, r) => s + r.reutilizados.length, 0),
      categoriasEnPanel: filasPanel.map((f) => f.categoria),
      repetidasMismaCategoria: Object.entries(filasPanel.reduce((a, f) => ({ ...a, [f.categoria]: (a[f.categoria] ?? 0) + 1 }), {})).filter(([, n]) => n > 1),
      avistamientosAgrupados: estadoFinal.avistamientosAgrupados,
      hallazgosDistintos: estadoFinal.hallazgos,
    },
    E6_informacion: { lista, planoAria, cobertura: antesDeTerminar.cobertura, resumen: resumenTexto.split('\n').filter((l) => /barreras distintas|panel|fotogramas|agrupados|Direcciones|Cobertura|Coste|escaneo/.test(l)).slice(0, 12) },
    E7_backend: {
      reportes: reportes.map((r) => ({ s: +(r.recibida / 1000).toFixed(1), status: r.status, nuevos: r.nuevos.length, reutilizados: r.reutilizados.length, gestion: r.gestion, error: r.error })),
      idsSesion: idsTodos.length,
      vistosEnRest: [...vistoEnRest.values()].map((v) => ({ id: v.id.slice(0, 8), estado: v.estado, origen: v.origen, categoria: v.categoria, s: +(v.ms / 1000).toFixed(1) })),
      retrasoRest_ms: estadistica(nuevosConHora.map((x) => (vistoEnRest.get(x.id)?.ms ?? NaN) - x.ms)),
      antesDeTerminar: [...vistoEnRest.values()].filter((v) => v.ms <= tTerminar).length,
      estadosEnPanel: filasPanel.map((f) => f.estado),
      dicePanelLaApp: estadoFinal.enPanel,
    },
    E8_contenido: {
      hallazgos: tarjetas.map((t) => t.replace(/\s+/g, ' ').slice(0, 400)),
      barrerasPorFotograma: respondidos.map((x) => ({ s: +(x.recibida / 1000).toFixed(1), modelo: x.modelo, barreras: x.barreras.map((b) => `${b.categoria}/${b.gravedad}/${b.confianza}`) })),
    },
    E9_fluidez: {
      tareasLargas: largas.length,
      tareaLargaMax_ms: largas.length ? Math.max(...largas.map(([, d]) => d)) : 0,
      tareasDeMasDe500ms: largas.filter(([, d]) => d > 500).map(([inicio, d]) => ({ s: +((inicio - relojPagina0) / 1000).toFixed(1), ms: d })),
      tiempoEnTareasLargas_pct: +((100 * tiempoLargas) / Math.max(1, tTerminar)).toFixed(1),
      relojAvanza: activas.slice(1).every((m, i) => m.reloj !== activas[i].reloj),
      consola: consola.slice(0, 20),
    },
    E10_latencia_coste: {
      latencia_ms: estadistica(latencias),
      servidor_ms: estadistica(respondidos.map((x) => x.servidorMs)),
      respondidos: `${respondidos.length}/${escaneos.length}`,
      fallos: escaneos.filter((x) => x.status !== 200).map((x) => `${x.status} ${x.error ?? ''}`),
      modelos: respondidos.reduce((a, x) => ({ ...a, [x.modelo]: (a[x.modelo] ?? 0) + 1 }), {}),
      fotogramasPorMinutoA: +(enviadosA / minutosA).toFixed(1),
      jpeg_kB: estadistica(escaneos.map((x) => Math.round(x.jpegBytes / 1024))),
      tokensSalidaNormalizada: estadistica(salidaTokens),
      costeFotograma_usd_cotaInferior: +costeFotograma.toFixed(5),
      costeMinuto_usd_cotaInferior: +((costeFotograma * enviadosA) / minutosA).toFixed(4),
      costeMinuto_usd_segunLaApp: +((0.0034 * enviadosA) / minutosA).toFixed(4),
    },
    privacidad: {
      fotogramasGuardados: respondidos.filter((x) => x.fotoUrl).length,
      sinBarrerasNoGuardados: respondidos.filter((x) => !x.barreras.length && !x.inspeccionId).length,
      cajasDePrivacidad: respondidos.reduce((s, x) => s + x.privacidad, 0),
      fotos: [...new Set(respondidos.map((x) => x.fotoUrl).filter(Boolean))].slice(0, 12),
      columnasPublicasInspecciones: inspPublicas[0] ? Object.keys(inspPublicas[0]) : [],
      posicionDeInspeccionesLegibleConClavePublica: posicionLegible === 200,
    },
    descartes,
    ia,
    reportes,
    muestras: muestras.map((m) => ({ s: m.s, fase: m.fase, videoT: m.video?.t, fps: m.e.fpsLocal, locales: m.e.fotogramasLocales, enviados: m.e.enviados, respuestas: m.e.respuestas, errores: m.e.errores, hallazgos: m.e.hallazgos, enPanel: m.e.enPanel, motivo: m.e.ultimoMotivo, chips: m.chips, hoja: m.hoja, ultimo: m.ultimo, cobertura: m.cobertura, pistas: m.pistas })),
  }
  writeFileSync(join(dir, 'escaner.json'), JSON.stringify(resultado, null, 1))
  return resultado
}

// ---------- Pruebas adversas con la IA simulada (sin coste) ----------
const XSS = '<img src=x onerror="window.__xss=1">'
const analisisFalso = (texto = 'Valla de obra que ocupa la acera') => ({
  inspeccionId: null,
  fotoPath: null,
  fotoUrl: null,
  analisis: {
    escena: `${texto} ${XSS}`,
    barreras: [{ categoria: 'valla', descripcion: `${texto} ${XSS}<script>window.__xss=2</script>`, gravedad: 'bloquea', necesidades: ['silla_ruedas'], confianza: 0.92, evidencia: 'observado', recomendacion: `Retranquear ${XSS}`, caja: [300, 200, 800, 700], anchura_libre_cm: null }],
    privacidad: [],
    modelo: 'simulado-por-el-juez',
    duracionMs: 1200,
    apto_silla: false,
  },
})

async function escaneoAdverso(videoY4m, modo) {
  const dir = join(SALIDA, `adverso-${modo}`)
  mkdirSync(dir, { recursive: true })
  const navegador = await lanzar(asegurarY4m(videoY4m))
  const pos = posicionDe(9)
  const { ctx, pagina: p } = await contextoMovil(navegador, { posicion: pos, permisos: modo === 'singps' ? ['camera'] : ['geolocation', 'camera'] })
  const dialogos = []
  p.on('dialog', (d) => {
    dialogos.push(d.message().slice(0, 80))
    void d.dismiss()
  })
  const llamadas = { escanear: [], reportar: [] }
  let t0 = 0
  let modoIA = modo === '429' ? '429' : 'ok'
  // Modo «cola»: el envío al panel falla por falta de red (se guarda en el móvil) y, al volver la red, el servidor responde 429.
  let modoReporte = modo === 'cola' ? 'sin_red' : 'ok'
  await p.route('**/functions/v1/ia', async (ruta) => {
    const c = JSON.parse(ruta.request().postData() ?? '{}')
    const s = t0 ? +((Date.now() - t0) / 1000).toFixed(1) : 0
    if (c.accion === 'reportar' && modoReporte !== 'ok') {
      llamadas.reportar.push({ s, modo: modoReporte })
      if (modoReporte === 'sin_red') return ruta.abort('internetdisconnected')
      return ruta.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'Demasiadas peticiones seguidas. Espera unos minutos.' }) })
    }
    if (c.accion === 'reportar') {
      // Nunca llega al backend real: así no se ensucia el panel con textos maliciosos.
      llamadas.reportar.push({ s, barreras: c.barreras?.length, lat: c.lat ?? null })
      return ruta.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ids: ['00000000-0000-4000-8000-000000000000'], reutilizados: [], nuevos: 1, gestion: false }) })
    }
    llamadas.escanear.push({ s, modo: modoIA })
    if (modoIA === '429') return ruta.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'Demasiadas peticiones seguidas. Espera unos minutos.' }) })
    await espera(1200)
    return ruta.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(analisisFalso()) })
  })
  await p.goto(`${BASE}#/scan/directo`, { waitUntil: 'load' })
  await p.getByRole('button', { name: 'Empezar el escaneo' }).click()
  t0 = Date.now()
  const muestras = []
  const tomar = async (etiqueta) => {
    const m = await muestra(p)
    muestras.push({ s: +((Date.now() - t0) / 1000).toFixed(1), etiqueta, videoT: m.video?.t, chips: m.chips, hoja: m.hoja, enviados: m.e.enviados, errores: m.e.errores, hallazgos: m.e.hallazgos, enPanel: m.e.enPanel, pistas: m.pistas })
  }
  const extra = {}
  if (modo === 'cola') {
    for (let i = 0; i < 3; i++) await espera(4000), await tomar('envío sin red')
    extra.colaTrasFallo = await p.evaluate(() => JSON.parse(localStorage.getItem('aquapath.pendientes') ?? '[]').length)
    await p.locator('.escaner-resumen').click().catch(() => {})
    await espera(500)
    extra.listaSinRed = await p.locator('.escaner-lista li').allInnerTexts().catch(() => [])
    await p.screenshot({ path: join(dir, 'cola-sin-red.png') })
    await p.locator('.escaner-resumen').click().catch(() => {})
    // Vuelve la red, pero el servidor está al límite (429): ¿se conserva el aviso guardado?
    modoReporte = '429'
    await p.evaluate(() => window.dispatchEvent(new Event('online')))
    await espera(3000)
    extra.colaTras429 = await p.evaluate(() => JSON.parse(localStorage.getItem('aquapath.pendientes') ?? '[]').length)
    modoReporte = 'ok'
    await p.evaluate(() => window.dispatchEvent(new Event('online')))
    await espera(3000)
    extra.colaFinal = await p.evaluate(() => JSON.parse(localStorage.getItem('aquapath.pendientes') ?? '[]').length)
    extra.reportesTrasVolver = llamadas.reportar.length
    await tomar('tras volver')
  } else if (modo === 'sinred') {
    for (let i = 0; i < 3; i++) await espera(4000), await tomar('con red')
    await ctx.setOffline(true)
    // Sin red de verdad: la IA y el envío fallan con «Sin conexión».
    await p.unroute('**/functions/v1/ia')
    for (let i = 0; i < 6; i++) await espera(4000), await tomar('sin red')
    await p.screenshot({ path: join(dir, 'sin-red.png') })
    extra.colaLocal = await p.evaluate(() => JSON.parse(localStorage.getItem('aquapath.pendientes') ?? '[]').length)
  } else {
    for (let i = 0; i < 8; i++) await espera(4000), await tomar(modo)
    await p.screenshot({ path: join(dir, `${modo}.png`) })
  }
  await p.locator('.escaner-resumen').click().catch(() => {})
  await espera(600)
  await p.screenshot({ path: join(dir, `${modo}-hoja.png`) })
  extra.lista = await p.locator('.escaner-lista li').allInnerTexts().catch(() => [])
  await p.getByRole('button', { name: 'Terminar' }).click({ timeout: 10000 }).catch(() => {})
  await espera(2500)
  await p.screenshot({ path: join(dir, `${modo}-resumen.png`), fullPage: true })
  extra.resumen = (await p.locator('main').innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 14)
  extra.xss = await p.evaluate(() => window.__xss ?? null)
  extra.imagenesInyectadas = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.getAttribute('src') === 'x').length)
  extra.pistasTrasTerminar = await p.evaluate(() => (window.__flujos ?? []).flatMap((f) => f.getVideoTracks().map((t) => t.readyState)))
  if (modo === 'sinred') {
    // Vuelve la red: ¿se envía lo guardado? (el envío real se intercepta y no llega al backend)
    let reenviados = 0
    await p.route('**/functions/v1/ia', (ruta) => {
      reenviados++
      return ruta.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ids: ['00000000-0000-4000-8000-000000000001'], reutilizados: [], nuevos: 1 }) })
    })
    await ctx.setOffline(false)
    await espera(4000)
    extra.reenviadosAlVolverLaRed = reenviados
    extra.colaTrasVolver = await p.evaluate(() => JSON.parse(localStorage.getItem('aquapath.pendientes') ?? '[]').length)
  }
  await ctx.close()
  await navegador.close()
  const r = { modo, llamadas: { escanear: llamadas.escanear.length, reportar: llamadas.reportar.length, horasEscanear: llamadas.escanear.map((x) => x.s), reportes: llamadas.reportar }, dialogos, muestras, ...extra }
  writeFileSync(join(dir, `${modo}.json`), JSON.stringify(r, null, 1))
  return r
}

// ---------- Ejecución ----------
const resultados = []
const adversos = []
try {
  if (MODOS.includes('real'))
    for (const [k, v] of videos.entries()) {
      console.log(`\n▶ ${basename(v)} (fase A ${SEG_A} s + fase B ${SEG_B} s)`)
      resultados.push(await escaneoReal(v, k))
    }
  if (MODOS.includes('adversario'))
    for (const modo of (process.env.ADVERSOS || 'xss,singps,sinred,429').split(',')) {
      console.log(`\n▶ adverso: ${modo}`)
      adversos.push(await escaneoAdverso(videos[0], modo).catch((e) => ({ modo, error: String(e).slice(0, 300) })))
    }
} finally {
  const L = [`# Escáner en directo · evaluación automática del juez (${SELLO})`, '', `Web: ${BASE} · fase A ${SEG_A} s (GPS fijo, sin brújula) + fase B ${SEG_B} s (rumbo 0°→90° y GPS 8/16/24 m) · sistema ≈ ${tokensSistema} tokens`, '']
  for (const r of resultados) {
    L.push(`## ${r.video}`, '')
    L.push(`- E1 cámara: avance mínimo ${r.E1_camara.avanceMinimo_s_por_5s} s por cada 5 s; ${r.E1_camara.intervalosSinAvance} intervalos sin avance; pista viva hasta «Terminar»: ${r.E1_camara.pistaVivaHastaTerminar}; liberada al terminar: ${r.E1_camara.pistaLiberadaAlTerminar}`)
    L.push(`- E2 análisis: primer envío a los ${r.E2_analisis.primerEnvio_s} s; ${r.E2_analisis.respuestasConCamaraAbierta} respuestas con la cámara abierta (una cada ${r.E2_analisis.segundosPorRespuesta} s); fps local ${JSON.stringify(r.E2_analisis.fpsLocal)} (${r.E2_analisis.delegado}); muestras a 0 fps: ${r.E2_analisis.muestrasConFps0}`)
    L.push(`- E3 detecciones: primera barrera de la IA a los ${r.E3_detecciones.primeraBarreraIA_s} s; hallazgos ${JSON.stringify(r.E3_detecciones.hallazgosPorMuestra)}`)
    L.push(`- E4 perspectiva: ${r.E4_perspectiva.enviosPorEscenaNueva} envíos por escena nueva; giro 90° → análisis en ${r.E4_perspectiva.giro90_msHastaAnalisis} ms; GPS ${JSON.stringify(r.E4_perspectiva.gps)}; motivos ${JSON.stringify(r.E4_perspectiva.motivos)}`)
    L.push(`- E5 duplicados: ${r.E5_duplicados.entradasNuevasEnPanel} entradas nuevas en el panel (1.ª mitad ${r.E5_duplicados.primeraMitadA}, 2.ª mitad ${r.E5_duplicados.segundaMitadA}, fase B ${r.E5_duplicados.faseB}); reutilizadas ${r.E5_duplicados.reutilizadasPorElServidor}; categorías ${r.E5_duplicados.categoriasEnPanel.join(', ')}`)
    L.push(`- E6 información: plano «${r.E6_informacion.planoAria}»; cobertura «${r.E6_informacion.cobertura}»; lista: ${r.E6_informacion.lista.map((x) => x.replace(/\s+/g, ' ')).join(' | ')}`)
    L.push(`- E7 backend: ${r.E7_backend.vistosEnRest.length}/${r.E7_backend.idsSesion} en la REST pública (${r.E7_backend.antesDeTerminar} antes de «Terminar»), retraso ${JSON.stringify(r.E7_backend.retrasoRest_ms)} ms; estados ${r.E7_backend.estadosEnPanel.join(', ')}; la app dice ${r.E7_backend.dicePanelLaApp} en el panel`)
    L.push(`- E9 fluidez: ${r.E9_fluidez.tareasLargas} tareas largas, máx. ${r.E9_fluidez.tareaLargaMax_ms} ms, ${r.E9_fluidez.tiempoEnTareasLargas_pct} % del tiempo; reloj avanza: ${r.E9_fluidez.relojAvanza}`)
    L.push(`- E10: latencia ${JSON.stringify(r.E10_latencia_coste.latencia_ms)} ms; respondidos ${r.E10_latencia_coste.respondidos}; ${r.E10_latencia_coste.fotogramasPorMinutoA} fotogramas/min; modelos ${JSON.stringify(r.E10_latencia_coste.modelos)}; coste ≥ ${r.E10_latencia_coste.costeMinuto_usd_cotaInferior} $/min (la app estima ${r.E10_latencia_coste.costeMinuto_usd_segunLaApp})`)
    L.push(`- Privacidad: ${r.privacidad.fotogramasGuardados} fotogramas guardados, ${r.privacidad.sinBarrerasNoGuardados} sin barreras no guardados; columnas públicas de inspecciones: ${r.privacidad.columnasPublicasInspecciones.join(', ')}`)
    L.push(`- Hallazgos (para etiquetar): `, ...r.E8_contenido.hallazgos.map((h) => `  - ${h}`), `- Descartes: ${r.descartes.map((d) => `${d.id}→${d.status}`).join(', ') || 'ninguno'}`, '')
  }
  for (const a of adversos) L.push(`## Adverso: ${a.modo}`, '', '```json', JSON.stringify({ ...a, muestras: a.muestras?.slice(-3) }, null, 1).slice(0, 3000), '```', '')
  writeFileSync(join(SALIDA, 'resumen.md'), L.join('\n'))
  writeFileSync(join(SALIDA, 'escaner.json'), JSON.stringify({ resultados: resultados.map((r) => ({ ...r, ia: undefined, muestras: undefined })), adversos }, null, 1))
  console.log(`\nInforme: ${join(SALIDA, 'resumen.md')}`)
}
