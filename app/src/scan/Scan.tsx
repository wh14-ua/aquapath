// AquaPath Scan: el inspector recorre la obra haciendo fotos; la IA inventaría las barreras y se envían como inspección.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Cajas, Desconocido, ListaBarreras } from '../comun/FotoAnalizada'
import { IconoCamara, IconoLogo } from '../comun/iconos'
import { analizarFoto, conReintentos, control, reportar, type ResultadoAnalisis } from '../lib/datos'
import { fotogramas, prepararFoto, seguirBrujula } from '../lib/dispositivo'
import { useDatos, useGps } from '../lib/ganchos'
import { estimarProfundidad, textoCercania, type Profundidad } from '../lib/profundidad'
import { distanciaALineaM, NOMBRE_CATEGORIA } from '../lib/obstaculos'
import type { LonLat } from '../lib/tipos'

interface Captura {
  id: number
  url: string
  punto: LonLat | null
  rumbo: number | null
  estado: 'analizando' | 'lista' | 'error'
  resultado?: ResultadoAnalisis
  error?: string
  elegidas: Set<number>
}

/** Vista 2.5D experimental: profundidad relativa calculada en el propio móvil. */
export function Vista25D({ url, barreras }: { url: string; barreras: { caja: [number, number, number, number] | null; categoria: string }[] }) {
  const [p, setP] = useState<Profundidad | null>(null)
  const [estado, setEstado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!p && !estado)
    return (
      <button className="boton ancho" onClick={async () => {
        setError(null)
        try {
          setP(await estimarProfundidad(url, setEstado))
        } catch (e) {
          setError(`No se pudo calcular la profundidad en este móvil: ${(e as Error).message}`)
        } finally {
          setEstado(null)
        }
      }}>Ver en 2.5D (experimental, en el móvil)</button>
    )
  if (estado) return <p role="status">{estado}</p>
  if (error) return <p className="alerta">{error}</p>
  return (
    <div className="columna">
      <img src={p!.url} alt="Mapa de profundidad relativa: colores cálidos cerca, fríos lejos" style={{ borderRadius: 14 }} />
      <ul className="nota">
        {barreras.map((b, i) => (b.caja ? <li key={i}>Barrera {i + 1}: {textoCercania(p!.cercania(b.caja))}</li> : null))}
      </ul>
      <p className="nota">Depth Anything V2 calculado en el móvil en {(p!.duracionMs / 1000).toFixed(1)} s. Profundidad relativa: no da medidas en centímetros.</p>
    </div>
  )
}

