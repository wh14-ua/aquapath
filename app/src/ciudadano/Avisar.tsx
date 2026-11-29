// «¿Puedo pasar por aquí?» y «Avisar de un obstáculo»: foto → IA real → veredicto para tus necesidades → aviso.
import { useEffect, useRef, useState } from 'react'
import { Cajas, Desconocido, ListaBarreras } from '../comun/FotoAnalizada'
import { IconoAtras, IconoCamara, IconoCerrar } from '../comun/iconos'
import { analizarFoto, conReintentos, faseEspera, reportarOGuardar, type ResultadoAnalisis } from '../lib/datos'
import { decir, prepararFoto, seguirBrujula, vibrar, type Posicion } from '../lib/dispositivo'
import { AFECTA_POR_DEFECTO, NOMBRE_CATEGORIA } from '../lib/obstaculos'
import { veredicto } from '../lib/veredicto'
import type { BarreraDetectada, CategoriaBarrera, Gravedad, LonLat, Perfil } from '../lib/tipos'

type Modo = 'pasar' | 'avisar'

const CATEGORIAS_RAPIDAS: CategoriaBarrera[] = ['acera_cortada', 'valla', 'zanja', 'estrechamiento', 'bordillo_sin_rebaje', 'escalon', 'pavimento_irregular', 'maquinaria', 'senalizacion_insuficiente', 'otro']

