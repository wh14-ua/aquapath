// Rutas peatonales reales con Valhalla (OpenStreetMap): perfiles accesibles, zonas excluidas y evidencia por tramo.
import { booleanIntersects, booleanPointInPolygon, lineString, point, polygon } from '@turf/turf'
import { config } from './config'
import { aEvitar, afectaA, anillo, anilloObra, distanciaALineaM, NOMBRE_CATEGORIA, vigente } from './obstaculos'
import { costePeatonal, margenRuidoM, tiene } from './perfil'
import type { AvisoRuta, Evidencia, LonLat, Obra, Obstaculo, Paso, Perfil, Ruta, Tramo } from './tipos'

/** Decodifica la polilínea con 6 decimales de Valhalla a [lon, lat]. */
export function decodificar(texto: string, precision = 6): LonLat[] {
  const factor = 10 ** precision
  const puntos: LonLat[] = []
  let i = 0
  let lat = 0
  let lon = 0
  while (i < texto.length) {
    for (const eje of [0, 1]) {
      let resultado = 0
      let desplazamiento = 0
      let byte: number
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

const VALENCIANO = /^(Carrer|Avinguda|Plaça|Passeig|Camí|Travessia|Pujada|Baixada|Glorieta de la|Rambla de la)\b/i

/** Alicante rotula en valenciano y castellano («Carrer X / Calle X»): se dice una sola vez, en castellano. */
export function nombreCalle(nombre: string): string {
  const partes = [...new Set(nombre.split('/').map((x) => x.trim()).filter(Boolean))]
  return partes.find((x) => !VALENCIANO.test(x)) ?? partes[0] ?? nombre
}

/**
 * Valhalla en español llama «calzada» a la acera (en España, calzada es por donde van los coches)
 * y deja restos en inglés. Para una persona que va a pie esto confunde: se corrige antes de mostrarlo o leerlo.
 */
export function limpiarInstruccion(texto: string, calles: string[] = []): string {
  // Primero, los nombres que Valhalla dice tal cual (unidos con «/»); después, cualquier otro nombre doble.
  for (const n of calles.filter((x) => x.includes('/')).sort((a, b) => b.length - a.length)) texto = texto.split(n).join(nombreCalle(n))
  return texto
    .replace(/[^.,]*\/[^.,]*/g, (trozo) => {
      const m = trozo.match(/^(.*\b(?:hacia|por|en|a)\s+)?(.*)$/)
      return m ? `${m[1] ?? ''}${nombreCalle(m[2])}` : trozo
    })
    .replace(/\bthe crosswalk\b/gi, 'el paso de peatones')
    .replace(/\bthe (sidewalk|walkway|footway)\b/gi, 'la acera')
    .replace(/\bthe steps\b/gi, 'las escaleras')
    .replace(/\bla calzada\b/g, 'la acera')
    .replace(/\blas calzadas\b/g, 'las aceras')
    .replace(TUTEO, (_, antes: string, verbo: string) => antes + (verbo[0] === verbo[0].toUpperCase() ? TU[verbo.toLowerCase()].replace(/^./, (c) => c.toUpperCase()) : TU[verbo.toLowerCase()]))
    .replace(/\b([Ss])u destino\b/g, (_, s: string) => (s === 'S' ? 'Tu destino' : 'tu destino'))
    .replace(/\b([Hh])a llegado\b/g, '$1as llegado')
    .replace(/\b([Ll])legará\b/g, '$1legarás')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Valhalla habla de usted; la app, de tú. Solo verbos al principio de una frase o tras «y», «luego» o una coma. */
const TU: Record<string, string> = {
  diríjase: 'dirígete', gire: 'gira', continúe: 'continúa', manténgase: 'mantente', tome: 'toma', salga: 'sal',
  cruce: 'cruza', siga: 'sigue', entre: 'entra', use: 'usa', suba: 'sube', baje: 'baja', haga: 'haz', camine: 'camina',
}
const TUTEO = new RegExp(`(^|[.;:]\\s+|,\\s+|\\by\\s+|\\bluego\\s+)(${Object.keys(TU).join('|')})\\b`, 'gi')

/** Distancia redondeada y dicha como la diría una persona. */
export function distanciaHablada(m: number): string {
  if (m < 15) return 'unos pasos'
  if (m < 100) return `unos ${Math.round(m / 10) * 10} metros`
  if (m < 1000) return `unos ${Math.round(m / 50) * 50} metros`
  return `${(m / 1000).toFixed(1).replace('.', ',')} kilómetros`
}

/** Lectura fácil: una acción y una distancia. Tipos de maniobra de Valhalla. */
export function instruccionFacil(tipo: number, distanciaM: number, calle?: string): string {
  const donde = calle ? ` por ${calle}` : ''
  const sigue = distanciaM >= 15 ? ` Luego sigue ${distanciaHablada(distanciaM)}.` : ''
  switch (tipo) {
    case 1:
    case 2:
    case 3:
      return `Empieza a caminar${donde}. Sigue ${distanciaHablada(distanciaM)}.`
    case 4:
    case 5:
    case 6:
      return 'Has llegado.'
    case 9:
    case 10:
    case 11:
    case 18:
    case 20:
    case 23:
      return `Gira a la derecha${donde}.${sigue}`
    case 14:
    case 15:
    case 16:
    case 19:
    case 21:
    case 24:
      return `Gira a la izquierda${donde}.${sigue}`
    case 12:
    case 13:
      return 'Da la vuelta.'
    case 26:
      return `Entra en la rotonda y sigue la acera.${sigue}`
    case 39:
      return 'Atención: hay escaleras.'
    case 38:
      return 'Toma el ascensor.'
    default:
      return `Sigue recto${donde} ${distanciaHablada(distanciaM)}.`
  }
}

interface DatosRuta {
  obstaculos: Obstaculo[]
  obras: Obra[]
}

function peticion(origen: LonLat, destino: LonLat, perfil: Perfil, exclusiones: LonLat[][]) {
  return {
    locations: [
      { lon: origen[0], lat: origen[1] },
      { lon: destino[0], lat: destino[1] },
    ],
    costing: 'pedestrian',
    costing_options: { pedestrian: costePeatonal(perfil) },
    exclude_polygons: exclusiones,
    alternates: 2,
    directions_options: { language: 'es-ES', units: 'kilometers' },
  }
}

async function pedirValhalla(cuerpo: unknown, senal?: AbortSignal) {
  const url = `${config.valhalla}/route?json=${encodeURIComponent(JSON.stringify(cuerpo))}`
  const r = await fetch(url, { signal: senal })
  const datos = await r.json().catch(() => null)
  if (!r.ok || !datos?.trip) {
    const sinRuta = datos?.error_code === 442 || /no path|no route|no suitable/i.test(datos?.error ?? '')
    throw new ErrorDeRuta(sinRuta ? 'sin_ruta' : 'servicio', datos?.error ?? `Error ${r.status}`)
  }
  return datos
}

export class ErrorDeRuta extends Error {
  constructor(public tipo: 'sin_ruta' | 'servicio' | 'sin_conexion', mensaje: string) {
    super(mensaje)
  }
}

function aRuta(trip: any, id: string): Ruta {
  const geometria: LonLat[] = []
  const pasos: Paso[] = []
  for (const tramo of trip.legs ?? []) {
    const base = geometria.length
    const forma = decodificar(tramo.shape)
    geometria.push(...forma)
    for (const m of tramo.maneuvers ?? []) {
      const distanciaM = Math.round((m.length ?? 0) * 1000)
      const calle = Array.isArray(m.street_names) && m.street_names[0] ? nombreCalle(m.street_names[0]) : undefined
      pasos.push({
        instruccion: limpiarInstruccion(m.instruction ?? '', [...(m.street_names ?? []), ...(m.begin_street_names ?? [])]),
        facil: instruccionFacil(m.type, distanciaM, calle),
        distanciaM,
        duracionS: Math.round(m.time ?? 0),
        tipo: m.type,
        inicio: forma[m.begin_shape_index] ?? forma[0],
        indiceInicio: base + (m.begin_shape_index ?? 0),
      })
    }
  }
  return {
    id,
    distanciaM: Math.round((trip.summary?.length ?? 0) * 1000),
    duracionS: Math.round(trip.summary?.time ?? 0),
    geometria,
    pasos,
    tramos: [{ desde: 0, hasta: Math.max(0, geometria.length - 1), evidencia: 'cartografia' }],
    avisos: [],
    motor: 'Valhalla · OpenStreetMap',
  }
}

const RECIENTE_MS = 48 * 3600_000

/**
 * Evidencia de cada tramo: «inspeccionada» si pasa por un itinerario comprobado en persona hace menos de 48 h,
 * «incierta» si pasa junto a un aviso sin confirmar, «cartografia» en el resto (solo datos de OpenStreetMap).
 */
export function clasificar(ruta: Ruta, datos: DatosRuta, ahora = Date.now()): Tramo[] {
  const verificados = datos.obras
    .filter((o) => o.inspeccionadaEn && ahora - Date.parse(o.inspeccionadaEn) < RECIENTE_MS)
    .flatMap((o) => o.pasosVerificados)
  const dudosos = datos.obstaculos.filter((o) => o.estado === 'detectado')
  const evidencia = (p: LonLat): Evidencia => {
    if (dudosos.some((o) => distanciaALineaM(o.posicion, [p, p]) < o.radioM + 8)) return 'incierta'
    if (verificados.some((l) => distanciaALineaM(p, l) < 8)) return 'inspeccionada'
    return 'cartografia'
  }
  const tramos: Tramo[] = []
  for (let i = 0; i < ruta.geometria.length - 1; i++) {
    const a = ruta.geometria[i]
    const b = ruta.geometria[i + 1]
    const medio: LonLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const e = evidencia(medio)
    const ultimo = tramos[tramos.length - 1]
    if (ultimo && ultimo.evidencia === e) ultimo.hasta = i + 1
    else tramos.push({ desde: i, hasta: i + 1, evidencia: e })
  }
  return tramos.length ? tramos : ruta.tramos
}

/** Avisos de lo que queda cerca de la ruta: sin confirmar, cosas que solo dificultan, obras al lado. */
export function avisosDe(ruta: Ruta, datos: DatosRuta, perfil: Perfil, evitados: Obstaculo[]): AvisoRuta[] {
  const avisos: AvisoRuta[] = []
  const ids = new Set(evitados.map((o) => o.id))
  for (const o of datos.obstaculos) {
    if (ids.has(o.id) || (o.estado !== 'confirmado' && o.estado !== 'detectado')) continue
    const d = distanciaALineaM(o.posicion, ruta.geometria)
    if (d > o.radioM + 12) continue
    const nombre = NOMBRE_CATEGORIA[o.categoria]
    avisos.push(
      o.estado === 'detectado'
        ? { tipo: 'sin_confirmar', texto: `${nombre}: aviso sin confirmar junto a tu ruta`, posicion: o.posicion, obstaculoId: o.id }
        : { tipo: 'obra_cerca', texto: `${nombre} en tu ruta: ${o.gravedad === 'aviso' ? 'conviene saberlo' : 'pasa con cuidado'}`, posicion: o.posicion, obstaculoId: o.id },
    )
  }
  for (const o of evitados) avisos.push({ tipo: 'evitado', texto: `Evitamos: ${NOMBRE_CATEGORIA[o.categoria].toLowerCase()}`, posicion: o.posicion, obstaculoId: o.id })
  if (!tiene(perfil, 'silla_ruedas', 'sin_escaleras') && ruta.pasos.some((p) => p.tipo === 39))
    avisos.push({ tipo: 'escaleras', texto: 'La ruta tiene escaleras' })
  return avisos
}

export interface ResultadoRutas {
  rutas: Ruta[]
  /** true si no se pudo esquivar todo lo que dificulta y se ha vuelto a calcular evitando solo lo que bloquea. */
  relajada: boolean
  evitados: Obstaculo[]
  /** Quiere evitar el ruido, pero no había camino lejos de las obras: obra más cercana a la primera ruta y a cuántos metros pasa. */
  ruido?: { obra: string; distanciaM: number } | null
}

/** Metros alrededor de la salida y la llegada en los que un obstáculo puede anular el tramo donde está la persona. */
const JUNTO_A_EXTREMO_M = 50

const cerrar = (a: LonLat[]): LonLat[] => (a.length && (a[0][0] !== a[a.length - 1][0] || a[0][1] !== a[a.length - 1][1]) ? [...a, a[0]] : a)

/** ¿Pasa la línea por dentro de la zona (un vértice dentro o un tramo que corta el borde)? */
export function cruzaZona(linea: LonLat[], zona: LonLat[]): boolean {
  const anilloCerrado = cerrar(zona)
  if (anilloCerrado.length < 4 || !linea.length) return false
  const pol = polygon([anilloCerrado])
  return linea.length === 1 ? booleanPointInPolygon(point(linea[0]), pol) : booleanIntersects(lineString(linea), pol)
}

/** Metros entre una línea y una zona (0 si la cruza). Entre tramos que no se cortan, lo más cerca siempre es un vértice. */
export function distanciaAZonaM(linea: LonLat[], zona: LonLat[]): number {
  if (cruzaZona(linea, zona)) return 0
  let min = Infinity
  for (const p of linea) min = Math.min(min, distanciaALineaM(p, zona))
  for (const p of zona) min = Math.min(min, distanciaALineaM(p, linea))
  return min
}

/** Texto cuando no se ha podido evitar el ruido de una obra. */
export function textoRuido(distanciaM: number): string {
  return `No hay forma de evitar el ruido de la obra: esta ruta pasa ${distanciaM < 5 ? 'junto a ella' : `a unos ${Math.round(distanciaM / 5) * 5} m`}.`
}

/**
 * Calcula rutas reales. Primero evita todo lo que afecta a la persona; si no hay camino, solo lo que bloquea.
 * Valhalla excluye calles enteras: un obstáculo junto a la persona (que suele avisar desde allí) puede dejarla
 * «encerrada». Último intento: sin excluir lo que está junto a la salida o la llegada, y se descarta cualquier
 * ruta que pase por ello. Nunca se devuelve una ruta que atraviese un obstáculo que bloquea.
 * Alejarse del ruido es una preferencia, no un muro: si la salida o la llegada están junto a una obra, esa obra se
 * excluye solo por su zona vallada; si aun así no hay camino, se calcula sin margen de ruido y la ruta lo dice.
 */
export async function calcularRutas(origen: LonLat, destino: LonLat, perfil: Perfil, datos: DatosRuta, senal?: AbortSignal): Promise<ResultadoRutas> {
  const margen = margenRuidoM(perfil)
  const activas = datos.obras.filter((o) => o.estado === 'activa' && o.zona.length >= 3)
  const zonas = (margenDe: (o: Obra) => number) => activas.map((o) => anilloObra(o, margenDe(o)))
  const encierra = (o: Obra) => [origen, destino].some((p) => cruzaZona([p], anilloObra(o, margen)))
  const variantes = [{ obras: zonas(() => margen), ruido: false }]
  if (margen > 0) {
    if (activas.some(encierra)) variantes.push({ obras: zonas((o) => (encierra(o) ? 0 : margen)), ruido: true })
    variantes.push({ obras: zonas(() => 0), ruido: true })
  }
  const sinMargen = variantes[variantes.length - 1]
  const junto = (o: Obstaculo) => distanciaALineaM(o.posicion, [origen, origen]) < JUNTO_A_EXTREMO_M || distanciaALineaM(o.posicion, [destino, destino]) < JUNTO_A_EXTREMO_M
  const intentos = [
    ...variantes.map((v) => ({ ...v, estricto: true, cerca: true })),
    { ...sinMargen, estricto: false, cerca: true },
    { ...sinMargen, estricto: false, cerca: false },
  ]
  for (const { obras, ruido, estricto, cerca } of intentos) {
    const todos = aEvitar(datos.obstaculos, perfil, estricto)
    const evitados = cerca ? todos : todos.filter((o) => !junto(o))
    const vigilar = cerca ? [] : todos.filter(junto)
    if (!cerca && !vigilar.length) break
    const exclusiones = [...obras, ...evitados.map((o) => anillo(o))]
    try {
      const d = await pedirValhalla(peticion(origen, destino, perfil, exclusiones), senal)
      const viajes = [d.trip, ...(d.alternates ?? []).map((a: any) => a.trip)].filter(Boolean)
      let rutas = viajes.map((t: any, i: number) => aRuta(t, `r${i}`))
      // Lo que no se ha podido excluir no se puede atravesar: esas rutas se descartan.
      rutas = rutas.filter((r) => vigilar.every((o) => distanciaALineaM(o.posicion, r.geometria) > o.radioM + 2))
      if (!rutas.length) throw new ErrorDeRuta('sin_ruta', 'Todas las rutas pasan por un obstáculo junto a la salida o la llegada')
      // Sin margen de ruido: cada ruta dice a cuántos metros pasa de la obra más cercana.
      const cercana = (r: Ruta) => activas.map((o) => ({ obra: o, d: distanciaAZonaM(r.geometria, o.zona) })).sort((a, b) => a.d - b.d)[0]
      rutas = rutas.map((r) => {
        const avisos = avisosDe(r, datos, perfil, [...evitados, ...vigilar])
        const c = ruido ? cercana(r) : undefined
        if (c && c.d < margen) avisos.unshift({ tipo: 'obra_cerca', texto: textoRuido(c.d) })
        return { ...r, tramos: clasificar(r, datos), avisos }
      })
      if (tiene(perfil, 'distancia_corta')) rutas.sort((a, b) => a.distanciaM - b.distanciaM)
      const c0 = ruido ? cercana(rutas[0]) : undefined
      return { rutas, relajada: !estricto, evitados: [...evitados, ...vigilar], ruido: c0 && c0.d < margen ? { obra: c0.obra.nombre, distanciaM: Math.round(c0.d) } : null }
    } catch (e) {
      if (e instanceof ErrorDeRuta && e.tipo === 'sin_ruta') continue
      if (e instanceof TypeError) throw new ErrorDeRuta('sin_conexion', 'Sin conexión con el servicio de rutas')
      throw e
    }
  }
  throw new ErrorDeRuta('sin_ruta', 'No hay ruta')
}

/** Obstáculos confirmados que bloquean y están junto a un punto: para explicar por qué no hay ruta. */
export function bloqueosJunto(p: LonLat, datos: DatosRuta, perfil: Perfil): Obstaculo[] {
  return aEvitar(datos.obstaculos, perfil, false).filter((o) => distanciaALineaM(o.posicion, [p, p]) < JUNTO_A_EXTREMO_M)
}

/** Obras activas junto a un punto (o con el punto dentro): para explicar por qué no hay ruta. */
export function obrasJunto(p: LonLat, datos: DatosRuta): Obra[] {
  return datos.obras.filter((o) => o.estado === 'activa' && o.zona.length >= 3 && distanciaAZonaM([p], o.zona) < JUNTO_A_EXTREMO_M)
}

// ---------- la ruta mostrada frente a datos que cambian (tiempo real, sondeo, primera carga) ----------

const claveObra = (o: Obra) => `obra|${o.id}|${o.estado}|${JSON.stringify(o.zona)}`
const claveObstaculo = (o: Obstaculo) => `obs|${o.id}|${o.estado}|${o.gravedad}|${o.radioM}|${o.posicion.join(',')}|${o.necesidades.join(',')}`

/** Lo que se sabía al calcular la ruta. Un dato nuevo o que cambia (p. ej. se confirma) tiene otra huella. */
export function huellaDatos(datos: DatosRuta): Set<string> {
  return new Set([...datos.obras.map(claveObra), ...datos.obstaculos.map(claveObstaculo)])
}

export interface Revision {
  /** Lo nuevo que corta la ruta que queda y afecta a la persona: hay que buscar otro camino. `soloRuido`: las obras no se cruzan, solo se pasa cerca. */
  corta: { obras: Obra[]; obstaculos: Obstaculo[]; soloRuido: boolean }
  /** Avisos nuevos junto a la ruta que queda que no se evitan (sin confirmar o de poca gravedad): se avisa. */
  avisos: Obstaculo[]
  /** Algo ha cambiado respecto a lo que se sabía, aunque no corte la ruta. */
  cambia: boolean
}

/**
 * Revisa lo que queda de una ruta con los datos de ahora. Solo cuenta lo nuevo (lo que no estaba en `conocidos`):
 * lo que ya se tuvo en cuenta al calcularla no vuelve a disparar avisos ni recálculos.
 */
export function revisarRuta(resto: LonLat[], conocidos: Set<string>, datos: DatosRuta, perfil: Perfil): Revision {
  const obrasNuevas = datos.obras.filter((o) => !conocidos.has(claveObra(o)))
  const nuevos = datos.obstaculos.filter((o) => !conocidos.has(claveObstaculo(o)))
  const ahora = huellaDatos(datos)
  const cambia = obrasNuevas.length + nuevos.length > 0 || [...conocidos].some((k) => !ahora.has(k))
  if (resto.length < 2) return { corta: { obras: [], obstaculos: [], soloRuido: false }, avisos: [], cambia }
  const margen = margenRuidoM(perfil)
  const obras = obrasNuevas.filter((o) => o.estado === 'activa' && o.zona.length >= 3 && cruzaZona(resto, anilloObra(o, margen)))
  const soloRuido = obras.length > 0 && obras.every((o) => !cruzaZona(resto, o.zona))
  const evitar = new Set(aEvitar(nuevos, perfil, true).map((o) => o.id))
  const obstaculos = nuevos.filter((o) => evitar.has(o.id) && distanciaALineaM(o.posicion, resto) < o.radioM + 2)
  const avisos = nuevos.filter((o) => !evitar.has(o.id) && vigente(o) && afectaA(o, perfil) && distanciaALineaM(o.posicion, resto) < o.radioM + 12)
  return { corta: { obras, obstaculos, soloRuido }, avisos, cambia }
}

/** Qué decir cuando algo nuevo corta la ruta. Sin concordancias de género: «Aviso confirmado en tu ruta: zanja». */
export function textoCortaRuta(c: Revision['corta']): string {
  const zonaRuido = c.soloRuido
  const partes: string[] = []
  const n = c.obstaculos.length
  if (n) {
    const confirmados = c.obstaculos.every((o) => o.estado === 'confirmado')
    const nombres = [...new Set(c.obstaculos.map((o) => NOMBRE_CATEGORIA[o.categoria].toLowerCase()))].join(', ')
    partes.push(`${n > 1 ? 'Avisos' : 'Aviso'} ${confirmados ? (n > 1 ? 'confirmados' : 'confirmado') : 'sin confirmar'} en tu ruta: ${nombres}.`)
  }
  if (c.obras.length) partes.push(`${c.obras.length > 1 ? 'Obras' : 'Obra'} ${zonaRuido ? 'junto a' : 'en'} tu ruta: ${c.obras.map((o) => o.nombre).join('; ')}.`)
  return `${partes.join(' ')} Buscamos otro camino.`
}

/** Vuelve a calcular avisos y evidencia de las rutas con los datos de ahora (sin pedir otra ruta). */
export function actualizarAvisos(res: ResultadoRutas, datos: DatosRuta, perfil: Perfil): ResultadoRutas {
  return {
    ...res,
    rutas: res.rutas.map((r) => ({
      ...r,
      tramos: clasificar(r, datos),
      // Los avisos de ruido no dependen de los obstáculos: se conservan.
      avisos: [...r.avisos.filter((a) => a.tipo === 'obra_cerca' && !a.obstaculoId), ...avisosDe(r, datos, perfil, res.evitados)],
    })),
  }
}

/** Lo que hace falta saber de los datos para calcular con ellos: si aún no han llegado o si hay cambios anunciados. */
export interface EstadoDatos extends DatosRuta {
  cargando: boolean
  actualizando: boolean
}

/**
 * Calcula una ruta solo con datos al día (D-22). Si la primera carga o una recarga anunciada por el tiempo real están
 * en curso, las espera (hasta `limiteMs`); si mientras se calculaba llegó o se anunció algo nuevo que corta la ruta, no
 * la da por buena y la calcula otra vez antes de devolverla. Así nunca se muestra una ruta hecha con datos que ya se
 * sabe que han cambiado. `pendiente`: se agotó la espera y aún faltan la primera carga o cambios anunciados.
 * Devuelve null si la petición se cancela (`sigue` da false).
 */
export async function calcularAlDia(o: {
  leer: () => EstadoDatos
  calcular: (d: DatosRuta) => Promise<ResultadoRutas>
  perfil: Perfil
  limiteMs: number
  sigue?: () => boolean
  /** La persona ha pulsado «Calcular sin esperar». */
  saltar?: () => boolean
  alEsperar?: (motivo: 'carga' | 'cambios' | null) => void
  esperar?: (ms: number) => Promise<void>
  ahora?: () => number
}): Promise<{ r: ResultadoRutas; datos: DatosRuta; pendiente: 'carga' | 'cambios' | null } | null> {
  const esperar = o.esperar ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)))
  const ahora = o.ahora ?? Date.now
  const sigue = o.sigue ?? (() => true)
  const limite = ahora() + o.limiteMs
  const motivo = (e: EstadoDatos) => (e.cargando ? 'carga' : e.actualizando ? 'cambios' : null)
  const aguardar = async () => {
    if (!motivo(o.leer())) return
    o.alEsperar?.(motivo(o.leer()))
    while (motivo(o.leer()) && ahora() < limite && !o.saltar?.() && sigue()) await esperar(200)
    o.alEsperar?.(null)
  }
  const instantanea = (): DatosRuta => {
    const e = o.leer()
    return { obras: e.obras, obstaculos: e.obstaculos }
  }
  await aguardar()
  if (!sigue()) return null
  let datos = instantanea()
  let r = await o.calcular(datos)
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    if (!sigue()) return null
    await aguardar() // lo que se anunció mientras se calculaba
    if (!sigue()) return null
    const nuevos = instantanea()
    const conocidos = huellaDatos(datos)
    const corta = r.rutas.some((x) => {
      const c = revisarRuta(x.geometria, conocidos, nuevos, o.perfil).corta
      return c.obras.length + c.obstaculos.length > 0
    })
    if (!corta) {
      // Lo nuevo (si lo hay) no la corta: se queda, con los avisos y la evidencia de ahora.
      r = actualizarAvisos(r, nuevos, o.perfil)
      datos = nuevos
      break
    }
    datos = nuevos
    r = await o.calcular(datos)
  }
  if (!sigue()) return null
  return { r, datos, pendiente: motivo(o.leer()) }
}

