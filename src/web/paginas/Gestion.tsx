import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { estadoEfectivo, VALIDEZ_HORAS } from '../../dominio/estados'
import { MENSAJE_CORTADO } from '../../dominio/publicacion'
import { sensoresDelTramo } from '../../dominio/sensor'
import { indicadores } from '../../dominio/indicadores'
import { comprobarTramo } from '../../dominio/reglas'
import { CATEGORIAS, NOMBRE_FIRME, NOMBRE_MODO, NOMBRE_SEMAFORO, type Estado, type Incidencia, type Sensor, type Tramo } from '../../dominio/tipos'
import { ErrorDePeticion, hora, pedir } from '../api'
import { Portada } from '../Portada'
import { Acceso } from './Acceso'
import { enlace, esAutonomo } from '../navegar'

export const NOMBRE_ESTADO = {
  pendiente: 'Pendiente de validar',
  validado: 'Validado',
  sin_verificar: 'Sin comprobar',
  caducado: 'Revisión caducada',
  cerrado: 'Cerrado',
} as const

export function describirSensor(s: Sensor): string {
  const fisico = s.fisico ? `físico ${s.fisico}, ` : ''
  if (!s.armado) return `${fisico}en mantenimiento`
  if (s.sinConexion) return `${fisico}sin conexión`
  if (s.fisico) return `${fisico}armado con referencia de ${s.referenciaCm} cm`
  return s.deteccion ? 'armado' : 'armado, sin detección (solo simulación)'
}

const NOMBRE_ORIGEN = { peaton: 'peatón', sensor: 'sensor', personal: 'personal de obra', sistema: 'el sistema' } as const

type Hacer = (ruta: string, cuerpo?: unknown) => Promise<boolean>

export function Gestion() {
  return <Acceso>{(pin, salir, caducar) => <Panel pin={pin} salir={salir} caducar={caducar} />}</Acceso>
}

