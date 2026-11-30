// Ficha de una baliza (#/b/<número>): la abre el QR de respaldo impreso en el cartel (en cualquier móvil, sin la app)
// y el escáner al tocar una baliza. Dice lo que ha escrito el personal y de dónde sale cada dato: nada se da por seguro.
import { useEffect, useRef, useState } from 'react'
import { IconoAltavoz, IconoLogo, IconoRuta } from '../comun/iconos'
import { alCambiarBalizas, cargarBalizas, NUMERO_MAXIMO, porNumero, textoTipo, type Baliza, type ListaBalizas } from '../lib/balizas/datos'
import { haceCuanto } from '../lib/balizas/guia'
import { callar, decir, esNativo } from '../lib/dispositivo'
import { useDatos, useGps, type Gps } from '../lib/ganchos'
import { deLaObra, distanciaM, NOMBRE_CATEGORIA, textoEstado, textoGravedad, vigente } from '../lib/obstaculos'
import type { Obra, Obstaculo, Perfil } from '../lib/tipos'
import '../estilos/balizas.css'

/**
 * Cualquiera puede imprimir un cartel con el mismo número. Si la baliza tiene posición registrada y el GPS es fiable
 * (±50 m o mejor, reciente) y dice que estamos a más de 200 m, se avisa. Sin GPS fiable no se dice nada.
 */
export function avisoOtroLugar(b: Baliza | null, gps: Gps): string | null {
  const p = gps.posicion
  if (!b?.posicion || !p || !(p.precisionM <= 50) || Date.now() - p.hora > 120_000) return null
  const d = distanciaM(p.punto, b.posicion)
  if (!(d > 200)) return null
  const n = d < 1000 ? Math.round(d / 10) * 10 : Math.round(d / 100) * 100
  return `Ojo: esta baliza está registrada en otro lugar, a unos ${n.toLocaleString('es-ES')} metros de aquí. Su información puede no corresponder a este sitio.`
}

/** ¿Hay alguna lista (descargada o guardada)? Sin ella no se puede saber qué dice ninguna baliza. */
export const hayLista = (l: ListaBalizas | null) => Boolean(l && (!l.desdeCopia || l.hora > 0))

const fecha = (x?: string | null) => {
  if (!x) return null
  const d = new Date(x)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}
export function fechasObra(o: Pick<Obra, 'inicio' | 'fin'>): string | null {
  const a = fecha(o.inicio)
  const b = fecha(o.fin)
  if (a && b) return `del ${a} al ${b}`
  if (a) return `desde el ${a}`
  if (b) return `hasta el ${b}`
  return null
}

const unicos = (xs: Obstaculo[]) => [...new Map(xs.map((x) => [x.id, x])).values()]

