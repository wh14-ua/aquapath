// AquaPath Control: el panel de Aguas de Alicante y del personal de obra. Detectar → validar → actuar → comprobar.
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Cajas } from '../comun/FotoAnalizada'
import { IconoLogo } from '../comun/iconos'
import { Mapa } from '../comun/Mapa'
import type { Baliza } from '../lib/balizas/datos'
import { comparar, visitas } from '../lib/cambios'
import { CLAVE_CODIGO, control, leerHistorial, leerHistorialObra, leerInspecciones, leerObrasFinalizadas } from '../lib/datos'
import { cortesDeAgua, type CorteAgua } from '../lib/fuentes'
import { useDatos } from '../lib/ganchos'
import { deLaObra, NOMBRE_CATEGORIA, prioridad, textoEstado, textoGravedad } from '../lib/obstaculos'
import { NECESIDADES } from '../lib/perfil'
import type { CategoriaBarrera, Gravedad, LonLat, Necesidad, Obra, Obstaculo } from '../lib/tipos'
import { ListaDeBalizas, useBalizas, type QuePunto } from './Balizas'

/** La ficha de una baliza trae el generador de carteles y el QR: se carga solo al abrirla. */
const FichaBaliza = lazy(() => import('./FichaBaliza').then((m) => ({ default: m.FichaBaliza })))

const CLAVE = CLAVE_CODIGO
type Pestana = 'revisar' | 'confirmados' | 'obras' | 'resueltos' | 'balizas'
/** 'baliza': el siguiente toque en el mapa marca la posición o el destino de la baliza abierta. */
type Modo = null | 'obra' | 'obstaculo' | 'itinerario' | 'baliza'