function Panel({ pin, salir, caducar }: { pin: string; salir: (() => void) | null; caducar: () => void }) {
  const [datos, setDatos] = useState<{ estado: Estado; ahora: string; plazoMin?: number; anchura?: Anchura[] } | null>(null)
  /** Fallo de la consulta periódica: se borra solo en cuanto una llega bien. */
  const [fallo, setFallo] = useState('')
  /** Fallo de una acción: se queda hasta la siguiente. */
  const [error, setError] = useState('')
  const [sonido, setSonido] = useState(false)
  const vistas = useRef<Set<string> | null>(null)
  const audio = useRef<AudioContext | null>(null)

  const cargar = useCallback(async () => {
    try {
      setDatos(await pedir('/api/gestion/estado', undefined, pin))
      setFallo('')
    } catch (x) {
      if (!(x instanceof ErrorDePeticion)) setFallo('Sin conexión con el servidor.')
      else if (x.codigo === 401) caducar()
      else setFallo(x.message)
    }
  }, [pin, caducar])

  useEffect(() => {
    void cargar()
    const cada = setInterval(cargar, 2000)
    return () => clearInterval(cada)
    // «caducar» cambia en cada dibujo; basta con repetir si cambia el PIN.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin])

  // Notificación simulada: pitido cuando llega un aviso nuevo.
  useEffect(() => {
    if (!datos) return
    const ids = datos.estado.incidencias.map((i) => i.id)
    const nuevas = vistas.current && ids.some((id) => !vistas.current!.has(id))
    vistas.current = new Set(ids)
    if (nuevas && sonido && audio.current) {
      const tono = audio.current.createOscillator()
      tono.connect(audio.current.destination)
      tono.start()
      tono.stop(audio.current.currentTime + 0.4)
    }
  }, [datos, sonido])

  // C2-15: una sola operación a la vez; un doble toque no repite la acción.
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)
  const hacer: Hacer = async (ruta, cuerpo = {}) => {
    if (enCurso.current) return false
    enCurso.current = true
    setOcupado(true)
    try {
      await pedir(`/api/gestion/${ruta}`, cuerpo, pin)
      setError('')
      await cargar()
      return true
    } catch (x) {
      if (!(x instanceof ErrorDePeticion)) setError('No se ha podido completar: sin conexión con el servidor.')
      else if (x.codigo === 401) caducar()
      else setError(x.message)
      return false
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  if (!datos)
    return (
      <main>
        {fallo ? <p role="alert">{fallo}</p> : <p>Cargando…</p>}
        {salir && (
          <button type="button" onClick={salir}>
            Salir
          </button>
        )}
      </main>
    )
  const { estado } = datos
  const ahora = new Date(datos.ahora)
  const abiertas = estado.incidencias.filter((i) => i.estado === 'abierta')

  return (
    <main className="ancho">
      <Portada
        antetitulo="Equipo de obra"
        titulo="Gestión de la obra"
        subtitulo={`${estado.obra.nombre} · Orden de trabajo ${estado.obra.ordenTrabajo}`}
      >
        {/* C-11: teléfono, orden de trabajo y medidas son de prueba. */}
        <p className="distintivo">Entorno de simulación · Datos de prueba</p>
      </Portada>
      <nav className="fila" aria-label="Herramientas de gestión">
        <a className="boton" href={enlace('/gestion/baliza')} target="_blank">
          Sensor simulado
        </a>
        <a className="boton" href={enlace('/gestion/carteles')} target="_blank">
          Carteles y códigos
        </a>
        <a className="boton" href={enlace('/')} target="_blank">
          Vista pública
        </a>
        <button
          type="button"
          aria-pressed={sonido}
          onClick={() => {
            audio.current ??= new AudioContext()
            void audio.current.resume()
            setSonido(!sonido)
          }}
        >
          {/* C2-11: apagado por defecto; la elección se dice con palabras. */}
          Avisos con sonido
        </button>
        <button
          type="button"
          aria-pressed={Boolean(datos.estado.obra.fueraDeHorario)}
          onClick={() => hacer('guardia', { activa: !datos.estado.obra.fueraDeHorario })}
        >
          Guardia fuera de horario
        </button>
        <button type="button" onClick={() => confirmarReinicio(hacer)}>
          Reiniciar demo
        </button>
        {salir && (
          <button type="button" onClick={salir}>
            Salir
          </button>
        )}
      </nav>
      <div aria-live="assertive">
        {fallo && (
          <p className="alerta fija">
            {fallo} Datos del {hora(datos.ahora)}: pueden haber cambiado.
          </p>
        )}
        {error && <p className="alerta fija">{error}</p>}
      </div>

      <div className="columnas">
      <div className="columna">
      {/* C2-08: se anuncia el número de avisos cuando cambia, no toda la lista cada dos segundos. */}
      <p className="ocupado" role="status">
        {ocupado ? 'Aplicando…' : ''}
      </p>
      <p className="solo-lector" role="status">
        {abiertas.length === 1 ? '1 aviso abierto.' : `${abiertas.length} avisos abiertos.`}
      </p>
      <section className="tarjeta">
        <h2>Avisos abiertos ({abiertas.length})</h2>
        <p>
          {estado.obra.fueraDeHorario ? 'Guardia fuera de horario. ' : 'Horario de obra. '}
          Los avisos nuevos se escalan si no se revisan en {datos.plazoMin ?? 30} minutos.
        </p>
        {!abiertas.length && <p>No hay avisos.</p>}
        {abiertas.map((i) => (
          <FichaAviso key={i.id} i={i} estado={estado} hacer={hacer} />
        ))}
      </section>

      <section>
        <h2>Tramos y revisión</h2>
        {estado.tramos.map((t) => (
          <FichaTramo key={t.id} t={t} estado={estado} ahora={ahora} hacer={hacer} pin={pin} />
        ))}
      </section>
      </div>

      <div className="columna">
      <AvisoUrgente estado={estado} hacer={hacer} />

      <CambioDeFase estado={estado} hacer={hacer} />

      <Publicacion estado={estado} hacer={hacer} pin={pin} />

      <CuadroDeIndicadores estado={estado} ahora={ahora} />

      {datos.anchura && datos.anchura.length > 0 && <SensoresDeAnchura lista={datos.anchura} hacer={hacer} />}

      <details className="tarjeta">
        <summary>Registro de cambios</summary>
        <ComprobarRegistro pin={pin} />
        <ul>
          {estado.auditoria.slice(0, 20).map((a, i) => (
            <li key={i}>
              {hora(a.cuando)} · {a.quien} · {a.que}
            </li>
          ))}
        </ul>
      </details>
      </div>
      </div>
    </main>
  )
}

interface Anchura {
  id: string
  tramo: string
  ultimaCm: number | null
  conLecturas: boolean
  armado: boolean
  referenciaCm: number | null
}

/** Sensores físicos de anchura (fusión IT-07). Solo retiran pasos: nunca los validan. */
function SensoresDeAnchura({ lista, hacer }: { lista: Anchura[]; hacer: Hacer }) {
  const lectura = (s: Anchura) =>
    !s.conLecturas ? 'sin lecturas recientes' : s.ultimaCm === null ? 'lectura no válida' : `${s.ultimaCm} cm`
  return (
    <section>
      <h2>Sensores de anchura</h2>
      <p>
        Mide y valida el tramo con el paso libre; después arma el sensor. Si el paso se estrecha 10 cm o la lectura deja de
        ser fiable durante 10 segundos, el tramo pasa a «sin comprobar» y el sensor queda en mantenimiento. La anchura
        publicada es siempre la medida por una persona.
      </p>
      {lista.map((s) => (
        <article key={s.id} className="tarjeta" data-sensor={s.id}>
          <h3>
            {s.id} · {s.tramo}
          </h3>
          <p>
            {s.armado ? `Armado, referencia ${s.referenciaCm} cm` : 'Sin armar'} · Última lectura: {lectura(s)}
          </p>
          {esAutonomo() ? (
            // Modo autónomo: no hay aparato; se simulan las lecturas (DF-66).
            <div className="fila">
              <button type="button" onClick={() => hacer(`sensores-anchura/${s.id}/simular`, { tipo: 'libre' })}>
                Simular paso libre y armar
              </button>
              <button type="button" disabled={!s.armado} onClick={() => hacer(`sensores-anchura/${s.id}/simular`, { tipo: 'estrecho' })}>
                Simular estrechamiento de 12 cm durante 11 s
              </button>
              {s.armado && (
                <button type="button" onClick={() => hacer(`sensores-anchura/${s.id}/desarmar`)}>
                  Desarmar (mantenimiento)
                </button>
              )}
            </div>
          ) : s.armado ? (
            <button type="button" onClick={() => hacer(`sensores-anchura/${s.id}/desarmar`)}>
              Desarmar (mantenimiento)
            </button>
          ) : (
            <button type="button" disabled={!s.conLecturas} onClick={() => hacer(`sensores-anchura/${s.id}/armar`)}>
              Calibrar y armar
            </button>
          )}
        </article>
      ))}
    </section>
  )
}

/** Reiniciar borra los cambios de la demo, así que se pide confirmación. */
function confirmarReinicio(hacer: Hacer) {
  if (window.confirm('¿Reiniciar la demo? Se borran avisos y cambios.')) void hacer('reiniciar')
}

/** Indicadores operativos (IT-24, C3-12). Datos de la demo; los de personas salen del protocolo de pruebas. */
function CuadroDeIndicadores({ estado, ahora }: { estado: Estado; ahora: Date }) {
  const k = indicadores(estado, ahora)
  const min = (v: number | null) => (v === null ? 'sin datos' : `${v} min`)
  const filas: [string, string][] = [
    ['Avisos de peatones y sensores', String(k.avisos)],
    ['Con acuse de recibo', `${k.conAcuse} de ${k.avisos}`],
    ['Tiempo medio hasta el acuse', min(k.minutosHastaAcuse)],
    ['Escalados por falta de acuse', String(k.escalados)],
    ['Avisos de peligro resueltos', `${k.peligrosResueltos} de ${k.peligros}`],
    ['Tiempo medio hasta resolver un peligro', min(k.minutosHastaResolverPeligro)],
    ['Tramos validados', `${k.tramos.validado} de ${estado.tramos.length}`],
    ['Tramos sin comprobar, pendientes o caducados', String(k.tramos.sin_verificar + k.tramos.pendiente + k.tramos.caducado)],
    ['Tramos cerrados (sin asegurar)', `${k.tramos.cerrado} (${k.cierresSinAsegurar})`],
  ]
  return (
    <details className="tarjeta">
      <summary>Indicadores de la obra (datos de la demo)</summary>
      <p>
        Calculados de lo registrado aquí. Los de personas (recorridos completados sin ayuda, errores de dirección,
        satisfacción) solo salen de las sesiones del protocolo de pruebas y no se calculan.
      </p>
      <table className="placas">
        <tbody>
          {filas.map(([que, valor]) => (
            <tr key={que}>
              <th scope="row">{que}</th>
              <td>{valor}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

/** Comprueba la cadena de huellas del registro (IT-19, DF-127). */
function ComprobarRegistro({ pin }: { pin: string }) {
  const [resultado, setResultado] = useState('')
  return (
    <div className="fila">
      <button
        type="button"
        onClick={async () => {
          try {
            const r = await pedir<{ integra: boolean; entradas: number; rotaEn?: string }>('/api/gestion/registro/verificar', undefined, pin)
            setResultado(r.integra ? `Cadena de huellas íntegra (${r.entradas} entradas).` : `Cadena de huellas ROTA en la entrada del ${hora(r.rotaEn ?? null)}.`)
          } catch (x) {
            setResultado((x as Error).message)
          }
        }}
      >
        Comprobar la cadena de huellas
      </button>
      <p role="status">{resultado}</p>
    </div>
  )
}

/** Modo de publicación y sitio para girar en cada punto (IT-13: C-23 y C-20). */
function Publicacion({ estado, hacer, pin }: { estado: Estado; hacer: Hacer; pin: string }) {
  const [nota, setNota] = useState('')
  /** IT-20 (C3-03, C3-08): otra obra desde un GeoJSON; todo queda pendiente de medir. */
  async function importar(archivo: File | undefined) {
    if (!archivo) return
    let datos: unknown
    try {
      datos = JSON.parse(await archivo.text())
    } catch {
      setNota('El archivo no es JSON válido.')
      return
    }
    if (!window.confirm('¿Sustituir la obra actual por la del archivo? Todos sus pasos quedarán pendientes de medir y validar.')) return
    if (await hacer('obra/importar', datos)) setNota(`Obra importada desde ${archivo.name}: ningún paso se recomienda hasta medirlo y validarlo.`)
  }
  async function exportar() {
    const datos = await pedir<object>('/api/obra.geojson', undefined, pin)
    const archivo = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/geo+json' }))
    const a = document.createElement('a')
    a.href = archivo
    a.download = `${estado.obra.id}.geojson`
    a.click()
    setTimeout(() => URL.revokeObjectURL(archivo), 1000)
  }
  const modo = estado.obra.modo ?? 'rutas'
  return (
    <section className="tarjeta">
      <h2>Publicación y puntos</h2>
      <label className="campo">
        Modo de publicación
        <select value={modo} onChange={(e) => void hacer('modo', { modo: e.target.value })}>
          {Object.entries(NOMBRE_MODO).map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Obra en GeoJSON</legend>
        <p>Para preparar otra obra sin tocar el código. Formato y ejemplo en la documentación de despliegue.</p>
        <div className="fila">
          <button type="button" onClick={() => void exportar()}>
            Exportar el estado (GeoJSON)
          </button>
        </div>
        <label className="campo">
          Importar otra obra (GeoJSON)
          <input type="file" accept=".geojson,.json,application/geo+json,application/json" onChange={(e) => void importar(e.target.files?.[0])} />
        </label>
        <p role="status">{nota}</p>
      </fieldset>
      <fieldset>
        <legend>Puntos y sitio para girar</legend>
        <p>Las rutas para quien necesita dar la vuelta usan este dato al momento.</p>
        {estado.nodos.map((n) => (
          <label key={n.id} className="casilla">
            <input
              type="checkbox"
              checked={n.espacioGiro}
              onChange={(e) => void hacer(`puntos/${n.id}/giro`, { espacioGiro: e.target.checked })}
            />
            {n.nombre}: hay sitio para dar la vuelta
          </label>
        ))}
      </fieldset>
    </section>
  )
}

/** Cambio de fase (fusión IT-08): se publica antes de tocar las vallas. */
function CambioDeFase({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const desde = estado.obra.cambioDeFaseDesde
  return (
    <details className="tarjeta" open={Boolean(desde)}>
      <summary>Cambio de fase{desde ? `: en curso desde el ${hora(desde)}` : ''}</summary>
      {desde ? (
        <>
          <p className="alerta">
            El público ve «obra cambiando» y no recibe ningún recorrido. Mide, rearma los sensores y valida cada paso de la
            fase nueva.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Terminar el cambio de fase? Los pasos que no hayas validado siguen sin comprobar.'))
                void hacer('fase/terminar')
            }}
          >
            Terminar cambio de fase
          </button>
        </>
      ) : (
        <>
          <p>
            Antes de mover vallas: todos los pasos abiertos pasan a «sin comprobar», los sensores quedan en mantenimiento
            y el público solo ve el aviso y el teléfono.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Empezar el cambio de fase? Dejará de recomendarse cualquier recorrido.'))
                void hacer('fase/empezar')
            }}
          >
            Empezar cambio de fase
          </button>
        </>
      )}
    </details>
  )
}

/** Obra urgente: un toque por punto, con confirmación, sin esperar a medir. */
function AvisoUrgente({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  return (
    <details className="tarjeta">
      <summary>Obra urgente: publicar un aviso en un punto</summary>
      <p>El público verá «paso sin comprobar» y el teléfono. Después hay que ir a medir y validar cada paso.</p>
      <div className="fila">
        {estado.nodos.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => {
              if (window.confirm(`¿Publicar un aviso urgente en ${n.nombre}? Sus pasos dejan de recomendarse.`))
                void hacer(`puntos/${n.id}/aviso-urgente`)
            }}
          >
            Aviso urgente en {n.nombre}
          </button>
        ))}
      </div>
    </details>
  )
}

function FichaAviso({ i, estado, hacer }: { i: Incidencia; estado: Estado; hacer: Hacer }) {
  const [nota, setNota] = useState('')
  const [recibe, setRecibe] = useState('')
  const [asigna, setAsigna] = useState('')
  const [comprueba, setComprueba] = useState('')
  const responsable = estado.obra.fueraDeHorario ? estado.obra.responsables?.guardia : estado.obra.responsables?.horario
  const tramo = estado.tramos.find((t) => t.id === i.tramo)
  return (
    <article className={`tarjeta ${i.peligro || i.categoria === 'ayuda' || i.escalada ? 'urgente' : ''}`}>
      <h3>
        {CATEGORIAS[i.categoria]}
        {i.peligro ? ' · Peligro' : ''}
        {i.escalada ? ' · Fuera de plazo, escalado' : ''}
      </h3>
      <p>
        {estado.nodos.find((n) => n.id === i.nodo)?.nombre}
        {tramo ? ` · ${tramo.nombre}` : ''}
      </p>
      {i.texto && <p>«{i.texto}»</p>}
      {i.foto && (
        <figure>
          <img className="foto-aviso" src={i.foto} alt="Foto enviada con el aviso" />
          <figcaption>Se borrará al marcar el aviso como revisado.</figcaption>
        </figure>
      )}
      <p>
        De: {NOMBRE_ORIGEN[i.origen]} · {hora(i.creadaEn)}
        {i.venceEn ? ` · Responder antes del ${hora(i.venceEn)}` : ''}
        <br />
        Contacto: {i.contacto ?? 'no ha dejado'}
        <br />
        Responde: {responsable ?? 'sin asignar'}
        <br />
        <small>Reenvío al canal de la entidad: simulado.</small>
      </p>
      {/* C3-04: acuse de recibo y asignación; sin acuse en plazo, se escala. */}
      {i.recibidaEn ? (
        <p className="bien">
          Recibido por {i.recibidaPor} el {hora(i.recibidaEn)}
          {i.asignadaA ? ` · Va a la calle: ${i.asignadaA}` : ' · Sin asignar quién va a la calle'}
        </p>
      ) : (
        <div className="fila">
          <label className="campo">
            Quién acusa recibo
            <input value={recibe} onChange={(e) => setRecibe(e.target.value)} />
          </label>
          <label className="campo">
            Quién va a la calle (opcional)
            <input value={asigna} onChange={(e) => setAsigna(e.target.value)} />
          </label>
          <button type="button" disabled={!recibe.trim()} onClick={() => hacer(`incidencias/${i.id}/recibir`, { quien: recibe, asignadaA: asigna })}>
            Acusar recibo
          </button>
        </div>
      )}
      <label className="campo">
        Qué se ha hecho
        <input value={nota} onChange={(e) => setNota(e.target.value)} />
      </label>
      <label className="campo">
        Quién lo ha comprobado en la calle{i.peligro ? ' (obligatorio: hay peligro)' : ' (opcional)'}
        <input value={comprueba} onChange={(e) => setComprueba(e.target.value)} />
      </label>
      <button
        type="button"
        disabled={i.peligro && !comprueba.trim()}
        onClick={() => hacer(`incidencias/${i.id}/resolver`, { resolucion: nota, comprobadaPor: comprueba })}
      >
        Marcar como revisado
      </button>
    </article>
  )
}

function FichaTramo({ t, estado, ahora, hacer, pin }: { t: Tramo; estado: Estado; ahora: Date; hacer: Hacer; pin: string }) {
  /** Descarga el acta del tramo como HTML (C3-09). */
  async function descargarActa(id: string) {
    const { html } = await pedir<{ html: string }>(`/api/gestion/tramos/${id}/acta`, undefined, pin)
    const archivo = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = archivo
    a.download = `acta-${id}-${new Date().toISOString().slice(0, 10)}.html`
    a.click()
    setTimeout(() => URL.revokeObjectURL(archivo), 1000)
  }
  const [abierto, setAbierto] = useState<'medir' | 'validar' | null>(null)
  const [reabrir, setReabrir] = useState(false)
  // C2-19: al cancelar, el foco vuelve al botón que abrió el formulario.
  const botonMedir = useRef<HTMLButtonElement>(null)
  const botonValidar = useRef<HTMLButtonElement>(null)
  const cancelar = () => {
    const volver = abierto === 'medir' ? botonMedir.current : botonValidar.current
    setAbierto(null)
    volver?.focus()
  }
  const actual = estadoEfectivo(t, ahora)
  const sensores = sensoresDelTramo(estado.sensores, t.id)
  const accion = (a: string, cuerpo?: unknown) => hacer(`tramos/${t.id}/${a}`, cuerpo)

  return (
    <article className="tarjeta" data-tramo={t.id}>
      <h3>
        {t.id} · {t.nombre}
      </h3>
      <p>
        <span className={`estado ${actual}`}>{NOMBRE_ESTADO[actual]}</span> Anchura: {t.anchuraLibreMinCm ?? 'sin medir'}
        {t.anchuraLibreMinCm !== null && ' cm'} · Revisado: {hora(t.revisadoEn)}
        {actual === 'validado' && ` · Vale hasta el ${hora(t.validoHasta)}`}
      </p>
      {/* Un tramo puede tener sensor de valla y de anchura a la vez (DF-64). */}
      {sensores.map(([clave, sensor]) => (
        <div className="fila" key={clave}>
          <p>
            Sensor {sensor.fisico ? 'de anchura' : 'de valla'}: {describirSensor(sensor)}
          </p>
          {!sensor.fisico && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`¿Quitar el sensor de valla de ${t.id}? El paso dejará de estar vigilado.`))
                  void hacer('sensor', { tramo: t.id, tipo: 'retirar' })
              }}
            >
              Quitar sensor del tramo
            </button>
          )}
        </div>
      ))}
      <div className="fila">
        {(actual === 'validado' || actual === 'caducado') && (
          <button type="button" className="principal" onClick={() => accion('sigue-igual')}>
            Sigue igual
          </button>
        )}
        {/* Sin medición no se puede validar: la acción principal es medir (C-21). */}
        {actual === 'pendiente' && t.medidoEn && (
          <button
            ref={botonValidar}
            type="button"
            className="principal"
            aria-expanded={abierto === 'validar'}
            aria-controls={`validar-${t.id}`}
            onClick={() => setAbierto('validar')}
          >
            Validar
          </button>
        )}
        {actual !== 'cerrado' && (
          <>
            <button
              type="button"
              className={actual === 'pendiente' && !t.medidoEn ? 'principal' : undefined}
              ref={botonMedir}
              aria-expanded={abierto === 'medir'}
              aria-controls={`medir-${t.id}`}
              onClick={() => setAbierto('medir')}
            >
              Ha cambiado: medir
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`¿Marcar ${t.id} sin comprobar? Dejará de recomendarse hasta medirlo y validarlo.`))
                  void accion('sin-verificar')
              }}
            >
              Marcar sin comprobar
            </button>
            <button type="button" onClick={() => accion('aviso-urgente')}>
              Aviso urgente
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`¿Cerrar ${t.id}? El paso se corta en los dos sentidos y hay que asegurar el cierre en la calle.`))
                  void accion('cerrar')
              }}
            >
              Cerrar paso
            </button>
          </>
        )}
        {actual === 'cerrado' && (
          <button type="button" aria-expanded={reabrir} aria-controls={`reabrir-${t.id}`} onClick={() => setReabrir(!reabrir)}>
            Reabrir
          </button>
        )}
        {/* C3-09: el acta recoge medidas, reglas, excepciones, declaración y registro. */}
        <button type="button" onClick={() => void descargarActa(t.id)}>
          Descargar acta
        </button>
      </div>
      {reabrir && actual === 'cerrado' && (
        <form
          className="subformulario"
          id={`reabrir-${t.id}`}
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const cuerpo = Object.fromEntries(['quien', 'cargo', 'identificador'].map((k) => [k, String(f.get(k) ?? '')]))
            if (await accion('reabrir', cuerpo)) setReabrir(false)
          }}
        >
          <h4>Reabrir el paso</h4>
          <p>Después hay que medir y validar. Quien reabre responde de que el cierre ya no hace falta (C3-09).</p>
          <label className="campo">Quién reabre<input name="quien" required maxLength={100} /></label>
          <label className="campo">Cargo<input name="cargo" required maxLength={100} /></label>
          <label className="campo">
            Identificador profesional (nº de colegiado o de empleado; no el DNI)
            <input name="identificador" required maxLength={50} />
          </label>
          <button className="principal">Confirmar la reapertura</button>
        </form>
      )}
      {abierto === 'medir' && actual !== 'cerrado' && (
        <Medir
          t={t}
          nombre={(id) => estado.nodos.find((n) => n.id === id)?.nombre ?? id}
          cancelar={cancelar}
          guardar={async (cuerpo) => {
            if (await accion('medir', cuerpo)) setAbierto('validar')
          }}
        />
      )}
      {abierto === 'validar' && actual === 'pendiente' && (
        <Validar
          // Una medición nueva vacía el formulario: la declaración se hace sobre lo que se está viendo.
          key={t.medidoEn}
          t={t}
          cancelar={cancelar}
          cerrar={() => accion('cerrar')}
          validar={async (cuerpo) => {
            if (await accion('validar', cuerpo)) setAbierto(null)
          }}
        />
      )}
      {actual === 'cerrado' && <CierreFisico t={t} estadoNodos={estado.nodos} confirmar={(c) => accion('confirmar-cierre', c)} />}
    </article>
  )
}