export function FichaBaliza(p: {
  numero: number
  perfil: Perfil
  /** Lista ya cargada (el escáner la pasa); si no, se descarga aquí. */
  lista?: ListaBalizas | null
  gps?: Gps
  /** Dentro del escáner: se muestra como diálogo y vuelve al escáner. */
  cerrar?: () => void
}) {
  const { numero } = p
  const valido = Number.isInteger(numero) && numero >= 0 && numero <= NUMERO_MAXIMO
  const [listaPropia, setListaPropia] = useState<ListaBalizas | null>(null)
  const recargar = () => void cargarBalizas().then(setListaPropia)
  // Sola (desde el QR): descarga la lista y la vuelve a pedir si el personal cambia algo. Dentro del escáner la da él.
  useEffect(() => {
    if (p.lista !== undefined) return
    recargar()
    try {
      return alCambiarBalizas(recargar)
    } catch {
      return undefined // sin tiempo real: la ficha muestra lo descargado al abrirla
    }
  }, [p.lista === undefined])
  const lista = p.lista !== undefined ? p.lista : listaPropia

  // GPS solo para comprobar que la baliza es de este sitio. En la web no se pide permiso al abrir la ficha desde un
  // QR: se usa solo si la persona ya lo había dado (en la app, la pantalla principal ya lo pide).
  const [permisoGps, setPermisoGps] = useState(esNativo())
  useEffect(() => {
    if (p.gps || esNativo() || !navigator.permissions?.query) return
    let vivo = true
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((s) => vivo && setPermisoGps(s.state === 'granted'))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [p.gps])
  const gpsPropio = useGps(!p.gps && permisoGps)
  const gps = p.gps ?? gpsPropio

  const datos = useDatos()
  const b = lista ? porNumero(lista.balizas, numero) : null
  const obra = b?.obraId ? (datos.obras.find((o) => o.id === b.obraId) ?? null) : null
  const senalado = b?.obstaculoId ? (datos.obstaculos.find((o) => o.id === b.obstaculoId) ?? null) : null
  const obstaculos = unicos([...(senalado ? [senalado] : []), ...(obra ? deLaObra(obra, datos.obstaculos) : [])]).filter(vigente)
  const ojo = avisoOtroLugar(b, gps)

  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titulo.current?.focus()
  }, [numero])
  useEffect(() => () => void callar(), [])

  function texto(): string {
    if (!valido) return `No existe la baliza ${numero}.`
    if (!lista) return 'Cargando la información de la baliza.'
    if (!b)
      return hayLista(lista)
        ? `Baliza número ${numero}. No tiene información registrada.`
        : `Baliza número ${numero}. No puedo saber qué dice: no hay conexión y el móvil no tiene una copia guardada.`
    const partes = [`${textoTipo(b.tipo)}. ${b.titulo}.`]
    // Desactivada: su mensaje ya no vale y no se lee (como hace el escáner).
    if (!b.activa) partes.push('El personal ha desactivado esta baliza: su información ya no es válida.')
    else {
      if (b.mensaje) partes.push(b.mensaje)
      if (b.indicaciones) partes.push(b.indicaciones)
    }
    if (lista.desdeCopia) partes.push(`Información guardada en el móvil ${haceCuanto(Date.now() - lista.hora)}: puede haber cambiado.`)
    if (ojo) partes.push(ojo)
    if (obra) {
      const f = fechasObra(obra)
      partes.push(`Obra: ${obra.nombre}${f ? `, ${f}` : ''}.`)
    }
    for (const o of obstaculos)
      partes.push(`${NOMBRE_CATEGORIA[o.categoria]}: ${textoGravedad(o).toLowerCase()}. ${o.estado === 'confirmado' ? 'Confirmado por el personal.' : 'Sin confirmar: nadie del personal lo ha comprobado todavía.'}`)
    return partes.join(' ')
  }

  function rutaAlternativa() {
    void callar()
    // Una baliza desactivada ya no vale como guía: se lleva a la búsqueda.
    if (b?.destino && b.activa) location.hash = `/?ir=${b.destino[0]},${b.destino[1]}&nombre=${encodeURIComponent(b.titulo)}`
    else location.hash = '/?buscar=1'
  }

  const contenido = (
    <div className="pantalla-interior ficha-baliza">
      <div className="marca">
        <IconoLogo /> AquaPath · Baliza {valido ? numero : ''}
      </div>
      {!valido ? (
        <>
          <h1 ref={titulo} tabIndex={-1} id="titulo-ficha">No existe la baliza {numero}</h1>
          <p>Las balizas AquaPath van del 0 al {NUMERO_MAXIMO}. Comprueba el número impreso en el cartel.</p>
        </>
      ) : !lista ? (
        <>
          <h1 ref={titulo} tabIndex={-1} id="titulo-ficha">Baliza {numero}</h1>
          <p className="nota" role="status">Cargando qué dice esta baliza…</p>
        </>
      ) : !b ? (
        <>
          <h1 ref={titulo} tabIndex={-1} id="titulo-ficha">Baliza {numero}</h1>
          {hayLista(lista) ? (
            <p className="duda">Esta baliza no tiene información registrada. Puede ser un cartel de prueba o que el personal aún no la haya dado de alta.</p>
          ) : (
            <p className="alerta">No puedo saber qué dice: {lista.error ?? 'no hay conexión'} y el móvil no tiene una copia guardada.</p>
          )}
          {lista.desdeCopia && (
            <button className="boton ancho centrado" onClick={recargar} hidden={p.lista !== undefined}>
              Volver a intentarlo
            </button>
          )}
        </>
      ) : (
        <>
          <p className="ficha-tipo">
            <span className={`etiqueta tipo-${b.tipo}`}>{textoTipo(b.tipo)}</span> <span className="nota">Baliza número {numero}</span>
          </p>
          <h1 ref={titulo} tabIndex={-1} id="titulo-ficha">{b.titulo}</h1>
          {!b.activa && <p className="alerta">El personal ha desactivado esta baliza: su información ya no es válida.</p>}
          {lista.desdeCopia && (
            <p className="duda">
              {lista.error ?? 'Sin conexión.'} Información guardada en el móvil {haceCuanto(Date.now() - lista.hora)}: puede haber cambiado.
            </p>
          )}
          {ojo && <p className="alerta" role="alert">{ojo}</p>}
          {b.activa && b.mensaje && <p className="ficha-mensaje">{b.mensaje}</p>}
          {b.activa && b.indicaciones && (
            <section aria-labelledby="ficha-indicaciones" className="ficha-seccion">
              <h2 id="ficha-indicaciones">Cómo seguir</h2>
              <p>{b.indicaciones}</p>
            </section>
          )}
          <p className="nota">Lo escribe el personal de la obra. Es orientación de apoyo: no sustituye al bastón ni al perro guía, y la situación puede cambiar.</p>
          {b.obraId && (
            <section aria-labelledby="ficha-obra" className="ficha-seccion tarjeta">
              <h2 id="ficha-obra">Obra asociada</h2>
              {obra ? (
                <>
                  <h3>{obra.nombre}</h3>
                  {fechasObra(obra) && <p>Fechas: {fechasObra(obra)}.</p>}
                  {obra.descripcion && <p>{obra.descripcion}</p>}
                  {obra.entidad && <p className="nota">Responsable: {obra.entidad}</p>}
                </>
              ) : datos.cargando ? (
                <p className="nota" role="status">Cargando la obra…</p>
              ) : (
                <p className="duda">{datos.error ? `No se ha podido cargar la obra: ${datos.error}` : 'La obra ya no figura entre las obras activas.'}</p>
              )}
            </section>
          )}
          {(obra || senalado) && (
            <section aria-labelledby="ficha-obstaculos" className="ficha-seccion">
              <h2 id="ficha-obstaculos">Obstáculos {obra ? 'de esta obra' : 'señalados'}</h2>
              {!obstaculos.length ? (
                <p className="nota">No hay obstáculos registrados ahora mismo. Eso no garantiza que no los haya.</p>
              ) : (
                <ul className="lista">
                  {obstaculos.map((o) => (
                    <li key={o.id} className="tarjeta">
                      <strong>{NOMBRE_CATEGORIA[o.categoria]}</strong>
                      {o.id === b.obstaculoId && <span className="nota"> · el que señala esta baliza</span>}
                      <p className="fila" style={{ margin: '0.35rem 0' }}>
                        <span className={`etiqueta ${o.gravedad}`}>{textoGravedad(o)}</span>
                        <span className={`etiqueta ${o.estado === 'confirmado' ? 'confirmado' : 'detectado'}`}>{o.estado === 'confirmado' ? 'Confirmado' : 'Sin confirmar'}</span>
                      </p>
                      {o.descripcion && <p>{o.descripcion}</p>}
                      <p className="nota">{textoEstado(o)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
      <div className="columna ficha-botones">
        {valido && (
          <button className="boton ancho" onClick={() => void decir(texto())}>
            <IconoAltavoz /> Escuchar
          </button>
        )}
        {valido && (
          <button className="boton principal ancho" onClick={rutaAlternativa}>
            <IconoRuta />
            <span>
              Ruta alternativa
              <span className="sub">{b?.destino && b.activa ? `Calcula una ruta hasta «${b.titulo}» que esquiva las obras registradas` : 'Busca adónde quieres ir: la ruta esquiva las obras registradas'}</span>
            </span>
          </button>
        )}
        {p.cerrar ? (
          <button className="boton ancho centrado" onClick={p.cerrar}>
            Volver al escáner
          </button>
        ) : (
          <>
            <a className="boton ancho centrado" href="#/balizas">
              Buscar balizas con la cámara
            </a>
            <a className="boton ancho centrado" href="#/">
              Ir a AquaPath
            </a>
          </>
        )}
      </div>
    </div>
  )

  return p.cerrar ? (
    <div className="balizas-ficha" role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" onKeyDown={(e) => e.key === 'Escape' && p.cerrar?.()}>
      {contenido}
    </div>
  ) : (
    <main className="pantalla">{contenido}</main>
  )
}
