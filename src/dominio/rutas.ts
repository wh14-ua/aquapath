// Motor de rutas conservador. Lo desconocido no se da por bueno.
import { estadoEfectivo } from './estados'
import type { Aviso, Codigo, Flecha, Instruccion, Publicacion, Sentido, TramoPublico } from './tipos'

export interface Preferencias {
  anchuraMinCm?: number
  alturaMinCm?: number
  pendienteTransversalMaxPct?: number
  sinEscalones?: boolean
  pendienteMaxPct?: number
  necesitaGiro?: boolean
  /** Rebaje del bordillo en los dos extremos de cada cruce (IT-18, C3-05). */
  necesitaRebaje?: boolean
  /** Si un cruce tiene semáforo, que tenga señal sonora (IT-18, C3-05). */
  necesitaSemaforoSonoro?: boolean
  /** Evitar pasos sin alumbrado comprobado (IT-22, C3-11). */
  evitarSinAlumbrado?: boolean
  /** Metros que la persona puede andar sin parar; solo avisa (IT-22, DF-137). */
  pararCadaM?: number
  /** Solo firme estable y continuo (IT-13, C-07). */
  soloFirmeEstable?: boolean
}

export interface Paso {
  tramo: string
  nombre: string
  desde: string
  hasta: string
  distanciaM: number
  instruccion: Instruccion
}

/** El punto seguro más cercano al destino cuando no se puede llegar hasta él. */
export interface HastaDonde {
  nodo: string
  distanciaM: number
  permiteGirar: boolean
  pasos: Paso[]
  avisos: Aviso[]
}

export type Resultado =
  | { tipo: 'ruta'; pasos: Paso[]; distanciaM: number; avisos: Aviso[] }
  | { tipo: 'sin_alternativa'; motivos: string[]; alcanzables: string[]; hasta: HastaDonde | null }
  | { tipo: 'sin_informacion_vigente'; sinRevisarDesde: string }
  | { tipo: 'solo_aviso' }

export const TEXTO_ESTADO: Record<string, string> = {
  pendiente: 'todavía no está validado',
  sin_verificar: 'no está comprobado',
  caducado: 'hace demasiado que no se revisa',
  cerrado: 'está cortado',
}

export function aptitud(
  t: TramoPublico,
  s: Sentido,
  p: Preferencias,
  ahora: Date,
  ignorarCaducidad = false,
): { apto: boolean; motivos: string[] } {
  const estado = estadoEfectivo(t, ahora)
  if (estado !== 'validado' && !(ignorarCaducidad && estado === 'caducado'))
    return { apto: false, motivos: [`El paso ${TEXTO_ESTADO[estado]}.`] }

  const motivos: string[] = []
  if (p.anchuraMinCm) {
    if (t.anchuraLibreMinCm === null) motivos.push('Falta la anchura.')
    else if (t.anchuraLibreMinCm < p.anchuraMinCm)
      motivos.push(`Anchura de ${t.anchuraLibreMinCm} cm: necesitas ${p.anchuraMinCm} cm.`)
  }
  if (p.alturaMinCm) {
    if (t.alturaLibreCm === null) motivos.push('Falta la altura libre.')
    else if (t.alturaLibreCm < p.alturaMinCm)
      motivos.push(`Altura libre de ${t.alturaLibreCm} cm: necesitas ${p.alturaMinCm} cm.`)
  }
  if (p.pendienteTransversalMaxPct !== undefined) {
    if (t.pendienteTransversalPct === null) motivos.push('Falta la pendiente transversal.')
    else if (t.pendienteTransversalPct > p.pendienteTransversalMaxPct)
      motivos.push(`Pendiente transversal del ${t.pendienteTransversalPct} %.`)
  }
  // Cruces: por sentido, se baja en el origen y se sube en el destino (DF-122).
  if (t.esCruce && (p.necesitaRebaje || p.necesitaSemaforoSonoro)) {
    const c = t.cruce
    if (p.necesitaRebaje) {
      const extremos = [s.desde, s.hasta].map((n) => c?.rebajes[n] ?? null)
      if (extremos.includes(false)) motivos.push('Falta el rebaje del bordillo en un extremo del cruce.')
      else if (extremos.includes(null)) motivos.push('No sabemos si el cruce tiene rebajes.')
    }
    if (p.necesitaSemaforoSonoro) {
      if (!c || c.semaforo === null) motivos.push('No sabemos si el semáforo del cruce tiene sonido.')
      else if (c.semaforo === 'visual') motivos.push('El semáforo del cruce no tiene señal sonora.')
    }
  }
  if (p.evitarSinAlumbrado) {
    if (t.alumbrado === false) motivos.push('No tiene alumbrado de noche.')
    else if (t.alumbrado === null || t.alumbrado === undefined) motivos.push('No sabemos si tiene alumbrado de noche.')
  }
  if (p.soloFirmeEstable) {
    if (t.firme === null) motivos.push('Falta el estado del firme.')
    else if (t.firme !== 'estable') motivos.push('El firme no es estable.')
  }
  if (p.sinEscalones) {
    if (t.escalones === null) motivos.push('No sabemos si hay escalones.')
    else if (t.escalones > 0) motivos.push('Hay escalones.')
  }
  if (p.pendienteMaxPct !== undefined) {
    if (s.pendientePct === null) motivos.push('Falta la pendiente.')
    else if (Math.abs(s.pendientePct) > p.pendienteMaxPct)
      motivos.push(`Pendiente del ${Math.abs(s.pendientePct)} %.`)
  }
  return { apto: motivos.length === 0, motivos }
}

