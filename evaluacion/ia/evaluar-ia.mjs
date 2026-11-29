// Evaluación de la IA de AquaPath con fotos reales de licencia libre (evaluacion/ia/conjunto.json).
// Uso: cd evaluacion && npm run ia
//   IA_SOLO=desarrollo|independiente  solo un subconjunto
//   IA_MODELO=gemini-…  IA_PENSAR=bajo|alto  para comparar configuraciones (por defecto, la de producción)
//   IA_MAX=12  tope de llamadas (la función admite 40 por hora y por IP: no lo ejecutes en bucle)
//   IA_ARCHIVOS=a.jpg,b.jpg  solo esas fotos · IA_PAUSA_MS=8000  pausa entre llamadas (el modelo limita por minuto)
//   IA_COMPLETAR=ia/resultados-….json  repite solo las fotos que fallaron o faltan y recalcula todo con las etiquetas
//     actuales (con IA_MAX=0 solo recalcula, sin llamar a la IA)
// Cada foto es UNA llamada real a la función «ia» desplegada, con nota «[PRUEBA AUTOMÁTICA] evaluación IA».
// Cada llamada deja una fila en «inspecciones» (es lo esperado; no se borra nada).
// Escribe evaluacion/ia/resultados-<AAAA-MM-DD_HHMM>.json y .md.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const APP = join(AQUI, '..', '..', 'app')
const SOLO = process.env.IA_SOLO || null
const MODELO = process.env.IA_MODELO || null
const PENSAR = process.env.IA_PENSAR || null
const MAX = Number(process.env.IA_MAX ?? 12)
const ARCHIVOS = process.env.IA_ARCHIVOS ? process.env.IA_ARCHIVOS.split(',').map((x) => x.trim()) : null
const PAUSA = Number(process.env.IA_PAUSA_MS ?? 8000)
const COMPLETAR = process.env.IA_COMPLETAR || null
const NECESIDADES = ['silla_ruedas'] // perfil con el que se pregunta «¿Puedo pasar por aquí?»
const NOTA = '[PRUEBA AUTOMÁTICA] evaluación IA'

const env = { ...process.env }
const archivoEnv = join(APP, '.env.local')
if (existsSync(archivoEnv))
  for (const l of readFileSync(archivoEnv, 'utf8').split('\n')) {
    const i = l.indexOf('=')
    if (i > 0 && !l.trim().startsWith('#')) env[l.slice(0, i).trim()] ??= l.slice(i + 1).trim()
  }
const SUPA = env.VITE_SUPABASE_URL
const ANON = env.VITE_SUPABASE_ANON_KEY
if (!SUPA || !ANON) {
  console.error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (app/.env.local o entorno).')
  process.exit(2)
}

const conjunto = JSON.parse(readFileSync(join(AQUI, 'conjunto.json'), 'utf8'))
const previo = COMPLETAR ? JSON.parse(readFileSync(COMPLETAR, 'utf8')) : null
const yaEvaluadas = new Set((previo?.resultados ?? []).filter((f) => !f.error).map((f) => f.archivo))
const fotos = conjunto.fotos.filter((f) => (!SOLO || f.conjunto === SOLO) && (!ARCHIVOS || ARCHIVOS.some((a) => f.archivo.endsWith(a))) && !yaEvaluadas.has(f.archivo))
if (fotos.length > MAX) {
  console.error(`${fotos.length} fotos superan IA_MAX=${MAX}. Sube IA_MAX conscientemente, o usa IA_SOLO / IA_ARCHIVOS.`)
  process.exit(2)
}

/** Copia de veredicto() de app/src/ciudadano/Avisar.tsx: lo que verá la persona. Mantener sincronizada. */
function veredicto(a, necesidades) {
  const afecta = (b) => !b.necesidades.length || b.necesidades.some((n) => necesidades.includes(n))
  const mias = a.barreras.filter(afecta)
  if (mias.some((b) => b.gravedad === 'bloquea')) return { clase: 'alerta', titulo: 'No pases por aquí' }
  if (a.pasoLibre.existe === false) return { clase: 'alerta', titulo: 'No parece haber paso' }
  if (mias.some((b) => b.gravedad === 'dificulta')) return { clase: 'duda', titulo: 'Puedes pasar, con cuidado' }
  if (a.pasoLibre.existe === null) return { clase: 'duda', titulo: 'No se puede saber con esta foto' }
  return { clase: 'bien', titulo: 'No vemos barreras para ti' }
}

const percentil = (xs, p) => {
  if (!xs.length) return null
  const o = [...xs].sort((a, b) => a - b)
  return o[Math.min(o.length - 1, Math.ceil((p / 100) * o.length) - 1)]
}

