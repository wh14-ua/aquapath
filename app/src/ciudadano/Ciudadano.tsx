// AquaPath Ciudadano: ¿a dónde vas?, ¿puedo pasar por aquí?, avisar de un obstáculo. Mapa real, rutas reales.
import { App as AppNativa } from '@capacitor/app'
import { useEffect, useMemo, useRef, useState } from 'react'
import { IconoAltavoz, IconoAviso, IconoBuscar, IconoCamara, IconoCerrar, IconoManiobra, IconoMicro, IconoObra, IconoPerfil, IconoRuta, IconoUbicacion } from '../comun/iconos'
import { Mapa } from '../comun/Mapa'
import { preguntarAsistente, type PasoAsistente } from '../lib/asistente'
import { buscarLugares } from '../lib/buscar'
import { config, hayNube } from '../lib/config'
import { reportarOGuardar } from '../lib/datos'
import { cortesDeAgua, textoCorte, type CorteAgua } from '../lib/fuentes'
import { callar, decir, escuchar, esNativo, estaHablando, hayEscucha, vibrar } from '../lib/dispositivo'
import { useDatos, useGps } from '../lib/ganchos'
import { distanciaALineaM, distanciaM, NOMBRE_CATEGORIA, textoEstado, textoGravedad } from '../lib/obstaculos'
import { resumenPerfil, tiene } from '../lib/perfil'
import {
  actualizarAvisos,
  bloqueosJunto,
  calcularAlDia,
  calcularRutas,
  distanciaCorta,
  distanciaHablada,
  duracionHablada,
  ErrorDeRuta,
  huellaDatos,
  obrasJunto,
  resumenEvidencia,
  revisarRuta,
  textoCortaRuta,
  VIGIA_GPS_INICIAL,
  vigilarGps,
  type ResultadoRutas,
} from '../lib/rutas'
import type { LonLat, Lugar, Obra, Obstaculo, Perfil, Ruta } from '../lib/tipos'
import { Avisar } from './Avisar'

type Estado = 'inicio' | 'resultados' | 'ruta' | 'navegando' | 'avisar' | 'pasar' | 'asistente'

/** Cartel de baliza (cuadro con celdas, como un AprilTag). Decorativo: el texto del botón dice qué hace. */
const IconoBaliza = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="3" y="3" width="18" height="18" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path d="M7 7h4v4H7zM13 13h4v4h-4zM13 7h4v2.5h-4zM7 14.5h2.5V17H7z" fill="currentColor" />
  </svg>
)

/** Con red lenta, cuánto se espera a las obras y obstáculos antes de calcular una ruta sin ellos. */
const ESPERA_DATOS_MS = 10_000
/** Un cálculo que se ha quedado viejo (la persona ha pedido otra cosa) no se muestra. */
const CANCELADO = 'cancelado'
const NOVEDAD = 'Hay información nueva de obstáculos'

const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const unicos = <T extends { id: string }>(xs: T[]) => [...new Map(xs.map((x) => [x.id, x])).values()]

/** Dice algo cuando acabe lo que se está diciendo (máx. 8 s), para no cortar un aviso con la frase siguiente. */
async function decirTras(texto: string) {
  for (let i = 0; i < 40 && (estaHablando() || ('speechSynthesis' in window && speechSynthesis.speaking)); i++) await pausa(200)
  return decir(texto)
}

/** Interpreta lo que se dice al micrófono. Sin IA: reglas claras y previsibles. */
export function interpretar(texto: string): { tipo: 'ir'; destino: string } | { tipo: 'pasar' } | { tipo: 'avisar' } | { tipo: 'buscar'; texto: string } {
  const t = texto.toLowerCase().trim()
  if (/puedo pasar|se puede pasar|qu[eé] (tengo|hay) delante/.test(t)) return { tipo: 'pasar' }
  if (/^(avisar|aviso|hay (un|una) (obst[aá]culo|valla|zanja|obra)|no puedo pasar)/.test(t)) return { tipo: 'avisar' }
  const m = t.match(/(?:ll[eé]vame|quiero ir|c[oó]mo (?:llego|voy)|ir|ruta|camino)\s+(?:a|al|hasta|hacia)\s+(?:la |el |los |las )?(.+?)(?:\s+(?:sin escaleras|en silla.*|por favor))?$/)
  if (m) return { tipo: 'ir', destino: m[1] }
  return { tipo: 'buscar', texto: t }
}

