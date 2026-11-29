import { useEffect, useState, type ReactNode } from 'react'
import { Cabecera } from './Cabecera'
import { Portada } from './Portada'
import { AvisoSonoro } from './paginas/AvisoSonoro'
import { Carteles } from './paginas/Carteles'
import { Gestion } from './paginas/Gestion'
import { Obras } from './paginas/Obras'
import { Punto } from './paginas/Punto'
import { Sensor } from './paginas/Sensor'
import { enlace, esAutonomo, rutaActual } from './navegar'

function tituloDe(seccion?: string, dato?: string): string {
  if (!seccion) return 'Obras en tu zona'
  if (seccion === 'c' && dato) return `Punto ${dato}`
  if (seccion === 'aviso' && dato) return `Aviso sonoro de ${dato}`
  if (seccion === 'gestion' && dato === 'baliza') return 'Sensor de valla'
  if (seccion === 'gestion' && dato === 'carteles') return 'Carteles y códigos'
  if (seccion === 'gestion') return 'Gestión de la obra'
  return 'Página no encontrada'
}

export function App() {
  const [ruta, setRuta] = useState(rutaActual)
  useEffect(() => {
    const cambio = () => setRuta(rutaActual())
    addEventListener('popstate', cambio)
    addEventListener('hashchange', cambio)
    return () => {
      removeEventListener('popstate', cambio)
      removeEventListener('hashchange', cambio)
    }
  }, [])

  const [, seccion, dato, extra] = ruta.split('/')

  // Título de la pestaña según la página (C-27). El contraste lo aplica la cabecera en todas (C-32, C2-02).
  useEffect(() => {
    document.title = `${tituloDe(seccion, dato)} · AquaPath`
  }, [seccion, dato])
  let pagina: ReactNode
  if (!seccion) pagina = <Obras />
  else if (seccion === 'c' && dato) pagina = <Punto key={dato} codigo={dato} />
  else if (seccion === 'aviso' && dato) pagina = <AvisoSonoro key={`${dato}/${extra ?? ''}`} tramo={dato} extremo={extra} />
  else if (seccion === 'gestion' && dato === 'baliza') pagina = <Sensor />
  else if (seccion === 'gestion' && dato === 'carteles') pagina = <Carteles />
  else if (seccion === 'gestion') pagina = <Gestion />
  else
    pagina = (
      <main>
        <Portada antetitulo="AquaPath" titulo="Página no encontrada" />
        <p>
          <a href={enlace('/')}>Ver las obras</a>
        </p>
      </main>
    )

  return (
    <>
      {/* C2-01: primer elemento. Mueve el foco sin tocar la dirección: en modo autónomo la almohadilla es la ruta. */}
      <a
        className="saltar"
        href="#contenido"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('contenido')?.focus()
        }}
      >
        Saltar al contenido principal
      </a>
      {/* El rótulo de demostración va en la portada de cada página; aquí solo el aviso del modo local. */}
      {esAutonomo() && (
        <p className="demo">Modo local: los cambios solo se guardan en este navegador. No sirve para circular.</p>
      )}
      <Cabecera ruta={ruta} />
      <div id="contenido" tabIndex={-1} className="contenido">
        {pagina}
      </div>
    </>
  )
}