const fecha = (s?: string | null) => (s ? new Date(s).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')

/** Lo que se ve en el historial, en palabras. */
const ACCIONES: Record<string, string> = {
  detectado: 'avisado',
  visto_de_nuevo: 'visto de nuevo',
  confirmado: 'confirmado',
  rechazado: 'descartado',
  resuelto: 'resuelto',
  editado: 'editado',
  obra_creada: 'obra registrada',
  obra_editada: 'obra editada',
  obra_finalizada: 'obra finalizada',
  obra_reabierta: 'obra reabierta',
  obra_inspeccionada: 'itinerario comprobado',
}
const textoAccion = (a: string) => ACCIONES[a] ?? a.replace(/_/g, ' ')

/**
 * Confirmación accesible (D-17): diálogo modal nativo, sin window.confirm. El foco empieza en «Cancelar»
 * (lo que no rompe nada), Escape cancela y, al cerrarse, el foco vuelve al botón que lo abrió.
 */
function Confirmacion(p: { titulo: string; texto: string; si: string; alAceptar: () => void; alCancelar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Se abre al montarse y se cierra antes de salir del DOM: así el navegador devuelve el foco a donde estaba.
  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => {
      if (d?.open) d.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="confirmacion"
      aria-labelledby="confirmacion-titulo"
      aria-describedby="confirmacion-texto"
      onCancel={(e) => {
        e.preventDefault()
        p.alCancelar()
      }}
    >
      <h2 id="confirmacion-titulo">{p.titulo}</h2>
      <p id="confirmacion-texto">{p.texto}</p>
      <div className="fila">
        <button type="button" className="boton" autoFocus onClick={p.alCancelar}>
          Cancelar
        </button>
        <button type="button" className="boton peligro" onClick={p.alAceptar}>
          {p.si}
        </button>
      </div>
    </dialog>
  )
}

function Acceso({ entrar }: { entrar: (c: string) => void }) {
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [probando, setProbando] = useState(false)
  async function probar(e: React.FormEvent) {
    e.preventDefault()
    setProbando(true)
    setError(null)
    try {
      await control(codigo.trim().toUpperCase(), 'comprobar')
      sessionStorage.setItem(CLAVE, codigo.trim().toUpperCase())
      entrar(codigo.trim().toUpperCase())
    } catch (x) {
      setError((x as Error).message)
    } finally {
      setProbando(false)
    }
  }
  return (
    <main className="pantalla">
      <div className="pantalla-interior">
        <div className="marca">
          <IconoLogo /> AquaPath Control
        </div>
        <h1>Panel del personal de obra</h1>
        <p>Valida los avisos, registra obras y decide qué cambiar en la calle. Introduce el código de gestión de tu equipo.</p>
        <form onSubmit={probar} className="columna" style={{ maxWidth: 420 }}>
          <label className="campo">
            Código de gestión
            <input value={codigo} onChange={(e) => setCodigo(e.target.value)} autoComplete="one-time-code" autoCapitalize="characters" placeholder="XXXX-XXXX-XXXX" required />
          </label>
          <button className="boton principal" disabled={probando || codigo.trim().length < 6}>
            {probando ? 'Comprobando…' : 'Entrar'}
          </button>
          {error && (
            <p className="alerta" role="alert">
              {error}
            </p>
          )}
        </form>
        <p className="nota" style={{ marginTop: '1rem' }}>
          <a href="#/">Volver a la app ciudadana</a>
        </p>
      </div>
    </main>
  )
}

export function Control() {
  const [codigo, setCodigo] = useState<string | null>(() => sessionStorage.getItem(CLAVE))
  if (!codigo) return <Acceso entrar={setCodigo} />
  return (
    <Panel
      codigo={codigo}
      salir={() => {
        sessionStorage.removeItem(CLAVE)
        setCodigo(null)
      }}
    />
  )
}

function Panel({ codigo, salir }: { codigo: string; salir: () => void }) {
  const datos = useDatos(true)
  const [pestana, setPestana] = useState<Pestana>('revisar')
  // En las balizas, id 'nueva' es la ficha para crear una.
  const [sel, setSel] = useState<{ tipo: 'obstaculo' | 'obra' | 'baliza'; id: string } | null>(null)
  const [modo, setModo] = useState<Modo>(null)
  const [dibujo, setDibujo] = useState<LonLat[]>([])
  const [aviso, setAviso] = useState<string | null>(null)
  const [inspecciones, setInspecciones] = useState<any[]>([])
  const [autor, setAutor] = useState(() => localStorage.getItem('aquapath.autor') ?? '')
  const [centrarEn, setCentrarEn] = useState<{ punto: LonLat; zoom?: number; clave: number } | null>(null)
  const [cortes, setCortes] = useState<CorteAgua[]>([])
  const [cortesFallan, setCortesFallan] = useState(false)
  // Las finalizadas no cuentan en las rutas, pero se pueden consultar y reabrir (D-17).
  const [finalizadas, setFinalizadas] = useState<Obra[]>([])
  const [verFinalizadas, setVerFinalizadas] = useState(false)
  const balizas = useBalizas()
  const [eligiendo, setEligiendo] = useState<QuePunto | null>(null)
  const [puntoElegido, setPuntoElegido] = useState<{ que: QuePunto; punto: LonLat; clave: number } | null>(null)
  const [marcasBaliza, setMarcasBaliza] = useState<LonLat[]>([])
  const [notaBaliza, setNotaBaliza] = useState<{ id: string; texto: string } | null>(null)
  // Móvil: una sola vista cada vez (lista, mapa o detalle) en vez de tres columnas apiladas; en escritorio se ven las tres.
  const [vista, setVista] = useState<'lista' | 'mapa' | 'detalle'>('lista')
  const [mas, setMas] = useState(false)
  // Letra del sistema al 150 % o más (Android la aplica al WebView): el selector deja de ir fijo arriba (N1).
  const [letraGrande, setLetraGrande] = useState(false)
  useEffect(() => {
    const medir = () => setLetraGrande(parseFloat(getComputedStyle(document.body).fontSize) >= 26)
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [])
  const esMovil = () => window.matchMedia('(max-width: 1099px)').matches
  // Al volver a la lista, se recupera dónde estaba y el foco vuelve al aviso abierto (D2: no se pierde el sitio).
  const vistaActual = useRef(vista)
  const posicionLista = useRef(0)
  const volverA = useRef<HTMLElement | null>(null)
  const cambiarVista = (v: 'lista' | 'mapa' | 'detalle') => {
    if (vistaActual.current === 'lista' && v !== 'lista') posicionLista.current = window.scrollY
    vistaActual.current = v
    setVista(v)
  }
  /** Lo que la persona abre desde la lista o el mapa: en el móvil se pasa al detalle (también si ya estaba elegido). */
  const abrir = (s: { tipo: 'obstaculo' | 'obra' | 'baliza'; id: string }) => {
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest('.panel-lista')) volverA.current = document.activeElement
    setSel(s)
    cambiarVista('detalle')
  }
  useEffect(() => {
    if (sel) cambiarVista('detalle')
  }, [sel?.tipo, sel?.id])
  // Dibujar o elegir un punto lleva al mapa (con el formulario debajo); al acabar, se vuelve a lo que se estaba viendo.
  const modoAnterior = useRef<Modo>(null)
  useEffect(() => {
    if (modo && !modoAnterior.current) cambiarVista('mapa')
    if (!modo && modoAnterior.current) cambiarVista(sel ? 'detalle' : 'lista')
    modoAnterior.current = modo
  }, [modo])
  useEffect(() => {
    if (!esMovil()) return
    if (vista === 'lista') {
      window.scrollTo({ top: posicionLista.current })
      requestAnimationFrame(() => volverA.current?.isConnected && volverA.current.focus({ preventScroll: true }))
      return
    }
    window.scrollTo({ top: 0 })
    if (vista === 'mapa') {
      const m = document.querySelector<HTMLElement>('.panel-mapa')
      if (m) {
        m.tabIndex = -1
        m.focus({ preventScroll: true })
      }
      return
    }
    // El lector de pantalla empieza por el título del detalle (puede tardar un poco si se carga aparte).
    let intentos = 0
    const enfocar = () => {
      const h = document.querySelector<HTMLElement>('.panel-detalle h2')
      if (h) {
        h.tabIndex = -1
        h.focus({ preventScroll: true })
      } else if (intentos++ < 20) requestAnimationFrame(enfocar)
    }
    requestAnimationFrame(enfocar)
  }, [vista, sel?.id])
  /** Empieza o acaba el modo de elegir un punto de la baliza en el mapa (sin pisar otro modo de dibujo). */
  const elegirEnMapa = (que: QuePunto | null) => {
    setEligiendo(que)
    setModo((m) => (que ? 'baliza' : m === 'baliza' ? null : m))
  }
  // El aviso «creada con el número N» es solo para el momento de crearla.
  useEffect(() => {
    if (notaBaliza && sel?.id !== notaBaliza.id) setNotaBaliza(null)
  }, [sel?.id])
  // Escape cancela el modo de elegir un punto de la baliza en el mapa.
  useEffect(() => {
    if (modo !== 'baliza') return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && elegirEnMapa(null)
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [modo])
  function tocarParaBaliza(pt: LonLat) {
    if (!eligiendo) return
    setPuntoElegido({ que: eligiendo, punto: pt, clave: Date.now() })
    elegirEnMapa(null)
  }
  useEffect(() => {
    void cortesDeAgua()
      .then(setCortes)
      .catch(() => setCortesFallan(true))
  }, [])
  useEffect(() => {
    void leerObrasFinalizadas().then(setFinalizadas).catch(() => {})
  }, [datos.recibido])
  // Una obra recién finalizada aquí manda sobre la lista de activas hasta que esta se recarga.
  const buscarObra = (id: string) =>
    finalizadas.find((x) => x.id === id && x.estado === 'finalizada') ?? datos.obras.find((x) => x.id === id) ?? finalizadas.find((x) => x.id === id)

  /** Dónde está lo elegido (para centrar el mapa). */
  const puntoDeSel = (): { punto: LonLat; zoom: number } | null => {
    if (!sel) return null
    if (sel.tipo === 'obstaculo') {
      const o = datos.obstaculos.find((x) => x.id === sel.id)
      return o ? { punto: o.posicion, zoom: 18.5 } : null
    }
    if (sel.tipo === 'baliza') {
      const b = balizas.lista.find((x) => x.id === sel.id)
      return b?.posicion ? { punto: b.posicion, zoom: 18.5 } : null
    }
    const b = buscarObra(sel.id)
    if (!b?.zona.length) return null
    return { punto: [b.zona.reduce((a, p) => a + p[0], 0) / b.zona.length, b.zona.reduce((a, p) => a + p[1], 0) / b.zona.length], zoom: 18 }
  }
  // Al elegir algo en la lista, el mapa va a ello.
  useEffect(() => {
    const p = puntoDeSel()
    if (p) setCentrarEn({ ...p, clave: Date.now() })
  }, [sel?.id])

  useEffect(() => {
    void leerInspecciones(200).then(setInspecciones).catch(() => {})
  }, [datos.recibido])
  // El aviso de cambios de otro aparato no tapa el resultado de lo que se acaba de hacer aquí (llega por tiempo real).
  const ultimaAccion = useRef(0)
  useEffect(() => {
    if (datos.novedad === 'obstaculos' && Date.now() - ultimaAccion.current > 6000) setAviso('Otra persona ha cambiado un aviso: la lista ya está al día.')
  }, [datos.novedad])
  useEffect(() => {
    if (!aviso) return
    const t = window.setTimeout(() => setAviso(null), 5000)
    return () => window.clearTimeout(t)
  }, [aviso])

  const porRevisar = datos.obstaculos.filter((o) => o.estado === 'detectado').sort((a, b) => prioridad(b) - prioridad(a))
  const confirmados = datos.obstaculos.filter((o) => o.estado === 'confirmado').sort((a, b) => prioridad(b) - prioridad(a))
  const resueltos = datos.obstaculos.filter((o) => o.estado === 'resuelto')
  const obstaculo = sel?.tipo === 'obstaculo' ? datos.obstaculos.find((o) => o.id === sel.id) : undefined
  const obra = sel?.tipo === 'obra' ? buscarObra(sel.id) : undefined
  const balizasEnMapa = useMemo(
    () => balizas.lista.flatMap((b) => (b.posicion ? [{ id: b.id, numero: b.numero, activa: b.activa, punto: b.posicion, seleccionada: sel?.tipo === 'baliza' && sel.id === b.id }] : [])),
    [balizas.lista, sel],
  )
  const baliza: Baliza | null | undefined = sel?.tipo === 'baliza' ? (sel.id === 'nueva' ? null : balizas.lista.find((x) => x.id === sel.id)) : undefined
  const visibles = datos.obstaculos.filter((o) => o.estado === 'detectado' || o.estado === 'confirmado' || o.id === sel?.id)

  async function accion(nombre: string, extra: Record<string, unknown>, ok: string) {
    ultimaAccion.current = Date.now()
    try {
      if (autor) localStorage.setItem('aquapath.autor', autor)
      const r = await control<any>(codigo, nombre, { autor: autor || undefined, ...extra })
      setAviso(ok)
      datos.recargar()
      return r
    } catch (e) {
      setAviso(`No se pudo: ${(e as Error).message}`)
      if (/incorrecto/i.test((e as Error).message)) salir()
      return null
    }
  }

  /** Finalizar o reabrir una obra. Mientras llegan los datos nuevos, la obra sigue en el detalle con su estado nuevo. */
  async function cambiarObra(o: Obra, que: 'finalizar_obra' | 'reabrir_obra') {
    const finalizar = que === 'finalizar_obra'
    const r = await accion(que, { id: o.id }, finalizar ? 'Obra finalizada: ya no cuenta en las rutas. Puedes reabrirla en «Obras finalizadas».' : 'Obra reabierta: vuelve a contar en las rutas')
    if (!r) return false
    const nueva: Obra = { ...o, estado: r.estado ?? (finalizar ? 'finalizada' : 'activa') }
    setFinalizadas((f) => [nueva, ...f.filter((x) => x.id !== o.id)])
    if (finalizar) setVerFinalizadas(true)
    return true
  }

  function exportar() {
    const fc = {
      type: 'FeatureCollection',
      generado: new Date().toISOString(),
      fuente: 'AquaPath',
      features: [
        ...datos.obras.map((o) => ({ type: 'Feature', properties: { tipo: 'obra', id: o.id, nombre: o.nombre, entidad: o.entidad, estado: o.estado, inicio: o.inicio, fin: o.fin, fuente: o.fuente, inspeccionada: o.inspeccionadaEn }, geometry: { type: 'Polygon', coordinates: [o.zona] } })),
        ...datos.obstaculos.map((o) => ({ type: 'Feature', properties: { tipo: 'obstaculo', id: o.id, categoria: o.categoria, gravedad: o.gravedad, estado: o.estado, necesidades: o.necesidades, anchura_libre_cm: o.anchuraLibreCm, metodo_medida: o.metodoMedida, recomendacion: o.recomendacion, prioridad: prioridad(o), creado: o.creado }, geometry: { type: 'Point', coordinates: o.posicion } })),
      ],
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json' }))
    a.download = `aquapath-${new Date().toISOString().slice(0, 10)}.geojson`
    a.click()
  }

  const lista = pestana === 'revisar' ? porRevisar : pestana === 'confirmados' ? confirmados : pestana === 'resueltos' ? resueltos : []

  return (
    <div className="panel" data-vista={vista} data-modo={modo ?? undefined} data-letra-grande={letraGrande || undefined}>
      <header className="panel-cabecera" data-mas={mas || undefined}>
        <div className="marca">
          <IconoLogo /> AquaPath Control
        </div>
        <button type="button" className="boton mas solo-movil" aria-expanded={mas} aria-controls="acciones-panel" onClick={() => setMas((v) => !v)}>
          Más
        </button>
        <button className="boton salir" onClick={salir}>Salir</button>
        <nav id="acciones-panel" className="panel-acciones" aria-label="Más acciones">
          <a className="boton" href="#/scan">Inspección con IA</a>
          <button className="boton" onClick={exportar}>Exportar GeoJSON</button>
          <button className="boton solo-movil" onClick={salir}>Salir</button>
        </nav>
      </header>
      <nav className="vistas-panel" aria-label="Qué ver">
        {(
          [
            ['lista', `Lista (${datos.cargando ? '…' : porRevisar.length})`],
            ['mapa', 'Mapa'],
            ['detalle', 'Detalle'],
          ] as const
        ).map(([id, t]) => (
          <button key={id} type="button" aria-pressed={vista === id} onClick={() => cambiarVista(id)}>
            {t}
          </button>
        ))}
      </nav>
      {/* Siempre presente (vacío si no hay nada): así el lector de pantalla anuncia cada resultado nuevo. */}
      <div className="panel-aviso" role="status" aria-live="polite">
        {aviso ?? ''}
      </div>
      <div className="panel-cuerpo">
        <section className="panel-columna panel-lista" aria-label="Avisos y obras">
          <div className="cifras">
            <div className="cifra"><strong>{porRevisar.length}</strong><span>por revisar</span></div>
            <div className="cifra"><strong>{confirmados.length}</strong><span>confirmados</span></div>
            <div className="cifra"><strong>{datos.obras.filter((o) => o.estado === 'activa').length}</strong><span>obras activas</span></div>
          </div>
          <label className="campo">
            Tu nombre (queda en el historial)
            <input value={autor} onChange={(e) => setAutor(e.target.value)} placeholder="p. ej. Encargada de la obra" />
          </label>
          <div className="pestanas" role="tablist">
            {(
              [
                // Mientras cargan no se enseña un «0» que no es cierto.
                ['revisar', `Por revisar (${datos.cargando ? '…' : porRevisar.length})`],
                ['confirmados', `Confirmados (${datos.cargando ? '…' : confirmados.length})`],
                ['obras', `Obras (${datos.cargando ? '…' : datos.obras.length})`],
                ['resueltos', `Resueltos (${datos.cargando ? '…' : resueltos.length})`],
                ['balizas', `Balizas (${balizas.cargando ? '…' : balizas.lista.length})`],
              ] as const
            ).map(([id, t]) => (
              <button
                key={id}
                role="tab"
                aria-selected={pestana === id}
                onClick={() => {
                  setPestana(id)
                  // Al abrir las balizas, la lista se pide de nuevo (otro aparato puede haberlas cambiado).
                  if (id === 'balizas' && !balizas.recargando) balizas.recargar()
                }}
              >
                {t}
              </button>
            ))}
          </div>
          {pestana === 'balizas' ? (
            <ListaDeBalizas
              estado={balizas}
              nombreObra={(id) => buscarObra(id)?.nombre}
              seleccionada={sel?.tipo === 'baliza' ? sel.id : null}
              elegir={(id) => abrir({ tipo: 'baliza', id })}
              nueva={() => {
                if (modo && modo !== 'baliza') setModo(null)
                abrir({ tipo: 'baliza', id: 'nueva' })
              }}
            />
          ) : pestana !== 'obras' ? (
            <ul className="lista">
              {lista.map((o) => (
                <li key={o.id}>
                  <button className="lista-boton" onClick={() => abrir({ tipo: 'obstaculo', id: o.id })} style={sel?.id === o.id ? { borderColor: 'var(--mar)' } : undefined}>
                    <strong>
                      {NOMBRE_CATEGORIA[o.categoria]} <span className={`etiqueta ${o.gravedad}`}>{textoGravedad(o)}</span>
                    </strong>
                    <span className="sub">
                      Prioridad {prioridad(o)} · {o.origen === 'ciudadano' ? 'aviso ciudadano' : o.origen === 'inspeccion' ? 'inspección' : 'gestión'} · {fecha(o.creado)}
                    </span>
                  </button>
                </li>
              ))}
              {!lista.length && <li className="nota">Nada en esta lista.</li>}
            </ul>
          ) : (
            <>
              <button className="boton principal ancho" onClick={() => { setModo('obra'); setDibujo([]); setSel(null) }}>
                Registrar una obra en el mapa
              </button>
              <ul className="lista" style={{ marginTop: '0.6rem' }}>
                {datos.obras.map((o) => (
                  <li key={o.id}>
                    <button className="lista-boton" onClick={() => abrir({ tipo: 'obra', id: o.id })} style={sel?.id === o.id ? { borderColor: 'var(--mar)' } : undefined}>
                      <strong>{o.nombre}</strong>
                      <span className="sub">
                        {o.entidad} · {o.estado} · {deLaObra(o, datos.obstaculos.filter((x) => x.estado !== 'rechazado')).length} obstáculos · {o.inspeccionadaEn ? `inspeccionada ${fecha(o.inspeccionadaEn)}` : 'sin inspeccionar'}
                      </span>
                    </button>
                  </li>
                ))}
                {!datos.cargando && !datos.obras.length && <li className="nota">Ninguna obra activa ni planificada.</li>}
              </ul>
              <details className="desplegable" open={verFinalizadas} onToggle={(e) => setVerFinalizadas(e.currentTarget.open)}>
                <summary>Obras finalizadas ({finalizadas.filter((o) => o.estado === 'finalizada').length})</summary>
                <p className="nota">Ya no cuentan en las rutas. Abre una para ver su historial o reabrirla.</p>
                <ul className="lista">
                  {finalizadas
                    .filter((o) => o.estado === 'finalizada')
                    .map((o) => (
                      <li key={o.id}>
                        <button className="lista-boton" onClick={() => abrir({ tipo: 'obra', id: o.id })} style={sel?.id === o.id ? { borderColor: 'var(--mar)' } : undefined}>
                          <strong>{o.nombre}</strong>
                          <span className="sub">{o.entidad} · finalizada</span>
                        </button>
                      </li>
                    ))}
                  {!finalizadas.some((o) => o.estado === 'finalizada') && <li className="nota">Ninguna.</li>}
                </ul>
              </details>
            </>
          )}
          <h3 style={{ marginTop: '1.2rem' }}>Cortes de agua programados</h3>
          <p className="nota">Servicio público de Aguas de Alicante (no es una integración oficial). Donde hay corte suele haber cuadrilla y acera ocupada: conviene inspeccionar.</p>
          <ul className="lista">
            {cortes.map((c) => (
              <li key={c.id}>
                <button className="lista-boton" onClick={() => setCentrarEn({ punto: c.punto, zoom: 18, clave: Date.now() })}>
                  <strong>{c.direccion}</strong>
                  <span className="sub">{c.estado} · {c.inicio} – {c.fin}</span>
                </button>
              </li>
            ))}
            {!cortes.length && <li className="nota">{cortesFallan ? 'No se han podido cargar ahora los cortes de agua de Aguas de Alicante (su servicio no responde).' : 'Ninguno publicado ahora mismo.'}</li>}
          </ul>
          <h3 style={{ marginTop: '1.2rem' }}>Últimos análisis de la IA</h3>
          <ul className="lista">
            {inspecciones.slice(0, 6).map((i) => (
              <li key={i.id} className="nota">
                {fecha(i.creado)} · {i.estado === 'lista' ? `${i.resultado?.barreras?.length ?? 0} barreras · ${i.modelo} · ${((i.duracion_ms ?? 0) / 1000).toFixed(1)} s` : i.estado === 'error' ? `error: ${i.error}` : 'analizando…'}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel-mapa" aria-label="Mapa de obras y obstáculos">
          <Mapa
            obras={datos.obras}
            obstaculos={visibles}
            cortes={cortes}
            seleccionado={sel?.tipo === 'obstaculo' ? sel.id : null}
            centrarEn={centrarEn}
            dibujo={modo && modo !== 'baliza' ? dibujo : sel?.tipo === 'baliza' ? marcasBaliza : undefined}
            balizas={balizasEnMapa}
            alElegirBaliza={(id, pt) => {
              if (modo === 'baliza') return tocarParaBaliza(pt)
              if (modo) return setDibujo((d) => (modo === 'obstaculo' ? [pt] : [...d, pt]))
              setPestana('balizas')
              abrir({ tipo: 'baliza', id })
            }}
            resumen={`${datos.obras.length} obras, ${visibles.length} obstáculos y ${balizasEnMapa.length === 1 ? 'una baliza' : `${balizasEnMapa.length} balizas`} con posición.${sel?.tipo === 'baliza' && marcasBaliza.length ? ' Marcada la posición de la baliza abierta.' : ''}`}
            alElegirObstaculo={(id) => {
              // Al elegir el punto de una baliza, tocar un obstáculo pone la baliza en él.
              const o = datos.obstaculos.find((x) => x.id === id)
              if (modo === 'baliza') return o && tocarParaBaliza(o.posicion)
              if (!modo) abrir({ tipo: 'obstaculo', id })
            }}
            alElegirObra={(id) => !modo && abrir({ tipo: 'obra', id })}
            alTocar={(pt) => (modo === 'baliza' ? tocarParaBaliza(pt) : modo && setDibujo((d) => (modo === 'obstaculo' ? [pt] : [...d, pt])))}
          />
          {modo && (
            <div className="aviso-flotante" role="status" style={{ top: 'auto', bottom: 16 }}>
              {modo === 'baliza'
                ? eligiendo === 'destino'
                  ? 'Toca adónde lleva la baliza'
                  : 'Toca dónde está el cartel de la baliza'
                : modo === 'obra'
                  ? `Toca el contorno de la zona vallada (${dibujo.length} puntos)`
                  : modo === 'obstaculo'
                    ? 'Toca dónde está el obstáculo'
                    : `Toca el itinerario comprobado (${dibujo.length} puntos)`}
            </div>
          )}
        </section>

        <section className="panel-columna panel-detalle" aria-label="Detalle">
          {!modo && (
            <div className="fila solo-movil volver-lista">
              <button type="button" className="boton" onClick={() => cambiarVista('lista')}>
                ← Volver a la lista
              </button>
              {puntoDeSel() && (
                <button
                  type="button"
                  className="boton"
                  onClick={() => {
                    const p = puntoDeSel()
                    if (p) setCentrarEn({ ...p, clave: Date.now() })
                    cambiarVista('mapa')
                  }}
                >
                  Ver en el mapa
                </button>
              )}
            </div>
          )}
          {modo === 'obra' && <NuevaObra puntos={dibujo} cancelar={() => { setModo(null); setDibujo([]) }} crear={async (o) => { const r = await accion('crear_obra', { obra: { ...o, zona: dibujo } }, 'Obra registrada'); if (r) { setModo(null); setDibujo([]); setPestana('obras') } }} deshacer={() => setDibujo((d) => d.slice(0, -1))} />}
          {modo === 'obstaculo' && <NuevoObstaculo punto={dibujo[0] ?? null} cancelar={() => { setModo(null); setDibujo([]) }} crear={async (o) => { const r = await accion('crear_obstaculo', { obstaculo: { ...o, posicion: dibujo[0] } }, 'Obstáculo confirmado y aplicado a las rutas'); if (r) { setModo(null); setDibujo([]) } }} />}
          {modo === 'itinerario' && obra && (
            <div className="columna">
              <h2>Itinerario comprobado en persona</h2>
              <p>Toca en el mapa, en orden, el recorrido peatonal que has comprobado (anchura, firme, rampas). Las rutas que pasen por aquí se marcarán como «comprobadas en persona» durante 48 horas.</p>
              <button className="boton verde" disabled={dibujo.length < 2} onClick={async () => { const r = await accion('inspeccionar_obra', { id: obra.id, pasosVerificados: [dibujo] }, 'Inspección registrada'); if (r) { setModo(null); setDibujo([]) } }}>
                Guardar inspección ({dibujo.length} puntos)
              </button>
              <button className="boton" onClick={() => setDibujo((d) => d.slice(0, -1))}>Quitar el último punto</button>
              <button className="boton" onClick={() => { setModo(null); setDibujo([]) }}>Cancelar</button>
            </div>
          )}
          {!modo && obstaculo && <DetalleObstaculo key={obstaculo.id} o={obstaculo} obras={datos.obras} accion={accion} />}
          {!modo && obra && <DetalleObra key={obra.id} o={obra} obstaculos={datos.obstaculos} inspecciones={inspecciones} inspeccionar={() => { setModo('itinerario'); setDibujo([]) }} cambiar={(que) => cambiarObra(obra, que)} />}
          {sel?.tipo === 'baliza' && baliza !== undefined && (!modo || modo === 'baliza') && (
            <Suspense fallback={<p className="nota" role="status">Abriendo la ficha de la baliza…</p>}>
              <FichaBaliza
                key={sel.id}
                baliza={baliza}
                obras={datos.obras}
                obraDe={buscarObra}
                obstaculos={datos.obstaculos}
                codigo={codigo}
                autor={autor}
                nota={notaBaliza && notaBaliza.id === sel.id ? notaBaliza.texto : null}
                eligiendo={eligiendo}
                puntoElegido={puntoElegido}
                elegirEnMapa={elegirEnMapa}
                mostrarEnMapa={setMarcasBaliza}
                guardada={(b, nota) => {
                  balizas.anotar(b)
                  balizas.recargar()
                  if (nota) setNotaBaliza({ id: b.id, texto: nota })
                  setSel({ tipo: 'baliza', id: b.id })
                }}
                avisar={setAviso}
                salir={salir}
                cerrar={() => {
                  setSel(null)
                  cambiarVista('lista')
                }}
              />
            </Suspense>
          )}
          {sel?.tipo === 'baliza' && baliza === undefined && !modo && (
            <div className="columna">
              <p className="nota" role="status">{balizas.cargando || balizas.recargando ? 'Cargando la baliza…' : 'Esa baliza ya no está en la lista.'}</p>
              <button className="boton" onClick={() => setSel(null)}>Cerrar</button>
            </div>
          )}
          {!modo && !sel && pestana === 'balizas' && (
            <div className="columna">
              <h2>Balizas</h2>
              <p>Elige una baliza de la lista para cambiar lo que dice, activarla o desactivarla y descargar su cartel, o crea una nueva.</p>
              <button className="boton principal ancho" onClick={() => abrir({ tipo: 'baliza', id: 'nueva' })}>Nueva baliza</button>
              <p className="nota">El cartel impreso solo lleva el número: el mensaje vive en el servidor y se cambia sin reimprimir.</p>
            </div>
          )}
          {!modo && !sel && pestana !== 'balizas' && (
            <div className="columna">
              <h2>Qué hacer ahora</h2>
              <p>{porRevisar.length ? `Hay ${porRevisar.length} avisos por revisar. Empieza por el primero: están ordenados por prioridad.` : 'No hay avisos pendientes.'}</p>
              <button className="boton ancho" onClick={() => { setModo('obstaculo'); setDibujo([]) }}>Añadir un obstáculo confirmado</button>
              <p className="nota">Prioridad = gravedad × colectivos afectados × fiabilidad del dato. Lo confirmado se aplica al momento a las rutas de todo el mundo.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

type Accion = (nombre: string, extra: Record<string, unknown>, ok: string) => Promise<any>

function DetalleObstaculo({ o, obras, accion }: { o: Obstaculo; obras: Obra[]; accion: Accion }) {
  const [categoria, setCategoria] = useState<CategoriaBarrera>(o.categoria)
  const [gravedad, setGravedad] = useState<Gravedad>(o.gravedad)
  const [necesidades, setNecesidades] = useState<Necesidad[]>(o.necesidades)
  const [radio, setRadio] = useState(String(o.radioM))
  const [anchura, setAnchura] = useState(o.metodoMedida === 'medida_manual' && o.anchuraLibreCm != null ? String(o.anchuraLibreCm) : '')
  const [recomendacion, setRecomendacion] = useState(o.recomendacion ?? '')
  const [obraId, setObraId] = useState(o.obraId ?? '')
  const [historial, setHistorial] = useState<any[]>([])
  useEffect(() => {
    void leerHistorial(o.id).then(setHistorial).catch(() => {})
  }, [o.id, o.estado])
  const cambios = { categoria, gravedad, necesidades, radioM: Number(radio) || o.radioM, recomendacion, obraId: obraId || null, ...(anchura ? { anchuraLibreCm: Number(anchura) } : {}) }
  const caja = (o.analisis as any)?.caja
  return (
    <div className="columna">
      <h2>{NOMBRE_CATEGORIA[o.categoria]}</h2>
      <p>
        <span className={`etiqueta ${o.estado}`}>{textoEstado(o)}</span>
      </p>
      {o.fotoUrl && <Cajas url={o.fotoUrl} barreras={caja ? [{ caja, gravedad: o.gravedad, categoria: o.categoria }] : []} alt={`Evidencia: ${o.descripcion}`} />}
      <p>{o.descripcion}</p>
      {o.anchuraLibreCm != null && <p className="nota">Paso libre: {o.anchuraLibreCm} cm ({o.metodoMedida === 'medida_manual' ? 'medido con cinta' : 'estimado por la IA, sin medir'}).</p>}
      <label className="campo">
        Tipo
        <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaBarrera)}>
          {Object.entries(NOMBRE_CATEGORIA).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </label>
      <label className="campo">
        ¿Se puede pasar?
        <select value={gravedad} onChange={(e) => setGravedad(e.target.value as Gravedad)}>
          <option value="bloquea">No se puede pasar</option>
          <option value="dificulta">Se pasa con dificultad</option>
          <option value="aviso">Se pasa; conviene saberlo</option>
        </select>
      </label>
      <fieldset className="campo" style={{ border: 0, padding: 0 }}>
        <legend>A quién afecta (ninguno marcado = a todo el mundo)</legend>
        {NECESIDADES.filter((n) => n.id !== 'distancia_corta').map((n) => (
          <label key={n.id} className="casilla" style={{ fontWeight: 400 }}>
            <input type="checkbox" checked={necesidades.includes(n.id)} onChange={(e) => setNecesidades(e.target.checked ? [...necesidades, n.id] : necesidades.filter((x) => x !== n.id))} />
            {n.texto}
          </label>
        ))}
      </fieldset>
      <div className="fila">
        <label className="campo" style={{ flex: 1 }}>
          Radio afectado (m)
          <input type="number" min={1} max={80} value={radio} onChange={(e) => setRadio(e.target.value)} />
        </label>
        <label className="campo" style={{ flex: 1 }}>
          Paso libre medido (cm)
          <input type="number" min={0} max={2000} value={anchura} onChange={(e) => setAnchura(e.target.value)} placeholder="con cinta" />
        </label>
      </div>
      <label className="campo">
        Obra
        <select value={obraId} onChange={(e) => setObraId(e.target.value)}>
          <option value="">Sin obra asociada</option>
          {obras.map((b) => (
            <option key={b.id} value={b.id}>{b.nombre}</option>
          ))}
        </select>
      </label>
      <label className="campo">
        Qué hay que cambiar en la calle
        <textarea value={recomendacion} onChange={(e) => setRecomendacion(e.target.value)} />
      </label>
      <div className="fila acciones-fijas">
        {o.estado !== 'confirmado' && <button className="boton verde" onClick={() => void accion('confirmar', { id: o.id, cambios }, 'Confirmado: ya cuenta en las rutas')}>Confirmar</button>}
        {o.estado === 'confirmado' && <button className="boton" onClick={() => void accion('editar_obstaculo', { id: o.id, cambios }, 'Cambios guardados')}>Guardar cambios</button>}
        {o.estado === 'confirmado' && <button className="boton verde" onClick={() => void accion('resolver', { id: o.id }, 'Marcado como resuelto: las rutas vuelven a pasar')}>Resuelto en la calle</button>}
        {o.estado === 'detectado' && <button className="boton peligro" onClick={() => void accion('rechazar', { id: o.id }, 'Descartado')}>Descartar</button>}
        {(o.estado === 'resuelto' || o.estado === 'rechazado') && <button className="boton" onClick={() => void accion('reabrir', { id: o.id }, 'Reabierto')}>Reabrir</button>}
      </div>
      <h3>Historial</h3>
      <ol className="nota">
        {historial.map((h) => (
          <li key={h.id}>
            {fecha(h.creado)} · {textoAccion(h.accion)} · {h.autor}
          </li>
        ))}
      </ol>
    </div>
  )
}

function CambiosObra({ obraId, inspecciones }: { obraId: string; inspecciones: any[] }) {
  const vs = visitas(
    inspecciones
      .filter((i) => i.obra_id === obraId && i.estado === 'lista')
      .map((i) => ({ creado: i.creado, barreras: (i.resultado?.barreras ?? []).map((b: any) => b.categoria) })),
  )
  if (vs.length < 2)
    return <p className="nota">{vs.length === 1 ? `Una inspección con IA (${vs[0].fotos} fotos, ${fecha(vs[0].desde)}). Con la siguiente verás qué ha cambiado.` : 'Sin inspecciones con IA todavía.'}</p>
  const [anterior, actual] = vs.slice(-2)
  const c = comparar(anterior, actual)
  const nombres = (xs: string[]) => xs.map((x) => NOMBRE_CATEGORIA[x as CategoriaBarrera].toLowerCase()).join(', ') || 'nada'
  return (
    <div className="tarjeta">
      <p style={{ fontWeight: 700 }}>Desde la inspección del {fecha(anterior.desde)} ({anterior.fotos} fotos) a la del {fecha(actual.desde)} ({actual.fotos} fotos):</p>
      <p className={c.aparecen.length ? 'alerta' : ''} style={{ fontWeight: 400 }}>Aparece: {nombres(c.aparecen)}</p>
      <p>Ya no se ve: {nombres(c.desaparecen)}</p>
      <p className="nota">Sigue: {nombres(c.siguen)}. Comparación por tipo de barrera en las fotos: confírmala en la calle.</p>
    </div>
  )
}

function DetalleObra({ o, obstaculos, inspeccionar, inspecciones, cambiar }: { o: Obra; obstaculos: Obstaculo[]; inspeccionar: () => void; inspecciones: any[]; cambiar: (que: 'finalizar_obra' | 'reabrir_obra') => Promise<boolean> }) {
  const suyos = useMemo(() => deLaObra(o, obstaculos.filter((x) => x.estado === 'detectado' || x.estado === 'confirmado')).sort((a, b) => prioridad(b) - prioridad(a)), [o, obstaculos])
  const finalizada = o.estado === 'finalizada'
  const [confirmando, setConfirmando] = useState(false)
  const [historial, setHistorial] = useState<any[]>([])
  useEffect(() => {
    void leerHistorialObra(o.id).then(setHistorial).catch(() => {})
  }, [o.id, o.estado])
  // Tras finalizar o reabrir, el botón cambia: el foco pasa al nuevo para no perderse.
  const botonEstado = useRef<HTMLButtonElement>(null)
  const enfocar = useRef(false)
  useEffect(() => {
    if (!enfocar.current) return
    enfocar.current = false
    botonEstado.current?.focus()
  }, [finalizada])
  async function hacer(que: 'finalizar_obra' | 'reabrir_obra') {
    enfocar.current = true
    if (!(await cambiar(que))) enfocar.current = false
  }
  const afectados = new Map<string, number>()
  for (const x of suyos) for (const n of x.necesidades.length ? x.necesidades : (['todo el mundo'] as string[])) afectados.set(n, (afectados.get(n) ?? 0) + 1)
  const nombre = (n: string) => NECESIDADES.find((x) => x.id === n)?.texto ?? n
  return (
    <div className="columna">
      <h2>{o.nombre}</h2>
      {finalizada && (
        <p>
          <span className="etiqueta resuelto">Finalizada: ya no cuenta en las rutas</span>
        </p>
      )}
      <p>{o.descripcion}</p>
      <p className="nota">
        {o.entidad} · {o.estado} · del {o.inicio ?? '—'} al {o.fin ?? '—'} · {o.inspeccionadaEn ? `inspeccionada ${fecha(o.inspeccionadaEn)}` : 'sin inspección en persona'}
      </p>
      <p className="nota">Fuente: {o.fuente.split(' · ').map((f, i) => <span key={i}>{f.includes('http') ? <a href={f.slice(f.indexOf('http'))} target="_blank" rel="noreferrer">{f.slice(0, f.indexOf('http')) || 'enlace'}</a> : f}{' '}</span>)}</p>
      <h3>Qué cambiar en esta obra</h3>
      {!suyos.length && <p className="nota">No hay barreras registradas en esta obra. Haz una inspección con IA para empezar.</p>}
      {afectados.size > 0 && <p>Afecta a: {[...afectados.entries()].map(([n, c]) => `${nombre(n).toLowerCase()} (${c})`).join(', ')}.</p>}
      <ol className="lista" style={{ gap: 0 }}>
        {suyos.map((x, i) => (
          <li key={x.id} className="prioridad">
            <span className="orden">{i + 1}</span>
            <div>
              <strong>{NOMBRE_CATEGORIA[x.categoria]}</strong> <span className={`etiqueta ${x.gravedad}`}>{textoGravedad(x)}</span> <span className={`etiqueta ${x.estado}`}>{x.estado === 'confirmado' ? 'confirmado' : 'sin confirmar'}</span>
              <p style={{ margin: '0.3rem 0 0' }}>{x.recomendacion || 'Sin recomendación todavía.'}</p>
              <span className="nota">Prioridad {prioridad(x)}</span>
            </div>
          </li>
        ))}
      </ol>
      <h3>Cambios entre inspecciones</h3>
      <CambiosObra obraId={o.id} inspecciones={inspecciones} />
      <div className="fila acciones-fijas">
        {!finalizada && <button className="boton verde" onClick={inspeccionar}>Registrar itinerario comprobado</button>}
        {finalizada ? (
          <button ref={botonEstado} className="boton principal" onClick={() => void hacer('reabrir_obra')}>
            Reabrir obra
          </button>
        ) : (
          <button ref={botonEstado} className="boton" aria-haspopup="dialog" onClick={() => setConfirmando(true)}>
            Finalizar obra
          </button>
        )}
      </div>
      {finalizada && <p className="nota">Al reabrirla vuelve a evitarse en las rutas de todo el mundo.</p>}
      <h3>Historial de la obra</h3>
      <ol className="nota">
        {historial.map((h) => (
          <li key={h.id}>
            {fecha(h.creado)} · {textoAccion(h.accion)} · {h.autor}
          </li>
        ))}
        {!historial.length && <li>Sin cambios registrados.</li>}
      </ol>
      {confirmando && (
        <Confirmacion
          titulo="¿Finalizar esta obra?"
          texto={`«${o.nombre}» dejará de evitarse en las rutas de todo el mundo al momento. Hazlo solo si la calle ya está libre. Podrás reabrirla desde «Obras finalizadas».`}
          si="Sí, finalizar obra"
          alCancelar={() => setConfirmando(false)}
          alAceptar={() => {
            setConfirmando(false)
            void hacer('finalizar_obra')
          }}
        />
      )}
    </div>
  )
}

function NuevaObra(p: { puntos: LonLat[]; cancelar: () => void; crear: (o: Record<string, unknown>) => void; deshacer: () => void }) {
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [entidad, setEntidad] = useState('Aguas de Alicante')
  const [inicio, setInicio] = useState(new Date().toISOString().slice(0, 10))
  const [fin, setFin] = useState('')
  const [fuente, setFuente] = useState('registro en la obra')
  return (
    <form className="columna" onSubmit={(e) => { e.preventDefault(); p.crear({ nombre, descripcion, entidad, inicio, fin: fin || null, fuente, estado: 'activa' }) }}>
      <h2>Registrar una obra</h2>
      <p>Toca en el mapa el contorno de la zona vallada. Por dentro no se calculará ninguna ruta. {p.puntos.length} puntos.</p>
      <button type="button" className="boton" onClick={p.deshacer} disabled={!p.puntos.length}>Quitar el último punto</button>
      <label className="campo">Nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={3} placeholder="p. ej. Calle Jazmín, acera norte" /></label>
      <label className="campo">Qué se hace<textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></label>
      <label className="campo">Entidad<input value={entidad} onChange={(e) => setEntidad(e.target.value)} /></label>
      <div className="fila">
        <label className="campo" style={{ flex: 1 }}>Inicio<input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></label>
        <label className="campo" style={{ flex: 1 }}>Fin previsto<input type="date" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
      </div>
      <label className="campo">Fuente<input value={fuente} onChange={(e) => setFuente(e.target.value)} /></label>
      <button className="boton principal" disabled={p.puntos.length < 3 || nombre.trim().length < 3}>Guardar obra</button>
      <button type="button" className="boton" onClick={p.cancelar}>Cancelar</button>
    </form>
  )
}

function NuevoObstaculo(p: { punto: LonLat | null; cancelar: () => void; crear: (o: Record<string, unknown>) => void }) {
  const [categoria, setCategoria] = useState<CategoriaBarrera>('acera_cortada')
  const [gravedad, setGravedad] = useState<Gravedad>('bloquea')
  const [descripcion, setDescripcion] = useState('')
  const [radio, setRadio] = useState('6')
  return (
    <form className="columna" onSubmit={(e) => { e.preventDefault(); p.crear({ categoria, gravedad, descripcion, radioM: Number(radio), necesidades: [] }) }}>
      <h2>Añadir un obstáculo confirmado</h2>
      <p>{p.punto ? 'Punto marcado. Puedes tocar otro sitio para moverlo.' : 'Toca en el mapa dónde está.'}</p>
      <label className="campo">Tipo<select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaBarrera)}>{Object.entries(NOMBRE_CATEGORIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="campo">¿Se puede pasar?<select value={gravedad} onChange={(e) => setGravedad(e.target.value as Gravedad)}><option value="bloquea">No</option><option value="dificulta">Con dificultad</option><option value="aviso">Sí</option></select></label>
      <label className="campo">Radio afectado (m)<input type="number" min={1} max={80} value={radio} onChange={(e) => setRadio(e.target.value)} /></label>
      <label className="campo">Descripción<textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></label>
      <button className="boton principal" disabled={!p.punto}>Guardar y aplicar a las rutas</button>
      <button type="button" className="boton" onClick={p.cancelar}>Cancelar</button>
    </form>
  )
}
