import { useContraste } from './contraste'
import { enlace } from './navegar'

const SECCIONES = [
  { ruta: '/', texto: 'Peatón', es: (r: string) => r === '/' || r.startsWith('/c/') || r.startsWith('/aviso/') },
  { ruta: '/gestion', texto: 'Equipo de obra', es: (r: string) => r === '/gestion' || r.startsWith('/gestion/baliza') },
  { ruta: '/gestion/carteles', texto: 'Paneles', es: (r: string) => r.startsWith('/gestion/carteles') },
]

/**
 * Cabecera común con la navegación de AquaPathAlex (fusión IT-11). La ola es un adorno propio:
 * no reproduce el logotipo de Aguas de Alicante, que no se puede usar sin permiso.
 */
export function Cabecera({ ruta }: { ruta: string }) {
  const [contraste, setContraste] = useContraste()
  return (
    <header className="cabecera">
      <div className="cabecera-fila">
        <a className="marca" href={enlace('/')}>
          <strong>AquaPath</strong>
          <span>Itinerarios peatonales en obras de agua</span>
        </a>
        <nav aria-label="Vista">
          {SECCIONES.map((s) => (
            <a key={s.ruta} href={enlace(s.ruta)} aria-current={s.es(ruta) ? 'page' : undefined}>
              {s.texto}
            </a>
          ))}
        </nav>
        {/* Un solo control de contraste, en todas las páginas (C2-02). */}
        <button type="button" className="boton-contraste" aria-pressed={contraste} onClick={() => setContraste(!contraste)}>
          Contraste alto
        </button>
      </div>
      <svg className="ola" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="ola-linea" d="M0 12C100 2 200 2 300 12S500 22 600 12 800 2 900 12s200 10 300 0v12H0Z" />
        <path className="ola-fondo" d="M0 17C100 7 200 7 300 17s200 10 300 0 200-10 300 0 200 10 300 0v7H0Z" />
      </svg>
    </header>
  )
}
