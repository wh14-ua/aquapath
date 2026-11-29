// Foto con las barreras que ve la IA: cajas numeradas sobre la imagen y la misma información en texto.
import { NOMBRE_CATEGORIA, textoConfianza, textoGravedad } from '../lib/obstaculos'
import { NECESIDADES } from '../lib/perfil'
import type { AnalisisFoto, BarreraDetectada, Necesidad } from '../lib/tipos'

const quien = (ns: Necesidad[]) =>
  ns.length ? NECESIDADES.filter((n) => ns.includes(n.id)).map((n) => n.texto.toLowerCase()).join(', ') : 'todo el mundo'

export function Cajas({ url, barreras, alt }: { url: string; barreras: Pick<BarreraDetectada, 'caja' | 'gravedad' | 'categoria'>[]; alt: string }) {
  return (
    <div className="foto-analizada">
      <img src={url} alt={alt} />
      {barreras.map((b, i) =>
        b.caja ? (
          <div
            key={i}
            className={`caja-ia ${b.gravedad}`}
            aria-hidden="true"
            style={{ top: `${b.caja[0] / 10}%`, left: `${b.caja[1] / 10}%`, height: `${(b.caja[2] - b.caja[0]) / 10}%`, width: `${(b.caja[3] - b.caja[1]) / 10}%` }}
          >
            <span>{i + 1}</span>
          </div>
        ) : null,
      )}
    </div>
  )
}

export function ListaBarreras(p: { analisis: AnalisisFoto; elegidas?: Set<number>; alCambiar?: (i: number) => void }) {
  const { analisis } = p
  if (!analisis.barreras.length)
    return (
      <p className="bien" role="status">
        La IA no ve barreras en esta foto. {analisis.escena}
      </p>
    )
  return (
    <ol className="lista" aria-label="Barreras detectadas" style={{ gap: 0 }}>
      {analisis.barreras.map((b, i) => (
        <li key={i} className={`barrera ${b.gravedad}`}>
          <span className="num" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <h3 style={{ marginBottom: '0.2rem' }}>
              {NOMBRE_CATEGORIA[b.categoria]} <span className={`etiqueta ${b.gravedad}`}>{textoGravedad(b)}</span>
            </h3>
            <p>{b.descripcion}</p>
            <p className="nota">
              Afecta a: {quien(b.necesidades)}. {b.evidencia === 'inferido' ? 'Deducido, no se ve directamente.' : 'Se ve en la foto.'} Confianza de la IA: {textoConfianza(b.confianza)}.
              {b.anchuraLibreCm != null ? ` Paso libre estimado: unos ${b.anchuraLibreCm} cm (estimación visual, sin medir).` : ''}
            </p>
            {p.alCambiar && (
              <label className="casilla">
                <input type="checkbox" checked={p.elegidas?.has(i) ?? false} onChange={() => p.alCambiar!(i)} />
                Incluir en el aviso
              </label>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Lo que la IA no puede saber con una foto: se dice siempre. */
export function Desconocido({ analisis }: { analisis: AnalisisFoto }) {
  if (!analisis.desconocido.length) return null
  return (
    <details className="tarjeta" style={{ marginTop: '0.6rem' }}>
      <summary style={{ fontWeight: 700, cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Lo que la foto no permite saber</summary>
      <ul>
        {analisis.desconocido.map((d, i) => (
          <li key={i}>{d}</li>
        ))}
      </ul>
    </details>
  )
}
