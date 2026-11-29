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
import { callar, decir, escuchar, esNativo, hayEscucha, vibrar } from '../lib/dispositivo'
import { useDatos, useGps } from '../lib/ganchos'
import { distanciaALineaM, distanciaM, NOMBRE_CATEGORIA, textoEstado, textoGravedad } from '../lib/obstaculos'
import { resumenPerfil, tiene } from '../lib/perfil'
import { bloqueosJunto, calcularRutas, distanciaCorta, distanciaHablada, duracionHablada, ErrorDeRuta, resumenEvidencia, type ResultadoRutas } from '../lib/rutas'
import type { LonLat, Lugar, Perfil, Ruta } from '../lib/tipos'
import { Avisar } from './Avisar'

type Estado = 'inicio' | 'resultados' | 'ruta' | 'navegando' | 'avisar' | 'pasar' | 'asistente'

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
  const [pasoActual, setPasoActual] = useState(0)
  const [centrarEn, setCentrarEn] = useState<{ punto: LonLat; zoom?: number; clave: number } | null>(null)
  const [hojaPlegada, setHojaPlegada] = useState(false)
  const [cortes, setCortes] = useState<CorteAgua[]>([])
  useEffect(() => {
    const ctl = new AbortController()
    void cortesDeAgua(ctl.signal).then(setCortes).catch(() => {})
    return () => ctl.abort()
  }, [])
  const [asistente, setAsistente] = useState<{ pregunta: string; pensando: boolean; pasos: PasoAsistente[]; respuesta: string | null; error: string | null } | null>(null)
  const ultimaBusqueda = useRef<Lugar[]>([])
  const ultimoRecalculo = useRef(0)
  const avisados = useRef(new Set<string>())
  const tituloHoja = useRef<HTMLHeadingElement>(null)

  const origen: LonLat | null = origenManual ?? gps.posicion?.punto ?? null
  const ruta: Ruta | undefined = resultado?.rutas[elegida]

  useEffect(() => {
    if (estado !== 'navegando') tituloHoja.current?.focus()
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
    if (datos.novedad === 'obstaculos') setMensaje({ texto: 'Hay información nueva de obstáculos', tipo: 'info' })
  }, [datos.novedad])
  useEffect(() => {
    if (!mensaje) return
    const t = window.setTimeout(() => setMensaje(null), 5000)
    return () => window.clearTimeout(t)
  }, [mensaje])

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

  async function irA(lugar: Lugar, desde: LonLat | null = origen, opciones: { mostrar?: boolean; hablar?: boolean } = {}): Promise<{ r?: ResultadoRutas; error?: string }> {
    const { mostrar = true, hablar = true } = opciones
    setDestino(lugar)
    if (mostrar) setEstado('ruta')
    setErrorRuta(null)
    setResultado(null)
    if (!desde) {
      const error = 'Necesitamos tu punto de salida. Activa la ubicación o toca en el mapa desde dónde sales.'
      setErrorRuta(error)
      return { error }
    }
    setCalculando(true)
    try {
      const r = await calcularRutas(desde, lugar.posicion, perfil, { obstaculos: datos.obstaculos, obras: datos.obras })
      setResultado(r)
      setElegida(0)
      const primera = r.rutas[0]
      if (hablar && perfil.voz && primera) void decir(`${duracionHablada(primera.duracionS)} hasta ${lugar.nombre}, ${distanciaHablada(primera.distanciaM)}.${r.relajada ? ' No hemos podido evitar todo lo que te dificulta.' : ''}`)
      return { r }
    } catch (e) {
      const tipo = e instanceof ErrorDeRuta ? e.tipo : 'servicio'
      const cerca = tipo === 'sin_ruta' ? [...bloqueosJunto(desde, datos, perfil), ...bloqueosJunto(lugar.posicion, datos, perfil)] : []
      const error =
        tipo === 'sin_ruta'
          ? `No encontramos un camino que puedas hacer evitando las obras y obstáculos confirmados.${cerca.length ? ` Lo que corta el paso: ${[...new Set(cerca.map((o) => NOMBRE_CATEGORIA[o.categoria].toLowerCase()))].join(', ')}, a menos de 50 metros.` : ''} Pide ayuda al personal de la obra o elige otro destino.`
          : tipo === 'sin_conexion'
            ? 'Sin conexión con el servicio de rutas. Revisa los datos móviles.'
            : 'El servicio de rutas no responde ahora mismo. Inténtalo en un momento.'
      setErrorRuta(error)
      if (hablar && perfil.voz) void decir('No encontramos un camino seguro hasta allí.')
      return { error }
    } finally {
      setCalculando(false)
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
    const fuera = distanciaALineaM(aqui, ruta.geometria) > Math.max(30, gps.posicion.precisionM)
    if (fuera && Date.now() - ultimoRecalculo.current > 15_000) {
      ultimoRecalculo.current = Date.now()
      setMensaje({ texto: 'Te has salido de la ruta. Buscando otra desde aquí…', tipo: 'alerta' })
      if (perfil.voz) void decir('Te has salido de la ruta. Buscando otra.')
      void irA(destino, aqui).then(() => setEstado('navegando'))
      return
    }
    // Paso actual: el último cuyo inicio ya hemos dejado atrás (el más cercano por delante).
    let mejor = pasoActual
    for (let i = pasoActual + 1; i < ruta.pasos.length; i++) if (distanciaM(aqui, ruta.pasos[i].inicio) < 18) mejor = i
    if (mejor !== pasoActual) {
      setPasoActual(mejor)
      const paso = ruta.pasos[mejor]
      void vibrar('toque')
      if (perfil.voz) void decir(tiene(perfil, 'lectura_facil') ? paso.facil : paso.instruccion)
    }
    // Avisos de obstáculos cercanos, una sola vez cada uno.
    for (const a of ruta.avisos) {
      if (!a.posicion || !a.obstaculoId || avisados.current.has(a.obstaculoId) || a.tipo === 'evitado') continue
      if (distanciaM(aqui, a.posicion) < 40) {
        avisados.current.add(a.obstaculoId)
        setMensaje({ texto: a.texto, tipo: 'alerta' })
        void vibrar('peligro')
        if (perfil.voz) void decir(`Atención: ${a.texto}.`)
      }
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

  return (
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
        <div className="instruccion" role="status" aria-live="assertive">
          <div className="flecha">
            <IconoManiobra tipo={siguiente?.tipo ?? paso.tipo} />
          </div>
          <div>
            <div className="que">{tiene(perfil, 'lectura_facil') ? (siguiente ?? paso).facil : (siguiente ?? paso).instruccion}</div>
            <div className="cuanto">{siguiente ? `En ${distanciaHablada(faltaM)}` : 'Último tramo'}</div>
          </div>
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
              onFocus={() => estado === 'inicio' && setEstado('resultados')}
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

      {mensaje && (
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
        {gps.posicion && (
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
              <button className="accion" onClick={() => { setEstado('resultados'); document.getElementById('destino')?.focus() }}>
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
            </div>
            <p className="nota" style={{ marginTop: '0.8rem' }}>
              Tus rutas: {resumenPerfil(perfil)}. <button className="boton fantasma" style={{ padding: '0 0.5rem' }} onClick={p.abrirPerfil}>Cambiar</button>
            </p>
            <h2 style={{ marginTop: '0.6rem' }}>Cerca de ti</h2>
            {datos.error && <p className="alerta">{datos.error}</p>}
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
            {calculando && <p role="status">Calculando la ruta con tus necesidades…</p>}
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
          <section aria-label="Navegación">
            <p className="nota" style={{ margin: 0 }}>
              Paso {pasoActual + 1} de {ruta.pasos.length} · quedan unos {distanciaCorta(ruta.pasos.slice(pasoActual).reduce((s, x) => s + x.distanciaM, 0))}
            </p>
            {!gps.posicion && <p className="duda">Sin ubicación: avanza los pasos tú mismo.</p>}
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
  )
}
