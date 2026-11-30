// Estado compartido de la app: datos en tiempo real, perfil guardado y GPS.
import { useCallback, useEffect, useRef, useState } from 'react'
import { hayNube } from './config'
import { alCambiar, enviarPendientes, leerObras, leerObstaculos, pendientes, ultimoReenvio } from './datos'
import { guardarPreferencia, leerPreferencia, seguirPosicion, type EstadoGps, type Posicion } from './dispositivo'
import { PERFIL_INICIAL } from './perfil'
import type { Obra, Obstaculo, Perfil } from './tipos'

export interface Datos {
  obras: Obra[]
  obstaculos: Obstaculo[]
  cargando: boolean
  error: string | null
  /** Momento del último dato recibido del servidor. */
  recibido: number | null
  /** Cambió algo en otro aparato hace un momento. */
  novedad: string | null
  /** Sin servidor: momento de los últimos datos guardados que se están usando (null si no hay). */
  guardadosDe: number | null
  /** El tiempo real ha anunciado un cambio que aún no ha llegado: los datos de ahora ya se sabe que están viejos. */
  actualizando: boolean
  /** Algún aviso guardado sin conexión no se ha podido enviar después (el servidor lo rechazó): hay que decirlo. */
  avisoCola: { texto: string; n: number } | null
  recargar: () => void
}

/** Obras y obstáculos del servidor, actualizados en cuanto otro aparato cambia algo. */
export function useDatos(incluirResueltos = false): Datos {
  const [obras, setObras] = useState<Obra[]>([])
  const [obstaculos, setObstaculos] = useState<Obstaculo[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [recibido, setRecibido] = useState<number | null>(null)
  const [novedad, setNovedad] = useState<string | null>(null)
  const [avisoCola, setAvisoCola] = useState<{ texto: string; n: number } | null>(null)
  const [guardadosDe, setGuardadosDe] = useState<number | null>(null)
  const pendiente = useRef<number | null>(null)
  // Cambios anunciados por el tiempo real y hasta cuál están ya en los datos: una recarga que empieza después de un
  // anuncio lo incluye. Mientras falte alguno, «actualizando» (una ruta no debe calcularse con lo de antes).
  const anunciados = useRef(0)
  const incluidos = useRef(0)
  const pedidas = useRef(0)
  const aplicada = useRef(0)
  const [actualizando, setActualizando] = useState(false)

  const recargar = useCallback(async () => {
    if (!hayNube()) {
      setCargando(false)
      setError('Esta versión no tiene servidor configurado.')
      return
    }
    const hasta = anunciados.current
    const esta = ++pedidas.current
    try {
      const [a, b] = await Promise.all([leerObras(), leerObstaculos(incluirResueltos)])
      // Una recarga que empezó antes y llega tarde no pisa datos más nuevos.
      if (esta < aplicada.current) return
      aplicada.current = esta
      setObras(a)
      setObstaculos(b)
      setError(null)
      setGuardadosDe(null)
      setRecibido(Date.now())
      try {
        localStorage.setItem(CACHE, JSON.stringify({ hora: Date.now(), obras: a, obstaculos: b }))
      } catch {
        // sin almacenamiento
      }
    } catch {
      if (esta < aplicada.current) return // ya hay datos más nuevos que este fallo
      // Sin servidor: se usan las últimas obras y obstáculos conocidos, y se dice de cuándo son.
      try {
        const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
        if (c?.obras && c?.obstaculos) {
          setObras(c.obras)
          setObstaculos(c.obstaculos)
          setGuardadosDe(c.hora)
        }
      } catch {
        // sin caché
      }
      setError('No se pueden cargar los datos. Revisa la conexión.')
    } finally {
      setCargando(false)
      // Si falla, también se da por resuelto: el error ya lo dice (y se usan los datos guardados).
      incluidos.current = Math.max(incluidos.current, hasta)
      setActualizando(incluidos.current < anunciados.current)
    }
  }, [incluirResueltos])

  useEffect(() => {
    void recargar()
    const quitar = alCambiar((tabla) => {
      anunciados.current++
      setActualizando(true)
      setNovedad(tabla)
      // Agrupa ráfagas de cambios en una sola recarga.
      if (pendiente.current) window.clearTimeout(pendiente.current)
      pendiente.current = window.setTimeout(() => void recargar(), 300)
    })
    // Al volver la conexión o la app al primer plano: se envían los avisos guardados y se recarga.
    const reenviar = () =>
      void enviarPendientes().then((n) => {
        if (n) setNovedad('obstaculos')
        const u = ultimoReenvio()
        if (u?.descartados && Date.now() - u.hora < 5000)
          setAvisoCola({ texto: `${u.descartados === 1 ? 'Un aviso guardado no se ha podido enviar' : `${u.descartados} avisos guardados no se han podido enviar`}: el servidor lo ha rechazado. Si el obstáculo sigue ahí, vuelve a avisar.`, n: u.hora })
      })
    reenviar()
    addEventListener('online', reenviar)
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return
      reenviar()
      void recargar()
    }
    document.addEventListener('visibilitychange', alVolver)
    const cada = window.setInterval(() => {
      void recargar()
      // Con conexión pero con el servidor saturado (429) no llega ningún «online»: se reintenta cada minuto.
      if (pendientes() && navigator.onLine) reenviar()
    }, 60_000)
    return () => {
      quitar()
      document.removeEventListener('visibilitychange', alVolver)
      removeEventListener('online', reenviar)
      window.clearInterval(cada)
    }
  }, [recargar])

  useEffect(() => {
    if (!novedad) return
    const t = window.setTimeout(() => setNovedad(null), 4000)
    return () => window.clearTimeout(t)
  }, [novedad])

  return { obras, obstaculos, cargando, error, recibido, novedad, guardadosDe, actualizando, avisoCola, recargar: () => void recargar() }
}

