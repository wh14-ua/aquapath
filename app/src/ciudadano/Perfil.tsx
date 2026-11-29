// Configuración única: qué necesitas para moverte y cómo prefieres los avisos. Se puede cambiar cuando quieras.
import { useEffect, useRef, useState } from 'react'
import { IconoLogo } from '../comun/iconos'
import { decir } from '../lib/dispositivo'
import { conNecesidades, NECESIDADES } from '../lib/perfil'
import type { Necesidad, Perfil as TPerfil } from '../lib/tipos'

export function Perfil(p: { perfil: TPerfil; guardar: (x: TPerfil) => void; cerrar?: () => void }) {
  const [borrador, setBorrador] = useState<TPerfil>(p.perfil)
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => titulo.current?.focus(), [])

  const alternar = (n: Necesidad) => {
    const ns = borrador.necesidades.includes(n) ? borrador.necesidades.filter((x) => x !== n) : [...borrador.necesidades, n]
    setBorrador(conNecesidades(borrador, ns))
  }
  const opcion = (clave: 'voz' | 'vibracion' | 'textoGrande' | 'contrasteAlto' | 'reducirMovimiento' | 'evitarSinConfirmar', texto: string, sub?: string) => (
    <label className="interruptor">
      <span>
        <strong>{texto}</strong>
        {sub && <span className="nota" style={{ display: 'block' }}>{sub}</span>}
      </span>
      <input type="checkbox" checked={borrador[clave]} onChange={(e) => setBorrador({ ...borrador, [clave]: e.target.checked })} />
    </label>
  )

  return (
    <div className="pantalla" role="dialog" aria-modal="true" aria-labelledby="titulo-perfil">
      <div className="pantalla-interior">
        <div className="marca">
          <IconoLogo /> AquaPath
        </div>
        <h1 id="titulo-perfil" ref={titulo} tabIndex={-1}>
          ¿Qué necesitas para moverte?
        </h1>
        <p>Elige todo lo que te sirva. Con esto calculamos tus rutas y te avisamos de lo que te afecta. Se guarda solo en este móvil.</p>
        <div className="necesidades" role="group" aria-label="Necesidades">
          {NECESIDADES.map((n) => (
            <button key={n.id} type="button" className="necesidad" aria-pressed={borrador.necesidades.includes(n.id)} onClick={() => alternar(n.id)}>
              <strong>{n.texto}</strong>
              <span className="sub">{n.detalle}</span>
              <span className="marca-sel" aria-hidden="true">
                ✓
              </span>
            </button>
          ))}
        </div>
        <h2>Cómo te avisamos</h2>
        {opcion('voz', 'Leer las instrucciones en voz alta')}
        {opcion('vibracion', 'Vibrar en los avisos importantes')}
        {opcion('textoGrande', 'Letra más grande')}
        {opcion('contrasteAlto', 'Contraste alto')}
        {opcion('reducirMovimiento', 'Menos animaciones')}
        {opcion('evitarSinConfirmar', 'Evitar también lo que nadie ha confirmado', 'Rutas más largas, pero sin pasar junto a avisos pendientes de revisar')}
        <div className="columna" style={{ marginTop: '1.2rem' }}>
          <button
            className="boton principal ancho centrado"
            onClick={() => {
              p.guardar({ ...borrador, configurado: true })
              if (borrador.voz) void decir('Preferencias guardadas.')
              p.cerrar?.()
            }}
          >
            Guardar y empezar
          </button>
          {p.cerrar && p.perfil.configurado && (
            <button className="boton ancho centrado" onClick={p.cerrar}>
              Cancelar
            </button>
          )}
        </div>
        <p className="nota enlaces-personal" style={{ marginTop: '1.4rem' }}>
          ¿Trabajas en una obra o en Aguas de Alicante? <a href="#/scan">Inspeccionar una obra</a> · <a href="#/control">Panel de gestión</a>
        </p>
      </div>
    </div>
  )
}
