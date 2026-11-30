// Escáner de balizas AquaPath (#/balizas): lee con la cámara carteles AprilTag (tag36h11) desde varios metros, varios a
// la vez y sin conexión (WebAssembly en un Worker), y dice qué son, hacia dónde están y a qué distancia aproximada.
// Es orientación de apoyo: transmite lo que ha escrito el personal y dice siempre de dónde sale la información.
import { useEffect, useRef, useState } from 'react'
import { IconoLogo } from '../comun/iconos'
import { alCambiarBalizas, cargarBalizas, NUMERO_MAXIMO, porNumero, textoTipo, type ListaBalizas } from '../lib/balizas/datos'
import { DetectorBalizas, type Analisis } from '../lib/balizas/detector'
import { categoriaDireccion, distanciaCorta } from '../lib/balizas/geometria'
import { dondeEsta, fraseDeteccion, haceCuanto, indicacionHacia, Seguimiento, type Pista } from '../lib/balizas/guia'
import { pitido, PitidosGuia, prepararSonido, sonidoEncontrada, sonidoPerdida } from '../lib/balizas/sonido'
import { callar, decir, estaHablando, guardarPreferencia, leerPreferencia, vibrar } from '../lib/dispositivo'
import { useGps } from '../lib/ganchos'
import { tiene } from '../lib/perfil'
import type { Perfil } from '../lib/tipos'
import { avisoOtroLugar, FichaBaliza, hayLista } from './FichaBaliza'
import '../estilos/balizas.css'

type Fase = 'inicio' | 'preparando' | 'activo' | 'error'
interface Caja {
  numero: number
  esquinas: [number, number][]
  confirmada: boolean
}
interface Vista {
  pistas: Pista[]
  cajas: Caja[]
  ancho: number
  alto: number
}
interface Ajustes {
  reloj: boolean
  voz: boolean
}
interface ErrorCamara {
  texto: string
  tipo: 'permiso' | 'sin_camara' | 'otro'
}

const CLAVE_AJUSTES = 'aquapath.balizas.ajustes'
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const hablandoAhora = () => estaHablando() || ('speechSynthesis' in window && speechSynthesis.speaking)
const panDe = (anguloH: number) => Math.max(-1, Math.min(1, anguloH / 30))
const VACIA: Vista = { pistas: [], cajas: [], ancho: 16, alto: 9 }

