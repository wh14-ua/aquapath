// Aviso sonoro de un cierre, simulado con un segundo móvil.
import { useEffect, useState } from 'react'
import { MENSAJE_CORTADO } from '../../dominio/publicacion'
import { hablar, pedir } from '../api'
import { esAutonomo } from '../navegar'
import { Portada } from '../Portada'
import { VideoLSE } from '../VideoLSE'
import type { VideoLSE as VideoLSEDatos } from '../../dominio/tipos'

interface Respuesta {
  nombre: string
  cortado: boolean
  mensaje: string
  /** Nombre del punto donde está el aparato, si se indicó (DF-75). */
  extremo?: string
  /** Vídeo en LSE del paso cortado, si la obra lo tiene (IT-23). */
  lse?: VideoLSEDatos
}

/** Vibración corta, si el aparato la tiene (C2-20). */
function vibrar() {
  try {
    navigator.vibrate?.([200, 100, 200])
  } catch {
    // sin vibración
  }
}

export function AvisoSonoro({ tramo, extremo }: { tramo: string; extremo?: string }) {
  const [datos, setDatos] = useState<Respuesta | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [sinVoz, setSinVoz] = useState(false)

  useEffect(() => {
    const cargar = () =>
      pedir<Respuesta>(`/api/aviso/${encodeURIComponent(tramo)}${extremo ? `/${encodeURIComponent(extremo)}` : ''}`)
        .then((r) => {
          setDatos(r)
          setSinConexion(false)
        })
        .catch(() => setSinConexion(true))
    void cargar()
    const cada = setInterval(cargar, 3000)
    return () => clearInterval(cada)
  }, [tramo, extremo])

  // Sin conexión no se sabe si sigue cerrado: se mantiene el mensaje de paso cortado.
  const mensaje = sinConexion || !datos ? MENSAJE_CORTADO : datos.mensaje
  const activo = sinConexion || !datos || datos.cortado

  // C2-20: al llegar cortado, el móvil vibra una vez (si puede), para quien no oye ni mira la pantalla.
  const cortado = Boolean(datos?.cortado)
  useEffect(() => {
    if (cortado) vibrar()
  }, [cortado])

  /**
   * El mensaje grabado (kit/aviso-cierre.wav) suena si es exactamente el que se dice; si indica un recorrido,
   * o el audio no se puede reproducir, se usa la voz del navegador (C-29, DF-87).
   */
  function sonar() {
    vibrar()
    if (!esAutonomo() && mensaje === MENSAJE_CORTADO && typeof Audio !== 'undefined') {
      const reproduccion = (() => {
        try {
          return new Audio('/audio/aviso-cierre.wav').play()
        } catch {
          return undefined
        }
      })()
      if (reproduccion && typeof reproduccion.then === 'function') {
        reproduccion.then(() => setSinVoz(false)).catch(() => setSinVoz(!hablar(mensaje)))
        return
      }
    }
    setSinVoz(!hablar(mensaje))
  }

  return (
    <main className="sonoro">
      <Portada antetitulo="Aviso sonoro" titulo="Aviso sonoro de cierre (simulado)" subtitulo={`${datos?.nombre ?? tramo}${datos?.extremo ? ` · Colocado en ${datos.extremo}` : ''}`} />
      {activo ? (
        <>
          {/* C2-20: aviso visible sin oír, fijo (la propuesta pide «sin destellos»). */}
          <p className="indicador-cierre" role="img" aria-label="Paso cortado">
            <span aria-hidden="true">⚠</span> PASO CORTADO
          </p>
          <VideoLSE video={datos?.lse} que="el paso cortado" />
          <button type="button" className="enorme" onClick={sonar}>
            Pulsa para escuchar
          </button>
          <p className="grande" role="status">
            {mensaje}
          </p>
        </>
      ) : (
        <p className="grande" role="status">
          Aviso inactivo: este paso no está cerrado.
        </p>
      )}
      {sinConexion && <p>Sin conexión: se mantiene el mensaje de paso cortado.</p>}
      {sinVoz && <p className="alerta">Este navegador no tiene voz.</p>}
    </main>
  )
}
