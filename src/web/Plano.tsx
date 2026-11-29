import type React from 'react'
// Plano esquemático del desvío, sin escala (idea de AquaPathAlex, redibujado para esta red).
// Complementa al texto: todo lo que se ve aquí está también escrito en la página (DF-19, DF-20).
import { estadoEfectivo } from '../dominio/estados'
import type { EstadoTramo, Publicacion } from '../dominio/tipos'

/** Posición de cada punto en el esquema. No son coordenadas medidas. */
const NODOS: Record<string, { x: number; y: number; etiqueta: [number, number]; ancla?: 'start' | 'middle' | 'end' }> = {
  'N-ESP': { x: 70, y: 80, etiqueta: [70, 52], ancla: 'middle' },
  'N-CHA': { x: 270, y: 80, etiqueta: [270, 52], ancla: 'middle' },
  'N-CHB': { x: 270, y: 220, etiqueta: [262, 252], ancla: 'end' },
  'N-SS': { x: 370, y: 220, etiqueta: [370, 276], ancla: 'middle' },
  'N-APA': { x: 470, y: 220, etiqueta: [470, 252], ancla: 'middle' },
  'N-POR': { x: 600, y: 220, etiqueta: [600, 276], ancla: 'middle' },
}

/** Trazo de cada tramo y punto donde se rotula su número de paso. */
const TRAMOS: Record<string, { d: string; medio: [number, number] }> = {
  'T-01': { d: 'M70 80 H270', medio: [170, 80] },
  'T-02': { d: 'M70 80 V220 H270', medio: [70, 150] },
  'T-03': { d: 'M270 80 V220', medio: [270, 150] },
  'T-04': { d: 'M270 220 H370', medio: [320, 220] },
  'T-05': { d: 'M370 220 H470', medio: [420, 220] },
  'T-06': { d: 'M470 220 H600', medio: [535, 220] },
}

type PosNodo = { x: number; y: number; etiqueta: [number, number]; ancla?: 'start' | 'middle' | 'end' }
type Geometria = { nodos: Record<string, PosNodo>; tramos: Record<string, { d: string; medio: [number, number] }>; esquema: boolean }

/**
 * Dónde se dibuja cada cosa (IT-20, DF-131): desde las coordenadas si todos los puntos las tienen; si no, el esquema
 * de Reyes Católicos si la red coincide; si no, nada (mejor sin plano que con uno falso).
 */
function geometria(pub: Publicacion): Geometria | null {
  if (pub.nodos.every((n) => n.geo)) {
    const lat0 = pub.nodos.reduce((m, n) => m + n.geo!.lat, 0) / pub.nodos.length
    const k = Math.cos((lat0 * Math.PI) / 180)
    const xy = (g: { lon: number; lat: number }) => [g.lon * k, -g.lat] as const
    const todos = [...pub.nodos.map((n) => xy(n.geo!)), ...pub.tramos.flatMap((t) => (t.geo ?? []).map(xy))]
    const [minX, maxX] = [Math.min(...todos.map((p) => p[0])), Math.max(...todos.map((p) => p[0]))]
    const [minY, maxY] = [Math.min(...todos.map((p) => p[1])), Math.max(...todos.map((p) => p[1]))]
    const escala = Math.min(560 / (maxX - minX || 1), 200 / (maxY - minY || 1))
    const a = (g: { lon: number; lat: number }): [number, number] => {
      const [x, y] = xy(g)
      return [Math.round(60 + (x - minX) * escala), Math.round(50 + (y - minY) * escala)]
    }
    const nodos = Object.fromEntries(
      pub.nodos.map((n) => {
        const [x, y] = a(n.geo!)
        return [n.id, { x, y, etiqueta: [x, y < 150 ? y - 18 : y + 28] as [number, number], ancla: 'middle' as const }]
      }),
    )
    const tramos = Object.fromEntries(
      pub.tramos.map((t) => {
        const linea = (t.geo?.length ? t.geo.map(a) : t.nodos.map((id) => [nodos[id].x, nodos[id].y])) as [number, number][]
        const medio = linea[Math.floor((linea.length - 1) / 2)]
        const siguiente = linea[Math.floor((linea.length - 1) / 2) + 1] ?? medio
        return [t.id, { d: `M${linea.map((p) => p.join(' ')).join(' L')}`, medio: [Math.round((medio[0] + siguiente[0]) / 2), Math.round((medio[1] + siguiente[1]) / 2)] as [number, number] }]
      }),
    )
    return { nodos, tramos, esquema: false }
  }
  if (pub.tramos.every((t) => TRAMOS[t.id]) && pub.nodos.every((n) => NODOS[n.id])) return { nodos: NODOS, tramos: TRAMOS, esquema: true }
  return null
}