/** Acepta la coma decimal. Lo que no es un número se envía tal cual para que el servidor lo rechace. */
const numero = (v: string) => {
  const texto = v.trim()
  if (!texto) return null
  const n = Number(texto.replace(',', '.'))
  return Number.isNaN(n) ? texto : n
}
const siNo = (v: string) => (v === '' ? null : v === 'si')

const CONDICIONES_VALLA = [
  ['estableYRigido', 'Valla estable y rígida'],
  ['sinAristas', 'Sin aristas vivas'],
  ['detectable', 'Fácil de detectar'],
  ['basesFuera', 'Bases fuera del paso'],
  ['contraste', 'Color que contrasta con el entorno'],
] as const

/** Al aparecer un formulario, el foco va a su título (C2-19). */
function useFocoAlAbrir() {
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => titulo.current?.focus(), [])
  return titulo
}

function Medir({
  t,
  guardar,
  cancelar,
  nombre,
}: {
  t: Tramo
  guardar: (c: unknown) => void
  cancelar: () => void
  nombre: (id: string) => string
}) {
  const titulo = useFocoAlAbrir()
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (n: string) => String(f.get(n) ?? '')
    const marcado = (n: string) => f.get(n) === 'on'
    guardar({
      medidas: {
        anchuraLibreMinCm: numero(v('anchura')),
        alturaLibreCm: numero(v('altura')),
        pendienteTransversalPct: numero(v('transversal')),
        firme: v('firme') || null,
        alumbrado: siNo(v('alumbrado')),
        descanso: siNo(v('descanso')),
        // IT-18 (C3-05): condiciones del cruce, si lo es.
        cruce: t.esCruce
          ? {
              rebajes: Object.fromEntries(t.nodos.map((n) => [n, siNo(v(`rebaje-${n}`))])),
              pavimentoTactil: siNo(v('pavimentoTactil')),
              semaforo: v('semaforo') || null,
              provisional: siNo(v('provisional')),
              autorizacion: v('autorizacion') || null,
            }
          : null,
        escalones: numero(v('escalones')),
        espacioGiro: siNo(v('giro')),
        vallado:
          numero(v('vallaAltura')) === null
            ? null
            : {
                alturaCm: numero(v('vallaAltura')),
                estableYRigido: marcado('estableYRigido'),
                sinAristas: marcado('sinAristas'),
                detectable: marcado('detectable'),
                basesFuera: marcado('basesFuera'),
                contraste: marcado('contraste'),
                senalesEnM: v('senales').split(',').map(numero).filter((x) => x !== null),
              },
        senalizacion: {
          fondoObra: marcado('fondo'),
          reflectante: marcado('reflectante'),
          luzNocturna: marcado('luz'),
        },
      },
      pendientes: [numero(v('ida')), numero(v('vuelta'))],
      medidoPor: v('medidoPor'),
    })
  }

  // Los campos empiezan vacíos: se anota lo que se mide ahora, no lo de antes.
  return (
    <form className="subformulario" id={`medir-${t.id}`} onSubmit={enviar}>
      <h4 ref={titulo} tabIndex={-1}>Medición en la calle (deja vacío lo que no midas)</h4>
      {/* IT-20 (C3-03): quién mide queda en el registro y en el acta; no se publica. */}
      <label className="campo">Quién mide<input name="medidoPor" required maxLength={100} /></label>
      <div className="rejilla">
        <label className="campo">Anchura libre (cm)<input name="anchura" inputMode="numeric" /></label>
        <label className="campo">Altura libre (cm)<input name="altura" inputMode="numeric" /></label>
        <label className="campo">Pendiente transversal (%)<input name="transversal" inputMode="decimal" /></label>
        <label className="campo">
          Firme
          <select name="firme" defaultValue="">
            <option value="">Sin medir</option>
            {Object.entries(NOMBRE_FIRME).map(([valor, texto]) => (
              <option key={valor} value={valor}>{texto}</option>
            ))}
          </select>
        </label>
        <label className="campo">Escalones<input name="escalones" inputMode="numeric" /></label>
        {/* IT-22 (C3-11): información para quien la pida; no impide validar. */}
        <label className="campo">
          Alumbrado público suficiente de noche
          <select name="alumbrado" defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
        </label>
        <label className="campo">
          Banco o zona para parar
          <select name="descanso" defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
        </label>
        <label className="campo">Pendiente de ida (%)<input name="ida" inputMode="decimal" /></label>
        <label className="campo">Pendiente de vuelta (%)<input name="vuelta" inputMode="decimal" /></label>
        <label className="campo">Altura de la valla (cm)<input name="vallaAltura" inputMode="numeric" /></label>
        <label className="campo">
          Señales del vallado en el metro (de 0 a {t.distanciaM})
          <input name="senales" placeholder={`0, ${t.distanciaM}`} />
        </label>
        <label className="campo">
          Sitio para dar la vuelta dentro del tramo
          <select name="giro" defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
        </label>
      </div>
      <p>
        El sitio para dar la vuelta dentro del tramo queda anotado. Las rutas usan el de cada punto, que se cambia en
        «Puntos y sitio para girar».
      </p>
      {t.esCruce && (
        <fieldset>
          <legend>Cruce (R-18 y R-19): deja «Sin medir» lo que no hayas comprobado</legend>
          <div className="rejilla">
            {t.nodos.map((n) => (
              <label key={n} className="campo">
                Rebaje del bordillo en {nombre(n)}
                <select name={`rebaje-${n}`} defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
              </label>
            ))}
            <label className="campo">
              Pavimento táctil en los dos extremos
              <select name="pavimentoTactil" defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
            </label>
            <label className="campo">
              Semáforo
              <select name="semaforo" defaultValue="">
                <option value="">Sin medir</option>
                {Object.entries(NOMBRE_SEMAFORO).map(([valor, texto]) => (
                  <option key={valor} value={valor}>{texto}</option>
                ))}
              </select>
            </label>
            <label className="campo">
              Cruce provisional o por la calzada
              <select name="provisional" defaultValue=""><option value="">Sin medir</option><option value="si">Sí</option><option value="no">No</option></select>
            </label>
            <label className="campo">
              Autorización del cruce provisional
              <input name="autorizacion" />
            </label>
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>Vallado: marca solo lo que se cumple</legend>
        {CONDICIONES_VALLA.map(([clave, texto]) => (
          <label key={clave} className="casilla"><input type="checkbox" name={clave} />{texto}</label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Señalización: marca solo lo que se cumple</legend>
        <label className="casilla"><input type="checkbox" name="fondo" />Señales con fondo amarillo de obra</label>
        <label className="casilla"><input type="checkbox" name="reflectante" />Señales reflectantes</label>
        <label className="casilla"><input type="checkbox" name="luz" />Balizas luminosas de noche</label>
      </fieldset>
      <div className="fila">
        <button className="principal">Guardar medición</button>
        <button type="button" onClick={cancelar}>Cancelar</button>
      </div>
    </form>
  )
}

function Validar(props: { t: Tramo; validar: (c: unknown) => void; cancelar: () => void; cerrar: () => void }) {
  const titulo = useFocoAlAbrir()
  const hallazgos = comprobarTramo(props.t)
  const bloqueos = hallazgos.filter((h) => h.severidad === 'bloquea')
  const excepciones = hallazgos.filter((h) => h.severidad === 'justifica')

  // C2-16: errores con resumen al principio, enlaces a cada campo y aria-invalid.
  const [errores, setErrores] = useState<{ campo: string; texto: string }[]>([])
  const resumen = useRef<HTMLDivElement>(null)
  const idCampo = (nombre: string) => `${props.t.id}-${nombre}`
  const conError = (nombre: string) => errores.some((x) => x.campo === nombre)
  const atributos = (nombre: string) => ({
    id: idCampo(nombre),
    name: nombre,
    'aria-invalid': conError(nombre) || undefined,
    'aria-describedby': conError(nombre) ? `${idCampo(nombre)}-error` : undefined,
  })
  const mensaje = (nombre: string) =>
    conError(nombre) ? (
      <span className="error-campo" id={`${idCampo(nombre)}-error`}>
        {errores.find((x) => x.campo === nombre)!.texto}
      </span>
    ) : null

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const vacio = (n: string) => !String(f.get(n) ?? '').trim()
    const faltan = [
      ...excepciones.flatMap((h) =>
        (
          [
            [`${h.regla}-motivo`, `${h.regla}: falta el motivo.`],
            [`${h.regla}-alternativa`, `${h.regla}: falta la alternativa que se ofrece.`],
            [`${h.regla}-quien`, `${h.regla}: falta quién la aprueba.`],
          ] as const
        )
          .filter(([n]) => vacio(n))
          .map(([campo, texto]) => ({ campo, texto })),
      ),
      ...(bloqueos.length || f.get('segura') === 'on' ? [] : [{ campo: 'segura', texto: 'Falta marcar la declaración de paso seguro y accesible.' }]),
      ...(bloqueos.length || !vacio('declarante') ? [] : [{ campo: 'declarante', texto: 'Falta quién lo declara.' }]),
      ...(bloqueos.length || !vacio('cargo') ? [] : [{ campo: 'cargo', texto: 'Falta el cargo de quien declara.' }]),
      ...(bloqueos.length || !vacio('identificador') ? [] : [{ campo: 'identificador', texto: 'Falta el identificador profesional.' }]),
    ]
    setErrores(faltan)
    if (faltan.length) {
      setTimeout(() => resumen.current?.focus())
      return
    }
    props.validar({
      medidoEn: props.t.medidoEn,
      justificaciones: excepciones.map((h) => ({
        regla: h.regla,
        motivo: String(f.get(`${h.regla}-motivo`) ?? ''),
        alternativa: String(f.get(`${h.regla}-alternativa`) ?? ''),
        aprobadoPor: String(f.get(`${h.regla}-quien`) ?? ''),
      })),
      declaracion: {
        segura: f.get('segura') === 'on',
        quien: String(f.get('declarante') ?? ''),
        cargo: String(f.get('cargo') ?? ''),
        identificador: String(f.get('identificador') ?? ''),
      },
    })
  }

  return (
    <form className="subformulario" id={`validar-${props.t.id}`} onSubmit={enviar} noValidate>
      <h4 ref={titulo} tabIndex={-1}>Validación del responsable de la actuación</h4>
      {errores.length > 0 && (
        <div className="alerta" role="alert" tabIndex={-1} ref={resumen}>
          <strong>Antes de validar, completa {errores.length === 1 ? 'un dato' : `${errores.length} datos`}:</strong>
          <ul>
            {errores.map((x) => (
              <li key={x.campo}>
                <a
                  href={`#${idCampo(x.campo)}`}
                  onClick={(e) => {
                    // Sin cambiar la dirección: en modo autónomo la almohadilla es la ruta.
                    e.preventDefault()
                    document.getElementById(idCampo(x.campo))?.focus()
                  }}
                >
                  {x.texto}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>
        Medido el {hora(props.t.medidoEn)}. Se publica como fecha de revisión y vale {VALIDEZ_HORAS} horas desde
        entonces.
      </p>
      {bloqueos.length > 0 && (
        <div className="alerta">
          <strong>No se puede validar. Corrige y vuelve a medir, o cierra el paso:</strong>
          <ul>{bloqueos.map((h) => <li key={h.regla}>{h.regla}: {h.mensaje}</li>)}</ul>
        </div>
      )}
      {!bloqueos.length && excepciones.map((h) => (
        <fieldset key={h.regla}>
          <legend>Excepción {h.regla}: {h.mensaje}</legend>
          <label className="campo">Motivo<input {...atributos(`${h.regla}-motivo`)} required />{mensaje(`${h.regla}-motivo`)}</label>
          <label className="campo">Alternativa que se ofrece<input {...atributos(`${h.regla}-alternativa`)} required />{mensaje(`${h.regla}-alternativa`)}</label>
          <label className="campo">Quién la aprueba<input {...atributos(`${h.regla}-quien`)} required />{mensaje(`${h.regla}-quien`)}</label>
          <p>El público verá la alternativa; no el motivo ni quién aprueba.</p>
        </fieldset>
      ))}
      {!bloqueos.length && (
        <fieldset>
          <legend>Declaración (R-17)</legend>
          <label className="casilla"><input type="checkbox" {...atributos('segura')} required />Declaro que el paso es seguro y accesible</label>
          {mensaje('segura')}
          <label className="campo">Quién lo declara<input {...atributos('declarante')} required maxLength={100} />{mensaje('declarante')}</label>
          {/* IT-19 (C3-09): identidad profesional; nunca el DNI (DF-125). */}
          <label className="campo">Cargo<input {...atributos('cargo')} required maxLength={100} />{mensaje('cargo')}</label>
          <label className="campo">
            Identificador profesional (nº de colegiado o de empleado; no el DNI)
            <input {...atributos('identificador')} required maxLength={50} />
            {mensaje('identificador')}
          </label>
          <p>Al validar se publica. Si no puedes declararlo, cierra el paso.</p>
        </fieldset>
      )}
      <div className="fila">
        {!bloqueos.length && <button className="principal">Validar y publicar</button>}
        <button type="button" onClick={props.cerrar}>No es seguro: cerrar paso</button>
        <button type="button" onClick={props.cancelar}>Cancelar</button>
      </div>
    </form>
  )
}

function CierreFisico({ t, estadoNodos, confirmar }: { t: Tramo; estadoNodos: Estado['nodos']; confirmar: (c: unknown) => void }) {
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    confirmar({
      puntoConGiro: f.get('puntoConGiro') === 'on',
      pavimentoAdvertencia: f.get('pavimentoAdvertencia') === 'on',
      accesoViviendas: f.get('accesoViviendas') === 'on',
      avisoSonoro: f.get('avisoSonoro') === 'on',
    })
  }
  return (
    <form className="subformulario" onSubmit={enviar}>
      <h4>Cierre en la calle (R-21)</h4>
      <p className={t.cierre?.aseguradoEn ? 'bien' : 'alerta'}>
        {t.cierre?.aseguradoEn ? `Asegurado el ${hora(t.cierre.aseguradoEn)}` : 'Cierre SIN ASEGURAR'}
        {t.cierre?.escalado && !t.cierre.aseguradoEn ? ' · Fuera de plazo, escalado' : ''}
      </p>
      {(
        [
          ['puntoConGiro', 'Valla donde todavía se puede girar'],
          ['pavimentoAdvertencia', 'Pavimento de botones delante'],
          ['accesoViviendas', 'Las viviendas siguen teniendo acceso'],
          ['avisoSonoro', 'Aviso sonoro colocado'],
        ] as const
      ).map(([clave, texto]) => (
        <label key={clave} className="casilla">
          <input type="checkbox" name={clave} defaultChecked={t.cierre?.[clave]} />
          {texto}
        </label>
      ))}
      <p>
        El aviso sonoro dice «{MENSAJE_CORTADO}». Colocado en un extremo, añade por dónde seguir solo si desde ese punto
        hay un recorrido validado y sin excepciones.
      </p>
      <div className="fila">
        <button className="principal">Confirmar cierre</button>
        {/* Un aviso por extremo: cada uno puede indicar el recorrido comprobado desde su punto (DF-75). */}
        {t.nodos.map((n) => (
          <a key={n} className="boton" href={enlace(`/aviso/${t.id}/${n}`)} target="_blank">
            Aviso sonoro en {estadoNodos.find((x) => x.id === n)?.nombre ?? n}
          </a>
        ))}
      </div>
    </form>
  )
}