export function Ciudadano(p: { perfil: Perfil; abrirPerfil: () => void }) {
  const { perfil } = p
  const datos = useDatos()
  const gps = useGps(true)
  const [estado, setEstado] = useState<Estado>('inicio')
  const [consulta, setConsulta] = useState('')
  const [lugares, setLugares] = useState<Lugar[]>([])
  const [buscando, setBuscando] = useState(false)
  const [destino, setDestino] = useState<Lugar | null>(null)
  const [origenManual, setOrigenManual] = useState<LonLat | null>(null)
  const [resultado, setResultado] = useState<ResultadoRutas | null>(null)
  const [elegida, setElegida] = useState(0)
  const [calculando, setCalculando] = useState(false)
  const [errorRuta, setErrorRuta] = useState<string | null>(null)
  const [escuchando, setEscuchando] = useState(false)
  const [mensaje, setMensaje] = useState<{ texto: string; tipo: 'info' | 'alerta' } | null>(null)
  // Un aviso guardado sin conexión que el servidor rechazó después: se dice, no se pierde en silencio.
  useEffect(() => {
    if (datos.avisoCola) setMensaje({ texto: datos.avisoCola.texto, tipo: 'alerta' })
  }, [datos.avisoCola])
  const [pasoActual, setPasoActual] = useState(0)
  const [centrarEn, setCentrarEn] = useState<{ punto: LonLat; zoom?: number; clave: number } | null>(null)
  const [hojaPlegada, setHojaPlegada] = useState(false)
  const [cortes, setCortes] = useState<CorteAgua[]>([])
  const [cortesFallan, setCortesFallan] = useState(false)
  useEffect(() => {
    const ctl = new AbortController()
    void cortesDeAgua(ctl.signal)
      .then(setCortes)
      .catch(() => !ctl.signal.aborted && setCortesFallan(true))
    return () => ctl.abort()
  }, [])
  const [asistente, setAsistente] = useState<{ pregunta: string; pensando: boolean; pasos: PasoAsistente[]; respuesta: string | null; error: string | null } | null>(null)
  const ultimaBusqueda = useRef<Lugar[]>([])
  const ultimoRecalculo = useRef(0)
  const avisados = useRef(new Set<string>())
  const tituloHoja = useRef<HTMLHeadingElement>(null)
  // Lo último que se sabe, para los cálculos que esperan o llegan tarde.
  const datosRef = useRef(datos)
  datosRef.current = datos
  const gpsRef = useRef(gps)
  gpsRef.current = gps
  const turno = useRef(0)
  /** Huella de las obras y obstáculos con los que se calculó la ruta mostrada: lo nuevo se revisa al llegar. */
  const conocidos = useRef<Set<string>>(new Set())
  /** La ruta mostrada se calculó sin obras ni obstáculos (aún no habían llegado o no se pudieron cargar). */
  const [sinDatos, setSinDatos] = useState(false)
  /** Se calculó sin esperar a cambios ya anunciados por el tiempo real (la recarga tardaba demasiado). */
  const [cambiosPendientes, setCambiosPendientes] = useState(false)
  const [esperandoDatos, setEsperandoDatos] = useState<'carga' | 'cambios' | null>(null)
  const saltarEspera = useRef(false)
  const [avisoGps, setAvisoGps] = useState<string | null>(null)
  const vigiaGps = useRef(VIGIA_GPS_INICIAL)
  const ultimaNovedad = useRef(0)
  const ultimoPeligro = useRef(0)

  const origen: LonLat | null = origenManual ?? gps.posicion?.punto ?? null
  const ruta: Ruta | undefined = resultado?.rutas[elegida]

  // Destino que llega en el enlace: «#/?ir=lon,lat&nombre=…» (el botón «Ruta alternativa» de una baliza) o «#/?buscar=1».
  // La ruta se calcula igual que si la persona lo hubiera buscado; si aún no hay GPS, en cuanto llegue la posición.
  const irPendiente = useRef<Lugar | null>(null)
  useEffect(() => {
    const leer = () => {
      const consulta = location.hash.split('?')[1]
      if (!consulta) return
      const q = new URLSearchParams(consulta)
      history.replaceState(null, '', `${location.pathname}${location.search}#/`)
      const ir = q.get('ir') ?? ''
      const [lon, lat] = ir.split(',').map(Number)
      if (/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(ir) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90) {
        const lugar: Lugar = {
          nombre: (q.get('nombre') || 'Destino indicado por la baliza').slice(0, 120),
          detalle: 'Destino indicado por una baliza AquaPath',
          posicion: [lon, lat],
        }
        irPendiente.current = gpsRef.current.posicion ? null : lugar
        void irA(lugar)
      } else if (q.has('buscar')) {
        focoEnBuscador.current = true
        setEstado('resultados')
        setTimeout(() => document.getElementById('destino')?.focus(), 0)
      }
    }
    leer()
    addEventListener('hashchange', leer)
    return () => removeEventListener('hashchange', leer)
  }, [])
  useEffect(() => {
    const lugar = irPendiente.current
    if (!origen || !lugar) return
    irPendiente.current = null
    if (destino === lugar) void irA(lugar)
  }, [origen])

  // El foco va al título de cada pantalla nueva (para el lector de pantalla), salvo al cargar —así la primera
  // tabulación es «Ir a la búsqueda»— y salvo cuando la persona acaba de entrar en el buscador: ahí se queda.
  const primeraVez = useRef(true)
  const focoEnBuscador = useRef(false)
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false
      return
    }
    if (focoEnBuscador.current) {
      focoEnBuscador.current = false
      return
    }
    tituloHoja.current?.focus()
  }, [estado])

  // Botón «atrás» de Android: vuelve un paso en lugar de cerrar la app de golpe.
  const estadoActual = useRef(estado)
  estadoActual.current = estado
  useEffect(() => {
    if (!esNativo()) return
    const escucha = AppNativa.addListener('backButton', () => {
      const e = estadoActual.current
      if (e === 'navegando') return setEstado('ruta')
      if (e === 'avisar' || e === 'pasar' || e === 'asistente' || e === 'resultados') return setEstado(resultado ? 'ruta' : 'inicio')
      if (e === 'ruta') return cancelarTodo()
      void AppNativa.minimizeApp()
    })
    return () => {
      void escucha.then((x) => x.remove())
    }
  }, [resultado])

  // Centra el mapa en la persona la primera vez que hay ubicación.
  const centrado = useRef(false)
  useEffect(() => {
    if (gps.posicion && !centrado.current) {
      centrado.current = true
      setCentrarEn({ punto: gps.posicion.punto, zoom: 17, clave: Date.now() })
    }
  }, [gps.posicion])

  // Cambios llegados de otros aparatos.
  useEffect(() => {
    if (datos.novedad !== 'obstaculos') return
    ultimaNovedad.current = Date.now()
    setMensaje({ texto: NOVEDAD, tipo: 'info' })
  }, [datos.novedad])
  useEffect(() => {
    if (!mensaje) return
    const t = window.setTimeout(() => setMensaje(null), mensaje.tipo === 'alerta' ? 8000 : 5000)
    return () => window.clearTimeout(t)
  }, [mensaje])

  // La ruta mostrada (o la que se está siguiendo) frente a lo que llega: primera carga, tiempo real o sondeo cada 60 s.
  // Si algo nuevo la corta y afecta a la persona, se avisa (pantalla, voz y vibración) y se busca otro camino.
  useEffect(() => {
    // Con una recarga anunciada en curso se espera a que llegue: revisar con lo de antes no sirve.
    if ((estado !== 'ruta' && estado !== 'navegando') || !resultado || !destino || calculando || datos.cargando || datos.actualizando) return
    if (datos.error && datos.guardadosDe == null) return
    const navegandoAhora = estado === 'navegando'
    const r = resultado.rutas[elegida] ?? resultado.rutas[0]
    if (!r) return
    const d = { obras: datos.obras, obstaculos: datos.obstaculos }
    const restos = navegandoAhora ? [r.geometria.slice(Math.max(0, r.pasos[pasoActual]?.indiceInicio ?? 0))] : resultado.rutas.map((x) => x.geometria)
    const revisiones = restos.map((g) => revisarRuta(g, conocidos.current, d, perfil))
    if (!revisiones.some((x) => x.cambia) && !sinDatos && !cambiosPendientes) return
    conocidos.current = huellaDatos(d)
    const eraSinDatos = sinDatos || cambiosPendientes
    setSinDatos(false)
    setCambiosPendientes(false)
    const conObras = revisiones.filter((x) => x.corta.obras.length)
    const corta = {
      obras: unicos<Obra>(revisiones.flatMap((x) => x.corta.obras)),
      obstaculos: unicos<Obstaculo>(revisiones.flatMap((x) => x.corta.obstaculos)),
      soloRuido: conObras.length > 0 && conObras.every((x) => x.corta.soloRuido),
    }
    const reciente = Date.now() - ultimaNovedad.current < 6000
    if (corta.obras.length || corta.obstaculos.length) {
      const texto = textoCortaRuta(corta)
      const grave = corta.obstaculos.some((o) => o.gravedad === 'bloquea') || (corta.obras.length > 0 && !corta.soloRuido)
      setMensaje({ texto: reciente ? `${NOVEDAD}. ${texto}` : texto, tipo: 'alerta' })
      void vibrar(grave ? 'peligro' : 'aviso')
      if (perfil.voz) void decir(`Atención. ${texto}`)
      const motivo = [...corta.obstaculos.map((o) => NOMBRE_CATEGORIA[o.categoria].toLowerCase()), ...corta.obras.map(() => 'la obra')]
      if (navegandoAhora) void recalcularEnMarcha(gps.posicion?.punto ?? r.pasos[pasoActual]?.inicio ?? origen, 'cortada', `Nueva ruta: evita ${[...new Set(motivo)].join(', ')}.`)
      else void irA(destino, origen, { tras: true })
      return
    }
    // Nada la corta: se refrescan sus avisos y su evidencia (p. ej. un aviso nuevo sin confirmar) sin pedir otra ruta.
    setResultado((x) => (x ? actualizarAvisos(x, d, perfil) : x))
    const nuevos = unicos<Obstaculo>(revisiones.flatMap((x) => x.avisos))
    if (nuevos.length) {
      const nombres = [...new Set(nuevos.map((o) => NOMBRE_CATEGORIA[o.categoria].toLowerCase()))].join(', ')
      const texto = `Nuevo aviso junto a tu ruta: ${nombres}${nuevos.every((o) => o.estado === 'detectado') ? ' (sin confirmar)' : ''}.`
      setMensaje({ texto: reciente ? `${NOVEDAD}. ${texto}` : texto, tipo: 'info' })
      void vibrar('aviso')
      if (perfil.voz) void decir(texto)
    } else if (eraSinDatos && !datos.error) {
      setMensaje({ texto: 'Ya tenemos las obras y los obstáculos al día: tu ruta no cambia.', tipo: 'info' })
      if (perfil.voz) void decir('Ya tenemos las obras y los obstáculos al día. Tu ruta no cambia.')
    } else if (reciente) setMensaje({ texto: `${NOVEDAD}: no cambia tu ruta.`, tipo: 'info' })
  }, [datos.obras, datos.obstaculos, datos.cargando, datos.actualizando, estado, resultado, calculando])

  // Precisión del GPS durante la navegación: un aviso cuando empeora y otro cuando se recupera, nunca en bucle.
  useEffect(() => {
    vigiaGps.current = VIGIA_GPS_INICIAL
    setAvisoGps(null)
    if (estado !== 'navegando') return
    const t = window.setInterval(() => {
      const g = gpsRef.current
      if (!g.posicion) return // sin ninguna posición, la navegación ya lo dice y deja avanzar a mano
      const precision = g.estado === 'ok' || g.estado === 'impreciso' ? g.posicion.precisionM : null
      const { vigia, evento } = vigilarGps(vigiaGps.current, precision, Date.now())
      vigiaGps.current = vigia
      if (evento === 'empeora') {
        const texto = precision == null ? 'Sin señal de ubicación: las indicaciones pueden fallar.' : `Ubicación poco precisa (±${Math.round(precision)} m): las indicaciones pueden fallar.`
        setAvisoGps(texto)
        setMensaje({ texto, tipo: 'alerta' })
        void vibrar('aviso')
        if (perfil.voz) void decir(precision == null ? 'Sin señal de ubicación. Las indicaciones pueden fallar.' : 'Ubicación poco precisa. Las indicaciones pueden fallar.')
      } else if (evento === 'mejora') {
        setAvisoGps(null)
        setMensaje({ texto: 'Ubicación precisa otra vez.', tipo: 'info' })
        if (perfil.voz) void decir('Ubicación precisa otra vez.')
      }
    }, 500)
    return () => window.clearInterval(t)
  }, [estado])

  // Búsqueda con espera breve mientras se escribe.
  useEffect(() => {
    if (estado !== 'resultados' || consulta.trim().length < 2) return
    const ctl = new AbortController()
    const t = window.setTimeout(async () => {
      setBuscando(true)
      try {
        setLugares(await buscarLugares(consulta, origen ?? undefined, ctl.signal))
      } catch {
        if (!ctl.signal.aborted) setLugares([])
      } finally {
        if (!ctl.signal.aborted) setBuscando(false)
      }
    }, 350)
    return () => {
      ctl.abort()
      window.clearTimeout(t)
    }
  }, [consulta, estado])

  /**
   * Calcula la ruta con las obras y obstáculos más recientes. `conservar`: la ruta anterior sigue a la vista mientras
   * tanto (navegación). `tras`: el resumen hablado espera a que acabe el aviso que se está diciendo.
   */
  async function irA(
    lugar: Lugar,
    desde: LonLat | null = origen,
    opciones: { mostrar?: boolean; hablar?: boolean; conservar?: boolean; tras?: boolean } = {},
  ): Promise<{ r?: ResultadoRutas; error?: string }> {
    const { mostrar = true, hablar = true, conservar = false, tras = false } = opciones
    const mio = ++turno.current
    const vigente = () => turno.current === mio
    setDestino(lugar)
    if (mostrar) setEstado('ruta')
    setErrorRuta(null)
    if (!conservar) setResultado(null)
    if (!desde) {
      const error = 'Necesitamos tu punto de salida. Activa la ubicación o toca en el mapa desde dónde sales.'
      setCalculando(false) // un cálculo anterior que siga en marcha ya no lo hará
      setEsperandoDatos(null)
      setErrorRuta(error)
      return { error }
    }
    setCalculando(true)
    try {
      // Red lenta o cambios recién anunciados: la ruta se calcula con los datos al día (D-12, D-22). Se esperan un poco;
      // si no llegan, se calcula con lo que hay y se dice. Nunca se muestra una ruta hecha con datos ya viejos.
      saltarEspera.current = false
      const al = await calcularAlDia({
        leer: () => datosRef.current,
        calcular: (d) => calcularRutas(desde, lugar.posicion, perfil, d),
        perfil,
        limiteMs: ESPERA_DATOS_MS,
        sigue: vigente,
        saltar: () => saltarEspera.current,
        alEsperar: (m) => vigente() && setEsperandoDatos(m),
      })
      if (!al || !vigente()) return { error: CANCELADO }
      const { r, datos: d, pendiente } = al
      const faltan = pendiente === 'carga' || (Boolean(datosRef.current.error) && datosRef.current.guardadosDe == null)
      conocidos.current = huellaDatos(d)
      setSinDatos(faltan)
      setCambiosPendientes(!faltan && pendiente === 'cambios')
      setResultado(r)
      setElegida(0)
      const primera = r.rutas[0]
      if (hablar && perfil.voz && primera) {
        const texto = `${duracionHablada(primera.duracionS)} hasta ${lugar.nombre}, ${distanciaHablada(primera.distanciaM)}.${r.relajada ? ' No hemos podido evitar todo lo que te dificulta.' : ''}${r.ruido ? ' No hay forma de evitar el ruido de la obra.' : ''}${faltan ? ' Atención: esta ruta no tiene en cuenta las obras ni los obstáculos.' : pendiente === 'cambios' ? ' Atención: hay cambios recientes que esta ruta aún no tiene en cuenta.' : ''}`
        void (tras ? decirTras(texto) : decir(texto))
      }
      return { r }
    } catch (e) {
      if (!vigente()) return { error: CANCELADO }
      const tipo = e instanceof ErrorDeRuta ? e.tipo : 'servicio'
      const d = { obras: datosRef.current.obras, obstaculos: datosRef.current.obstaculos }
      const cerca = tipo === 'sin_ruta' ? [...bloqueosJunto(desde, d, perfil), ...bloqueosJunto(lugar.posicion, d, perfil)] : []
      const obras = tipo === 'sin_ruta' ? unicos<Obra>([...obrasJunto(desde, d), ...obrasJunto(lugar.posicion, d)]) : []
      const error =
        tipo === 'sin_ruta'
          ? `No encontramos un camino que puedas hacer evitando las obras y obstáculos confirmados.${cerca.length ? ` Lo que corta el paso: ${[...new Set(cerca.map((o) => NOMBRE_CATEGORIA[o.categoria].toLowerCase()))].join(', ')}, a menos de 50 metros.` : ''}${obras.length ? ` Obra junto a la salida o la llegada: ${obras.map((o) => o.nombre).join('; ')}.` : ''} Pide ayuda al personal de la obra o elige otro destino.`
          : tipo === 'sin_conexion'
            ? 'Sin conexión con el servicio de rutas. Revisa los datos móviles.'
            : 'El servicio de rutas no responde ahora mismo. Inténtalo en un momento.'
      setErrorRuta(error)
      if (hablar && perfil.voz) void (tras ? decirTras : decir)('No encontramos un camino seguro hasta allí.')
      return { error }
    } finally {
      if (vigente()) {
        setCalculando(false)
        setEsperandoDatos(null)
      }
    }
  }

  /** Durante la navegación: otra ruta desde donde está la persona, sin dejar de guiarla mientras se calcula. */
  async function recalcularEnMarcha(desde: LonLat | null, rutaVieja: 'cortada' | 'vale', textoOk: string) {
    if (!destino) return
    const { r, error } = await irA(destino, desde, { mostrar: false, hablar: false, conservar: true })
    if (error === CANCELADO || estadoActual.current !== 'navegando') return
    const primera = r?.rutas[0]
    if (primera) {
      setPasoActual(0)
      setMensaje({ texto: `${textoOk}${r.relajada ? ' No hemos podido evitar todo lo que te dificulta.' : ''}`, tipo: 'info' })
      const p0 = primera.pasos[0]
      if (perfil.voz) void decirTras(`${textoOk} ${p0 ? (tiene(perfil, 'lectura_facil') ? p0.facil : p0.instruccion) : ''}`)
      return
    }
    if (rutaVieja === 'cortada') {
      // La ruta de antes pasa por lo que se acaba de confirmar: no se sigue guiando por ella.
      void callar()
      setResultado(null)
      setEstado('ruta')
      if (perfil.voz) void decirTras('No encontramos otro camino. No sigas por la ruta de antes. Pide ayuda al personal de la obra o elige otro destino.')
    } else {
      // Al salirse de la ruta y sin poder calcular otra (sin conexión): se sigue con la de antes y se dice,
      // sin borrar un aviso de peligro cercano que se esté mostrando.
      const texto = 'No hemos podido calcular otra ruta. Vuelve a la ruta marcada.'
      setErrorRuta(null)
      const conPeligro = Date.now() - ultimoPeligro.current < 8000
      setMensaje((m) => (conPeligro && m?.tipo === 'alerta' ? { texto: `${m.texto} ${texto}`, tipo: 'alerta' } : { texto, tipo: 'alerta' }))
      if (perfil.voz) void decirTras('No hemos podido calcular otra ruta. Vuelve a la ruta marcada.')
    }
  }

  /** Pregunta al asistente con IA: decide qué herramienta usar y la app la ejecuta con datos reales. */
  async function preguntar(texto: string, porVoz: boolean) {
    setEstado('asistente')
    setAsistente({ pregunta: texto, pensando: true, pasos: [], respuesta: null, error: null })
    let accionFinal: 'ruta' | 'pasar' | 'avisar' | null = null
    try {
      const { respuesta } = await preguntarAsistente(
        texto,
        { necesidades: perfil.necesidades, posicion: origen },
        {
          buscar_lugar: async (a) => {
            const ls = await buscarLugares(String(a.texto ?? ''), origen ?? undefined)
            ultimaBusqueda.current = ls
            setLugares(ls)
            return { lugares: ls.slice(0, 5).map((l, i) => ({ indice: i, nombre: l.nombre, detalle: l.detalle, distancia_m: origen ? Math.round(distanciaM(origen, l.posicion)) : null })) }
          },
          calcular_ruta: async (a) => {
            const lugar = ultimaBusqueda.current[Number(a.indice_lugar ?? 0)]
            if (!lugar) return { error: 'No hay ese lugar en la última búsqueda.' }
            const { r, error } = await irA(lugar, origen, { mostrar: false, hablar: false })
            if (!r) return { error }
            accionFinal = 'ruta'
            const x = r.rutas[0]
            const ev = resumenEvidencia(x)
            const total = ev.inspeccionada + ev.cartografia + ev.incierta || 1
            return {
              destino: lugar.nombre,
              minutos: Math.round(x.duracionS / 60),
              metros: x.distanciaM,
              evitados: r.evitados.map((o) => NOMBRE_CATEGORIA[o.categoria]),
              avisos_en_ruta: x.avisos.filter((v) => v.tipo !== 'evitado').map((v) => v.texto),
              no_se_pudo_evitar_todo: r.relajada,
              comprobado_en_persona_pct: Math.round((ev.inspeccionada / total) * 100),
              fiabilidad: ev.inspeccionada / total > 0.99 ? 'Recorrido comprobado en persona en las últimas 48 horas.' : 'Calculada con datos de OpenStreetMap y los obstáculos registrados. No comprobada en persona: no se puede garantizar que sea accesible.',
              primeros_pasos: x.pasos.slice(0, 3).map((pp) => pp.facil),
            }
          },
          obstaculos_cerca: async (a) => {
            const radio = Number(a.radio_m ?? 300)
            const ref = origen ?? config.centro
            return {
              obras: datos.obras.filter((o) => distanciaALineaM(ref, o.zona) < radio).map((o) => ({ nombre: o.nombre, entidad: o.entidad, hasta: o.fin })),
              obstaculos: datos.obstaculos
                .filter((o) => distanciaM(ref, o.posicion) < radio)
                .map((o) => ({ tipo: NOMBRE_CATEGORIA[o.categoria], gravedad: textoGravedad(o), estado: o.estado === 'confirmado' ? 'confirmado' : 'sin confirmar', metros: Math.round(distanciaM(ref, o.posicion)) })),
            }
          },
          abrir_camara: async (a) => {
            accionFinal = a.modo === 'avisar' ? 'avisar' : 'pasar'
            return { abierta: true }
          },
          avisar_obstaculo: async (a) => {
            if (!origen) return { error: 'No sabemos dónde estás: activa la ubicación.' }
            const cat = String(a.categoria ?? 'otro') as keyof typeof NOMBRE_CATEGORIA
            const r = await reportarOGuardar({ posicion: origen, barreras: [{ categoria: cat, gravedad: (a.gravedad as any) ?? 'bloquea', descripcion: String(a.descripcion ?? NOMBRE_CATEGORIA[cat]), necesidades: [] }], origen: 'ciudadano' })
            return r === 'en_cola' ? { guardado_sin_conexion: true } : { registrado: true, estado: 'sin confirmar' }
          },
        },
        (paso) => setAsistente((x) => (x ? { ...x, pasos: [...x.pasos, paso] } : x)),
      )
      setAsistente((x) => (x ? { ...x, pensando: false, respuesta } : x))
      if (porVoz || perfil.voz) void decir(respuesta)
      if (accionFinal === 'pasar' || accionFinal === 'avisar') setEstado(accionFinal)
    } catch (e) {
      setAsistente((x) => (x ? { ...x, pensando: false, error: (e as Error).message } : x))
      // Sin asistente, se interpreta con reglas sencillas.
      const i = interpretar(texto)
      if (i.tipo === 'pasar' || i.tipo === 'avisar') setEstado(i.tipo)
    }
  }

  async function usarMicro() {
    if (escuchando) return
    setEscuchando(true)
    void vibrar('toque')
    const texto = await escuchar()
    setEscuchando(false)
    if (!texto) return setMensaje({ texto: 'No te he entendido. Prueba otra vez o escribe.', tipo: 'alerta' })
    if (hayNube() && navigator.onLine) return void preguntar(texto, true)
    const i = interpretar(texto)
    if (i.tipo === 'pasar') return setEstado('pasar')
    if (i.tipo === 'avisar') return setEstado('avisar')
    const q = i.tipo === 'ir' ? i.destino : i.texto
    setConsulta(q)
    setEstado('resultados')
    if (i.tipo === 'ir') {
      try {
        const encontrados = await buscarLugares(q, origen ?? undefined)
        setLugares(encontrados)
        if (encontrados.length) {
          if (perfil.voz) void decir(`Calculando ruta a ${encontrados[0].nombre}.`)
          void irA(encontrados[0])
        }
      } catch {
        // la lista de resultados lo dirá
      }
    }
  }

  // ---------- navegación paso a paso con el GPS real ----------
  useEffect(() => {
    if (estado !== 'navegando' || !ruta || !gps.posicion || !destino) return
    const aqui = gps.posicion.punto
    if (distanciaM(aqui, destino.posicion) < 20) {
      setEstado('ruta')
      setMensaje({ texto: `Has llegado a ${destino.nombre}`, tipo: 'info' })
      void vibrar('aviso')
      if (perfil.voz) void decir(`Has llegado a ${destino.nombre}.`)
      return
    }
    // Avisos de obstáculos cercanos, una sola vez cada uno. Van primero: ni el desvío ni el paso siguiente los tapan.
    let peligro = false
    for (const a of ruta.avisos) {
      if (!a.posicion || !a.obstaculoId || avisados.current.has(a.obstaculoId)) continue
      let texto: string | null = null
      if (a.tipo === 'evitado') {
        // La ruta lo esquiva, pero si la persona se acerca igualmente (se ha saltado el desvío), se le dice.
        const o = datos.obstaculos.find((x) => x.id === a.obstaculoId)
        if (o && distanciaM(aqui, a.posicion) <= 25) texto = `Atención: ${NOMBRE_CATEGORIA[o.categoria].toLowerCase()} a menos de 25 metros.`
      } else if (distanciaM(aqui, a.posicion) < 40) texto = a.texto
      if (!texto) continue
      avisados.current.add(a.obstaculoId)
      peligro = true
      ultimoPeligro.current = Date.now()
      setMensaje({ texto, tipo: 'alerta' })
      void vibrar('peligro')
      if (perfil.voz) void decir(texto.startsWith('Atención') ? texto : `Atención: ${texto}.`)
    }
    const fuera = distanciaALineaM(aqui, ruta.geometria) > Math.max(30, gps.posicion.precisionM)
    if (fuera && !calculando && Date.now() - ultimoRecalculo.current > 15_000) {
      ultimoRecalculo.current = Date.now()
      if (!peligro) {
        setMensaje({ texto: 'Te has salido de la ruta. Buscando otra desde aquí…', tipo: 'alerta' })
        if (perfil.voz) void decir('Te has salido de la ruta. Buscando otra.')
      }
      void recalcularEnMarcha(aqui, 'vale', 'Nueva ruta desde aquí.')
      return
    }
    // Paso actual: el último cuyo inicio ya hemos dejado atrás (el más cercano por delante).
    let mejor = pasoActual
    for (let i = pasoActual + 1; i < ruta.pasos.length; i++) if (distanciaM(aqui, ruta.pasos[i].inicio) < 18) mejor = i
    if (mejor !== pasoActual) {
      setPasoActual(mejor)
      const paso = ruta.pasos[mejor]
      void vibrar('toque')
      if (perfil.voz) void (peligro ? decirTras : decir)(tiene(perfil, 'lectura_facil') ? paso.facil : paso.instruccion)
    }
  }, [gps.posicion, estado])

  function empezar() {
    if (!ruta) return
    setPasoActual(0)
    avisados.current.clear()
    setEstado('navegando')
    const paso = ruta.pasos[0]
    if (perfil.voz && paso) void decir(tiene(perfil, 'lectura_facil') ? paso.facil : paso.instruccion)
  }

  function cancelarTodo() {
    void callar()
    turno.current++ // lo que se esté calculando ya no se muestra
    setCalculando(false)
    setEsperandoDatos(null)
    setSinDatos(false)
    setCambiosPendientes(false)
    setEstado('inicio')
    setResultado(null)
    setDestino(null)
    setErrorRuta(null)
    setConsulta('')
    setLugares([])
  }

  const cerca = useMemo(() => {
    const ref = origen ?? config.centro
    const items = [
      ...datos.obras.map((o) => ({ id: o.id, tipo: 'obra' as const, nombre: o.nombre, detalle: `${o.entidad} · hasta ${o.fin ? new Date(o.fin).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : 'fecha sin publicar'}`, punto: o.zona[0], d: distanciaM(ref, o.zona[0]) })),
      ...datos.obstaculos.map((o) => ({ id: o.id, tipo: 'obstaculo' as const, nombre: NOMBRE_CATEGORIA[o.categoria], detalle: `${textoGravedad(o)} · ${textoEstado(o)}`, punto: o.posicion, d: distanciaM(ref, o.posicion) })),
      ...cortes.filter((c) => distanciaM(ref, c.punto) < 1500).map((c) => ({ id: `corte-${c.id}`, tipo: 'corte' as const, nombre: c.direccion, detalle: `${textoCorte(c)} (Aguas de Alicante)`, punto: c.punto, d: distanciaM(ref, c.punto) })),
    ]
    return items.sort((a, b) => a.d - b.d).slice(0, 6)
  }, [datos.obras, datos.obstaculos, cortes, origen])

  const resumenMapa = ruta
    ? `Ruta de ${distanciaCorta(ruta.distanciaM)} hasta ${destino?.nombre}.`
    : `${datos.obras.length} obras y ${datos.obstaculos.length} obstáculos en el mapa.`

  const paso = ruta?.pasos[pasoActual]
  const siguiente = ruta?.pasos[pasoActual + 1]
  const faltaM = gps.posicion && siguiente ? distanciaM(gps.posicion.punto, siguiente.inicio) : paso?.distanciaM ?? 0
  const fraseGps =
    gps.estado === 'denegado'
      ? 'Sin permiso de ubicación. Actívalo en Ajustes o toca en el mapa desde dónde sales.'
      : gps.estado === 'no_disponible'
        ? 'Ubicación no disponible. Toca en el mapa desde dónde sales.'
        : gps.estado === 'impreciso'
          ? `Ubicación poco precisa (±${Math.round(gps.posicion?.precisionM ?? 0)} m). Las indicaciones pueden fallar.`
          : gps.estado === 'buscando'
            ? 'Buscando tu ubicación…'
            : null

  // Balizas: carteles AprilTag que el móvil lee de lejos. Para quien ve poco, la primera acción de la portada.
  const botonBalizas = (
    <button className="accion" onClick={() => { location.hash = '/balizas' }}>
      <span className="icono"><IconoBaliza /></span>
      <strong>Buscar balizas con la cámara</strong>
      <span className="sub">Carteles que el móvil lee desde lejos y te dice en voz alta</span>
    </button>
  )

  return (
    <>
      <button type="button" className="saltar" onClick={() => document.getElementById('destino')?.focus()}>
        Ir a la búsqueda
      </button>
    <div className="escena">
      <Mapa
        obras={datos.obras}
        obstaculos={datos.obstaculos}
        cortes={cortes}
        rutas={resultado?.rutas}
        rutaElegida={elegida}
        posicion={gps.posicion}
        destino={destino?.posicion}
        seguir={estado === 'navegando'}
        margenInferior={estado === 'navegando' ? 0.3 : hojaPlegada ? 0.26 : 0.5}
        resumen={resumenMapa}
        centrarEn={centrarEn}
        alTocar={(pt) => {
          if (estado === 'inicio' || estado === 'ruta' || estado === 'avisar') {
            if (!gps.posicion || gps.estado !== 'ok') {
              setOrigenManual(pt)
              setMensaje({ texto: 'Punto de salida marcado en el mapa', tipo: 'info' })
              if (destino && estado === 'ruta') void irA(destino, pt)
            }
          }
        }}
      />

      {estado === 'navegando' && paso ? (
        // Instrucción y avisos apilados: un aviso nunca tapa la instrucción, y con letra grande todo cabe o se desplaza.
        <div className="pila-navegacion">
          {/* Enfocable: con letra muy grande puede hacer falta desplazarla también con el teclado. */}
          <div className="instruccion" role="status" aria-live="assertive" tabIndex={0}>
            <div className="flecha">{calculando ? <IconoAviso /> : <IconoManiobra tipo={siguiente?.tipo ?? paso.tipo} />}</div>
            <div className="instruccion-texto">
              {calculando ? (
                <div className="que">Buscando otro camino…</div>
              ) : (
                <>
                  <div className="que">{tiene(perfil, 'lectura_facil') ? (siguiente ?? paso).facil : (siguiente ?? paso).instruccion}</div>
                  <div className="cuanto">{siguiente ? `En ${distanciaHablada(faltaM)}` : 'Último tramo'}</div>
                </>
              )}
            </div>
          </div>
          {mensaje && (
            <div className={`aviso-flotante ${mensaje.tipo}`} role={mensaje.tipo === 'alerta' ? 'alert' : 'status'}>
              {mensaje.texto}
            </div>
          )}
        </div>
      ) : (
        <div className="barra-superior">
          <form
            className="buscador"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              if (lugares[0]) void irA(lugares[0])
            }}
          >
            <IconoBuscar />
            <label htmlFor="destino" className="solo-lector">
              ¿A dónde vas?
            </label>
            <input
              id="destino"
              type="search"
              placeholder="¿A dónde vas?"
              autoComplete="off"
              value={consulta}
              onFocus={() => {
                if (estado !== 'inicio') return
                focoEnBuscador.current = true
                setEstado('resultados')
              }}
              onChange={(e) => {
                setConsulta(e.target.value)
                setEstado('resultados')
              }}
            />
            {hayEscucha() && (
              <button type="button" className={`redondo${escuchando ? ' activo' : ''}`} onClick={() => void usarMicro()} aria-label={escuchando ? 'Escuchando…' : 'Decirlo en voz alta'}>
                <IconoMicro />
              </button>
            )}
          </form>
          <button className="redondo" onClick={p.abrirPerfil} aria-label="Mis necesidades y ajustes">
            <IconoPerfil />
          </button>
        </div>
      )}

      {mensaje && !(estado === 'navegando' && paso) && (
        <div className={`aviso-flotante ${mensaje.tipo}`} role={mensaje.tipo === 'alerta' ? 'alert' : 'status'}>
          {mensaje.texto}
        </div>
      )}
      {!mensaje && fraseGps && estado !== 'navegando' && (
        <div className="aviso-flotante" role="status">
          {fraseGps}
        </div>
      )}

      <div className="botones-mapa" style={{ bottom: hojaPlegada ? 'calc(26vh + 12px)' : 'calc(50vh + 12px)' }}>
        {/* Al navegar el mapa ya sigue a la persona: el botón sobra y deja sitio a la instrucción con letra grande. */}
        {gps.posicion && estado !== 'navegando' && (
          <button className="redondo" aria-label="Centrar en mi ubicación" onClick={() => setCentrarEn({ punto: gps.posicion!.punto, zoom: 17.5, clave: Date.now() })}>
            <IconoUbicacion />
          </button>
        )}
      </div>

      <div className={`hoja${estado === 'avisar' || estado === 'pasar' ? ' alta' : ''}${hojaPlegada && estado !== 'avisar' && estado !== 'pasar' ? ' plegada' : ''}`}>
        <button className="asa-boton" aria-expanded={!hojaPlegada} aria-label={hojaPlegada ? 'Mostrar el panel' : 'Ver más mapa'} onClick={() => setHojaPlegada((x) => !x)}>
          <span className="asa" aria-hidden="true" />
        </button>

        {estado === 'inicio' && (
          <section aria-labelledby="titulo-inicio">
            <h1 id="titulo-inicio" ref={tituloHoja} tabIndex={-1} className="solo-lector">
              AquaPath
            </h1>
            <div className="columna">
              {tiene(perfil, 'vision') && botonBalizas}
              <button className="accion" onClick={() => { focoEnBuscador.current = true; setEstado('resultados'); document.getElementById('destino')?.focus() }}>
                <span className="icono"><IconoRuta /></span>
                <strong>Llévame a un sitio</strong>
                <span className="sub">Ruta por calles reales, evitando obras</span>
              </button>
              <button className="accion obra" onClick={() => setEstado('pasar')}>
                <span className="icono"><IconoCamara /></span>
                <strong>¿Puedo pasar por aquí?</strong>
                <span className="sub">Haz una foto y la IA te lo dice</span>
              </button>
              <button className="accion" onClick={() => setEstado('avisar')}>
                <span className="icono"><IconoAviso /></span>
                <strong>Avisar de un obstáculo</strong>
                <span className="sub">Llega al personal de la obra</span>
              </button>
              {!tiene(perfil, 'vision') && botonBalizas}
            </div>
            <p className="nota" style={{ marginTop: '0.8rem' }}>
              Tus rutas: {resumenPerfil(perfil)}. <button className="boton fantasma" style={{ padding: '0 0.5rem' }} onClick={p.abrirPerfil}>Cambiar</button>
            </p>
            <h2 style={{ marginTop: '0.6rem' }}>Cerca de ti</h2>
            {cortesFallan && <p className="nota">No se han podido cargar ahora los cortes de agua programados de Aguas de Alicante.</p>}
            {datos.error && <p className="alerta">{datos.error}</p>}
            {datos.cargando && !datos.error && (
              <p className="nota" role="status">
                Cargando obras y obstáculos…
              </p>
            )}
            {!datos.error && !cerca.length && !datos.cargando && <p className="nota">No hay obras ni obstáculos registrados cerca.</p>}
            <ul className="lista">
              {cerca.map((c) => (
                <li key={c.id}>
                  <button className="lista-boton" onClick={() => setCentrarEn({ punto: c.punto, zoom: 18, clave: Date.now() })}>
                    <strong>
                      {c.tipo === 'obra' ? <IconoObra /> : null} {c.nombre}
                    </strong>
                    <span className="sub">
                      {distanciaCorta(c.d)} · {c.detalle}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="fila" style={{ marginTop: '1rem' }}>
              <span className="nota">¿Trabajas en la obra?</span>
              <a className="boton fantasma" href="#/scan">Inspeccionar</a>
              <a className="boton fantasma" href="#/control">Panel de gestión</a>
            </div>
          </section>
        )}

        {estado === 'resultados' && (
          <section aria-labelledby="titulo-resultados">
            <div className="hoja-cabecera">
              <h2 id="titulo-resultados" ref={tituloHoja} tabIndex={-1}>
                {consulta.trim().length < 2 ? 'Escribe o di a dónde vas' : buscando ? 'Buscando…' : `Resultados en Alicante`}
              </h2>
              <button className="redondo" onClick={cancelarTodo} aria-label="Cerrar búsqueda">
                <IconoCerrar />
              </button>
            </div>
            {hayNube() && consulta.trim().split(/\s+/).length >= 3 && (
              <button className="accion" style={{ marginBottom: '0.6rem' }} onClick={() => void preguntar(consulta.trim(), false)}>
                <span className="icono"><IconoMicro /></span>
                <strong>Preguntar al asistente</strong>
                <span className="sub">«{consulta.trim()}»</span>
              </button>
            )}
            <ul className="lista" aria-live="polite">
              {lugares.map((l, i) => (
                <li key={i}>
                  <button className="lista-boton" onClick={() => void irA(l)}>
                    <strong>{l.nombre}</strong>
                    <span className="sub">
                      {l.detalle}
                      {origen ? ` · a ${distanciaCorta(distanciaM(origen, l.posicion))}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!buscando && consulta.trim().length >= 2 && !lugares.length && <p className="nota">No encontramos ese sitio en Alicante. Prueba con el nombre de la calle.</p>}
            <p className="nota" style={{ marginTop: '0.6rem' }}>Ejemplos: «farmacia», «Mercado Central», «Avenida de Maisonnave 30».</p>
          </section>
        )}

        {estado === 'ruta' && destino && (
          <section aria-labelledby="titulo-ruta">
            <div className="hoja-cabecera">
              <div>
                <p className="nota" style={{ margin: 0 }}>Hasta</p>
                <h2 id="titulo-ruta" ref={tituloHoja} tabIndex={-1}>
                  {destino.nombre}
                </h2>
              </div>
              <button className="redondo" onClick={cancelarTodo} aria-label="Cerrar ruta">
                <IconoCerrar />
              </button>
            </div>
            {esperandoDatos ? (
              <div role="status">
                <p>{esperandoDatos === 'cambios' ? 'Hay cambios recientes en obras u obstáculos: los esperamos para que la ruta los tenga en cuenta…' : 'Cargando obras y obstáculos para que la ruta los evite…'}</p>
                <button className="boton ancho" onClick={() => (saltarEspera.current = true)}>
                  Calcular sin esperar
                </button>
              </div>
            ) : (
              calculando && <p role="status">Calculando la ruta con tus necesidades…</p>
            )}
            {errorRuta && (
              <div className="alerta" role="alert">
                {errorRuta}
              </div>
            )}
            {errorRuta && !calculando && (
              <div className="columna" style={{ marginTop: '0.6rem' }}>
                <button className="boton ancho" onClick={() => setEstado('resultados')}>Elegir otro destino</button>
                <button className="boton ancho" onClick={p.abrirPerfil}>Revisar mis necesidades</button>
              </div>
            )}
            {resultado && datos.error && (
              <p className="alerta" role="alert">
                {datos.guardadosDe
                  ? `Sin conexión con AquaPath: la ruta usa las obras y obstáculos conocidos hace ${Math.max(1, Math.round((Date.now() - datos.guardadosDe) / 60000))} min. Puede haber cambios: ve con cuidado.`
                  : 'No se han podido cargar las obras ni los obstáculos: esta ruta NO los tiene en cuenta. Ve con mucho cuidado o espera a tener conexión.'}
              </p>
            )}
            {resultado && !datos.error && cambiosPendientes && (
              <p className="alerta" role="alert">
                Hay cambios recientes en obras u obstáculos que esta ruta aún NO tiene en cuenta. Ve con cuidado. La revisamos en cuanto lleguen.
              </p>
            )}
            {resultado && !datos.error && sinDatos && (
              <p className="alerta" role="alert">
                Aún no han llegado las obras ni los obstáculos: esta ruta NO los tiene en cuenta. Ve con mucho cuidado. La revisamos en cuanto lleguen.
              </p>
            )}
            {resultado && (
              <div aria-live="polite">
                {resultado.relajada && <p className="duda">No hemos podido evitar todo lo que te dificulta. Te avisamos de cada cosa en el camino.</p>}
                {resultado.rutas.map((r, i) => {
                  const ev = resumenEvidencia(r)
                  const total = ev.inspeccionada + ev.cartografia + ev.incierta || 1
                  return (
                    <div key={r.id} className={`tarjeta${i === elegida ? ' seleccionada' : ''}`} onClick={() => setElegida(i)}>
                      <div className="resumen-ruta">
                        <span className="tiempo">{duracionHablada(r.duracionS)}</span>
                        <span className="dist">{distanciaCorta(r.distanciaM)}</span>
                        {i > 0 && <span className="nota">Alternativa {i}</span>}
                      </div>
                      <div className="evidencia" role="img" aria-label={`Comprobado en persona: ${Math.round((ev.inspeccionada / total) * 100)} %. Solo datos del mapa: ${Math.round((ev.cartografia / total) * 100)} %. Con avisos sin confirmar: ${Math.round((ev.incierta / total) * 100)} %.`}>
                        <span className="inspeccionada" style={{ width: `${(ev.inspeccionada / total) * 100}%` }} />
                        <span className="cartografia" style={{ width: `${(ev.cartografia / total) * 100}%` }} />
                        <span className="incierta" style={{ width: `${(ev.incierta / total) * 100}%` }} />
                      </div>
                      {r.avisos.length > 0 && (
                        <ul style={{ margin: '0.4rem 0', paddingLeft: '1.2rem' }}>
                          {r.avisos.slice(0, 4).map((a, k) => (
                            <li key={k}>{a.texto}</li>
                          ))}
                        </ul>
                      )}
                      {i === elegida ? (
                        <button className="boton principal ancho centrado" style={{ marginTop: '0.4rem' }} onClick={empezar}>
                          Empezar
                        </button>
                      ) : (
                        <button className="boton ancho centrado" style={{ marginTop: '0.4rem' }} onClick={() => setElegida(i)}>
                          Ver esta ruta
                        </button>
                      )}
                    </div>
                  )
                })}
                <div className="leyenda" style={{ marginTop: '0.6rem' }} aria-hidden="true">
                  <span><i style={{ background: 'var(--verificado)' }} />Comprobado en persona</span>
                  <span><i style={{ background: 'repeating-linear-gradient(90deg, var(--mar) 0 8px, transparent 8px 11px)' }} />Solo datos del mapa</span>
                  <span><i style={{ background: 'repeating-linear-gradient(90deg, var(--incierto) 0 3px, transparent 3px 6px)' }} />Avisos sin confirmar</span>
                </div>
                <p className="nota" style={{ marginTop: '0.5rem' }}>
                  Ruta de {ruta?.motor} para: {resumenPerfil(perfil)}. Las calles salen de OpenStreetMap: lo que no está «comprobado en persona» puede tener cambios.
                </p>
                {ruta && (
                  <details className="tarjeta">
                    <summary style={{ fontWeight: 700, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Ver todos los pasos ({ruta.pasos.length})</summary>
                    <ol className="pasos">
                      {ruta.pasos.map((x, k) => (
                        <li key={k}>
                          <span className="pictograma" aria-hidden="true">
                            <IconoManiobra tipo={x.tipo} />
                          </span>
                          <span>
                            {tiene(perfil, 'lectura_facil') ? x.facil : x.instruccion}
                            {x.distanciaM >= 15 && !tiene(perfil, 'lectura_facil') && <span className="nota"> · {distanciaCorta(x.distanciaM)}</span>}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </div>
            )}
          </section>
        )}

        {estado === 'navegando' && ruta && paso && (
          <section aria-labelledby="titulo-navegacion">
            <h2 id="titulo-navegacion" ref={tituloHoja} tabIndex={-1} className="solo-lector">
              Navegación hasta {destino?.nombre}
            </h2>
            <p className="nota" style={{ margin: 0 }}>
              Paso {pasoActual + 1} de {ruta.pasos.length} · quedan unos {distanciaCorta(ruta.pasos.slice(pasoActual).reduce((s, x) => s + x.distanciaM, 0))}
            </p>
            {!gps.posicion && <p className="duda">Sin ubicación: avanza los pasos tú mismo.</p>}
            {gps.posicion && avisoGps && <p className="duda">{avisoGps} Mira a tu alrededor antes de girar.</p>}
            {sinDatos && (
              <p className="alerta">
                {datos.error ? 'No se han podido cargar las obras ni los obstáculos: esta ruta NO los tiene en cuenta.' : 'Aún no han llegado las obras ni los obstáculos: esta ruta NO los tiene en cuenta.'}
              </p>
            )}
            {cambiosPendientes && !sinDatos && <p className="alerta">Hay cambios recientes en obras u obstáculos que esta ruta aún NO tiene en cuenta.</p>}
            <div className="fila" style={{ marginTop: '0.6rem' }}>
              <button className="boton" onClick={() => void decir(tiene(perfil, 'lectura_facil') ? paso.facil : paso.instruccion)}>
                <IconoAltavoz /> Repetir
              </button>
              {!gps.posicion && (
                <button className="boton" onClick={() => setPasoActual((x) => Math.min(ruta.pasos.length - 1, x + 1))}>
                  Siguiente paso
                </button>
              )}
              <button className="boton" onClick={() => setEstado('avisar')}>
                <IconoAviso /> Hay un problema aquí
              </button>
              <button className="boton peligro" onClick={() => { void callar(); setEstado('ruta') }}>
                Terminar
              </button>
            </div>
          </section>
        )}

        {estado === 'asistente' && asistente && (
          <section aria-labelledby="titulo-asistente">
            <div className="hoja-cabecera">
              <div>
                <p className="nota" style={{ margin: 0 }}>Has dicho</p>
                <h2 id="titulo-asistente" ref={tituloHoja} tabIndex={-1}>
                  «{asistente.pregunta}»
                </h2>
              </div>
              <button className="redondo" onClick={cancelarTodo} aria-label="Cerrar asistente">
                <IconoCerrar />
              </button>
            </div>
            <ul className="nota" aria-live="polite" style={{ paddingLeft: '1.2rem' }}>
              {asistente.pasos.map((x, i) => (
                <li key={i}>
                  {x.herramienta === 'buscar_lugar' ? `Busco «${String(x.args.texto)}» en Alicante` : x.herramienta === 'calcular_ruta' ? 'Calculo la ruta con tus necesidades' : x.herramienta === 'obstaculos_cerca' ? 'Miro las obras y obstáculos cercanos' : x.herramienta === 'avisar_obstaculo' ? 'Registro tu aviso' : 'Abro la cámara'}
                  {x.resultado.error ? ` · ${String(x.resultado.error)}` : ' ✓'}
                </li>
              ))}
              {asistente.pensando && <li>Pensando…</li>}
            </ul>
            {asistente.respuesta && (
              <p role="status" style={{ fontSize: '1.15em', fontWeight: 700 }}>
                {asistente.respuesta}
              </p>
            )}
            {asistente.error && <p className="alerta" role="alert">{asistente.error}</p>}
            {!asistente.pensando && (
              <div className="columna">
                {resultado && <button className="boton principal ancho centrado" onClick={() => setEstado('ruta')}>Ver la ruta</button>}
                {asistente.respuesta && (
                  <button className="boton ancho centrado" onClick={() => void decir(asistente.respuesta!)}>
                    <IconoAltavoz /> Repetir
                  </button>
                )}
                <button className="boton ancho centrado" onClick={() => void usarMicro()}>
                  <IconoMicro /> Preguntar otra cosa
                </button>
              </div>
            )}
            <p className="nota" style={{ marginTop: '0.6rem' }}>El asistente usa IA para entenderte; las rutas y los obstáculos salen de datos reales, nunca de la IA.</p>
          </section>
        )}

        {(estado === 'avisar' || estado === 'pasar') && (
          <Avisar
            modo={estado}
            perfil={perfil}
            posicion={gps.posicion}
            posicionManual={origenManual}
            cerrar={() => setEstado(resultado ? 'ruta' : 'inicio')}
            buscarOtro={() => setEstado(destino ? 'ruta' : 'resultados')}
          />
        )}
      </div>
    </div>
    </>
  )
}
