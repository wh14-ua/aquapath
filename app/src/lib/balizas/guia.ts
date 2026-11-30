// Seguimiento de balizas entre fotogramas y frases para la persona. Sin red ni cámara: se prueba con vitest.
// Una baliza solo se anuncia cuando se ha leído al menos 2 veces en 1,5 s (evita falsos positivos de un fotograma).
import type { Camara, DeteccionCruda } from './apriltag'
import type { Baliza } from './datos'
import { categoriaDireccion, medir, textoDireccion, textoDistancia, textoReloj } from './geometria'

export interface Pista {
  numero: number
  primeraVez: number
  ultimaVez: number
  vistas: number
  confirmada: boolean
  /** Se ha visto en los últimos instantes. */
  visible: boolean
  distanciaM: number | null
  anguloH: number
  anguloV: number
  inclinacion: number | null
  ladoPx: number
  margen: number
  hamming: number
}

export type EventoGuia =
  | { tipo: 'nueva'; numero: number }
  | { tipo: 'perdida'; numero: number }
  | { tipo: 'recuperada'; numero: number }

export interface OpcionesSeguimiento {
  vistasParaConfirmar: number
  ventanaMs: number
  perderTrasMs: number
  /** Pasado este tiempo sin verla se olvida: si vuelve a aparecer, se anuncia de nuevo. */
  olvidarTrasMs: number
  /** Margen de decisión mínimo de AprilTag para contar una lectura. */
  margenMinimo: number
}

export const SEGUIMIENTO_POR_DEFECTO: OpcionesSeguimiento = { vistasParaConfirmar: 2, ventanaMs: 1500, perderTrasMs: 2000, olvidarTrasMs: 20_000, margenMinimo: 20 }

export class Seguimiento {
  private mapa = new Map<number, Pista & { recientes: number[] }>()
  private o: OpcionesSeguimiento

  constructor(
    opciones: Partial<OpcionesSeguimiento> = {},
    /** Lado impreso (cm) de cada número, si se conoce: sin él no hay distancia. */
    private tamanoDe: (numero: number) => number | null = () => null,
  ) {
    this.o = { ...SEGUIMIENTO_POR_DEFECTO, ...opciones }
  }

  /** ¿Cuenta esta lectura? Las que corrigen 2 bits solo valen con buen contraste. */
  valida(d: DeteccionCruda) {
    return d.margen >= this.o.margenMinimo && (d.hamming < 2 || d.margen >= 40)
  }

  actualizar(detecciones: DeteccionCruda[], camara: Camara, ahora: number): EventoGuia[] {
    const eventos: EventoGuia[] = []
    // Si el mismo número sale dos veces (dos carteles iguales), cuenta el más grande: el más cercano.
    const mejores = new Map<number, DeteccionCruda>()
    for (const d of detecciones) {
      if (!this.valida(d)) continue
      const otra = mejores.get(d.numero)
      if (!otra || medir(d, camara, null).ladoPx > medir(otra, camara, null).ladoPx) mejores.set(d.numero, d)
    }
    for (const d of mejores.values()) {
      const m = medir(d, camara, this.tamanoDe(d.numero))
      let p = this.mapa.get(d.numero)
      if (!p) {
        p = { numero: d.numero, primeraVez: ahora, ultimaVez: ahora, vistas: 0, confirmada: false, visible: false, distanciaM: m.distanciaM, anguloH: m.anguloH, anguloV: m.anguloV, inclinacion: m.inclinacion, ladoPx: m.ladoPx, margen: d.margen, hamming: d.hamming, recientes: [] }
        this.mapa.set(d.numero, p)
      }
      const estabaPerdida = p.confirmada && !p.visible
      // Suavizado: sigue el movimiento sin saltar con cada fotograma; tras perderla, se toma la medida nueva tal cual.
      const a = p.vistas === 0 || ahora - p.ultimaVez > 1000 ? 1 : 0.45
      p.anguloH = a * m.anguloH + (1 - a) * p.anguloH
      p.anguloV = a * m.anguloV + (1 - a) * p.anguloV
      p.ladoPx = a * m.ladoPx + (1 - a) * p.ladoPx
      p.distanciaM = m.distanciaM == null ? p.distanciaM : p.distanciaM == null ? m.distanciaM : a * m.distanciaM + (1 - a) * p.distanciaM
      p.inclinacion = m.inclinacion ?? p.inclinacion
      p.margen = d.margen
      p.hamming = d.hamming
      p.recientes = [...p.recientes.filter((h) => ahora - h <= this.o.ventanaMs), ahora]
      p.vistas++
      p.ultimaVez = ahora
      p.visible = true
      if (!p.confirmada && p.recientes.length >= this.o.vistasParaConfirmar) {
        p.confirmada = true
        eventos.push({ tipo: 'nueva', numero: d.numero })
      } else if (estabaPerdida) eventos.push({ tipo: 'recuperada', numero: d.numero })
    }
    for (const p of [...this.mapa.values()]) {
      if (p.visible && ahora - p.ultimaVez > this.o.perderTrasMs) {
        p.visible = false
        if (p.confirmada) eventos.push({ tipo: 'perdida', numero: p.numero })
      }
      if (ahora - p.ultimaVez > this.o.olvidarTrasMs) this.mapa.delete(p.numero)
    }
    return eventos
  }

