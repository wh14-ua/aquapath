// Ficha de una baliza en el panel: crear, cambiar lo que dice (sin reimprimir: el cartel solo lleva el número),
// activarla o desactivarla y descargar su cartel. Se carga aparte, con el generador de carteles y el QR.
import { useEffect, useMemo, useRef, useState } from 'react'
import { descargar, FORMATOS, formatoPara, nombreArchivo, pdfCartel, pngDeSvg, svgCartel, type Formato } from '../lib/balizas/cartel'
import { activarBaliza, crearBaliza, editarBaliza, TIPOS_BALIZA, textoTipo, urlBaliza, type Baliza, type DatosBaliza, type TipoBaliza } from '../lib/balizas/datos'
import { deLaObra, NOMBRE_CATEGORIA, textoGravedad } from '../lib/obstaculos'
import type { LonLat, Obra, Obstaculo } from '../lib/tipos'
import { centroObra, enAlicante, type QuePunto } from './Balizas'
import '../estilos/panel-balizas.css'

/** Tipos que llevan a algún sitio: para ellos se pide el destino. */
const CON_DESTINO: TipoBaliza[] = ['desvio', 'entrada', 'ruta_accesible']
const ORDEN_FORMATOS = Object.keys(FORMATOS) as Formato[]

/** Ancho del PNG: 300 ppp (A4 = 2480 px), sin pasar de 16 millones de píxeles (el lienzo máximo de Safari en iOS). */
export function anchoPng(f: Formato): { px: number; ppp: number } {
  const { ancho, alto } = FORMATOS[f]
  const px = Math.min(Math.round((ancho / 25.4) * 300), Math.floor(Math.sqrt(16_000_000 * (ancho / alto))))
  return { px, ppp: Math.round(px / (ancho / 25.4)) }
}


interface Formulario {
  tipo: TipoBaliza
  titulo: string
  mensaje: string
  indicaciones: string
  obraId: string
  obstaculoId: string
  posicion: LonLat | null
  destino: LonLat | null
  tamanoCm: number
  activa: boolean
}

const deBaliza = (b: Baliza | null): Formulario => ({
  tipo: b?.tipo ?? 'obra',
  titulo: b?.titulo ?? '',
  mensaje: b?.mensaje ?? '',
  indicaciones: b?.indicaciones ?? '',
  obraId: b?.obraId ?? '',
  obstaculoId: b?.obstaculoId ?? '',
  posicion: b?.posicion ?? null,
  destino: b?.destino ?? null,
  tamanoCm: b?.tamanoCm ?? FORMATOS.A4.tamanoCm,
  activa: b?.activa ?? true,
})

const mismoPunto = (a: LonLat | null, b: LonLat | null) => (a == null || b == null ? a === b : Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9)

/** Solo lo que ha cambiado respecto a lo guardado (es lo único que se envía). */
function cambiosBaliza(antes: Formulario, ahora: Formulario): Partial<DatosBaliza> {
  const c: Partial<DatosBaliza> = {}
  if (ahora.tipo !== antes.tipo) c.tipo = ahora.tipo
  for (const k of ['titulo', 'mensaje', 'indicaciones'] as const) if (ahora[k].trim() !== antes[k].trim()) c[k] = ahora[k].trim()
  if ((ahora.obraId || null) !== (antes.obraId || null)) c.obraId = ahora.obraId || null
  if ((ahora.obstaculoId || null) !== (antes.obstaculoId || null)) c.obstaculoId = ahora.obstaculoId || null
  if (!mismoPunto(ahora.posicion, antes.posicion)) c.posicion = ahora.posicion
  if (!mismoPunto(ahora.destino, antes.destino)) c.destino = ahora.destino
  if (ahora.tamanoCm !== antes.tamanoCm) c.tamanoCm = ahora.tamanoCm
  return c
}

const textoObstaculo = (x: Obstaculo) =>
  `${NOMBRE_CATEGORIA[x.categoria]} · ${textoGravedad(x).toLowerCase()} · ${x.estado === 'confirmado' ? 'confirmado' : 'sin confirmar'}${x.descripcion ? ` · ${x.descripcion.slice(0, 48)}` : ''}`