interface Arista {
  t: TramoPublico
  s: Sentido
}

const aristas = (pub: Publicacion): Arista[] => pub.tramos.flatMap((t) => t.sentidos.map((s) => ({ t, s })))

function dijkstra(lista: Arista[], origen: string, destino: string): Arista[] | null {
  const coste = new Map<string, number>([[origen, 0]])
  const previa = new Map<string, Arista>()
  const visto = new Set<string>()
  for (;;) {
    let actual: string | null = null
    for (const [n, c] of coste) if (!visto.has(n) && (actual === null || c < coste.get(actual)!)) actual = n
    if (actual === null) return null
    if (actual === destino) break
    visto.add(actual)
    for (const a of lista) {
      if (a.s.desde !== actual) continue
      const c = coste.get(actual)! + a.t.distanciaM
      if (c < (coste.get(a.s.hasta) ?? Infinity)) {
        coste.set(a.s.hasta, c)
        previa.set(a.s.hasta, a)
      }
    }
  }
  const camino: Arista[] = []
  for (let n = destino; n !== origen; n = previa.get(n)!.s.desde) camino.unshift(previa.get(n)!)
  return camino
}

/** Primero solo tramos sin excepciones; si no hay camino, también los justificados. */
const mejorCamino = (aptas: Arista[], origen: string, destino: string) =>
  dijkstra(aptas.filter((a) => a.t.excepciones.length === 0), origen, destino) ?? dijkstra(aptas, origen, destino)

const metros = (camino: Arista[]) => camino.reduce((n, a) => n + a.t.distanciaM, 0)

const comoPasos = (camino: Arista[]): Paso[] =>
  camino.map(({ t, s }) => ({
    tramo: t.id,
    nombre: t.nombre,
    desde: s.desde,
    hasta: s.hasta,
    distanciaM: t.distanciaM,
    instruccion: s.instruccion,
  }))

/**
 * Quien necesita girar no queda atrapado al llegar a un punto si puede dar la vuelta en él
 * o si, sin volver por donde ha venido, llega por tramos aptos a otro donde sí puede.
 */
function permiteGirar(pub: Publicacion, p: Preferencias, ahora: Date, nodo: string, desde: string): boolean {
  const vistos = new Set([desde])
  const porVer = [nodo]
  while (porVer.length) {
    const actual = porVer.pop()!
    if (vistos.has(actual)) continue
    vistos.add(actual)
    if (pub.nodos.find((n) => n.id === actual)?.espacioGiro) return true
    for (const a of aristas(pub))
      if (a.s.desde === actual && aptitud(a.t, a.s, p, ahora).apto) porVer.push(a.s.hasta)
  }
  return false
}

