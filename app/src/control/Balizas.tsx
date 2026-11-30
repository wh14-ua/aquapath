// Balizas AquaPath en el panel del personal: la lista (con su estado de carga y errores) y lo común a la ficha.
// La ficha (crear, editar, activar, cartel para imprimir) está en FichaBaliza.tsx y se carga solo al abrir una baliza:
// así el generador de carteles y el QR no pesan en la app ciudadana.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cargarBalizas, textoTipo, type Baliza, type ListaBalizas } from '../lib/balizas/datos'
import type { LonLat, Obra } from '../lib/tipos'
import '../estilos/panel-balizas.css'

export type QuePunto = 'posicion' | 'destino'

const fecha = (ms: number | string) => new Date(ms).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** La misma zona que acepta el servidor: así se avisa al tocar el mapa, no al guardar. */
export const enAlicante = ([lon, lat]: LonLat) => lon > -1.2 && lon < 0.3 && lat > 37.8 && lat < 38.95

/** Centro de la zona vallada de una obra (sin contar dos veces el punto que cierra el anillo). */
export function centroObra(o: Obra | undefined): LonLat | null {
  if (!o?.zona.length) return null
  const z = o.zona
  const cerrada = z.length > 1 && z[0][0] === z[z.length - 1][0] && z[0][1] === z[z.length - 1][1]
  const pts = cerrada ? z.slice(0, -1) : z
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length]
}

// ---------- Lista (con lo que el servidor ya ha aceptado en esta sesión) ----------

export interface EstadoBalizas {
  lista: Baliza[]
  /** Aún no ha llegado la primera respuesta: no se enseña un «0» que no es cierto. */
  cargando: boolean
  recargando: boolean
  error: string | null
  desdeCopia: boolean
  hora: number
  recargar: () => void
  /** Lo que el servidor ya ha aceptado: se ve aunque la lista nueva tarde o no llegue. */
  anotar: (b: Baliza) => void
}

export function useBalizas(): EstadoBalizas {
  const [respuesta, setRespuesta] = useState<ListaBalizas | null>(null)
  const [recargando, setRecargando] = useState(true)
  const [locales, setLocales] = useState<Record<string, { b: Baliza; en: number }>>({})
  const turno = useRef(0)
  const recargar = useCallback(() => {
    const n = ++turno.current
    const desde = Date.now()
    setRecargando(true)
    void cargarBalizas()
      .catch((e): ListaBalizas => ({ balizas: [], hora: 0, desdeCopia: true, error: (e as Error).message }))
      .then((r) => {
        if (n !== turno.current) return
        setRespuesta(r)
        setRecargando(false)
        // Una lista descargada después de un cambio ya lo trae: manda el servidor.
        if (!r.desdeCopia) setLocales((l) => Object.fromEntries(Object.entries(l).filter(([, x]) => x.en >= desde)))
      })
  }, [])
  useEffect(() => recargar(), [recargar])
  const anotar = useCallback((b: Baliza) => setLocales((l) => ({ ...l, [b.id]: { b, en: Date.now() } })), [])
  const lista = useMemo(() => {
    const delServidor = (respuesta?.balizas ?? []).filter((b) => !locales[b.id])
    return [...delServidor, ...Object.values(locales).map((x) => x.b)].sort((a, b) => a.numero - b.numero)
  }, [respuesta, locales])
  return { lista, cargando: !respuesta, recargando, error: respuesta?.error ?? null, desdeCopia: respuesta?.desdeCopia ?? false, hora: respuesta?.hora ?? 0, recargar, anotar }
}

export function ListaDeBalizas(p: { estado: EstadoBalizas; nombreObra: (id: string) => string | undefined; seleccionada: string | null; elegir: (id: string) => void; nueva: () => void }) {
  const e = p.estado
  return (
    <>
      <button className="boton principal ancho" onClick={p.nueva}>
        Nueva baliza
      </button>
      <p className="nota" style={{ marginTop: '0.6rem' }}>
        Carteles que el móvil lee de lejos, sin apuntar, y dice en voz alta. El cartel solo lleva el número: lo que dice se cambia aquí, sin reimprimir.
      </p>
      <p className="nota" role="status" aria-live="polite">
        {e.cargando ? 'Cargando las balizas…' : e.recargando ? 'Actualizando la lista de balizas…' : ''}
      </p>
      {e.error && (
        <div className="alerta" role="alert">
          <p style={{ margin: 0 }}>
            No se ha podido descargar la lista de balizas: {e.error}
            {e.desdeCopia && e.hora ? ` Se enseña la copia guardada el ${fecha(e.hora)}.` : ''}
          </p>
          <button className="boton" style={{ marginTop: '0.5rem' }} onClick={e.recargar}>
            Reintentar
          </button>
        </div>
      )}
      <ul className="lista" aria-label="Balizas">
        {e.lista.map((b) => (
          <li key={b.id}>
            <button className="lista-boton baliza-fila" aria-current={p.seleccionada === b.id ? 'true' : undefined} onClick={() => p.elegir(b.id)}>
              <strong>
                <span className="numero-baliza">Nº {b.numero}</span> {b.titulo}
              </strong>
              <span className="sub">
                {textoTipo(b.tipo)} · {b.obraId ? (p.nombreObra(b.obraId) ?? 'obra no disponible') : 'sin obra'} · {b.activa ? 'activa' : 'desactivada'}
                {b.posicion ? '' : ' · sin posición'}
              </span>
              {!b.activa && <span className="etiqueta resuelto">Desactivada: la app dice que ya no está en uso</span>}
            </button>
          </li>
        ))}
        {!e.cargando && !e.lista.length && !e.error && <li className="nota">Todavía no hay balizas. Crea la primera con «Nueva baliza».</li>}
      </ul>
    </>
  )
}