type Clase = 'disponible' | 'dudoso' | 'cerrado'

const clase = (e: EstadoTramo): Clase => (e === 'validado' ? 'disponible' : e === 'cerrado' ? 'cerrado' : 'dudoso')

const LEYENDA: Record<Clase | 'ruta', string> = {
  ruta: 'Tu recorrido, con el número de cada paso',
  disponible: 'Paso validado',
  dudoso: 'Paso sin comprobar, pendiente o con la revisión caducada',
  cerrado: 'Paso cortado',
}

export function Plano(props: {
  pub: Publicacion
  ahora: Date
  /** Tramos del recorrido propuesto, en orden. */
  recorrido?: string[]
  origen?: string
  destino?: string
  /** Si se da, cada punto distinto del origen se puede elegir como destino (C2-27). */
  alElegir?: (nodo: string) => void
}) {
  const { pub, ahora, recorrido = [], origen, destino, alElegir } = props
  const G = geometria(pub)
  if (!G) return null
  const { tramos, nodos } = pub

  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
  const estados = new Map(tramos.map((t) => [t.id, clase(estadoEfectivo(t, ahora))]))
  const cortados = tramos.filter((t) => estados.get(t.id) === 'cerrado').map((t) => t.nombre)
  const dudosos = tramos.filter((t) => estados.get(t.id) === 'dudoso').map((t) => t.nombre)
  const resumen = [
    G.esquema ? 'Plano esquemático, sin escala.' : 'Plano esquemático dibujado desde las coordenadas de la obra.',
    origen && `Estás en ${nombre(origen)}.`,
    destino && `Vas a ${nombre(destino)}.`,
    recorrido.length > 0 && `Tu recorrido tiene ${recorrido.length} pasos.`,
    cortados.length > 0 && `Cortados: ${cortados.join('; ')}.`,
    dudosos.length > 0 && `Sin comprobar: ${dudosos.join('; ')}.`,
    'La misma información está escrita en esta página.',
  ]
    .filter(Boolean)
    .join(' ')
  const usadas = new Set<Clase | 'ruta'>([...estados.values(), ...(recorrido.length ? ['ruta' as const] : [])])

  return (
    <figure className="plano">
      <svg viewBox="0 0 680 300" role={alElegir ? 'group' : 'img'} aria-label={resumen}>
        {/* Con puntos que se pueden elegir es un grupo: dentro de role="img" los botones no se anunciarían (C2-27). */}
        <defs>
          <pattern id="plano-obra" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(45)">
            <rect width="12" height="12" fill="#ffd400" />
            <rect width="5" height="12" fill="#1a1a1a" />
          </pattern>
        </defs>
        <rect className="plano-fondo" width="680" height="300" />
        {G.esquema && (
        <>
        {/* Calzada de Reyes Católicos y calles que la cruzan */}
        <rect className="plano-calle" x="0" y="112" width="680" height="76" />
        {[70, 270, 470, 600].map((x) => (
          <rect key={x} className="plano-calle" x={x - 22} y="0" width="44" height="300" />
        ))}
        <text className="plano-calle-nombre" x="370" y="155" textAnchor="middle">
          CALLE REYES CATÓLICOS
        </text>
        {/* Zonas de obra: saneamiento en la acera A, abastecimiento junto a Portugal */}
        <rect x="100" y="88" width="140" height="18" rx="3" fill="url(#plano-obra)" />
        <rect x="490" y="194" width="90" height="18" rx="3" fill="url(#plano-obra)" />
        <text className="plano-texto" x="170" y="125" textAnchor="middle">obra</text>
        <text className="plano-texto" x="535" y="186" textAnchor="middle">obra</text>
        </>
        )}

        {tramos.map((t) => (
          <path key={t.id} className={`plano-tramo ${estados.get(t.id)}`} d={G.tramos[t.id].d} data-tramo={t.id} />
        ))}
        {recorrido.map((id) => G.tramos[id] && <path key={id} className="plano-ruta" d={G.tramos[id].d} />)}
        {tramos
          .filter((t) => estados.get(t.id) === 'cerrado')
          .map((t) => {
            const [x, y] = G.tramos[t.id].medio
            return <path key={t.id} className="plano-aspa" d={`M${x - 9} ${y - 9}l18 18m0 -18l-18 18`} />
          })}
        {recorrido.map((id, i) => {
          if (!G.tramos[id]) return null
          const [x, y] = G.tramos[id].medio
          return (
            <g key={id} className="plano-paso">
              <circle cx={x} cy={y} r="12" />
              <text x={x} y={y + 5} textAnchor="middle">
                {i + 1}
              </text>
            </g>
          )
        })}

        {nodos.map((n) => {
          const p = G.nodos[n.id]
          const marcado = n.id === origen || n.id === destino
          const elegible = Boolean(alElegir) && n.id !== origen
          const elegir = () => alElegir?.(n.id)
          return (
            <g
              key={n.id}
              {...(elegible && {
                className: 'plano-elegible',
                role: 'button',
                tabIndex: 0,
                'aria-label': `Ir a ${n.nombre}${n.id === destino ? ' (destino elegido)' : ''}`,
                'aria-pressed': n.id === destino,
                onClick: elegir,
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    elegir()
                  }
                },
              })}
            >
              {/* Zona de 44 px para pulsar con el dedo (C2-22). */}
              {elegible && <circle className="plano-diana" cx={G.nodos[n.id].x} cy={G.nodos[n.id].y} r="22" />}
              <circle className={marcado ? 'plano-nodo marcado' : 'plano-nodo'} cx={p.x} cy={p.y} r={marcado ? 10 : 7} />
              <text className="plano-texto" x={p.etiqueta[0]} y={p.etiqueta[1]} textAnchor={p.ancla}>
                {n.id === origen ? 'Estás aquí: ' : ''}
                {n.nombre.replace(/^Esquina con /, '').replace(/^Edificio de la /, '')}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption>
        <ul className="plano-leyenda">
          {(['ruta', 'disponible', 'dudoso', 'cerrado'] as const)
            .filter((c) => usadas.has(c))
            .map((c) => (
              <li key={c}>
                <svg viewBox="0 0 40 12" aria-hidden="true" focusable="false">
                  <path className={c === 'ruta' ? 'plano-ruta' : `plano-tramo ${c}`} d="M2 6H38" />
                  {c === 'cerrado' && <path className="plano-aspa" d="M14 0l12 12m0 -12l-12 12" />}
                </svg>
                {LEYENDA[c]}
              </li>
            ))}
        </ul>
        <small>Esquema sin escala. Sigue siempre la señalización de la calle.</small>
        {/* C2-13: cómo llevar el esquema a la calle. */}
        <details>
          <summary>Cómo leer el plano y referencias de cada punto</summary>
          {G.esquema ? (
            <p>
              La calle Reyes Católicos va de izquierda a derecha: Óscar Esplá a la izquierda y Portugal a la derecha. La
              acera A queda arriba y la acera B abajo. No es un mapa: no indica el norte ni las distancias reales.
            </p>
          ) : (
            <p>Dibujado desde las coordenadas de la obra, con el norte arriba. No muestra calles ni edificios.</p>
          )}
          <ul>
            {nodos.map((n) => (
              <li key={n.id}>
                <strong>{n.nombre}:</strong> {n.referencia}
                {n.espacioGiro ? '. Hay sitio para dar la vuelta.' : '. No hay sitio para dar la vuelta.'}
              </li>
            ))}
          </ul>
        </details>
      </figcaption>
    </figure>
  )
}