export function Scan() {
  const datos = useDatos()
  const gps = useGps(true)
  const entrada = useRef<HTMLInputElement>(null)
  const entradaVideo = useRef<HTMLInputElement>(null)
  const [extrayendo, setExtrayendo] = useState<string | null>(null)
  const [capturas, setCapturas] = useState<Captura[]>([])
  const [obraId, setObraId] = useState<string>('')
  const [rumbo, setRumbo] = useState<number | null>(null)
  const [confirmar, setConfirmar] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [resumen, setResumen] = useState<string | null>(null)
  const codigo = sessionStorage.getItem('aquapath.codigo')
  useEffect(() => seguirBrujula(setRumbo), [])

  // Obra más cercana a la posición, propuesta por defecto.
  useEffect(() => {
    if (obraId || !gps.posicion || !datos.obras.length) return
    const cercana = [...datos.obras].sort((a, b) => distanciaALineaM(gps.posicion!.punto, a.zona) - distanciaALineaM(gps.posicion!.punto, b.zona))[0]
    if (cercana && distanciaALineaM(gps.posicion.punto, cercana.zona) < 300) setObraId(cercana.id)
  }, [gps.posicion, datos.obras])

  /** Vídeo: se extraen fotogramas en el móvil y cada uno se analiza como una foto. */
  async function nuevoVideo(archivo: File | undefined) {
    if (!archivo) return
    setExtrayendo('Extrayendo fotogramas del vídeo en el móvil…')
    try {
      const fs = await fotogramas(archivo)
      setExtrayendo(`${fs.length} fotogramas: analizando con IA…`)
      // Uno detrás de otro: la IA tiene un límite de peticiones por minuto.
      for (const [i, f] of fs.entries()) {
        setExtrayendo(`Analizando fotograma ${i + 1} de ${fs.length} con IA…`)
        await analizarImagen(f, `Fotograma del segundo ${f.segundo} de un vídeo de la obra.`, Date.now() + i)
      }
    } catch (e) {
      setResumen(`No se pudo usar el vídeo: ${(e as Error).message}`)
    } finally {
      setExtrayendo(null)
    }
  }

  async function nueva(archivo: File | undefined) {
    if (!archivo) return
    const f = await prepararFoto(archivo, 1600, 0.85)
    await analizarImagen(f, 'Inspección de accesibilidad de la obra por personal autorizado.', Date.now())
  }

  async function analizarImagen(f: { base64: string; url: string }, nota: string, id: number) {
    const punto = gps.posicion?.punto ?? null
    setCapturas((c) => [{ id, url: f.url, punto, rumbo, estado: 'analizando', elegidas: new Set() }, ...c])
    try {
      const r = await conReintentos(() => analizarFoto({ imagen: f.base64, posicion: punto, rumbo, inspector: true, obraId: obraId || null, nota }))
      setCapturas((c) => c.map((x) => (x.id === id ? { ...x, estado: 'lista', resultado: r, elegidas: new Set(r.analisis.barreras.map((_, i) => i)) } : x)))
    } catch (e) {
      setCapturas((c) => c.map((x) => (x.id === id ? { ...x, estado: 'error', error: (e as Error).message } : x)))
    }
  }

  const total = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of capturas) c.resultado?.analisis.barreras.forEach((b, i) => c.elegidas.has(i) && m.set(b.categoria, (m.get(b.categoria) ?? 0) + 1))
    return m
  }, [capturas])

  async function enviarTodo() {
    setEnviando(true)
    setResumen(null)
    let creados = 0
    let confirmados = 0
    try {
      for (const c of capturas) {
        if (!c.resultado || !c.elegidas.size) continue
        const punto = c.punto ?? gps.posicion?.punto
        if (!punto) throw new Error('Falta la ubicación de alguna foto.')
        const r = await reportar({ posicion: punto, barreras: c.resultado.analisis.barreras.filter((_, i) => c.elegidas.has(i)), inspeccionId: c.resultado.inspeccionId, origen: 'inspeccion' })
        creados += r.ids.length
        if (confirmar && codigo)
          for (const id of r.ids) {
            await control(codigo, 'confirmar', { id, autor: localStorage.getItem('aquapath.autor') || 'inspección AquaPath Scan', cambios: obraId ? { obraId } : {} })
            confirmados++
          }
      }
      setResumen(`Inspección enviada: ${creados} barreras${confirmados ? `, ${confirmados} confirmadas y ya aplicadas a las rutas` : ', pendientes de confirmar en el panel'}.`)
      setCapturas([])
    } catch (e) {
      setResumen(`No se pudo terminar: ${(e as Error).message}`)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="pantalla">
      <div className="pantalla-interior">
        <div className="marca">
          <IconoLogo /> AquaPath Scan
        </div>
        <h1>Inspección de la obra con IA</h1>
        <a className="boton principal ancho centrado" href="#/scan/directo">
          <IconoCamara /> Escanear en directo con la cámara
        </a>
        <p className="nota">La cámara queda abierta y la app va reuniendo las barreras mientras recorres la obra, sin repetirlas, y las manda al panel.</p>
        <p>O, punto a punto: fotografía cada tramo del itinerario peatonal (vallas, pasos, rampas, bordillos y señalización). Cada foto se analiza al momento con su ubicación y orientación.</p>
        <label className="campo">
          Obra
          <select value={obraId} onChange={(e) => setObraId(e.target.value)}>
            <option value="">Sin obra (zona nueva)</option>
            {datos.obras.map((o) => (
              <option key={o.id} value={o.id}>{o.nombre}</option>
            ))}
          </select>
        </label>
        <p className="nota">
          {gps.posicion ? `Ubicación ±${Math.round(gps.posicion.precisionM)} m` : 'Sin ubicación todavía'}
          {rumbo != null ? ` · mirando a ${rumbo}°` : ''}
        </p>
        <input ref={entrada} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void nueva(e.target.files?.[0]); e.target.value = '' }} />
        <input ref={entradaVideo} type="file" accept="video/*" capture="environment" hidden onChange={(e) => { void nuevoVideo(e.target.files?.[0]); e.target.value = '' }} />
        <div className="columna">
          <button className="boton ancho centrado" onClick={() => entrada.current?.click()}>
            <IconoCamara /> Fotografiar un punto
          </button>
          <button className="boton ancho centrado" disabled={Boolean(extrayendo)} onClick={() => entradaVideo.current?.click()}>
            Grabar un vídeo recorriendo la obra
          </button>
          {extrayendo && <p role="status">{extrayendo}</p>}
          <p className="nota">Del vídeo se analizan hasta 8 fotogramas (uno cada 3 segundos). Todos llevan la ubicación del momento en que se envían.</p>
        </div>

        {capturas.length > 0 && (
          <section style={{ marginTop: '1.2rem' }} aria-live="polite">
            <h2>Inventario: {[...total.values()].reduce((a, b) => a + b, 0)} barreras en {capturas.length} fotos</h2>
            <p>{[...total.entries()].map(([k, n]) => `${NOMBRE_CATEGORIA[k as keyof typeof NOMBRE_CATEGORIA]} (${n})`).join(' · ') || 'Analizando…'}</p>
            {codigo ? (
              <label className="casilla">
                <input type="checkbox" checked={confirmar} onChange={(e) => setConfirmar(e.target.checked)} />
                Confirmar al enviar (soy personal de la obra)
              </label>
            ) : (
              <p className="nota">Sin código de gestión: se enviarán como «sin confirmar». <a href="#/control">Entrar en el panel</a></p>
            )}
            <button className="boton verde ancho centrado" disabled={enviando || capturas.some((c) => c.estado === 'analizando')} onClick={() => void enviarTodo()}>
              {enviando ? 'Enviando…' : 'Enviar inspección'}
            </button>
            {capturas.map((c) => (
              <article key={c.id} className="tarjeta" style={{ marginTop: '0.8rem' }}>
                <Cajas url={c.resultado?.fotoUrl ?? c.url} barreras={c.resultado?.analisis.barreras ?? []} alt={c.resultado?.analisis.escena ?? 'Foto de la inspección'} />
                {c.estado === 'analizando' && <p role="status">Analizando con IA (modo minucioso)…</p>}
                {c.estado === 'error' && <p className="alerta">{c.error}</p>}
                {c.resultado && (
                  <>
                    <p style={{ marginTop: '0.6rem' }}>{c.resultado.analisis.escena}</p>
                    <ListaBarreras analisis={c.resultado.analisis} elegidas={c.elegidas} alCambiar={(i) => setCapturas((cs) => cs.map((x) => { if (x.id !== c.id) return x; const n = new Set(x.elegidas); n.has(i) ? n.delete(i) : n.add(i); return { ...x, elegidas: n } }))} />
                    <Desconocido analisis={c.resultado.analisis} />
                    <p className="nota">{c.resultado.analisis.modelo} · {(c.resultado.analisis.duracionMs / 1000).toFixed(1)} s</p>
                    <Vista25D url={c.url} barreras={c.resultado.analisis.barreras} />
                  </>
                )}
              </article>
            ))}
          </section>
        )}
        {resumen && (
          <p className={resumen.startsWith('No') ? 'alerta' : 'bien'} role="status" style={{ marginTop: '1rem' }}>
            {resumen}
          </p>
        )}
        <p className="nota" style={{ marginTop: '1.2rem' }}>
          <a href="#/control">Ir al panel de gestión</a> · <a href="#/">App ciudadana</a>
        </p>
      </div>
    </main>
  )
}
