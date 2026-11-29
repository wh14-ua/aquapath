import type { VideoLSE as Video } from '../dominio/tipos'

/**
 * Vídeo signado en Lengua de Signos Española, con subtítulos (IT-23, C3-10, DF-139).
 * Se sirve desde la propia web. Si la obra no lo tiene, se dice: no se inventa ningún vídeo.
 */
export function VideoLSE({ video, que }: { video?: Video; que: string }) {
  if (!video)
    return (
      <p className="lse-pendiente">
        Vídeo en lengua de signos (LSE) de {que}: pendiente de grabar con intérpretes y personas sordas.
      </p>
    )
  return (
    <details className="lse">
      <summary>Ver {que} en lengua de signos (LSE)</summary>
      <video controls preload="none" src={video.video} aria-label={`Vídeo en LSE: ${que}`}>
        {video.subtitulos && <track kind="captions" srcLang="es" label="Castellano" src={video.subtitulos} default />}
      </video>
      {video.transcripcion && <p>{video.transcripcion}</p>}
    </details>
  )
}