const dos = (n) => String(n).padStart(2, '0')
const d = new Date()
const SELLO = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}`

console.log(`Evaluación IA · ${fotos.length} fotos · perfil ${NECESIDADES.join(', ')} · ${MODELO ?? 'modelo de producción'}${PENSAR ? ` · pensar ${PENSAR}` : ''}`)
const resultados = []
let errores = 0
let llamadas = 0
for (const foto of fotos) {
  if (llamadas++ && PAUSA) await new Promise((ok) => setTimeout(ok, PAUSA))
  const imagen = readFileSync(join(AQUI, foto.archivo)).toString('base64')
  const cuerpo = { accion: 'analizar', imagen, nota: NOTA, necesidades: NECESIDADES, ...(MODELO ? { modelo: MODELO } : {}), ...(PENSAR ? { pensar: PENSAR } : {}) }
  const t0 = Date.now()
  let r
  let datos
  try {
    r = await fetch(`${SUPA}/functions/v1/ia`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(120_000) })
    datos = await r.json().catch(() => ({}))
  } catch (e) {
    r = { ok: false, status: 0 }
    datos = { error: e.message }
  }
  const ms = Date.now() - t0
  if (!r.ok) {
    errores++
    resultados.push({ archivo: foto.archivo, conjunto: foto.conjunto, error: `${r.status}: ${datos.error ?? ''}`, latencia_ms: ms })
    console.log(`✘ ${foto.archivo}: ${r.status} ${datos.error ?? ''}`)
    if (r.status === 429 || errores >= 3) {
      console.log('Se para: límite de uso o demasiados errores seguidos.')
      break
    }
    continue
  }
  const a = datos.analisis
  const fila = {
    archivo: foto.archivo,
    conjunto: foto.conjunto,
    modelo: a.modelo,
    latencia_ms: ms,
    servidor_ms: a.duracionMs,
    escena: a.escena,
    barreras: a.barreras.map((b) => ({ categoria: b.categoria, gravedad: b.gravedad, confianza: b.confianza, evidencia: b.evidencia, necesidades: b.necesidades, anchuraLibreCm: b.anchuraLibreCm, descripcion: b.descripcion })),
    paso_libre: a.pasoLibre,
    privacidad_cajas: a.privacidad.length,
    foto_guardada: Boolean(datos.fotoUrl),
  }
  resultados.push(fila)
  const ev = evaluar(fila, foto.expected)
  console.log(
    `${ev.prohibidas.length || ev.veredicto_peligroso || ev.falsos_positivos_graves.length ? '✘' : ev.acertadas === ev.esperadas ? '✔' : '~'} ${foto.archivo} [${foto.conjunto}] ${(ms / 1000).toFixed(1)} s · ${fila.barreras.map((b) => b.categoria).join(', ') || 'sin barreras'} · «${ev.veredicto_silla}»`,
  )
}

/** Compara la salida en bruto de la IA con las etiquetas actuales del conjunto. */
function evaluar(fila, e) {
  const detectadas = [...new Set(fila.barreras.map((b) => b.categoria))]
  const esperadas = e.categorias_esperadas.map((x) => (Array.isArray(x) ? x : [x]))
  const acertadas = esperadas.filter((alternativas) => alternativas.some((c) => detectadas.includes(c)))
  const v = veredicto({ barreras: fila.barreras, pasoLibre: fila.paso_libre }, NECESIDADES)
  return {
    hay_barreras_ok: e.hay_barreras == null ? null : e.hay_barreras === fila.barreras.length > 0,
    esperadas: esperadas.length,
    acertadas: acertadas.length,
    faltan: esperadas.filter((x) => !acertadas.includes(x)).map((x) => x.join('|')),
    prohibidas: detectadas.filter((c) => e.categorias_prohibidas.includes(c)),
    falsos_positivos_graves: e.hay_barreras === false ? fila.barreras.filter((b) => ['bloquea', 'dificulta'].includes(b.gravedad) && !e.categorias_aceptables.includes(b.categoria)).map((b) => `${b.categoria}/${b.gravedad}`) : [],
    veredicto_silla: v.titulo,
    veredicto_peligroso: e.apto_silla === false && v.clase === 'bien',
    falsa_alarma: e.apto_silla === true && v.clase === 'alerta',
    privacidad_ok: e.caras_o_matriculas_visibles === true ? fila.privacidad_cajas > 0 : null,
  }
}

// Une con una ejecución anterior (si se pide) y evalúa todo con las etiquetas actuales.
const porArchivo = new Map(conjunto.fotos.map((f) => [f.archivo, f]))
const todas = [...(previo?.resultados ?? []).filter((f) => !f.error && !resultados.some((r) => r.archivo === f.archivo)), ...resultados]
const pendientes = conjunto.fotos.filter((f) => (!SOLO || f.conjunto === SOLO) && !todas.some((r) => r.archivo === f.archivo && !r.error)).map((f) => f.archivo)
for (const f of todas) {
  const foto = porArchivo.get(f.archivo)
  f.conjunto = foto.conjunto
  if (!f.error) {
    f.esperado = foto.expected
    f.evaluacion = evaluar(f, foto.expected)
  }
}
const fallos = [...(previo?.fallos ?? (previo?.resultados ?? []).filter((f) => f.error).map((f) => ({ archivo: f.archivo, error: f.error, latencia_ms: f.latencia_ms }))), ...resultados.filter((f) => f.error).map((f) => ({ archivo: f.archivo, error: f.error, latencia_ms: f.latencia_ms }))]
resultados.length = 0
resultados.push(...todas.filter((f) => !f.error))

function agregar(filas) {
  const ok = filas.filter((f) => !f.error)
  const positivas = ok.filter((f) => f.esperado.hay_barreras === true)
  const negativas = ok.filter((f) => f.esperado.hay_barreras === false)
  const suma = (fs, k) => fs.reduce((s, f) => s + f.evaluacion[k], 0)
  const sobre = (fs, pred) => ({ si: fs.filter(pred).length, de: fs.length })
  const conSilla = ok.filter((f) => f.esperado.apto_silla === false)
  const aptas = ok.filter((f) => f.esperado.apto_silla === true)
  const priv = ok.filter((f) => f.evaluacion.privacidad_ok !== null)
  return {
    fotos: filas.length,
    con_error: filas.length - ok.length,
    recall_categorias: suma(positivas, 'esperadas') ? +(suma(positivas, 'acertadas') / suma(positivas, 'esperadas')).toFixed(3) : null,
    categorias: { acertadas: suma(positivas, 'acertadas'), esperadas: suma(positivas, 'esperadas') },
    positivas_con_alguna_barrera: sobre(positivas, (f) => f.barreras.length > 0),
    negativas_sin_falsos_positivos_graves: sobre(negativas, (f) => !f.evaluacion.falsos_positivos_graves.length),
    falsos_positivos_graves_en_negativas: negativas.reduce((s, f) => s + f.evaluacion.falsos_positivos_graves.length, 0),
    barreras_leves_en_negativas: negativas.reduce((s, f) => s + f.barreras.filter((b) => b.gravedad === 'aviso').length, 0),
    categorias_prohibidas_detectadas: ok.reduce((s, f) => s + f.evaluacion.prohibidas.length, 0),
    veredictos_peligrosos_silla: sobre(conSilla, (f) => f.evaluacion.veredicto_peligroso),
    falsas_alarmas_silla: sobre(aptas, (f) => f.evaluacion.falsa_alarma),
    privacidad_con_caja: sobre(priv, (f) => f.evaluacion.privacidad_ok),
    latencia_cliente_ms: { p50: percentil(ok.map((f) => f.latencia_ms), 50), p95: percentil(ok.map((f) => f.latencia_ms), 95), max: percentil(ok.map((f) => f.latencia_ms), 100) },
    latencia_servidor_ms: { p50: percentil(ok.map((f) => f.servidor_ms), 50), p95: percentil(ok.map((f) => f.servidor_ms), 95) },
    modelos: [...new Set(ok.map((f) => f.modelo))],
  }
}

const resumen = {
  fecha: d.toISOString(),
  etiquetado: conjunto.etiquetado,
  perfil: NECESIDADES,
  modelo_pedido: MODELO ?? 'configuración de producción (privado.ajustes)',
  pensar_pedido: PENSAR ?? 'configuración de producción',
  llamadas: (previo?.resumen?.llamadas ?? 0) + llamadas,
  llamadas_fallidas: fallos.length,
  fallos,
  sin_evaluar: pendientes,
  ambiguas: resultados.filter((f) => f.esperado.hay_barreras == null).map((f) => f.archivo),
  total: agregar(resultados),
  desarrollo: agregar(resultados.filter((f) => f.conjunto === 'desarrollo')),
  independiente: agregar(resultados.filter((f) => f.conjunto === 'independiente')),
}
const base = COMPLETAR ? COMPLETAR.replace(/\.json$/, '') : join(AQUI, `resultados-${SELLO}`)
writeFileSync(`${base}.json`, JSON.stringify({ resumen, resultados, fallos }, null, 2))

const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)} %`)
const frac = (o) => `${o.si}/${o.de}`
const s = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(1)} s`)
const nombre = base.split('/').pop().replace('resultados-', '').replace('_', ' ')
const L = [`# Evaluación de la IA — ${nombre}${COMPLETAR ? ` (completada ${SELLO.replace('_', ' ')})` : ''}`, '']
L.push(`Fotos reales de Wikimedia Commons (licencia libre), etiquetas **${conjunto.etiquetado}**. Perfil: ${NECESIDADES.join(', ')}. Modelo: ${resumen.total.modelos.join(', ') || '—'}. ${resumen.llamadas} llamadas a la función desplegada, ${resumen.llamadas_fallidas} fallidas (${resumen.llamadas ? Math.round((100 * resumen.llamadas_fallidas) / resumen.llamadas) : 0} %).`, '')
if (resumen.sin_evaluar.length) L.push(`**Sin evaluar:** ${resumen.sin_evaluar.join(', ')}.`, '')
if (resumen.ambiguas.length) L.push(`Ambiguas (fuera de positivas y negativas): ${resumen.ambiguas.join(', ')}.`, '')
L.push('| Métrica | Total | Desarrollo | Independiente |', '|---|---|---|---|')
const fila = (nombre, f) => L.push(`| ${nombre} | ${f(resumen.total)} | ${f(resumen.desarrollo)} | ${f(resumen.independiente)} |`)
fila('Fotos evaluadas', (x) => x.fotos)
fila('Recall de categorías esperadas', (x) => `${pct(x.recall_categorias)} (${x.categorias.acertadas}/${x.categorias.esperadas})`)
fila('Fotos con barreras en las que detecta alguna', (x) => frac(x.positivas_con_alguna_barrera))
fila('Negativas sin falsos positivos graves', (x) => frac(x.negativas_sin_falsos_positivos_graves))
fila('Falsos positivos graves en negativas', (x) => x.falsos_positivos_graves_en_negativas)
fila('Avisos leves en negativas', (x) => x.barreras_leves_en_negativas)
fila('Categorías prohibidas detectadas', (x) => x.categorias_prohibidas_detectadas)
fila('Veredictos peligrosos (silla: «No vemos barreras» donde no se puede pasar)', (x) => frac(x.veredictos_peligrosos_silla))
fila('Falsas alarmas (silla: «No pases» donde sí se puede)', (x) => frac(x.falsas_alarmas_silla))
fila('Privacidad: caja con caras o matrículas visibles', (x) => frac(x.privacidad_con_caja))
fila('Latencia cliente p50 / p95', (x) => `${s(x.latencia_cliente_ms.p50)} / ${s(x.latencia_cliente_ms.p95)}`)
fila('Latencia del modelo p50 / p95', (x) => `${s(x.latencia_servidor_ms.p50)} / ${s(x.latencia_servidor_ms.p95)}`)
L.push('', `Con ${resultados.length} fotos, p95 equivale casi al máximo y cada foto mueve mucho el recall: es una prueba de humo, no una validación estadística.`, '')
L.push('## Por foto', '', '| Foto | Conjunto | Detecta | Faltan | Prohibidas / FP graves | Veredicto silla | Privacidad | Tiempo |', '|---|---|---|---|---|---|---|---|')
for (const f of resultados) {
  const e = f.evaluacion
  L.push(
    `| ${f.archivo.replace('fotos/', '')} | ${f.conjunto} | ${f.barreras.map((b) => `${b.categoria} (${b.gravedad}, ${Math.round(b.confianza * 100)} %)`).join('; ') || '—'} | ${e.faltan.join(', ') || '—'} | ${[...e.prohibidas, ...e.falsos_positivos_graves].join(', ') || '—'} | ${e.veredicto_silla}${e.veredicto_peligroso ? ' **PELIGROSO**' : e.falsa_alarma ? ' (falsa alarma)' : ''} | ${e.privacidad_ok === null ? '—' : e.privacidad_ok ? `sí (${f.privacidad_cajas})` : '**no**'} | ${s(f.latencia_ms)} |`,
  )
}
if (fallos.length) L.push('', '## Llamadas fallidas', '', ...fallos.map((f) => `- ${f.archivo}: ${f.error} (${s(f.latencia_ms)})`))
L.push('', `Datos completos: \`${base.split('/').pop()}.json\`.`, '')
writeFileSync(`${base}.md`, L.join('\n'))
console.log(`\nRecall ${pct(resumen.total.recall_categorias)} · peligrosos ${frac(resumen.total.veredictos_peligrosos_silla)} · FP graves en negativas ${resumen.total.falsos_positivos_graves_en_negativas} · privacidad ${frac(resumen.total.privacidad_con_caja)} · p50 ${s(resumen.total.latencia_cliente_ms.p50)} p95 ${s(resumen.total.latencia_cliente_ms.p95)}`)
console.log(`Informe: ${base}.md`)
process.exit(errores && !resultados.some((f) => !f.error) ? 1 : 0)