// ---------- precisión del GPS durante la navegación ----------

export const UMBRAL_GPS_M = 60
/** Segundos seguidos con mala señal antes de avisar, y con buena señal antes de decir que se ha recuperado. */
export const ESPERA_GPS_MALO_MS = 3000
export const ESPERA_GPS_BUENO_MS = 5000

export interface VigiaGps {
  malDesde: number | null
  bienDesde: number | null
  avisado: boolean
}
export const VIGIA_GPS_INICIAL: VigiaGps = { malDesde: null, bienDesde: null, avisado: false }

/**
 * Avisa una vez cuando la precisión pasa de 60 m (o se pierde la señal) unos segundos seguidos, y otra cuando vuelve a
 * ser buena. Una señal que va y viene no repite avisos: para decir «recuperada» tiene que ser buena 5 s seguidos.
 */
export function vigilarGps(v: VigiaGps, precisionM: number | null, ahora: number): { vigia: VigiaGps; evento: 'empeora' | 'mejora' | null } {
  if (precisionM == null || precisionM > UMBRAL_GPS_M) {
    const malDesde = v.malDesde ?? ahora
    if (!v.avisado && ahora - malDesde >= ESPERA_GPS_MALO_MS) return { vigia: { malDesde, bienDesde: null, avisado: true }, evento: 'empeora' }
    return { vigia: { malDesde, bienDesde: null, avisado: v.avisado }, evento: null }
  }
  if (!v.avisado) return { vigia: VIGIA_GPS_INICIAL, evento: null }
  const bienDesde = v.bienDesde ?? ahora
  if (ahora - bienDesde >= ESPERA_GPS_BUENO_MS) return { vigia: VIGIA_GPS_INICIAL, evento: 'mejora' }
  return { vigia: { malDesde: null, bienDesde, avisado: true }, evento: null }
}

export function duracionHablada(s: number): string {
  const min = Math.max(1, Math.round(s / 60))
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}

export function distanciaCorta(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`
}

/** Proporción de la ruta según su evidencia, en metros. */
export function resumenEvidencia(ruta: Ruta): Record<Evidencia, number> {
  const total: Record<Evidencia, number> = { inspeccionada: 0, cartografia: 0, incierta: 0 }
  for (const t of ruta.tramos) {
    for (let i = t.desde; i < t.hasta; i++) {
      const [a, b] = [ruta.geometria[i], ruta.geometria[i + 1]]
      const dx = (b[0] - a[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180)
      const dy = (b[1] - a[1]) * 110_540
      total[t.evidencia] += Math.hypot(dx, dy)
    }
  }
  return total
}
