import { useState } from 'react'
import { estadoEfectivo } from '../../dominio/estados'
import type { TramoPublico } from '../../dominio/tipos'
import { hora, memoria, usePublicacion } from '../api'
import { describirAviso } from '../avisos'
import { Plano } from '../Plano'
import { REGLA_FACIL } from '../facil'
import { Portada } from '../Portada'
import { VideoLSE } from '../VideoLSE'
import { Telefono } from '../Telefono'
import { enlace } from '../navegar'

function Revision({ de }: { de: TramoPublico }) {
  return <small className="revision">Última revisión: {hora(de.revisadoEn)}</small>
}

/** Aviso previo: saber antes de salir qué obra hay y qué cambia. */
export function Obras() {
  const { publicacion: pub, ahora, sinConexion, comprobando, restablecidaEn } = usePublicacion()
  // C2-21: lectura fácil también aquí; es la misma preferencia que en cada punto.
  const [facil, setFacil] = useState(() => Boolean(memoria.leer<{ lecturaFacil?: boolean }>('aquapath.preferencias', {})?.lecturaFacil))
  const cambiarFacil = (valor: boolean) => {
    setFacil(valor)
    memoria.guardar('aquapath.preferencias', { ...memoria.leer<object>('aquapath.preferencias', {}), lecturaFacil: valor })
  }
  if (!pub) return <main>{sinConexion ? <p role="alert">Sin conexión.</p> : <p>Cargando…</p>}</main>

  // El estado se calcula con la hora de ahora: una copia antigua puede haber caducado.
  const estadoDe = (t: TramoPublico) => estadoEfectivo(t, ahora)
  const sinConfirmar = sinConexion || comprobando
  const cortados = pub.tramos.filter((t) => estadoDe(t) === 'cerrado')
  const dudosos = pub.tramos.filter((t) => !['cerrado', 'validado'].includes(estadoDe(t)))
  const estrechos = pub.tramos.filter((t) => estadoDe(t) === 'validado' && t.excepciones.length)
  const sinRevisar = [...new Set(pub.avisosSinRevisar.map((a) => describirAviso(pub, a)))]
  const todoRevisado =
    !sinConfirmar && !cortados.length && !dudosos.length && !estrechos.length && !sinRevisar.length
  const masAntigua = pub.tramos.map((t) => t.revisadoEn ?? '').sort()[0]
  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
  // Las dos caras de un mismo punto, juntas.
  const orden = (id: string) => pub.nodos.findIndex((n) => n.id === id)
  const caras = [...pub.codigos].sort((a, b) => orden(a.nodo) - orden(b.nodo))

  return (
    <main>
      <Portada antetitulo="Alicante · Obra de saneamiento" titulo="Obras en tu zona" subtitulo={pub.obra.descripcion} />
      {sinConexion && <p className="alerta" role="alert">Sin conexión: esta información puede no estar al día.</p>}
      {comprobando && <p role="status">Comprobando si los datos siguen vigentes…</p>}
      {pub.obra.modo === 'aviso' && !pub.obra.cambioDeFaseDesde && (
        <p className="alerta" role="alert">
          <strong>Hay una obra. Los pasos no están comprobados.</strong> Sigue la señalización de la calle o llama al{' '}
          <Telefono numero={pub.obra.telefono} />.
        </p>
      )}
      {pub.obra.cambioDeFaseDesde && (
        <p className="alerta" role="alert">
          <strong>Obra cambiando de fase</strong> desde el {hora(pub.obra.cambioDeFaseDesde)}. Ningún paso está comprobado:
          sigue la señalización de la calle o llama al <Telefono numero={pub.obra.telefono} />.
        </p>
      )}
      <div className="columnas">
      <article className="tarjeta">
        <h2>{pub.obra.nombre}</h2>
        <p className="grande">{pub.obra.avisoPrevio}</p>
        <VideoLSE video={pub.obra.lse?.avisoPrevio} que="este aviso" />
        <p>{pub.obra.descripcion}</p>
        <dl>
          <dt>Fechas previstas</dt>
          <dd>
            Del {hora(pub.obra.inicio)} al {hora(pub.obra.fin)}
          </dd>
          <dt>Teléfono</dt>
          <dd>
            <Telefono numero={pub.obra.telefono} />
          </dd>
        </dl>
        <label className="casilla">
          <input type="checkbox" checked={facil} aria-describedby="nota-facil-obras" onChange={(e) => cambiarFacil(e.target.checked)} />
          Lectura fácil
        </label>
        {/* C2-08: un resumen que solo se anuncia cuando cambia. */}
        <p className="solo-lector" role="status">
          {restablecidaEn && !sinConexion ? 'Conexión restablecida. ' : ''}
          {`${cortados.length} pasos cortados, ${dudosos.length} sin comprobar.`}
        </p>
        <p id="nota-facil-obras" className="nota">Lectura fácil en borrador: los textos aún no se han validado con personas.</p>
        <h3>Cómo está ahora</h3>
        <ul>
          {sinRevisar.map((texto) => (
            <li key={texto}>
              <strong>Aviso sin revisar:</strong> {texto}
            </li>
          ))}
          {cortados.map((t) => (
            <li key={t.id}>
              <strong>Cortado:</strong> {t.nombre}
              <Revision de={t} />
            </li>
          ))}
          {dudosos.map((t) => (
            <li key={t.id}>
              <strong>Sin comprobar:</strong> {t.nombre}
              <Revision de={t} />
            </li>
          ))}
          {estrechos.map((t) => (
            <li key={t.id}>
              <strong>{sinConfirmar ? 'Sin confirmar, con limitaciones:' : 'Con limitaciones:'}</strong> {t.nombre}.{' '}
              {t.excepciones.map((x) => (facil ? (REGLA_FACIL[x.regla] ?? x.texto) : x.texto)).join(' ')}
              <Revision de={t} />
            </li>
          ))}
          {todoRevisado && <li>Todos los pasos están revisados. La revisión más antigua es del {hora(masAntigua)}.</li>}
        </ul>
      </article>
      <div className="columna">
      <Plano pub={pub} ahora={ahora} />
      <section className="tarjeta">
        <h2>Elige dónde estás</h2>
        <ul className="botones">
          {caras.map((c) => (
            <li key={c.codigo}>
              <a className="boton" href={enlace(`/c/${c.codigo}`)}>
                {`${nombre(c.nodo)}, hacia ${nombre(c.hacia)}`}
              </a>
            </li>
          ))}
        </ul>
      </section>
      </div>
      </div>
    </main>
  )
}
