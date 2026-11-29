// Rutas peatonales reales con Valhalla (OpenStreetMap): perfiles accesibles, zonas excluidas y evidencia por tramo.
import { config } from './config'
import { aEvitar, anillo, anilloObra, distanciaALineaM, NOMBRE_CATEGORIA } from './obstaculos'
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
    .replace(/\s{2,}/g, ' ')
    .trim()
}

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
        ? { tipo: 'sin_confirmar', texto: `${nombre} avisado y sin confirmar junto a tu ruta`, posicion: o.posicion, obstaculoId: o.id }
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
}

/** Metros alrededor de la salida y la llegada en los que un obstáculo puede anular el tramo donde está la persona. */
const JUNTO_A_EXTREMO_M = 50

/**
 * Calcula rutas reales. Primero evita todo lo que afecta a la persona; si no hay camino, solo lo que bloquea.
 * Valhalla excluye calles enteras: un obstáculo junto a la persona (que suele avisar desde allí) puede dejarla
 * «encerrada». Último intento: sin excluir lo que está junto a la salida o la llegada, y se descarta cualquier
 * ruta que pase por ello. Nunca se devuelve una ruta que atraviese un obstáculo que bloquea.
 */
export async function calcularRutas(origen: LonLat, destino: LonLat, perfil: Perfil, datos: DatosRuta, senal?: AbortSignal): Promise<ResultadoRutas> {
  const obras = datos.obras.filter((o) => o.estado === 'activa').map((o) => anilloObra(o, margenRuidoM(perfil)))
  const junto = (o: Obstaculo) => distanciaALineaM(o.posicion, [origen, origen]) < JUNTO_A_EXTREMO_M || distanciaALineaM(o.posicion, [destino, destino]) < JUNTO_A_EXTREMO_M
  const intentos = [
    { estricto: true, cerca: true },
    { estricto: false, cerca: true },
    { estricto: false, cerca: false },
  ]
  let relajada = false
  for (const { estricto, cerca } of intentos) {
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
      rutas = rutas.map((r) => ({ ...r, tramos: clasificar(r, datos), avisos: avisosDe(r, datos, perfil, [...evitados, ...vigilar]) }))
      if (tiene(perfil, 'distancia_corta')) rutas.sort((a, b) => a.distanciaM - b.distanciaM)
      return { rutas, relajada, evitados: [...evitados, ...vigilar] }
    } catch (e) {
      if (e instanceof ErrorDeRuta && e.tipo === 'sin_ruta') {
        relajada = relajada || estricto
        continue
      }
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