/** Hasta dónde se puede llegar desde un punto, y qué impide seguir. */
function alcance(pub: Publicacion, origen: string, p: Preferencias, ahora: Date) {
  const visitables = new Set<string>([origen])
  const motivos = new Set<string>()
  for (const nodo of visitables)
    for (const a of aristas(pub).filter((x) => x.s.desde === nodo)) {
      const r = aptitud(a.t, a.s, p, ahora)
      if (r.apto) visitables.add(a.s.hasta)
      else r.motivos.forEach((m) => motivos.add(`${a.t.nombre}: ${m}`))
    }
  visitables.delete(origen)
  // Con necesidad de giro solo se ofrecen puntos donde se pueda dar la vuelta.
  const alcanzables = [...visitables].filter(
    (id) => !p.necesitaGiro || pub.nodos.find((n) => n.id === id)?.espacioGiro,
  )
  return { alcanzables, motivos: [...motivos] }
}

/** De los puntos alcanzables, el que más acerca al destino, con el recorrido hasta él. */
function hastaDonde(
  pub: Publicacion,
  p: Preferencias,
  ahora: Date,
  origen: string,
  destino: string,
  alcanzables: string[],
): HastaDonde | null {
  // Lo que quedaría por andar, mirando la calle entera aunque hoy no se pueda pasar.
  const falta = (nodo: string) => {
    const camino = dijkstra(aristas(pub), nodo, destino)
    return camino ? metros(camino) : Infinity
  }
  const aptas = aristas(pub).filter((a) => aptitud(a.t, a.s, p, ahora).apto)
  const [mejor] = alcanzables
    .filter((nodo) => nodo !== destino && falta(nodo) < falta(origen))
    .map((nodo) => ({ nodo, queda: falta(nodo), camino: mejorCamino(aptas, origen, nodo)! }))
    .sort((a, b) => a.queda - b.queda || metros(a.camino) - metros(b.camino))
  if (!mejor) return null
  return {
    nodo: mejor.nodo,
    distanciaM: metros(mejor.camino),
    permiteGirar: Boolean(pub.nodos.find((n) => n.id === mejor.nodo)?.espacioGiro),
    pasos: comoPasos(mejor.camino),
    avisos: mejor.camino.flatMap((a) => a.t.excepciones),
  }
}

export function calcularRuta(
  pub: Publicacion,
  origen: string,
  destino: string,
  p: Preferencias,
  ahora: Date,
): Resultado {
  // Obra cambiando de fase (DF-37) o publicada en modo Aviso (DF-74): nada está comprobado.
  if (pub.obra.cambioDeFaseDesde || pub.obra.modo === 'aviso') return { tipo: 'solo_aviso' }
  const salidas = aristas(pub).filter((a) => a.s.desde === origen)
  // Con un aviso urgente en el punto y ninguna salida validada, solo se puede informar.
  if (
    salidas.some((a) => a.t.motivoEstado === 'aviso_urgente') &&
    salidas.every((a) => estadoEfectivo(a.t, ahora) !== 'validado')
  )
    return { tipo: 'solo_aviso' }

  const aptas = aristas(pub).filter((a) => aptitud(a.t, a.s, p, ahora).apto)
  const camino = mejorCamino(aptas, origen, destino)
  const sinAlternativa = (motivos?: string[]): Resultado => {
    const posible = alcance(pub, origen, p, ahora)
    return {
      tipo: 'sin_alternativa',
      motivos: motivos ?? posible.motivos,
      alcanzables: posible.alcanzables,
      hasta: hastaDonde(pub, p, ahora, origen, destino, posible.alcanzables),
    }
  }

  if (camino) {
    const ultimo = camino[camino.length - 1]
    if (p.necesitaGiro && ultimo && !permiteGirar(pub, p, ahora, destino, ultimo.s.desde))
      return sinAlternativa(['En el destino no hay sitio para dar la vuelta.'])
    return {
      tipo: 'ruta',
      pasos: comoPasos(camino),
      distanciaM: metros(camino),
      avisos: camino.flatMap((a) => a.t.excepciones),
    }
  }

  // ¿Faltaría camino solo porque nadie lo ha revisado a tiempo?
  const conCaducados = dijkstra(
    aristas(pub).filter((a) => aptitud(a.t, a.s, p, ahora, true).apto),
    origen,
    destino,
  )
  if (conCaducados) {
    const fechas = conCaducados
      .filter((a) => estadoEfectivo(a.t, ahora) === 'caducado')
      .map((a) => a.t.revisadoEn ?? '')
      .sort()
    return { tipo: 'sin_informacion_vigente', sinRevisarDesde: fechas[0] }
  }

  return sinAlternativa()
}