export interface PropsFicha {
  /** null: baliza nueva. */
  baliza: Baliza | null
  /** Obras activas y planificadas (para asociar). */
  obras: Obra[]
  /** Cualquier obra por su id (también las finalizadas). */
  obraDe: (id: string) => Obra | undefined
  obstaculos: Obstaculo[]
  codigo: string
  autor: string
  /** Lo que decir al abrir la ficha (p. ej., «creada con el número 9»): se le da el foco. */
  nota: string | null
  eligiendo: QuePunto | null
  puntoElegido: { que: QuePunto; punto: LonLat; clave: number } | null
  elegirEnMapa: (que: QuePunto | null) => void
  mostrarEnMapa: (puntos: LonLat[]) => void
  guardada: (b: Baliza, nota?: string) => void
  avisar: (texto: string) => void
  salir: () => void
  cerrar: () => void
}

export function FichaBaliza(p: PropsFicha) {
  const b = p.baliza
  const guardado = useMemo(() => deBaliza(b), [b])
  const [f, setF] = useState<Formulario>(guardado)
  const poner = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setF((x) => ({ ...x, [k]: v }))
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [estado, setEstado] = useState('')
  const refNota = useRef<HTMLParagraphElement>(null)
  const montada = useRef(Date.now())

  // El punto tocado en el mapa llega desde el panel (solo los tocados con esta ficha abierta).
  useEffect(() => {
    const e = p.puntoElegido
    if (!e || e.clave < montada.current) return
    if (!enAlicante(e.punto)) {
      setError('Ese punto está fuera de la zona de Alicante. Pulsa otra vez «Elegir en el mapa» y toca dentro de la ciudad.')
      return
    }
    setError(null)
    poner(e.que, e.punto)
    setEstado(e.que === 'posicion' ? 'Posición del cartel marcada. Falta guardar.' : 'Destino marcado. Falta guardar.')
  }, [p.puntoElegido?.clave])
  // En el mapa se ve el cartel y adónde lleva (unidos por una línea).
  useEffect(() => {
    p.mostrarEnMapa([f.posicion, f.destino].filter((x): x is LonLat => x != null))
  }, [f.posicion, f.destino])
  // Al cerrar la ficha, el mapa no se queda esperando un clic ni con sus marcas.
  useEffect(
    () => () => {
      p.elegirEnMapa(null)
      p.mostrarEnMapa([])
    },
    [],
  )
  useEffect(() => {
    if (p.nota) refNota.current?.focus()
  }, [])

  const obraSel = f.obraId ? p.obraDe(f.obraId) : undefined
  const centro = centroObra(obraSel)
  const { deObra, confirmados } = useMemo(() => {
    const vigentes = p.obstaculos.filter((x) => x.estado === 'detectado' || x.estado === 'confirmado')
    const suyos = obraSel ? deLaObra(obraSel, vigentes) : []
    return { deObra: suyos, confirmados: vigentes.filter((x) => x.estado === 'confirmado' && !suyos.includes(x)) }
  }, [p.obstaculos, obraSel])
  const obstaculoSuelto = Boolean(f.obstaculoId) && ![...deObra, ...confirmados].some((x) => x.id === f.obstaculoId)
  const ejemplo = TIPOS_BALIZA.find((t) => t.id === f.tipo)?.ejemplo ?? ''
  const esFormato = ORDEN_FORMATOS.some((k) => FORMATOS[k].tamanoCm === f.tamanoCm)
  const pideDestino = CON_DESTINO.includes(f.tipo) || f.destino != null
  const cambios = b ? cambiosBaliza(guardado, f) : {}
  const hayCambios = Object.keys(cambios).length > 0
  const cambiaCartel = cambios.titulo !== undefined || cambios.tipo !== undefined || cambios.tamanoCm !== undefined

  function fallo(e: unknown, que: string) {
    const m = (e as Error).message
    setError(`${que}: ${m}`)
    setEstado('')
    if (/incorrecto/i.test(m)) p.salir()
  }

  function recordarAutor() {
    try {
      if (p.autor) localStorage.setItem('aquapath.autor', p.autor)
    } catch {
      // sin almacenamiento: el nombre se envía igual
    }
  }

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault()
    if (ocupado) return
    setError(null)
    if (f.titulo.trim().length < 3) {
      setError('Pon un título de al menos 3 letras: va impreso en el cartel y es lo primero que se oye.')
      return
    }
    for (const [que, pt] of [['posición', f.posicion], ['destino', f.destino]] as const) {
      if (pt && !enAlicante(pt)) return setError(`El ${que} está fuera de la zona de Alicante.`)
    }
    recordarAutor()
    if (!b) {
      const datos: DatosBaliza = {
        tipo: f.tipo,
        titulo: f.titulo.trim(),
        mensaje: f.mensaje.trim(),
        indicaciones: f.indicaciones.trim(),
        obraId: f.obraId || null,
        obstaculoId: f.obstaculoId || null,
        posicion: f.posicion,
        destino: f.destino,
        tamanoCm: f.tamanoCm,
        activa: f.activa,
      }
      setOcupado('Creando la baliza…')
      setEstado('Creando la baliza…')
      try {
        const r = await crearBaliza(p.codigo, datos, p.autor || undefined)
        const ahora = new Date().toISOString()
        p.avisar(`Baliza nº ${r.numero} creada`)
        p.guardada(
          { id: r.id, numero: r.numero, tipo: f.tipo, titulo: datos.titulo, mensaje: datos.mensaje ?? '', indicaciones: datos.indicaciones ?? '', obraId: datos.obraId ?? null, obstaculoId: datos.obstaculoId ?? null, posicion: f.posicion, destino: f.destino, tamanoCm: f.tamanoCm, activa: f.activa, creado: ahora, actualizado: ahora },
          `Baliza creada con el número ${r.numero}${f.activa ? '' : ' (desactivada)'}. Descarga su cartel e imprímelo al 100 %.`,
        )
      } catch (e) {
        fallo(e, 'No se ha podido crear la baliza')
      } finally {
        setOcupado(null)
      }
      return
    }
    if (!hayCambios) {
      setEstado('No hay cambios que guardar.')
      return
    }
    setOcupado('Guardando…')
    setEstado('Guardando los cambios…')
    try {
      await editarBaliza(p.codigo, b.id, cambios, p.autor || undefined)
      p.guardada({ ...b, ...cambios, actualizado: new Date().toISOString() })
      const t =
        cambios.tamanoCm !== undefined
          ? `Cambios guardados. Ha cambiado el tamaño: imprime el cartel nuevo de la baliza nº ${b.numero} y sustituye el anterior.`
          : `Cambios guardados. La app ya dice lo nuevo: no hace falta reimprimir el cartel.`
      setEstado(t)
      p.avisar(t)
    } catch (e) {
      fallo(e, 'No se han podido guardar los cambios')
    } finally {
      setOcupado(null)
    }
  }

  async function alternarActiva() {
    if (!b || ocupado) return
    const activa = !b.activa
    setError(null)
    recordarAutor()
    setOcupado(activa ? 'Activando…' : 'Desactivando…')
    setEstado(activa ? 'Activando la baliza…' : 'Desactivando la baliza…')
    try {
      await activarBaliza(p.codigo, b.id, activa, p.autor || undefined)
      p.guardada({ ...b, activa, actualizado: new Date().toISOString() })
      const t = activa ? `Baliza nº ${b.numero} activada: la app vuelve a decir su mensaje.` : `Baliza nº ${b.numero} desactivada: quien la lea oirá «esta baliza ya no está en uso».`
      setEstado(t)
      p.avisar(t)
    } catch (e) {
      fallo(e, activa ? 'No se ha podido activar la baliza' : 'No se ha podido desactivar la baliza')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="columna ficha-baliza">
      <div className="ficha-cabecera">
        <h2>{b ? `Baliza nº ${b.numero}` : 'Nueva baliza'}</h2>
        <button type="button" className="boton" onClick={p.cerrar}>
          Cerrar
        </button>
      </div>
      {b && (
        <p>
          <span className={`etiqueta ${b.activa ? 'confirmado' : 'resuelto'}`}>{b.activa ? 'Activa: la app dice su mensaje' : 'Desactivada: la app dice que ya no está en uso'}</span>
        </p>
      )}
      {p.nota && (
        <p className="bien" tabIndex={-1} ref={refNota}>
          {p.nota}
        </p>
      )}
      {b ? (
        <>
          <Cartel b={b} pendiente={cambiaCartel} alError={setError} />
          <section className="columna" aria-labelledby="baliza-uso">
            <h3 id="baliza-uso">En uso</h3>
            <p className="nota">
              {b.activa
                ? 'Si quitas el cartel de la calle o deja de valer, desactívala: quien la lea oirá «esta baliza ya no está en uso».'
                : 'Quien la lea oye «esta baliza ya no está en uso». Actívala para que vuelva a decir su mensaje.'}
            </p>
            <button type="button" className={`boton ${b.activa ? 'peligro' : 'verde'}`} aria-disabled={Boolean(ocupado)} onClick={() => void alternarActiva()}>
              {b.activa ? 'Desactivar baliza' : 'Activar baliza'}
            </button>
          </section>
          <h3>Qué dice</h3>
          <p className="nota">
            <strong>El cartel solo lleva el número:</strong> si cambias el mensaje, las indicaciones, la obra, el obstáculo o la posición, no hace falta reimprimir.
          </p>
        </>
      ) : (
        <p className="nota">El número lo pone el servidor al crearla (el más bajo libre). Después podrás descargar el cartel para imprimirlo.</p>
      )}
      <form className="columna" onSubmit={(e) => void enviar(e)}>
        <label className="campo">
          Tipo
          <select value={f.tipo} onChange={(e) => poner('tipo', e.target.value as TipoBaliza)}>
            {TIPOS_BALIZA.map((t) => (
              <option key={t.id} value={t.id}>
                {t.texto}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          Título (va impreso en el cartel y es lo primero que se oye)
          <input value={f.titulo} onChange={(e) => poner('titulo', e.target.value)} required minLength={3} maxLength={90} placeholder="p. ej. Obra en Reyes Católicos" />
        </label>
        <label className="campo">
          Mensaje: lo que oirá la persona
          <textarea value={f.mensaje} onChange={(e) => poner('mensaje', e.target.value)} maxLength={500} placeholder={ejemplo} aria-describedby="baliza-mensaje-ayuda" />
        </label>
        <p id="baliza-mensaje-ayuda" className="nota">
          {f.mensaje.trim() ? `${f.mensaje.trim().length} de 500 letras.` : `Vacío: solo se oirá el título y dónde está. Ejemplo: «${ejemplo}»`}
        </p>
        {!f.mensaje.trim() && (
          <button type="button" className="boton" onClick={() => poner('mensaje', ejemplo)}>
            Empezar con el ejemplo
          </button>
        )}
        <label className="campo">
          Indicaciones: cómo seguir
          <textarea value={f.indicaciones} onChange={(e) => poner('indicaciones', e.target.value)} maxLength={500} placeholder="p. ej. La entrada accesible está 20 m a tu derecha, siguiendo la valla." />
        </label>
        <label className="campo">
          Obra asociada
          <select value={f.obraId} onChange={(e) => poner('obraId', e.target.value)}>
            <option value="">Sin obra asociada</option>
            {p.obras.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nombre}
              </option>
            ))}
            {f.obraId && !p.obras.some((o) => o.id === f.obraId) && <option value={f.obraId}>{p.obraDe(f.obraId)?.nombre ?? 'Obra'} (finalizada o no disponible)</option>}
          </select>
        </label>
        <label className="campo">
          Obstáculo asociado (opcional)
          <select value={f.obstaculoId} onChange={(e) => poner('obstaculoId', e.target.value)}>
            <option value="">Ninguno</option>
            {deObra.length > 0 && (
              <optgroup label="De esta obra">
                {deObra.map((x) => (
                  <option key={x.id} value={x.id}>
                    {textoObstaculo(x)}
                  </option>
                ))}
              </optgroup>
            )}
            {confirmados.length > 0 && (
              <optgroup label={obraSel ? 'Otros obstáculos confirmados' : 'Obstáculos confirmados'}>
                {confirmados.map((x) => (
                  <option key={x.id} value={x.id}>
                    {textoObstaculo(x)}
                  </option>
                ))}
              </optgroup>
            )}
            {obstaculoSuelto && <option value={f.obstaculoId}>El asociado ahora (resuelto o descartado)</option>}
          </select>
        </label>
        <label className="campo">
          Tamaño de impresión
          <select value={String(f.tamanoCm)} onChange={(e) => poner('tamanoCm', Number(e.target.value))} aria-describedby="baliza-tamano-ayuda">
            {ORDEN_FORMATOS.map((k) => (
              <option key={k} value={String(FORMATOS[k].tamanoCm)}>
                {k}: cuadrado negro de {FORMATOS[k].tamanoCm} cm
              </option>
            ))}
            {!esFormato && <option value={String(f.tamanoCm)}>Otro: cuadrado negro de {f.tamanoCm} cm (papel {formatoPara(f.tamanoCm)})</option>}
          </select>
        </label>
        <p id="baliza-tamano-ayuda" className="nota">
          Cuanto más grande, desde más lejos se lee. La app calcula la distancia con este tamaño: el cartel impreso tiene que coincidir.
        </p>
        {b && cambios.tamanoCm !== undefined && (
          <p className="duda" role="status">
            Si cambias el tamaño, sí hay que reimprimir el cartel: la app calcula la distancia con él. Guarda, descarga el cartel nuevo y sustituye el impreso.
          </p>
        )}
        {b && (cambios.titulo !== undefined || cambios.tipo !== undefined) && (
          <p className="nota" role="status">
            El título y el tipo también van en letra en el cartel. La app dirá ya lo nuevo; reimprime solo si quieres que el texto impreso coincida.
          </p>
        )}
        <CampoPunto
          leyenda="Dónde está el cartel"
          punto={f.posicion}
          vacio="Sin posición: la app la reconoce igual, pero no sale en el mapa."
          centro={centro}
          eligiendo={p.eligiendo === 'posicion'}
          usarCentro={() => centro && poner('posicion', centro)}
          elegir={() => p.elegirEnMapa(p.eligiendo === 'posicion' ? null : 'posicion')}
          quitar={() => poner('posicion', null)}
        />
        {pideDestino && (
          <CampoPunto
            leyenda="Adónde lleva (destino)"
            punto={f.destino}
            vacio="Sin destino. En un desvío, una entrada o una ruta accesible, la app puede calcular la ruta hasta él."
            centro={centro}
            eligiendo={p.eligiendo === 'destino'}
            usarCentro={() => centro && poner('destino', centro)}
            elegir={() => p.elegirEnMapa(p.eligiendo === 'destino' ? null : 'destino')}
            quitar={() => poner('destino', null)}
          />
        )}
        {!b && (
          <label className="casilla">
            <input type="checkbox" checked={f.activa} onChange={(e) => poner('activa', e.target.checked)} />
            Activa (si no, la app dirá que no está en uso hasta que la actives)
          </label>
        )}
        {error && (
          <p className="alerta" role="alert">
            {error}
          </p>
        )}
        <p className="nota" role="status" aria-live="polite">
          {estado}
        </p>
        <div className="acciones-fijas">
          <button className="boton principal ancho centrado" aria-disabled={Boolean(ocupado)}>
            {ocupado ?? (b ? (hayCambios ? 'Guardar cambios' : 'Guardar cambios (no hay ninguno)') : 'Crear baliza')}
          </button>
        </div>
      </form>
    </div>
  )
}