export function Avisar(p: { modo: Modo; perfil: Perfil; posicion: Posicion | null; posicionManual: LonLat | null; cerrar: () => void; buscarOtro: () => void }) {
  const entrada = useRef<HTMLInputElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const [foto, setFoto] = useState<{ base64: string; url: string } | null>(null)
  const [resultado, setResultado] = useState<ResultadoAnalisis | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [analizando, setAnalizando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const [elegidas, setElegidas] = useState<Set<number>>(new Set())
  const [enviado, setEnviado] = useState<number | null>(null)
  /** Cuántos de los enviados ya estaban avisados (mismo tipo a 10 m o menos): no se duplican, se anotan otra vez. */
  const [repetidos, setRepetidos] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [sinFoto, setSinFoto] = useState(false)
  const [rumbo, setRumbo] = useState<number | null>(null)
  const cancelar = useRef<AbortController | null>(null)
  /** Cada análisis tiene su número: lo que llegue de uno cancelado o sustituido no pisa al actual. */
  const ronda = useRef(0)
  const donde: LonLat | null = p.posicionManual ?? p.posicion?.punto ?? null
  const fase = faseEspera(segundos)

  useEffect(() => titulo.current?.focus(), [])
  useEffect(() => seguirBrujula(setRumbo), [])
  useEffect(() => {
    if (!analizando) return
    const t = window.setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [analizando])
  // Si la IA va lenta, se dice también en voz (la pantalla lo dice en una región que el lector anuncia).
  useEffect(() => {
    if (analizando && fase.lenta && p.perfil.voz) void decir(fase.texto)
  }, [analizando && fase.texto])

  async function elegirFoto(archivo: File | undefined) {
    if (!archivo) return
    try {
      await analizarFotoPreparada(await prepararFoto(archivo))
    } catch {
      setError('No se pudo leer la foto. Prueba con otra.')
    }
  }

  async function analizarFotoPreparada(f: { base64: string; url: string }) {
    const mia = ++ronda.current
    cancelar.current?.abort()
    setError(null)
    setResultado(null)
    setEnviado(null)
    try {
      setFoto(f)
      setAnalizando(true)
      setSegundos(0)
      cancelar.current = new AbortController()
      const senal = cancelar.current.signal
      const r = await conReintentos(() =>
        analizarFoto({ imagen: f.base64, posicion: donde, rumbo, necesidades: p.perfil.necesidades, nota: p.modo === 'pasar' ? 'La persona quiere saber si puede pasar por aquí.' : undefined }, senal),
      )
      if (mia !== ronda.current) return
      setResultado(r)
      setElegidas(new Set(r.analisis.barreras.map((b, i) => (b.confianza >= 0.5 ? i : -1)).filter((i) => i >= 0)))
      const v = veredicto(r.analisis, p.perfil)
      void vibrar(v.clase === 'alerta' ? 'peligro' : v.clase === 'duda' ? 'aviso' : 'toque')
      if (p.perfil.voz) void decir(p.modo === 'pasar' ? `${v.titulo}. ${v.detalle}` : `${r.analisis.barreras.length} barreras detectadas. ${r.analisis.escena}`)
    } catch (e) {
      if (mia === ronda.current && (e as Error).name !== 'AbortError') setError((e as Error).message || 'No se pudo analizar la foto.')
    } finally {
      if (mia === ronda.current) setAnalizando(false)
    }
  }

  /** La IA tarda: la persona deja de esperar y vuelve al principio, avisa sin foto o busca otro camino. */
  function dejarDeEsperar(despues: 'inicio' | 'sin_foto' | 'otro_camino') {
    ronda.current++
    cancelar.current?.abort()
    setAnalizando(false)
    if (despues === 'otro_camino') return p.buscarOtro()
    setFoto(null)
    setError(null)
    setSinFoto(despues === 'sin_foto')
    titulo.current?.focus() // el botón pulsado desaparece: el foco no se pierde
  }

  async function enviar(barreras: Partial<BarreraDetectada>[]) {
    if (!donde) return setError('Necesitamos saber dónde está. Activa la ubicación o toca en el mapa el sitio exacto.')
    setEnviando(true)
    setError(null)
    setRepetidos(0)
    try {
      const r = await reportarOGuardar({ posicion: donde, barreras, inspeccionId: resultado?.inspeccionId ?? null, origen: 'ciudadano' })
      void vibrar('toque')
      if (r === 'en_cola') {
        setEnviado(-1)
        if (p.perfil.voz) void decir('Sin conexión. Guardamos el aviso y lo enviaremos en cuanto haya cobertura.')
        return
      }
      setEnviado(r.ids.length)
      setRepetidos(r.reutilizados?.length ?? 0)
      if (p.perfil.voz) void decir(r.reutilizados?.length ? 'Aviso enviado. Ya nos habían avisado de esto aquí: lo anotamos otra vez para el personal de la obra.' : 'Aviso enviado. El personal de la obra lo revisará.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  const v = resultado ? veredicto(resultado.analisis, p.perfil) : null

  return (
    <section aria-labelledby="titulo-avisar">
      <div className="hoja-cabecera">
        <h2 id="titulo-avisar" ref={titulo} tabIndex={-1}>
          {p.modo === 'pasar' ? '¿Puedo pasar por aquí?' : 'Avisar de un obstáculo'}
        </h2>
        <button className="redondo" onClick={p.cerrar} aria-label="Cerrar">
          <IconoCerrar />
        </button>
      </div>

      <input
        ref={entrada}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const archivo = e.target.files?.[0]
          // Se vacía para que elegir otra vez la misma foto (tras cancelar o un error) vuelva a analizarla.
          e.target.value = ''
          void elegirFoto(archivo)
        }}
      />

      {!foto && !sinFoto && (
        <div className="columna">
          <p>{p.modo === 'pasar' ? 'Haz una foto de lo que tienes delante. La IA mira si hay algo que te impida pasar, según lo que necesitas.' : 'Haz una foto del obstáculo. La IA lo describe y el personal de la obra lo revisa.'}</p>
          <button className="boton principal ancho" onClick={() => entrada.current?.click()}>
            <IconoCamara /> Hacer una foto
          </button>
          {p.modo === 'avisar' && (
            <button className="boton ancho" onClick={() => setSinFoto(true)}>
              Avisar sin foto
            </button>
          )}
          {!donde && <p className="duda">Sin ubicación todavía. Puedes tocar en el mapa el sitio exacto.</p>}
          <p className="nota">Las caras y matrículas se difuminan antes de guardar la foto.</p>
        </div>
      )}

      {foto && (
        <div className="columna">
          <Cajas url={resultado?.fotoUrl ?? foto.url} barreras={resultado?.analisis.barreras ?? []} alt={resultado ? `Foto analizada: ${resultado.analisis.escena}` : 'Tu foto'} />
          {analizando && (
            <div className="analizando">
              {/* El lector anuncia cada fase una sola vez; el contador de segundos es solo visual. */}
              <div role="status" aria-live="polite" className="analizando-fase">
                <strong>Analizando la foto con IA…</strong>
                <span className={fase.lenta ? 'duda' : 'nota'}>{fase.texto}</span>
              </div>
              <span className="nota" aria-hidden="true">
                {segundos} s
              </span>
              {fase.lenta && (
                <div className="columna analizando-salidas">
                  {p.modo === 'pasar' && (
                    <button className="boton ancho" onClick={() => dejarDeEsperar('otro_camino')}>
                      Buscar otro camino
                    </button>
                  )}
                  <button className="boton ancho" onClick={() => dejarDeEsperar('sin_foto')}>
                    Avisar sin foto
                  </button>
                </div>
              )}
              {/* Cancelar vuelve al principio (hacer otra foto o avisar), nunca a una pantalla sin salida. */}
              <button className="boton" onClick={() => dejarDeEsperar('inicio')}>
                Cancelar
              </button>
            </div>
          )}
          {v && resultado && (
            <>
              {p.modo === 'pasar' && (
                <div className={v.clase} role="alert">
                  <div style={{ fontSize: '1.25em' }}>{v.titulo}</div>
                  <div style={{ fontWeight: 400 }}>{v.detalle}</div>
                </div>
              )}
              <p>{resultado.analisis.escena}</p>
              <ListaBarreras analisis={resultado.analisis} elegidas={elegidas} alCambiar={p.modo === 'avisar' || resultado.analisis.barreras.length ? (i) => setElegidas((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n }) : undefined} />
              <Desconocido analisis={resultado.analisis} />
              <p className="nota">Análisis de {resultado.analisis.modelo} en {(resultado.analisis.duracionMs / 1000).toFixed(1)} s. Es una propuesta: el personal de la obra la confirma.</p>
              {enviado == null ? (
                <div className="columna">
                  {resultado.analisis.barreras.length > 0 && (
                    <button className="boton principal ancho" disabled={enviando || !elegidas.size} onClick={() => void enviar(resultado.analisis.barreras.filter((_, i) => elegidas.has(i)))}>
                      {enviando ? 'Enviando…' : `Enviar aviso (${elegidas.size})`}
                    </button>
                  )}
                  {p.modo === 'pasar' && (
                    <button className="boton ancho" onClick={p.buscarOtro}>
                      Buscar otro camino
                    </button>
                  )}
                  <button className="boton ancho" onClick={() => entrada.current?.click()}>
                    <IconoCamara /> Hacer otra foto
                  </button>
                </div>
              ) : (
                <p className={enviado < 0 ? 'duda' : 'bien'} role="status">
                  {enviado < 0
                    ? navigator.onLine
                      ? 'El servidor no responde ahora mismo: el aviso queda guardado en tu móvil y se reintentará solo en unos minutos.'
                      : 'Sin conexión: el aviso queda guardado en tu móvil y se enviará solo cuando vuelva la cobertura.'
                    : repetidos
                      ? `Aviso enviado (${enviado}). ${repetidos === enviado ? 'Ya nos habían avisado de esto aquí' : `${repetidos} ya estaban avisados aquí`}: lo anotamos otra vez para el personal de la obra. Sigue como «sin confirmar» hasta que lo revise.`
                      : `Aviso enviado (${enviado}). Ya aparece como «sin confirmar» para quien pase por aquí. El personal de la obra lo revisará.`}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {sinFoto && <SinFoto enviar={(b) => void enviar(b)} enviando={enviando} enviado={enviado} repetido={repetidos > 0} volver={() => setSinFoto(false)} />}

      {error && (
        <div className="columna" style={{ marginTop: '0.6rem' }}>
          <p className="alerta" role="alert">
            {error}
          </p>
          {foto && !resultado && !analizando && (
            <button className="boton principal ancho" onClick={() => void analizarFotoPreparada(foto)}>
              Volver a intentarlo con la misma foto
            </button>
          )}
          <button className="boton ancho" onClick={() => entrada.current?.click()}>
            <IconoCamara /> Hacer otra foto
          </button>
          {!sinFoto && (
            <button className="boton ancho" onClick={() => { setError(null); setFoto(null); setSinFoto(true) }}>
              Avisar sin foto
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function SinFoto(p: { enviar: (b: Partial<BarreraDetectada>[]) => void; enviando: boolean; enviado: number | null; repetido: boolean; volver: () => void }) {
  const [categoria, setCategoria] = useState<CategoriaBarrera | null>(null)
  const [gravedad, setGravedad] = useState<Gravedad>('bloquea')
  const [nota, setNota] = useState('')
  if (p.enviado != null)
    return (
      <p className={p.enviado < 0 ? 'duda' : 'bien'} role="status">
        {p.enviado < 0
          ? navigator.onLine
            ? 'El servidor no responde ahora mismo: el aviso queda guardado y se reintentará solo en unos minutos.'
            : 'Sin conexión: el aviso queda guardado y se enviará al volver la cobertura.'
          : p.repetido
            ? 'Aviso enviado. Ya nos habían avisado de esto aquí: lo anotamos otra vez para el personal de la obra.'
            : 'Aviso enviado. El personal de la obra lo revisará.'}
      </p>
    )
  return (
    <div className="columna">
      <button className="boton fantasma" onClick={p.volver} style={{ justifySelf: 'start' }}>
        <IconoAtras /> Volver
      </button>
      <fieldset className="necesidades" style={{ margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: '0.4rem' }}>¿Qué pasa?</legend>
        {CATEGORIAS_RAPIDAS.map((c) => (
          <button key={c} type="button" className="necesidad" style={{ minHeight: 56 }} aria-pressed={categoria === c} onClick={() => setCategoria(c)}>
            <strong>{NOMBRE_CATEGORIA[c]}</strong>
            <span className="marca-sel" aria-hidden="true">✓</span>
          </button>
        ))}
      </fieldset>
      <fieldset className="fila" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: '0.4rem' }}>¿Se puede pasar?</legend>
        {(
          [
            ['bloquea', 'No'],
            ['dificulta', 'Con dificultad'],
            ['aviso', 'Sí'],
          ] as const
        ).map(([g, t]) => (
          <button key={g} type="button" className={`boton${gravedad === g ? ' principal' : ''}`} aria-pressed={gravedad === g} onClick={() => setGravedad(g)}>
            {t}
          </button>
        ))}
      </fieldset>
      <label className="campo">
        Cuéntalo (opcional)
        <textarea value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} />
      </label>
      <button
        className="boton principal ancho"
        disabled={!categoria || p.enviando}
        onClick={() => categoria && p.enviar([{ categoria, gravedad, descripcion: nota || NOMBRE_CATEGORIA[categoria], necesidades: AFECTA_POR_DEFECTO[categoria], confianza: undefined, recomendacion: '' }])}
      >
        {p.enviando ? 'Enviando…' : 'Enviar aviso'}
      </button>
    </div>
  )
}