async function pedirPantallaEncendida() {
  try {
    return (await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null
  } catch {
    return null
  }
}

/** Estado de la lista de mensajes: se dice en esta misma pantalla (principio 2). */
export function estadoLista(l: ListaBalizas | null): { texto: string; clase: 'nota' | 'duda' | 'alerta' } {
  if (!l) return { texto: 'Descargando qué dice cada baliza…', clase: 'nota' }
  if (!l.desdeCopia) return { texto: `Información de las balizas al día (${l.balizas.length} registradas).`, clase: 'nota' }
  if (l.hora > 0) return { texto: `${l.error ?? 'Sin conexión.'} Uso la información guardada en el móvil ${haceCuanto(Date.now() - l.hora)}: puede haber cambiado.`, clase: 'duda' }
  return { texto: `${l.error ?? 'Sin conexión.'} El móvil no tiene una copia guardada: leeré el número de cada baliza, pero no podré decir qué dice.`, clase: 'alerta' }
}

export function Balizas({ perfil }: { perfil: Perfil }) {
  const [fase, setFase] = useState<Fase>('inicio')
  const [error, setError] = useState<ErrorCamara | null>(null)
  const [lista, setLista] = useState<ListaBalizas | null>(null)
  const [vista, setVista] = useState<Vista>(VACIA)
  const [anuncio, setAnuncio] = useState('')
  const [ultimo, setUltimo] = useState('')
  const [ajustes, setAjustes] = useState<Ajustes>({ reloj: false, voz: perfil.voz || tiene(perfil, 'vision') })
  const [guiando, setGuiando] = useState<number | null>(null)
  const [indicacion, setIndicacion] = useState('')
  const [ficha, setFicha] = useState<number | null>(null)
  const [rendimiento, setRendimiento] = useState<{ fps: number; ms: number; total: number; ancho: number; alto: number } | null>(null)
  const [oculta, setOculta] = useState(false)
  const [numeroEscrito, setNumeroEscrito] = useState('')
  const gps = useGps(fase === 'activo')

  const video = useRef<HTMLVideoElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const detector = useRef<DetectorBalizas | null>(null)
  const bloqueo = useRef<{ release: () => Promise<void> } | null>(null)
  const pitidos = useRef<PitidosGuia | null>(null)
  // Lo último de cada cosa, para el bucle de análisis (que no se vuelve a crear en cada render).
  const listaRef = useRef(lista)
  listaRef.current = lista
  const ajustesRef = useRef(ajustes)
  ajustesRef.current = ajustes
  const gpsRef = useRef(gps)
  gpsRef.current = gps
  const perfilRef = useRef(perfil)
  perfilRef.current = perfil
  const guiandoRef = useRef<number | null>(null)
  const fichaRef = useRef<number | null>(null)
  const seg = useRef<Seguimiento | null>(null)
  seg.current ??= new Seguimiento({}, (n) => porNumero(listaRef.current?.balizas ?? [], n)?.tamanoCm ?? null)
  /** Balizas nuevas que esperan a anunciarse juntas (se agrupan medio segundo). */
  const nuevas = useRef<{ numeros: Set<number>; desde: number } | null>(null)
  const cola = useRef<number[]>([])
  /** Desde cuándo espera la cola: si la voz no acaba nunca (algún WebView), se anuncia igual a los 6 s. */
  const colaDesde = useRef(0)
  /** Anunciadas antes de que llegara la lista: se repiten con su mensaje en cuanto llega. */
  const sinLista = useRef(new Set<number>())
  const guia = useRef({ clave: '', cuando: 0 })
  const tiempos = useRef<{ t: number; ms: number; total: number }[]>([])
  const ultimoRendimiento = useRef(0)
  const ultimaPerdida = useRef(0)
  const anchoImagen = useRef(0)
  const volverFoco = useRef<HTMLElement | null>(null)

  // Ajustes guardados y lista de mensajes (con su copia sin conexión). Si el personal cambia un mensaje, llega al
  // momento (tiempo real): la próxima vez que se anuncie la baliza, o con «Repetir», ya se dice el nuevo.
  const cargas = useRef(0)
  const recargarLista = () => {
    const esta = ++cargas.current
    void cargarBalizas().then((l) => {
      // Una descarga vieja que llega tarde no pisa una más nueva; un fallo no tapa una lista ya al día.
      if (esta !== cargas.current) return
      setLista((antes) => (l.desdeCopia && antes && !antes.desdeCopia ? { ...antes, desdeCopia: true, error: l.error } : l))
    })
  }
  useEffect(() => {
    void leerPreferencia<Partial<Ajustes>>(CLAVE_AJUSTES, {}).then((g) => setAjustes((a) => ({ ...a, ...g })))
    recargarLista()
    // Con el mismo canal aún cerrándose (otra pantalla, o el doble montaje de desarrollo) suscribirse puede lanzar
    // un error: sin tiempo real la lista se sigue recargando al volver la conexión y con «Volver a descargar».
    let desuscribir = () => {}
    try {
      desuscribir = alCambiarBalizas(recargarLista)
    } catch {
      // sin tiempo real
    }
    addEventListener('online', recargarLista)
    return () => {
      desuscribir()
      removeEventListener('online', recargarLista)
    }
  }, [])
  function cambiarAjuste(clave: keyof Ajustes, valor: boolean) {
    const nuevo = { ...ajustesRef.current, [clave]: valor }
    setAjustes(nuevo)
    void guardarPreferencia(CLAVE_AJUSTES, nuevo)
    if (clave === 'voz' && !valor) void callar()
  }

  /** Lo dice en la región aria-live (siempre) y en voz alta (si la persona quiere voz). */
  function anunciar(texto: string, hablar = true) {
    if (!texto) return
    // El mismo texto dos veces seguidas no se vuelve a leer en aria-live: se le añade un espacio invisible.
    setAnuncio((a) => (a === texto ? `${texto} ` : texto))
    setUltimo(texto)
    if (hablar && ajustesRef.current.voz) void decir(texto)
  }

  function fraseDe(p: Pista, opciones: { breve?: boolean; sinCopia?: boolean } = {}) {
    const l = listaRef.current
    // La lista aún se está descargando: no se dice «no hay conexión» (no se sabe todavía). Al llegar, se vuelve a anunciar.
    if (!l) {
      sinLista.current.add(p.numero)
      return `Baliza número ${p.numero}, ${dondeEsta(p, ajustesRef.current.reloj)}. Aún estoy descargando qué dice.`
    }
    const baliza = l ? porNumero(l.balizas, p.numero) : null
    const t = fraseDeteccion(
      p,
      { baliza, hayLista: hayLista(l), desdeCopia: !opciones.sinCopia && Boolean(l?.desdeCopia), horaLista: l?.hora ?? 0, ahora: Date.now() },
      { reloj: ajustesRef.current.reloj, breve: opciones.breve },
    )
    const ojo = avisoOtroLugar(baliza, gpsRef.current)
    return ojo ? `${t} ${ojo}` : t
  }

  /** Una frase para todas las balizas nuevas: de la más cercana a la más lejana (así no se cortan unas a otras). */
  function fraseGrupo(numeros: number[]) {
    const ps = seg.current!.pistas().filter((p) => numeros.includes(p.numero))
    if (!ps.length) return ''
    if (ps.length === 1) return fraseDe(ps[0])
    const l = listaRef.current
    const conDistancia = ps.every((p) => p.distanciaM != null)
    const copia = l?.desdeCopia && l.hora > 0 ? ` Información guardada en el móvil ${haceCuanto(Date.now() - l.hora)}: puede haber cambiado.` : ''
    return `Hay ${ps.length} balizas${conDistancia ? ', de la más cercana a la más lejana' : ''}. ${ps.map((p) => fraseDe(p, { breve: true, sinCopia: true })).join(' ')}${copia}`
  }

  function procesar(r: Analisis) {
    const s = seg.current!
    const ahora = performance.now()
    anchoImagen.current = r.ancho
    for (const e of s.actualizar(r.detecciones, r.camara, ahora)) {
      const p = s.pista(e.numero)
      if (e.tipo === 'nueva') {
        sonidoEncontrada(panDe(p?.anguloH ?? 0))
        if (perfilRef.current.vibracion) void vibrar('aviso')
        nuevas.current ??= { numeros: new Set(), desde: ahora }
        nuevas.current.numeros.add(e.numero)
      } else if (e.tipo === 'recuperada') {
        pitido({ pan: panDe(p?.anguloH ?? 0), frecuencia: 990, duracionMs: 90, volumen: 0.16 })
      } else if (e.tipo === 'perdida' && (guiandoRef.current === e.numero || ahora - ultimaPerdida.current > 3000)) {
        ultimaPerdida.current = ahora
        sonidoPerdida()
      }
    }
    // Rendimiento real de los últimos 3 s.
    tiempos.current = [...tiempos.current.filter((x) => ahora - x.t < 3000), { t: ahora, ms: r.ms, total: r.totalMs }]
    const ts = tiempos.current
    if (ahora - ultimoRendimiento.current > 700 && ts.length > 1) {
      ultimoRendimiento.current = ahora
      const media = (f: (x: (typeof ts)[number]) => number) => ts.reduce((a, x) => a + f(x), 0) / ts.length
      setRendimiento({ fps: ((ts.length - 1) * 1000) / (ts[ts.length - 1].t - ts[0].t), ms: media((x) => x.ms), total: media((x) => x.total), ancho: r.ancho, alto: r.alto })
    }
    const confirmadas = new Set(s.pistas().map((p) => p.numero))
    setVista({
      pistas: s.pistas(),
      cajas: r.detecciones.filter((d) => s.valida(d)).map((d) => ({ numero: d.numero, esquinas: d.esquinas, confirmada: confirmadas.has(d.numero) })),
      ancho: r.ancho,
      alto: r.alto,
    })
  }

  function pasoGuia(ahora: number) {
    const n = guiandoRef.current
    if (n == null) return
    const p = seg.current!.pista(n)
    pitidos.current?.actualizar(p ? { anguloH: p.anguloH, distanciaM: p.distanciaM, visible: p.visible } : { anguloH: 0, distanciaM: null, visible: false })
    let ind = indicacionHacia(p)
    // Sin tamaño conocido no hay distancia: si la baliza ya ocupa buena parte de la imagen, se está delante.
    if (!ind.llegado && p?.visible && p.distanciaM == null && anchoImagen.current && p.ladoPx > anchoImagen.current * 0.3)
      ind = { texto: 'Has llegado: la baliza ocupa casi toda la imagen.', llegado: true }
    // Se repite cada 4 s, o antes si cambia la dirección (sin saltar a cada fotograma).
    const clave = `${p?.visible ?? false}:${p ? categoriaDireccion(p.anguloH) : 'x'}:${ind.llegado}`
    const g = guia.current
    if (ind.llegado || (clave !== g.clave && ahora - g.cuando > 1500) || ahora - g.cuando > 4000) {
      guia.current = { clave, cuando: ahora }
      setIndicacion(ind.texto)
      anunciar(ind.texto)
      if (ind.llegado) {
        if (perfilRef.current.vibracion) void vibrar('aviso')
        terminarGuia()
      }
    }
  }

  // Bucle de análisis: un fotograma cada vez (espera a que acabe antes de pedir otro). En pausa si la página se oculta
  // o la ficha está abierta.
  useEffect(() => {
    if (fase !== 'activo') return
    let vivo = true
    void (async () => {
      while (vivo) {
        const v = video.current
        const d = detector.current
        if (!v || !d || document.hidden || fichaRef.current != null || v.readyState < 2 || !v.videoWidth) {
          await esperar(200)
          continue
        }
        try {
          const r = await d.analizar(v, { diezmado: 'auto', ladoMax: 1920 })
          if (vivo) procesar(r)
        } catch {
          await esperar(150)
        }
        await esperar(0)
      }
    })()
    // Anuncios: agrupa las nuevas, espera a que acabe lo que se está diciendo y guía.
    const id = setInterval(() => {
      if (document.hidden || fichaRef.current != null) {
        pitidos.current?.detener()
        return
      }
      const ahora = performance.now()
      const n = nuevas.current
      if (n && ahora - n.desde > 500) {
        if (!cola.current.length) colaDesde.current = ahora
        cola.current.push(...n.numeros)
        nuevas.current = null
      }
      if (guiandoRef.current != null) {
        // Mientras guía, las balizas nuevas solo se muestran y se anuncian por escrito: la voz es para la guía.
        if (cola.current.length) anunciar(fraseGrupo(cola.current.splice(0)), false)
        pasoGuia(ahora)
        return
      }
      // Si la lista aún no ha llegado, se espera un poco (hasta 4 s) para decir ya qué dice cada baliza.
      const esperaLista = !listaRef.current && ahora - colaDesde.current < 4000
      if (cola.current.length && !esperaLista && (!ajustesRef.current.voz || !hablandoAhora() || ahora - colaDesde.current > 6000))
        anunciar(fraseGrupo([...new Set(cola.current.splice(0))]))
    }, 200)
    // Al volver a primer plano: la cámara otra vez (Android e iOS la sueltan) y la pantalla encendida.
    const visibilidad = async () => {
      if (document.hidden) {
        setOculta(true)
        pitidos.current?.detener()
        void callar()
        flujo.current?.getTracks().forEach((t) => t.stop())
        return
      }
      setOculta(false)
      try {
        await abrirCamara()
        bloqueo.current = await pedirPantallaEncendida()
      } catch (e) {
        fallo(e)
      }
    }
    document.addEventListener('visibilitychange', visibilidad)
    return () => {
      vivo = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', visibilidad)
    }
  }, [fase])

  // Llega la lista: las balizas que se anunciaron sin ella se vuelven a anunciar, ya con su mensaje.
  useEffect(() => {
    if (!lista || !sinLista.current.size || fase !== 'activo') return
    const vistas = [...sinLista.current].filter((n) => seg.current!.pista(n))
    sinLista.current.clear()
    if (!vistas.length) return
    if (!cola.current.length) colaDesde.current = performance.now()
    cola.current.push(...vistas)
  }, [lista, fase])

  // El foco va al título al empezar (el botón «Empezar» desaparece) y al volver al inicio tras un error.
  useEffect(() => {
    if (fase === 'activo' || fase === 'error') titulo.current?.focus()
  }, [fase])

  // Al salir de la pantalla: cámara, pantalla, sonidos y Worker fuera.
  useEffect(
    () => () => {
      parar()
      detector.current?.cerrar()
      detector.current = null
    },
    [],
  )

  async function abrirCamara() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('Este navegador no deja usar la cámara.'), { name: 'SinCamara' })
    const f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
    flujo.current?.getTracks().forEach((t) => t.stop())
    flujo.current = f
    const v = video.current!
    v.srcObject = f
    await v.play().catch(() => {})
  }

  function fallo(e: unknown) {
    const nombre = (e as Error)?.name
    parar()
    setError(
      nombre === 'NotAllowedError' || nombre === 'SecurityError'
        ? { tipo: 'permiso', texto: 'Sin permiso para usar la cámara. Actívalo en los ajustes del móvil (Aplicaciones → AquaPath → Permisos → Cámara) o en los del navegador, y vuelve a intentarlo.' }
        : nombre === 'NotFoundError' || nombre === 'OverconstrainedError' || nombre === 'SinCamara'
          ? { tipo: 'sin_camara', texto: nombre === 'SinCamara' ? 'Este navegador no deja usar la cámara.' : 'Este dispositivo no tiene una cámara disponible.' }
          : nombre === 'NotReadableError'
            ? { tipo: 'otro', texto: 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.' }
            : { tipo: 'otro', texto: `No se ha podido empezar: ${(e as Error)?.message ?? e}` },
    )
    setFase('error')
  }

  async function empezar() {
    // Dentro del toque: los navegadores solo dejan sonar (y hablar, en iOS) después de un gesto de la persona.
    prepararSonido()
    if (ajustesRef.current.voz) void decir('Abriendo la cámara.')
    setError(null)
    setFase('preparando')
    try {
      await abrirCamara()
      detector.current ??= await DetectorBalizas.crear()
      bloqueo.current = await pedirPantallaEncendida()
      seg.current!.reiniciar()
      tiempos.current = []
      setVista(VACIA)
      setFase('activo')
      const l = listaRef.current
      const aviso = !l ? '' : !l.desdeCopia ? '' : l.hora > 0 ? ' Sin conexión: uso la información guardada en el móvil.' : ' Sin conexión y sin copia guardada: solo podré decir el número de cada baliza.'
      anunciar(`Buscando balizas. Lleva el móvil a la altura del pecho y gíralo despacio de un lado a otro.${aviso}`)
    } catch (e) {
      fallo(e)
    }
  }

  function parar() {
    flujo.current?.getTracks().forEach((t) => t.stop())
    flujo.current = null
    if (video.current) video.current.srcObject = null
    void bloqueo.current?.release().catch(() => {})
    bloqueo.current = null
    pitidos.current?.detener()
    guiandoRef.current = null
    setGuiando(null)
    nuevas.current = null
    cola.current = []
    void callar()
  }

  function terminar() {
    parar()
    seg.current!.reiniciar()
    setVista(VACIA)
    setRendimiento(null)
    setFase('inicio')
    setTimeout(() => titulo.current?.focus(), 0)
  }

  function repetir(numero: number) {
    const p = seg.current!.pista(numero)
    if (p) anunciar(fraseDe(p))
  }

  function empezarGuia(numero: number) {
    prepararSonido()
    pitidos.current ??= new PitidosGuia()
    const p = seg.current!.pista(numero)
    const b = porNumero(listaRef.current?.balizas ?? [], numero)
    guiandoRef.current = numero
    setGuiando(numero)
    const ind = indicacionHacia(p)
    guia.current = { clave: `${p?.visible ?? false}:${p ? categoriaDireccion(p.anguloH) : 'x'}:false`, cuando: performance.now() }
    setIndicacion(ind.texto)
    anunciar(`Te guío hasta ${b ? b.titulo : `la baliza ${numero}`}. ${ind.texto} Los pitidos suenan del lado de la baliza y más seguidos cuanto más cerca.`)
  }

  function terminarGuia() {
    pitidos.current?.detener()
    guiandoRef.current = null
    setGuiando(null)
  }

  function abrirFicha(numero: number) {
    volverFoco.current = document.activeElement as HTMLElement | null
    void callar()
    pitidos.current?.detener()
    fichaRef.current = numero
    setFicha(numero)
  }
  function cerrarFicha() {
    fichaRef.current = null
    setFicha(null)
    setTimeout(() => volverFoco.current?.focus(), 0)
  }

  function abrirPorNumero(e: React.FormEvent) {
    e.preventDefault()
    const n = Number(numeroEscrito)
    if (numeroEscrito.trim() && Number.isInteger(n) && n >= 0 && n <= NUMERO_MAXIMO) abrirFicha(n)
  }

  const est = estadoLista(lista)
  const enMarcha = fase === 'activo' || fase === 'preparando'
  const objetivo = guiando != null ? vista.pistas.find((p) => p.numero === guiando) : undefined
  const bGuia = guiando != null ? porNumero(lista?.balizas ?? [], guiando) : null

  return (
    <main className={`balizas${enMarcha ? ' en-marcha' : ''}`} aria-label="Balizas AquaPath">
      <div className="balizas-camara" hidden={!enMarcha}>
        <video ref={video} playsInline muted autoPlay aria-hidden="true" />
        <svg className="balizas-cajas" viewBox={`0 0 ${vista.ancho} ${vista.alto}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {vista.cajas.map((c) => {
            const cx = c.esquinas.reduce((a, e) => a + e[0], 0) / 4
            const cy = c.esquinas.reduce((a, e) => a + e[1], 0) / 4
            const lado = Math.max(24, Math.hypot(c.esquinas[0][0] - c.esquinas[1][0], c.esquinas[0][1] - c.esquinas[1][1]))
            const letra = Math.max(vista.ancho / 30, Math.min(lado * 0.45, vista.ancho / 10))
            return (
              <g key={c.numero} className={`balizas-caja${c.confirmada ? ' confirmada' : ''}${guiando === c.numero ? ' guiando' : ''}`}>
                {/* Doble trazo (negro debajo, color encima): se ve sobre cualquier fondo, también sobre el cartel amarillo. */}
                <polygon className="fondo" points={c.esquinas.map((e) => e.join(',')).join(' ')} style={{ strokeWidth: Math.max(9, vista.ancho / 110) }} />
                <polygon points={c.esquinas.map((e) => e.join(',')).join(' ')} style={{ strokeWidth: Math.max(4, vista.ancho / 240) }} />
                <text x={cx} y={cy} fontSize={letra} textAnchor="middle" dominantBaseline="central">
                  {c.numero}
                </text>
              </g>
            )
          })}
        </svg>
        {fase === 'preparando' && (
          <p className="balizas-preparando" role="status">
            Abriendo la cámara y preparando el lector de balizas…
          </p>
        )}
        {oculta && <p className="balizas-preparando">En pausa mientras la app está en segundo plano.</p>}
      </div>

      {enMarcha ? (
        <div className="balizas-panel">
          <header className="balizas-cabecera">
            <h1 ref={titulo} tabIndex={-1} id="titulo-balizas">
              Balizas
            </h1>
            <button className="boton" onClick={terminar}>
              Terminar
            </button>
          </header>
          <p className={`balizas-estado ${est.clase}`}>{est.texto}</p>
          {lista?.desdeCopia && (
            <button className="boton ancho centrado" onClick={recargarLista}>
              Volver a descargar la información
            </button>
          )}

          {guiando != null && (
            <section className="balizas-guia" aria-labelledby="titulo-guia">
              <h2 id="titulo-guia">Guiando hasta {bGuia ? bGuia.titulo : `la baliza ${guiando}`}</h2>
              <p className="balizas-indicacion">{indicacion || indicacionHacia(objetivo ?? null).texto}</p>
              <button className="boton peligro ancho centrado" onClick={terminarGuia}>
                Dejar de guiar
              </button>
            </section>
          )}

          <h2 id="titulo-lista">{vista.pistas.length ? `Balizas encontradas (${vista.pistas.length})` : 'Buscando balizas…'}</h2>
          {!vista.pistas.length && fase === 'activo' && (
            <p className="nota">Gira el móvil despacio de un lado a otro. Las balizas se leen desde varios metros, aunque no apuntes justo hacia ellas.</p>
          )}
          <ul className="balizas-lista" aria-labelledby="titulo-lista">
            {vista.pistas.map((p) => {
              const b = porNumero(lista?.balizas ?? [], p.numero)
              return (
                <li key={p.numero} className={`balizas-item${p.visible ? '' : ' perdida'}${guiando === p.numero ? ' guiando' : ''}${b && !b.activa ? ' desactivada' : ''}`}>
                  <button className="balizas-abrir" onClick={() => abrirFicha(p.numero)}>
                    <span className="balizas-num" aria-hidden="true">
                      {p.numero}
                    </span>
                    <span className="balizas-texto">
                      <strong>{b ? b.titulo : `Baliza número ${p.numero}`}</strong>
                      <span className="sub">
                        {b ? `${textoTipo(b.tipo)} · ` : ''}
                        {b && !b.activa ? 'Desactivada · ' : ''}
                        {p.visible ? dondeEsta(p, ajustes.reloj) : `No la veo ahora. La última vez: ${dondeEsta(p, ajustes.reloj)}`}
                      </span>
                      <span className="solo-lector">. Abrir la ficha.</span>
                    </span>
                    {p.distanciaM != null && (
                      <span className="balizas-dist" aria-hidden="true">
                        {distanciaCorta(p.distanciaM)}
                      </span>
                    )}
                  </button>
                  <div className="balizas-acciones">
                    <button className="boton" onClick={() => repetir(p.numero)} aria-label={`Repetir ${b ? b.titulo : `baliza ${p.numero}`}`}>
                      Repetir
                    </button>
                    <button
                      className={`boton${guiando === p.numero ? ' principal' : ''}`}
                      aria-pressed={guiando === p.numero}
                      aria-label={`${guiando === p.numero ? 'Dejar de guiar' : 'Guíame hasta aquí'}: ${b ? b.titulo : `baliza ${p.numero}`}`}
                      onClick={() => (guiando === p.numero ? terminarGuia() : empezarGuia(p.numero))}
                    >
                      {guiando === p.numero ? 'Dejar de guiar' : 'Guíame hasta aquí'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          {ultimo && (
            <p className="balizas-ultimo">
              <span className="nota">Último aviso: </span>
              {ultimo}
            </p>
          )}

          <fieldset className="balizas-ajustes">
            <legend>Ajustes</legend>
            <label className="casilla">
              <input type="checkbox" checked={ajustes.reloj} onChange={(e) => cambiarAjuste('reloj', e.target.checked)} />
              Direcciones como el reloj (a las 12 es delante)
            </label>
            <label className="casilla">
              <input type="checkbox" checked={ajustes.voz} onChange={(e) => cambiarAjuste('voz', e.target.checked)} />
              Decirlo en voz alta
            </label>
          </fieldset>
          <p className="balizas-apoyo">Orientación de apoyo: no sustituye al bastón ni al perro guía.</p>
          <p className="balizas-rendimiento" data-fps={rendimiento ? rendimiento.fps.toFixed(1) : ''} data-ms={rendimiento ? rendimiento.ms.toFixed(1) : ''}>
            {rendimiento
              ? `Lectura en el móvil, sin conexión: ${rendimiento.fps.toFixed(1).replace('.', ',')} imágenes/s · ${Math.round(rendimiento.ms)} ms por imagen (${Math.round(rendimiento.total)} ms con la copia) · ${rendimiento.ancho}×${rendimiento.alto}`
              : 'Midiendo el rendimiento…'}
          </p>
        </div>
      ) : (
        <div className="balizas-inicio">
          <div className="pantalla-interior">
            <div className="marca">
              <IconoLogo /> AquaPath · Balizas
            </div>
            <h1 ref={titulo} tabIndex={-1} id="titulo-balizas">
              Buscar balizas con la cámara
            </h1>
            <p>
              Las balizas AquaPath son carteles con un cuadro blanco y negro. El móvil las lee desde varios metros, varias a la vez y sin conexión, y te dice qué son, hacia dónde
              están y a qué distancia aproximada.
            </p>
            <p className="balizas-apoyo">Orientación de apoyo: no sustituye al bastón ni al perro guía.</p>
            <p className={est.clase}>{est.texto}</p>
            {error && (
              <div className="alerta" role="alert">
                <p>{error.texto}</p>
                <p style={{ margin: 0, fontWeight: 400 }}>
                  {error.tipo === 'permiso'
                    ? 'Mientras tanto: si el cartel tiene un código QR, ábrelo con la cámara del móvil, o escribe abajo el número impreso.'
                    : 'Puedes abrir la información de una baliza escribiendo abajo el número impreso en el cartel, o con su código QR.'}
                </p>
              </div>
            )}
            <fieldset className="balizas-ajustes">
              <legend>Ajustes</legend>
              <label className="casilla">
                <input type="checkbox" checked={ajustes.reloj} onChange={(e) => cambiarAjuste('reloj', e.target.checked)} />
                Direcciones como el reloj (a las 12 es delante)
              </label>
              <label className="casilla">
                <input type="checkbox" checked={ajustes.voz} onChange={(e) => cambiarAjuste('voz', e.target.checked)} />
                Decirlo en voz alta
              </label>
            </fieldset>
            <button className="boton principal ancho centrado balizas-empezar" onClick={() => void empezar()}>
              {error ? 'Volver a intentarlo' : 'Empezar'}
            </button>
            <p className="nota">Lleva el móvil a la altura del pecho, con la cámara hacia delante, y gíralo despacio. Con auriculares, los pitidos suenan del lado de la baliza.</p>
            <form className="balizas-numero" onSubmit={abrirPorNumero}>
              <label htmlFor="numero-baliza">¿Ves el número del cartel? Escríbelo para abrir su información</label>
              <div className="fila">
                <input
                  id="numero-baliza"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  autoComplete="off"
                  value={numeroEscrito}
                  onChange={(e) => setNumeroEscrito(e.target.value.replace(/\D/g, ''))}
                />
                <button className="boton" type="submit">
                  Abrir
                </button>
              </div>
            </form>
            <a className="boton ancho centrado" href="#/">
              Volver a AquaPath
            </a>
          </div>
        </div>
      )}

      <p className="solo-lector" aria-live="polite" aria-atomic="true" id="balizas-anuncio">
        {anuncio}
      </p>
      {ficha != null && <FichaBaliza numero={ficha} perfil={perfil} lista={lista} gps={gps} cerrar={cerrarFicha} />}
    </main>
  )
}
