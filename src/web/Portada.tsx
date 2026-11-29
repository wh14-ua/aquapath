import type { ReactNode } from 'react'

/**
 * Portada de cada página (fusión IT-11, formato de AquaPathAlex con los colores de AquaPath).
 * Lleva el h1 de la página y el distintivo de demostración, que no se puede quitar (estética, regla 5).
 */
export function Portada(props: { antetitulo: string; titulo: ReactNode; subtitulo?: ReactNode; children?: ReactNode }) {
  return (
    <section className="portada">
      <div>
        <p className="antetitulo">{props.antetitulo}</p>
        <h1>{props.titulo}</h1>
        {props.subtitulo && <p className="subtitulo">{props.subtitulo}</p>}
        {props.children}
      </div>
      <p className="distintivo">Demostración · Medidas ficticias</p>
    </section>
  )
}