  /** Balizas confirmadas: primero las que se ven ahora, de la más cercana a la más lejana. */
  pistas(): Pista[] {
    return [...this.mapa.values()]
      .filter((p) => p.confirmada)
      .sort((a, b) => Number(b.visible) - Number(a.visible) || (a.distanciaM ?? 1e9) - (b.distanciaM ?? 1e9) || b.ladoPx - a.ladoPx)
      .map(({ recientes: _r, ...p }) => p)
  }

  pista(numero: number): Pista | null {
    const p = this.mapa.get(numero)
    if (!p?.confirmada) return null
    const { recientes: _r, ...resto } = p
    return resto
  }

  reiniciar() {
    this.mapa.clear()
  }
}

// ---------- Frases ----------

export function haceCuanto(ms: number): string {
  const min = Math.round(ms / 60_000)
  if (min < 2) return 'hace un momento'
  if (min < 60) return `hace ${min} minutos`
  const h = Math.round(min / 60)
  if (h < 36) return h === 1 ? 'hace una hora' : `hace ${h} horas`
  return `hace ${Math.round(h / 24)} días`
}

export interface Contexto {
  /** La baliza registrada con ese número (null si no se conoce). */
  baliza: Baliza | null
  /** ¿Hay alguna lista (descargada o guardada)? Sin ella no se puede saber qué dice ninguna. */
  hayLista: boolean
  desdeCopia: boolean
  horaLista: number
  ahora: number
}

export function dondeEsta(p: Pick<Pista, 'anguloH' | 'distanciaM'>, reloj = false) {
  return `${reloj ? textoReloj(p.anguloH) : textoDireccion(p.anguloH)}, ${textoDistancia(p.distanciaM)}`
}

/** Lo que se dice al encontrar una baliza. Siempre dice la verdad sobre de dónde sale la información. */
export function fraseDeteccion(p: Pista, c: Contexto, opciones: { reloj?: boolean; breve?: boolean } = {}): string {
  const donde = dondeEsta(p, opciones.reloj)
  const b = c.baliza
  if (b && !b.activa) return `Baliza ${p.numero}, ${donde}. El personal la ha desactivado: su información ya no es válida.`
  if (b) {
    const partes = [`${b.titulo}. ${primeraMayuscula(donde)}.`]
    if (b.mensaje) partes.push(b.mensaje)
    if (!opciones.breve && b.indicaciones) partes.push(b.indicaciones)
    if (c.desdeCopia) partes.push(`Información guardada en el móvil ${haceCuanto(c.ahora - c.horaLista)}: puede haber cambiado.`)
    return partes.join(' ')
  }
  if (c.hayLista) return `Baliza número ${p.numero}, ${donde}. No tiene información registrada.`
  return `Baliza número ${p.numero}, ${donde}. No puedo saber qué dice: no hay conexión y el móvil no tiene una copia guardada.`
}

/** Indicación para ir hasta una baliza (modo «Guíame hasta ella»). */
export function indicacionHacia(p: Pista | null): { texto: string; llegado: boolean } {
  if (!p || !p.visible) return { texto: 'He perdido la baliza. Gira despacio el móvil a izquierda y derecha.', llegado: false }
  if (p.distanciaM != null && p.distanciaM < 1.2) return { texto: 'Has llegado: la baliza está a menos de un metro.', llegado: true }
  const dist = textoDistancia(p.distanciaM)
  const c = categoriaDireccion(p.anguloH)
  if (c === 0) return { texto: `Sigue recto, ${dist}.`, llegado: false }
  const lado = c < 0 ? 'izquierda' : 'derecha'
  return { texto: `${Math.abs(c) === 1 ? 'Gira un poco a la' : 'Gira a la'} ${lado}, ${dist}.`, llegado: false }
}

const primeraMayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