/** Flecha de un panel: solo la comprobada para el primer paso que ese panel indica. */
export const flechaDePanel = (c: Codigo, r: Resultado): Flecha | null =>
  r.tipo === 'ruta' ? (c.flechas[r.pasos[0].tramo] ?? null) : null

/** Qué se puede hacer desde un punto, tramo a tramo. */
export function opcionesDesde(pub: Publicacion, nodo: string, p: Preferencias, ahora: Date) {
  return aristas(pub)
    .filter((a) => a.s.desde === nodo)
    .map((a) => {
      const r = aptitud(a.t, a.s, p, ahora)
      // Entrar en un tramo sin giro ni salida dejaría atrapada a quien necesita girar.
      const sinSalida = Boolean(p.necesitaGiro) && r.apto && !permiteGirar(pub, p, ahora, a.s.hasta, nodo)
      return { tramo: a.t, sentido: a.s, apto: r.apto && !sinSalida, motivos: r.motivos, sinSalida }
    })
}

/** Ritmo pausado para estimar el tiempo (C3-11): 40 metros por minuto. */
export const METROS_POR_MINUTO_LENTO = 40

export interface Esfuerzo {
  minutosLento: number
  /** Metros de más respecto al camino más corto de la red sin cortes ni preferencias (DF-135). */
  extraM: number
  /** El tramo más largo seguido sin sitio para parar, en metros. */
  maxSinDescansoM: number
  /** Pasos sin alumbrado comprobado, si es de noche (20:00 a 8:00, hora de Alicante). */
  sinAlumbradoDeNoche: string[]
}

const esDeNoche = (ahora: Date) => {
  const h = Number(ahora.toLocaleString('es-ES', { hour: 'numeric', hour12: false, timeZone: 'Europe/Madrid' }))
  return h >= 20 || h < 8
}

/** Cuánto cuesta un recorrido, para quien se cansa o camina de noche (IT-22, C3-11). */
export function esfuerzo(pub: Publicacion, pasos: Paso[], ahora: Date): Esfuerzo | null {
  if (!pasos.length) return null
  const origen = pasos[0].desde
  const destino = pasos[pasos.length - 1].hasta
  const total = pasos.reduce((m, p) => m + p.distanciaM, 0)
  const corto = dijkstra(aristas(pub), origen, destino)
  let tramoActual = 0
  let maxSinDescansoM = 0
  for (const p of pasos) {
    tramoActual += p.distanciaM
    maxSinDescansoM = Math.max(maxSinDescansoM, tramoActual)
    if (pub.tramos.find((t) => t.id === p.tramo)?.descanso === true) tramoActual = 0
  }
  return {
    minutosLento: Math.ceil(total / METROS_POR_MINUTO_LENTO),
    extraM: corto ? Math.max(0, total - metros(corto)) : 0,
    maxSinDescansoM,
    sinAlumbradoDeNoche: esDeNoche(ahora)
      ? pasos.filter((p) => pub.tramos.find((t) => t.id === p.tramo)?.alumbrado !== true).map((p) => p.nombre)
      : [],
  }
}