function CampoPunto(p: { leyenda: string; punto: LonLat | null; vacio: string; centro: LonLat | null; eligiendo: boolean; usarCentro: () => void; elegir: () => void; quitar: () => void }) {
  const refElegir = useRef<HTMLButtonElement>(null)
  return (
    <fieldset className="punto-baliza">
      <legend>{p.leyenda}</legend>
      <p>{p.punto ? `Marcado en ${p.punto[1].toFixed(5)}, ${p.punto[0].toFixed(5)}.` : p.vacio}</p>
      {p.eligiendo && <p className="duda">Toca en el mapa el punto. Para cancelar, pulsa Escape o vuelve a pulsar «Elegir en el mapa».</p>}
      <div className="fila">
        <button type="button" className="boton" onClick={p.usarCentro} disabled={!p.centro}>
          Usar el centro de la obra
        </button>
        <button type="button" ref={refElegir} className={`boton${p.eligiendo ? ' principal' : ''}`} aria-pressed={p.eligiendo} onClick={p.elegir}>
          Elegir en el mapa
        </button>
        {p.punto && (
          <button
            type="button"
            className="boton"
            onClick={() => {
              p.quitar()
              refElegir.current?.focus()
            }}
          >
            Quitar
          </button>
        )}
      </div>
      {!p.centro && <p className="nota">Para usar el centro de la obra, elige antes una obra asociada.</p>}
    </fieldset>
  )
}