const CLAVE_PERFIL = 'aquapath.perfil'
const CACHE = 'aquapath.datos'

export function usePerfil(): [Perfil, (p: Perfil) => void, boolean] {
  const [perfil, setPerfil] = useState<Perfil>(PERFIL_INICIAL)
  const [listo, setListo] = useState(false)
  useEffect(() => {
    void leerPreferencia(CLAVE_PERFIL, PERFIL_INICIAL).then((p) => {
      setPerfil(p)
      setListo(true)
    })
  }, [])
  const guardar = useCallback((p: Perfil) => {
    setPerfil(p)
    void guardarPreferencia(CLAVE_PERFIL, p)
  }, [])
  // Ajustes de presentación en todo el documento.
  useEffect(() => {
    const raiz = document.documentElement
    raiz.dataset.contraste = perfil.contrasteAlto ? 'alto' : 'normal'
    raiz.dataset.texto = perfil.textoGrande ? 'grande' : 'normal'
    raiz.dataset.movimiento = perfil.reducirMovimiento ? 'reducido' : 'normal'
  }, [perfil])
  return [perfil, guardar, listo]
}

export interface Gps {
  posicion: Posicion | null
  estado: EstadoGps
}

/** Posición real del aparato. Con poca precisión lo dice: nunca da por buena una ubicación de ±100 m. */
export function useGps(activo = true): Gps {
  const [posicion, setPosicion] = useState<Posicion | null>(null)
  const [estado, setEstado] = useState<EstadoGps>('buscando')
  useEffect(() => {
    if (!activo) return
    let parar = () => {}
    let vivo = true
    void seguirPosicion(
      (p) => {
        if (!vivo) return
        setPosicion(p)
        setEstado(p.precisionM > 60 ? 'impreciso' : 'ok')
      },
      (e) => vivo && setEstado(e),
    ).then((f) => {
      if (vivo) parar = f
      else f()
    })
    return () => {
      vivo = false
      parar()
    }
  }, [activo])
  return { posicion, estado }
}
