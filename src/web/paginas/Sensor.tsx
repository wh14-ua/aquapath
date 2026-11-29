// Sensor de valla simulado con un móvil sujeto a la valla.
import { useEffect, useRef, useState } from 'react'
import { esGolpe, inclinacion, type Vector } from '../../dominio/sensor'
import type { Estado } from '../../dominio/tipos'
import { ErrorDePeticion, memoria, pedir } from '../api'
import { Acceso } from './Acceso'
import { describirSensor, NOMBRE_ESTADO } from './Gestion'
import { enlace } from '../navegar'
import { Portada } from '../Portada'

export function Sensor() {
  return <Acceso>{(pin, _salir, caducar) => <Aparato pin={pin} caducar={caducar} />}</Acceso>
}

type Permiso = { requestPermission?: () => Promise<string> }

/** Tiempo para soltar el móvil antes de tomar el reposo. */
const ASENTAR_MS = 1500
/** Sin lecturas durante este tiempo, el aparato no está vigilando. */
const SIN_DATOS_MS = 5000

/** Evento detectado que el servidor todavía no ha recibido. */
interface Evento {
  tramo: string
  tipo: string
  cuando: number
}
const PENDIENTES = 'aquapath.eventos'

function Aparato({ pin, caducar }: { pin: string; caducar: () => void }) {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [tramo, setTramo] = useState('T-04')
  /** «detecta» usa el movimiento del móvil; «simula», solo los botones (DEC-12). */
  const [modo, setModo] = useState<'detecta' | 'simula' | null>(null)
  const [calibrando, setCalibrando] = useState(false)
  const [sinDatos, setSinDatos] = useState(false)
  const [sinSenal, setSinSenal] = useState(false)
  const [movimiento, setMovimiento] = useState('esperando datos')
  const [mensaje, setMensaje] = useState('')
  /** Fallo que no debe quedar tapado por otros mensajes. */
  const [fallo, setFallo] = useState('')
  const [sinEnlace, setSinEnlace] = useState(false)
  const reposo = useRef<Vector | null>(null)
  const ultimo = useRef<Vector | null>(null)
  const inclinadoDesde = useRef<number | null>(null)
  const silencioHasta = useRef(0)
  const leidoEn = useRef(0)
  const montado = useRef(true)
  const cola = useRef<Evento[]>(memoria.leer<Evento[]>(PENDIENTES, []))
  const [sinEnviar, setSinEnviar] = useState(cola.current.length)
  const vaciando = useRef(false)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  const guardarCola = (eventos: Evento[]) => {
    cola.current = eventos
    memoria.guardar(PENDIENTES, eventos)
    setSinEnviar(eventos.length)
  }

  /** Con el PIN rechazado se deja de insistir y se vuelve a pedir. Los eventos pendientes se conservan. */
  const rechazado = (x: unknown) => {
    const pinNoValido = x instanceof ErrorDePeticion && x.codigo === 401
    if (pinNoValido) caducar()
    return pinNoValido
  }

  /** Envía en orden los eventos pendientes. Lo que no llega se queda para el siguiente intento. */
  async function vaciar() {
    if (vaciando.current) return
    vaciando.current = true
    try {
      while (cola.current.length) {
        const [e] = cola.current
        const antiguedadS = Math.max(0, Math.floor((Date.now() - e.cuando) / 1000))
        try {
          await pedir('/api/gestion/sensor', { tramo: e.tramo, tipo: e.tipo, antiguedadS }, pin)
          setMensaje(`Enviado: ${e.tipo}`)
        } catch (x) {
          if (rechazado(x)) return
          setMensaje(`No se ha enviado: ${(x as Error).message}`)
          // Si el servidor dice que ese evento no es válido, se descarta para no atascar los siguientes.
          if (!(x instanceof ErrorDePeticion && (x.codigo === 400 || x.codigo === 404))) return
        }
        guardarCola(cola.current.slice(1))
      }
    } finally {
      vaciando.current = false
    }
  }

  /** Un evento se apunta antes de enviarlo: un corte de red no puede hacerlo desaparecer. */
  function avisar(tipo: string) {
    guardarCola([...cola.current, { tramo, tipo, cuando: Date.now() }])
    void vaciar()
  }

  /** Órdenes y latidos solo valen en el momento: devuelve la respuesta, o null si no han llegado. */
  async function enviar(tipo: string, datos: object = {}) {
    try {
      const respuesta = await pedir<{ armado: boolean }>('/api/gestion/sensor', { tramo, tipo, ...datos }, pin)
      if (tipo !== 'latido') setMensaje(`Enviado: ${tipo}`)
      return respuesta
    } catch (x) {
      if (!rechazado(x)) setMensaje(`No se ha enviado: ${(x as Error).message}`)
      return null
    }
  }

  useEffect(() => {
    const sinServidor = 'Sin conexión con el servidor.'
    const cargar = () =>
      pedir<{ estado: Estado }>('/api/gestion/estado', undefined, pin)
        .then((r) => {
          setEstado(r.estado)
          setMensaje((m) => (m === sinServidor ? '' : m))
        })
        .catch((x) => {
          if (!rechazado(x)) setMensaje(sinServidor)
        })
    void cargar()
    const cada = setInterval(cargar, 2000)
    return () => clearInterval(cada)
  }, [pin])

  useEffect(() => {
    void vaciar()
    const cada = setInterval(() => void vaciar(), 3000)
    return () => clearInterval(cada)
  }, [pin])

  // Latido mientras está armado. Un latido nunca revalida el tramo.
  useEffect(() => {
    if (!modo || sinSenal) return
    let vigente = true
    const cada = setInterval(async () => {
      // Sin lecturas no se vigila nada: se deja de dar señal y el servidor retira el paso.
      const mudo = modo === 'detecta' && Date.now() - leidoEn.current > SIN_DATOS_MS
      setSinDatos(mudo)
      if (mudo) return
      const r = await enviar('latido')
      if (!vigente) return
      setSinEnlace(!r)
      // El servidor puede haber perdido el sensor (reinicio): no seguir diciendo que está armado.
      if (r && !r.armado) {
        setModo(null)
        setFallo('El servidor no tiene este sensor armado. Vuelve a armarlo.')
      }
    }, 3000)
    return () => {
      vigente = false
      clearInterval(cada)
    }
  }, [modo, sinSenal, tramo])

  // Movimiento real del móvil. Solo funciona con HTTPS o en localhost.
  const escuchando = calibrando || modo === 'detecta'
  useEffect(() => {
    if (!escuchando) return
    const leer = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (a?.x == null || a.y == null || a.z == null) return
      const actual = { x: a.x, y: a.y, z: a.z }
      ultimo.current = actual
      leidoEn.current = Date.now()
      if (!reposo.current) return
      const grados = inclinacion(reposo.current, actual)
      setMovimiento(`inclinación ${Math.round(grados)}°`)
      const ahora = Date.now()
      if (ahora < silencioHasta.current) return
      inclinadoDesde.current = grados > 30 ? (inclinadoDesde.current ?? ahora) : null
      const tipo = esGolpe(reposo.current, actual)
        ? 'golpe'
        : inclinadoDesde.current && ahora - inclinadoDesde.current >= 2000
          ? 'vuelco'
          : null
      if (tipo) {
        silencioHasta.current = ahora + 10_000
        avisar(tipo)
      }
    }
    addEventListener('devicemotion', leer)
    return () => removeEventListener('devicemotion', leer)
  }, [escuchando, tramo])

  /** Espera a que el móvil se asiente y confirma que está dando lecturas. */
  async function esperarLectura() {
    const desde = Date.now()
    while (montado.current) {
      const pasado = Date.now() - desde
      if (pasado >= ASENTAR_MS && ultimo.current && Date.now() - leidoEn.current < 1000) return true
      if (pasado >= SIN_DATOS_MS) return false
      await new Promise((r) => setTimeout(r, 100))
    }
    return false
  }

  async function armar(conDeteccion: boolean) {
    setSinSenal(false)
    setSinEnlace(false)
    setSinDatos(false)
    setFallo('')
    const noArmado = (motivo: string) => {
      setCalibrando(false)
      setFallo(`El sensor NO está armado: ${motivo}`)
    }
    if (conDeteccion) {
      const permiso = (globalThis.DeviceMotionEvent as unknown as Permiso | undefined)?.requestPermission
      if (permiso && (await permiso().catch(() => 'denied')) !== 'granted')
        return noArmado('permiso de movimiento denegado. Permítelo o ármalo solo para simular.')
      reposo.current = null
      ultimo.current = null
      inclinadoDesde.current = null
      setMovimiento('esperando datos')
      setCalibrando(true)
      const hayDatos = await esperarLectura()
      if (!montado.current) return
      if (!hayDatos)
        return noArmado(
          'este aparato no da datos de movimiento. Abre la página por HTTPS y permite el acceso, o ármalo solo para simular.',
        )
      reposo.current = ultimo.current
    }
    // Solo se muestra «Armado» si el servidor lo confirma.
    if (!(await enviar('armar', { deteccion: conDeteccion }))?.armado)
      return noArmado('la orden no ha llegado al servidor.')
    setModo(conDeteccion ? 'detecta' : 'simula')
    setCalibrando(false)
    // Mantener la pantalla encendida si el navegador lo permite.
    void (navigator as Navigator & { wakeLock?: { request(t: string): Promise<unknown> } }).wakeLock
      ?.request('screen')
      .catch(() => {})
  }

  async function desarmar() {
    if (!(await enviar('desarmar'))) {
      setFallo('No se ha podido desarmar: el sensor sigue armado.')
      return
    }
    setFallo('')
    setSinDatos(false)
    setModo(null)
  }

  const actual = estado?.tramos.find((t) => t.id === tramo)
  const registrado = estado?.sensores[tramo]
  const enServidor = registrado?.armado ? describirSensor(registrado) : 'sin armar'
  function resumen() {
    if (calibrando) return 'Calibrando: deja el móvil quieto'
    if (!modo) return 'En reposo'
    if (sinSenal) return 'Armado, sin señal (simulado)'
    if (sinDatos) return 'Armado, sin datos de movimiento: no está vigilando'
    if (sinEnlace) return 'Armado, sin comunicación con el servidor'
    return modo === 'simula' ? 'Armado solo para simular, sin detección' : 'Armado'
  }

  return (
    <main>
      <Portada antetitulo="Equipo de obra" titulo="Sensor de valla (simulado)" subtitulo="Un móvil sujeto a la valla avisa si se vuelca, recibe un golpe o deja de dar señal." />
      <label className="campo">
        Tramo vigilado
        <select value={tramo} disabled={Boolean(modo) || calibrando} onChange={(e) => setTramo(e.target.value)}>
          {estado?.tramos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id} · {t.nombre}
            </option>
          ))}
        </select>
      </label>
      <p className="grande" role="status">
        {resumen()}
        {actual && ` · Tramo: ${NOMBRE_ESTADO[actual.estado]}`}
      </p>
      {fallo && (
        <p className="alerta" role="alert">
          {fallo}
        </p>
      )}
      {sinEnviar > 0 && (
        <p className="alerta" role="alert">
          {sinEnviar === 1 ? '1 aviso sin enviar' : `${sinEnviar} avisos sin enviar`}: se reintenta solo mientras esta
          página esté abierta.
        </p>
      )}
      {estado && <p>En el servidor: {enServidor}</p>}
      <p>
        Movimiento:{' '}
        {modo === 'simula'
          ? 'sin detección, usa los botones de simulación'
          : !escuchando
            ? 'sensor sin armar'
            : sinDatos
              ? 'sin datos'
              : movimiento}
      </p>
      <div className="fila">
        {!modo ? (
          <>
            <button type="button" className="principal" disabled={calibrando} onClick={() => armar(true)}>
              Armar sensor
            </button>
            <button type="button" disabled={calibrando} onClick={() => armar(false)}>
              Armar solo para simular
            </button>
          </>
        ) : (
          <button type="button" onClick={desarmar}>
            Mantenimiento (desarmar)
          </button>
        )}
      </div>
      <h2>Simulaciones</h2>
      <div className="fila">
        <button type="button" onClick={() => avisar('vuelco')}>
          Simular vuelco
        </button>
        <button type="button" onClick={() => avisar('estrechamiento')}>
          Simular estrechamiento
        </button>
        <button type="button" onClick={() => avisar('anchura_no_fiable')}>
          Simular lectura no fiable
        </button>
        <button type="button" disabled={!modo} aria-pressed={sinSenal} onClick={() => setSinSenal(!sinSenal)}>
          {sinSenal ? 'Recuperar la señal' : 'Simular pérdida de señal'}
        </button>
      </div>
      <p role="status">{mensaje}</p>
      <p>
        <a href={enlace('/gestion')}>Volver a la gestión</a>
      </p>
    </main>
  )
}
