import { useCallback, useEffect, useRef, useState } from 'react'
import type { Publicacion } from '../dominio/tipos'
import { atenderLocal, CLAVE_ESTADO } from './local'
import { esAutonomo } from './navegar'

/** El servidor ha contestado que no. Cualquier otro error es que la petición no llegó o no se entendió. */
export class ErrorDePeticion extends Error {
  constructor(mensaje: string, public codigo: number) {
    super(mensaje)
  }
}

export async function pedir<T>(ruta: string, cuerpo?: unknown, pin?: string): Promise<T> {
  if (esAutonomo()) {
    const r = atenderLocal(cuerpo === undefined ? 'GET' : 'POST', ruta, cuerpo, pin)
    const datos = r.datos as { error?: string }
    if (r.codigo >= 400) throw new ErrorDePeticion(datos.error ?? 'No se ha podido completar.', r.codigo)
    return datos as T
  }
  const r = await fetch(ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: pin ? { 'x-pin': pin } : undefined,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(6000),
  })
  const datos = await r.json()
  if (!r.ok) throw new ErrorDePeticion(datos.error ?? 'No se ha podido completar.', r.status)
  return datos as T
}

/** Almacenamiento del navegador que puede fallar sin romper la página. */
export const memoria = {
  leer<T>(clave: string, porDefecto: T): T {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? '') as T
    } catch {
      return porDefecto
    }
  },
  guardar(clave: string, valor: unknown) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor))
    } catch {
      // sin memoria del navegador, la página sigue funcionando
    }
  },
}

interface Copia {
  publicacion: Publicacion
  /** Diferencia entre la hora del servidor y la del móvil. */
  desfaseMs: number
  recibidaEn: number
}

/** Una copia pedida hace más que esto ya no se presenta como vigente. */
const EDAD_MAXIMA_MS = 10_000

/** Publicación vigente. Consulta cada 3 s y además escucha los cambios. */
export function usePublicacion() {
  const [copia, setCopia] = useState<Copia | null>(() => memoria.leer<Copia | null>('aquapath.publicacion', null))
  const [sinConexion, setSinConexion] = useState(false)
  /** La copia guardada no vale como vigente hasta que el servidor contesta. */
  const [confirmada, setConfirmada] = useState(false)
  /** Obliga a repasar la edad de la copia aunque no llegue nada. */
  const [, repasar] = useState(0)
  const pedidas = useRef(0)
  /** C2-23: fallos seguidos y si alguna vez hubo datos confirmados. */
  const fallos = useRef(0)
  const huboDatos = useRef(false)
  const sinRed = useRef(false)
  const reintento = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Cuándo volvió la conexión, para anunciarlo un momento (C2-23). */
  const [restablecidaEn, setRestablecidaEn] = useState<Date | null>(null)
  /** Última petición tenida en cuenta: lo que llegue de ella o de las anteriores ya no cambia nada. */
  const atendida = useRef(0)

  const cargar = useCallback(async () => {
    const numero = ++pedidas.current
    // La edad se cuenta desde que se pidió: una respuesta puede tardar en leerse si el móvil se duerme.
    const pedidaEn = Date.now()
    try {
      const r = await pedir<{ publicacion: Publicacion; ahora: string }>('/api/publicacion')
      if (numero <= atendida.current) return
      atendida.current = numero
      const nueva = { publicacion: r.publicacion, desfaseMs: Date.parse(r.ahora) - Date.now(), recibidaEn: pedidaEn }
      setCopia(nueva)
      if (sinRed.current) {
        const ahora = new Date()
        setRestablecidaEn(ahora)
        setTimeout(() => setRestablecidaEn((v) => (v === ahora ? null : v)), 10_000)
      }
      sinRed.current = false
      fallos.current = 0
      huboDatos.current = true
      setSinConexion(false)
      setConfirmada(true)
      memoria.guardar('aquapath.publicacion', nueva)
    } catch {
      if (numero <= atendida.current) return
      atendida.current = numero
      fallos.current += 1
      // Con datos ya confirmados, un microcorte no se anuncia: se reintenta enseguida y solo el segundo fallo
      // seguido cuenta como «sin conexión». Sin datos todavía, se dice al primero (DF-103).
      if (huboDatos.current && fallos.current < 2) {
        if (reintento.current) clearTimeout(reintento.current)
        reintento.current = setTimeout(() => void cargar(), 800)
        return
      }
      sinRed.current = true
      setSinConexion(true)
    }
  }, [])

  useEffect(() => {
    void cargar()
    const cada = setInterval(() => {
      repasar((n) => n + 1)
      void cargar()
    }, 3000)
    // Sin servidor no hay avisos de cambios: basta con la consulta periódica y con mirar otras pestañas.
    const eventos = esAutonomo() || typeof EventSource === 'undefined' ? null : new EventSource('/api/eventos')
    if (eventos) eventos.onmessage = () => void cargar()
    const otraPestana = (e: StorageEvent) => {
      if (e.key === CLAVE_ESTADO) void cargar()
    }
    if (esAutonomo()) addEventListener('storage', otraPestana)
    // Al volver a la pestaña no se sabe cuánto ha pasado: hay que confirmar otra vez.
    const alVolver = () => {
      if (document.visibilityState === 'hidden') return
      atendida.current = pedidas.current
      setConfirmada(false)
      void cargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(cada)
      eventos?.close()
      if (reintento.current) clearTimeout(reintento.current)
      removeEventListener('storage', otraPestana)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [cargar])

  const envejecida = copia !== null && Date.now() - copia.recibidaEn > EDAD_MAXIMA_MS

  return {
    publicacion: copia?.publicacion ?? null,
    ahora: new Date(Date.now() + (copia?.desfaseMs ?? 0)),
    recibidaEn: copia ? new Date(copia.recibidaEn) : null,
    sinConexion,
    restablecidaEn,
    /** Lo que se ve está sin confirmar y aún no se sabe si hay conexión. */
    comprobando: (!confirmada || envejecida) && !sinConexion,
    cargar,
  }
}

export const hora = (iso: string | Date | null) =>
  iso
    ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    : 'nunca'

/** Lee un texto en voz alta, cortando lo que estuviera sonando. false si el navegador no tiene voz. */
export function hablar(texto: string, alTerminar?: () => void): boolean {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return false
  speechSynthesis.cancel()
  const voz = new SpeechSynthesisUtterance(texto)
  voz.lang = 'es-ES'
  voz.onend = () => alTerminar?.()
  voz.onerror = () => alTerminar?.()
  speechSynthesis.speak(voz)
  return true
}

/** Detiene la voz (C2-04). */
export function callar() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
}