function Cartel({ b, pendiente, alError }: { b: Baliza; pendiente: boolean; alError: (t: string | null) => void }) {
  const formato = formatoPara(b.tamanoCm)
  const datos = useMemo(() => ({ numero: b.numero, titulo: b.titulo, tipo: b.tipo, tamanoCm: b.tamanoCm }), [b.numero, b.titulo, b.tipo, b.tamanoCm])
  const svg = useMemo(() => {
    try {
      return svgCartel(datos, formato)
    } catch {
      return null
    }
  }, [datos, formato])
  const [bajando, setBajando] = useState<string | null>(null)
  const png = anchoPng(formato)
  async function bajar(ext: 'svg' | 'png' | 'pdf') {
    if (bajando || !svg) return
    alError(null)
    setBajando(ext)
    try {
      const archivo =
        ext === 'svg' ? new Blob([svg], { type: 'image/svg+xml' }) : ext === 'png' ? await pngDeSvg(svg, png.px) : new Blob([new Uint8Array(pdfCartel(datos, formato))], { type: 'application/pdf' })
      await descargar(nombreArchivo(datos, ext), archivo)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') alError(`No se ha podido preparar el cartel: ${(e as Error).message}`)
    } finally {
      setBajando(null)
    }
  }
  return (
    <section className="cartel-baliza" aria-labelledby="baliza-cartel">
      <h3 id="baliza-cartel">Cartel para imprimir ({formato})</h3>
      <div className="cartel-cuerpo">
        {svg ? (
          <img
            className="cartel-previa"
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            alt={`Vista previa del cartel ${formato} de la baliza nº ${b.numero}: franja amarilla «Baliza accesible · AquaPath», el marcador, el título «${b.titulo}», «${textoTipo(b.tipo)}» y un código QR de respaldo.`}
          />
        ) : (
          <p className="alerta">Una baliza de {b.tamanoCm} cm no cabe en ningún papel de A5 a A2.</p>
        )}
        <div className="cartel-botones">
          {(['pdf', 'png', 'svg'] as const).map((ext) => (
            <button key={ext} type="button" className="boton" aria-disabled={!svg || Boolean(bajando)} onClick={() => void bajar(ext)}>
              {bajando === ext ? 'Preparando…' : `Descargar ${ext.toUpperCase()}`}
            </button>
          ))}
        </div>
      </div>
      <p className="nota" role="status" aria-live="polite">
        {bajando ? `Preparando el ${bajando.toUpperCase()}…` : ''}
      </p>
      {pendiente && <p className="duda">La vista previa y las descargas usan lo guardado. Guarda los cambios para que el cartel los recoja.</p>}
      <p className="nota">
        PDF y SVG para imprenta; PNG de {png.px} px de ancho ({png.ppp} ppp). Imprime al 100 % («tamaño real», sin «ajustar a la página») y comprueba con una regla que el cuadrado negro mide {b.tamanoCm} cm.
      </p>
      <p className="nota">
        Su QR de respaldo abre{' '}
        <a href={urlBaliza(b.numero)} target="_blank" rel="noreferrer">
          {urlBaliza(b.numero).replace(/^https:\/\//, '')}
        </a>{' '}
        en cualquier móvil, sin la app.
      </p>
    </section>
  )
}
