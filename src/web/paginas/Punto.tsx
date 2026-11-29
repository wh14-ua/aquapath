import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { calcularRuta, esfuerzo, opcionesDesde, type Esfuerzo, type Paso, type Preferencias, type Resultado } from '../../dominio/rutas'
import { CATEGORIAS_PUBLICAS, type Aviso as Excepcion, type Categoria, type Publicacion, type TramoPublico } from '../../dominio/tipos'
import { callar, hablar, hora, memoria, pedir, usePublicacion } from '../api'
import { describirAviso } from '../avisos'
import { Plano } from '../Plano'
import { prepararFoto, valeTalCual } from '../foto'
import { Portada } from '../Portada'
import { VideoLSE } from '../VideoLSE'
import { enlaceTel, Telefono } from '../Telefono'
import { ESTADO_EN_PALABRAS, motivoFacil, REGLA_FACIL } from '../facil'
import { estadoEfectivo } from '../../dominio/estados'
import { enlace, parametros } from '../navegar'

interface Ajustes extends Preferencias {
  lecturaFacil?: boolean
  /** Un paso cada vez (C2-28). */
  pasoAPaso?: boolean
  /** Qué lee «Escuchar» (C2-07). */
  escuchar?: NivelVoz
}

type NivelVoz = 'completo' | 'siguiente' | 'peligros'

const horaCorta = (d: Date) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

/** La dirección puede traer destino y anchura, útil para enlaces de ayuda y para la demo. */
const consulta = parametros

export function Punto({ codigo }: { codigo: string }) {
  const { publicacion: pub, ahora, recibidaEn, sinConexion, comprobando, restablecidaEn } = usePublicacion()
  const [ajustes, setAjustes] = useState<Ajustes>(() => {
    const guardados = memoria.leer<Ajustes>('aquapath.preferencias', {})
    const ancho = Number(consulta().get('ancho'))
    return ancho ? { ...guardados, anchuraMinCm: ancho, necesitaGiro: true } : guardados
  })
  const [destino, setDestino] = useState(() => consulta().get('destino') ?? '')
  const [formulario, setFormulario] = useState<Categoria | null>(null)
  /** Cada pulsación de «avisar» o «ayuda»: el foco vuelve al formulario aunque ya esté abierto. */
  const [apertura, setApertura] = useState(0)
  const abridor = useRef<HTMLButtonElement | null>(null)
  const [voz, setVoz] = useState({ hablando: false, escuchado: false, sinVoz: false })
  const [verTexto, setVerTexto] = useState(false)
  /** Paso que se ve en «Paso a paso» (C2-28). */
  const [pasoActual, setPasoActual] = useState(0)
  // Al salir de la página, la voz se calla.
  useEffect(() => callar, [])


  const cambiar = (c: Partial<Ajustes>) => {
    const nuevos = { ...ajustes, ...c }
    setAjustes(nuevos)
    memoria.guardar('aquapath.preferencias', nuevos)
  }

  if (!pub)
    return (
      <main>
        {sinConexion ? (
          <p className="alerta" role="alert">
            Sin conexión. Sigue la señalización de la calle y llama al teléfono del panel.
          </p>
        ) : (
          <p>Cargando…</p>
        )}
      </main>
    )

  const cara = pub.codigos.find((c) => c.codigo === codigo)
  const aqui = pub.nodos.find((n) => n.id === cara?.nodo)
  if (!cara || !aqui)
    return (
      <main>
        <Portada antetitulo="Peatón" titulo="Este punto no tiene ninguna obra activa" />
        <p>
          Teléfono: <Telefono numero={pub.obra.telefono} />
        </p>
        <p>
          <a href={enlace('/')}>Ver las obras</a>
        </p>
      </main>
    )

  const abrirFormulario = (categoria: Categoria, boton: HTMLButtonElement) => {
    abridor.current = boton
    setFormulario(categoria)
    setApertura((n) => n + 1)
  }
  const cerrarFormulario = () => {
    setFormulario(null)
    abridor.current?.focus()
  }

  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
  const posibles = pub.nodos.filter((n) => n.id !== aqui.id)
  const meta = posibles.some((n) => n.id === destino) ? destino : cara.hacia !== aqui.id ? cara.hacia : posibles[0].id
  // En modo Guía no hay rutas según preferencias: instrucciones por punto y hasta dónde llegar (DF-74).
  const guia = pub.obra.modo === 'guia'
  const preferencias: Preferencias = guia ? {} : ajustes
  const resultado = calcularRuta(pub, aqui.id, meta, preferencias, ahora)
  const opciones = opcionesDesde(pub, aqui.id, preferencias, ahora)
  const pasos = resultado.tipo === 'ruta' ? resultado.pasos : resultado.tipo === 'sin_alternativa' ? (resultado.hasta?.pasos ?? []) : []
  const tramosDelRecorrido = pasos.map((p) => p.tramo)
  const puntosDelRecorrido = pasos.flatMap((p) => [p.desde, p.hasta])
  // Avisos de este punto, de sus pasos vecinos y de todo el recorrido propuesto.
  const pendientes = pub.avisosSinRevisar.filter(
    (a) =>
      a.nodo === aqui.id ||
      (a.tramo
        ? tramosDelRecorrido.includes(a.tramo) || pub.tramos.some((t) => t.id === a.tramo && t.nodos.includes(aqui.id))
        : puntosDelRecorrido.includes(a.nodo)),
  )
  const sinRevisar = [...new Set(pendientes.map((a) => describirAviso(pub, a, tramosDelRecorrido)))]
  // Pasos con un peligro avisado y sin revisar. Sin paso elegido, afecta a todos los de ese punto.
  const conPeligro = new Set(
    pub.tramos
      .filter((t) => pub.avisosSinRevisar.some((a) => a.peligro && (a.tramo ? a.tramo === t.id : t.nodos.includes(a.nodo))))
      .map((t) => t.id),
  )
  // Sin respuesta del servidor, nada se presenta como vigente.
  const sinConfirmar = sinConexion || comprobando
  const notaVigencia = sinConexion
    ? 'Sin conexión: la información no está confirmada. '
    : comprobando
      ? 'La información todavía no está confirmada. '
      : ''
  const textoVoz = resumirParaVoz(
    resultado,
    nombre(aqui.id),
    nombre(meta),
    ajustes.lecturaFacil,
    pub,
    notaVigencia,
    sinRevisar,
    nombre,
    conPeligro,
    ajustes.escuchar ?? 'completo',
    Math.min(pasoActual, Math.max(0, pasos.length - 1)),
  )
  // Lo que anuncia el lector de pantalla cuando cambia (C2-08): un resumen, no la página entera.
  const anuncio =
    resultado.tipo === 'ruta'
      ? `Recorrido hasta ${nombre(meta)}: ${resultado.distanciaM} metros, ${resultado.pasos.length} pasos.${sinRevisar.length ? ` ${sinRevisar.length} avisos sin revisar.` : ''}`
      : resultado.tipo === 'sin_alternativa'
        ? `No hay alternativa verificada hasta ${nombre(meta)}.`
        : 'No hay recorrido comprobado.'

  return (
    <main>
      <Portada antetitulo="Peatón · Obra de saneamiento" titulo={`Estás en: ${aqui.nombre}`} subtitulo={aqui.referencia}>
        <p className="subtitulo">
          <a href={enlace('/')}>Ver toda la obra</a>
        </p>
      </Portada>

      {sinConexion && (
        <p className="alerta" role="alert">
          {/* C3-07: el último dato guardado, nunca como vigente. */}
          <strong>Modo sin conexión.</strong> Último dato recibido el {hora(recibidaEn)}.{' '}
          <strong>No puedo confirmar que sigan siendo ciertos.</strong> Sigue la señalización de la calle.
        </p>
      )}
      {comprobando && <p role="status">Comprobando si los datos siguen vigentes…</p>}
      {/* C2-08 y C2-23: un resumen que solo cambia cuando cambia lo importante. */}
      <p className="solo-lector" role="status">
        {restablecidaEn && !sinConexion ? `Conexión restablecida. Datos confirmados a las ${horaCorta(restablecidaEn)}. ` : ''}
        {anuncio}
      </p>
      {restablecidaEn && !sinConexion && (
        <p className="bien">Conexión restablecida. Datos confirmados a las {horaCorta(restablecidaEn)}.</p>
      )}
      {pub.obra.cambioDeFaseDesde && (
        <p className="alerta" role="alert">
          <strong>Obra cambiando de fase</strong> desde el {hora(pub.obra.cambioDeFaseDesde)}. Las vallas se están moviendo:
          ningún paso está comprobado.
        </p>
      )}
      {conPeligro.size > 0 && <VideoLSE video={pub.obra.lse?.peligro} que="el aviso de peligro" />}
      {sinRevisar.length > 0 && (
        <div className="alerta" role="alert">
          <strong>Avisos sin revisar:</strong>
          <ul>
            {sinRevisar.map((texto) => (
              <li key={texto}>{texto}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="columnas columnas-punto">
      <div className="columna">
      <section className="tarjeta">
      <h2>Cómo seguir el desvío</h2>
      <label className="campo">
        ¿A dónde vas?
        <select
          value={meta}
          onChange={(e) => {
            setDestino(e.target.value)
            setPasoActual(0)
          }}
        >
          {posibles.map((n) => (
            <option key={n.id} value={n.id}>
              {n.nombre}
            </option>
          ))}
        </select>
      </label>

      <section>
        <Recorrido
          esfuerzo={resultado.tipo === 'ruta' ? esfuerzo(pub, resultado.pasos, ahora) : null}
          pararCadaM={guia ? undefined : ajustes.pararCadaM}
          pasoAPaso={Boolean(ajustes.pasoAPaso)}
          pasoActual={pasoActual}
          irAPaso={setPasoActual}
          resultado={resultado}
          pub={pub}
          facil={ajustes.lecturaFacil}
          sinConfirmar={sinConfirmar}
          conPeligro={conPeligro}
          nombre={nombre}
          destino={nombre(meta)}
        />
      </section>

      {/* C2-07: qué escuchar. */}
      <label className="campo">
        Qué escuchar
        <select value={ajustes.escuchar ?? 'completo'} onChange={(e) => cambiar({ escuchar: e.target.value as NivelVoz })}>
          <option value="completo">Recorrido completo</option>
          <option value="siguiente">Solo el siguiente paso</option>
          <option value="peligros">Peligros y vigencia</option>
        </select>
      </label>
      {/* C2-04: escuchar, detener y repetir; el texto queda a la vista y sin voz se avisa aquí, no con alert(). */}
      <div className="fila">
        <button
          type="button"
          className="principal"
          onClick={() => {
            const ok = hablar(textoVoz, () => setVoz((v) => ({ ...v, hablando: false })))
            setVoz({ hablando: ok, escuchado: true, sinVoz: !ok })
          }}
        >
          {voz.escuchado ? 'Repetir' : 'Escuchar'}
        </button>
        <button
          type="button"
          disabled={!voz.hablando}
          onClick={() => {
            callar()
            setVoz((v) => ({ ...v, hablando: false }))
          }}
        >
          Detener
        </button>
        <button
          type="button"
          aria-expanded={formulario !== null && formulario !== 'ayuda'}
          aria-controls="formulario-aviso"
          onClick={(e) => abrirFormulario('obstaculo', e.currentTarget)}
        >
          Avisar de un problema
        </button>
        <button
          type="button"
          aria-expanded={formulario === 'ayuda'}
          aria-controls="formulario-aviso"
          onClick={(e) => abrirFormulario('ayuda', e.currentTarget)}
        >
          Pedir ayuda
        </button>
      </div>

      <div role="status">
        {voz.sinVoz && <p className="alerta">Este navegador no tiene voz. El texto completo está justo debajo.</p>}
      </div>
      {/* Solo se pinta desplegado: así un lector de pantalla no lee dos veces lo mismo. */}
      <details open={voz.sinVoz || verTexto} onToggle={(e) => setVerTexto(e.currentTarget.open)}>
        <summary>Texto de lo que se escucha</summary>
        {(voz.sinVoz || verTexto) && <p>{textoVoz}</p>}
      </details>

      {formulario && (
        <Aviso
          key={formulario}
          categoria={formulario}
          apertura={apertura}
          nodo={aqui.id}
          pub={pub}
          cerrar={cerrarFormulario}
        />
      )}
      {/* C2-24 y C2-20: tres caminos distintos, para no confundir una emergencia con una duda. */}
      <section className="contactos" aria-labelledby="contactos-titulo">
        <h3 id="contactos-titulo">¿Necesitas ayuda?</h3>
        <ul>
          <li className="contacto emergencia">
            {/* El símbolo es decorativo: una línea braille leería «señal de advertencia» antes del texto (C3-10). */}
            <strong>
              <span aria-hidden="true">⚠ </span>Emergencia o peligro inminente
            </strong>
            <a className="boton" href="tel:112">
              Llamar al 112
            </a>
          </li>
          <li className="contacto">
            <strong>Personal de obra</strong>
            <span>Dudas sobre el desvío o si necesitas que te acompañen.</span>
            {enlaceTel(pub.obra.telefono) && (
              <a className="boton" href={enlaceTel(pub.obra.telefono)}>
                Llamar al {pub.obra.telefono}
              </a>
            )}
          </li>
          <li className="contacto">
            <strong>Aviso no urgente o si no puedes llamar</strong>
            <span>
              Escribe con «Avisar de un problema» o «Pedir ayuda». También puedes acercarte al personal de obra.
            </span>
          </li>
        </ul>
      </section>
      </section>
      </div>

      <div className="columna">
      <Plano
        pub={pub}
        ahora={ahora}
        recorrido={tramosDelRecorrido}
        origen={aqui.id}
        destino={meta}
        alElegir={(nodo) => {
          setDestino(nodo)
          setPasoActual(0)
        }}
      />

      <Preferencias
        ajustes={ajustes}
        cambiar={cambiar}
        guia={guia}
        sinRecorrido={pub.obra.modo === 'aviso' || Boolean(pub.obra.cambioDeFaseDesde)}
      />

      <section className="tarjeta">
        <h2>Desde aquí</h2>
        {sinConfirmar && <p>Último dato conocido, sin confirmar.</p>}
        <ul className="opciones">
          {opciones.map((o) => {
            const peligro = conPeligro.has(o.tramo.id)
            // Sin confirmar o con un peligro avisado no se recomienda; los «no sigas» se mantienen.
            const encabezado = !o.apto
              ? 'No sigas hacia'
              : sinConfirmar
                ? 'Sin confirmar: paso hacia'
                : peligro
                  ? 'Con peligro avisado: paso hacia'
                  : 'Puedes seguir hacia'
            return (
              <li key={o.tramo.id} className={!o.apto ? 'no-apto' : sinConfirmar || peligro ? 'dudoso' : 'apto'}>
                <strong>
                  {encabezado} {nombre(o.sentido.hasta)}
                </strong>
                <span>{o.tramo.nombre}</span>
                {/* C2-12: el estado también en palabras. */}
                <span>
                  Estado: {ESTADO_EN_PALABRAS[estadoEfectivo(o.tramo, ahora)]}
                  {o.apto && sinConfirmar ? ', sin confirmar' : ''}
                  {o.apto && peligro ? ', con peligro avisado' : ''}
                </span>
                {peligro && <span>{NOTA_PELIGRO}</span>}
                {o.sinSalida && <span>No hay sitio para dar la vuelta ni salida al final.</span>}
                {o.motivos.map((m) => (
                  <span key={m}>{ajustes.lecturaFacil ? motivoFacil(m) : m}</span>
                ))}
                {o.apto &&
                  o.tramo.excepciones.map((x) => (
                    <span key={x.regla}>{ajustes.lecturaFacil ? (REGLA_FACIL[x.regla] ?? x.texto) : x.texto}</span>
                  ))}
                {o.tramo.revisadoEn && o.tramo.estado === 'validado' && (
                  <small>Revisado el {hora(o.tramo.revisadoEn)}</small>
                )}
              </li>
            )
          })}
        </ul>
      </section>
      </div>
      </div>
    </main>
  )
}

function Preferencias(props: {
  ajustes: Ajustes
  cambiar: (c: Partial<Ajustes>) => void
  guia: boolean
  /** Modo Aviso o cambio de fase: no hay recorrido que filtrar (C2-03). */
  sinRecorrido: boolean
}) {
  const { ajustes, cambiar } = props
  const lectura = (
    [
      ['lecturaFacil', 'Lectura fácil'],
      ['pasoAPaso', 'Paso a paso: ver un paso cada vez'],
    ] as const
  ).map(([clave, texto]) => (
    <label key={clave} className="casilla">
      <input
        type="checkbox"
        checked={Boolean(ajustes[clave])}
        aria-describedby={clave === 'lecturaFacil' ? 'nota-lectura-facil' : undefined}
        onChange={(e) => cambiar({ [clave]: e.target.checked })}
      />
      {texto}
    </label>
  ))
  // C3-06: no se presenta como validada una lectura fácil que nadie ha probado.
  const notaFacil = (
    <p id="nota-lectura-facil" className="nota">
      Lectura fácil en borrador: los textos aún no se han validado con personas.
    </p>
  )
  if (props.sinRecorrido)
    return (
      <section className="tarjeta">
        <h2>Lo que necesito</h2>
        <p>
          <strong>Esta obra no publica un recorrido comprobado.</strong> Sigue la señalización de la calle o pide ayuda;
          tus preferencias se usarán cuando vuelva a haber recorrido.
        </p>
        {lectura}
      {notaFacil}
        {notaFacil}
      </section>
    )
  if (props.guia)
    return (
      <section className="tarjeta">
        <h2>Lo que necesito</h2>
        <p>
          Esta obra publica instrucciones por punto y sentido. Las rutas según lo que necesitas no están activas: revisa
          las medidas de cada paso en «Desde aquí».
        </p>
        {lectura}
      {notaFacil}
        {notaFacil}
      </section>
    )
  return (
    <details className="tarjeta" open>
      <summary>Lo que necesito {ajustes.anchuraMinCm ? `(anchura ${ajustes.anchuraMinCm} cm)` : ''}</summary>
      <p>Se guarda solo en tu móvil.</p>
      <label className="campo">
        Anchura que necesito
        <select
          value={ajustes.anchuraMinCm ?? 0}
          onChange={(e) => cambiar({ anchuraMinCm: Number(e.target.value) || undefined })}
        >
          {[0, 80, 90, 110, 140].map((n) => (
            <option key={n} value={n}>
              {n ? `${n} cm` : 'No lo necesito'}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        Altura libre que necesito
        <select
          value={ajustes.alturaMinCm ?? 0}
          onChange={(e) => cambiar({ alturaMinCm: Number(e.target.value) || undefined })}
        >
          {[0, 210, 220].map((n) => (
            <option key={n} value={n}>
              {n ? `${n} cm` : 'No lo necesito'}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        Pendiente transversal máxima
        <select
          value={ajustes.pendienteTransversalMaxPct ?? ''}
          onChange={(e) =>
            cambiar({ pendienteTransversalMaxPct: e.target.value ? Number(e.target.value) : undefined })
          }
        >
          <option value="">No lo necesito</option>
          <option value="2">2 %</option>
        </select>
      </label>
      <label className="campo">
        Necesito parar cada
        <select value={ajustes.pararCadaM ?? 0} onChange={(e) => cambiar({ pararCadaM: Number(e.target.value) || undefined })}>
          {[0, 50, 100, 200].map((n) => (
            <option key={n} value={n}>
              {n ? `${n} m` : 'No lo necesito'}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        Pendiente máxima
        <select
          value={ajustes.pendienteMaxPct ?? ''}
          onChange={(e) => cambiar({ pendienteMaxPct: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">No lo necesito</option>
          <option value="6">6 %</option>
        </select>
      </label>
      {(
        [
          ['sinEscalones', 'Sin escalones'],
          ['soloFirmeEstable', 'Solo firme estable, sin irregularidades'],
          ['necesitaRebaje', 'Necesito rebajes en los cruces'],
          ['necesitaSemaforoSonoro', 'Si un cruce tiene semáforo, necesito que suene'],
          ['evitarSinAlumbrado', 'Evitar pasos sin alumbrado de noche'],
          ['necesitaGiro', 'Necesito sitio para dar la vuelta'],
        ] as const
      ).map(([clave, texto]) => (
        <label key={clave} className="casilla">
          <input type="checkbox" checked={Boolean(ajustes[clave])} onChange={(e) => cambiar({ [clave]: e.target.checked })} />
          {texto}
        </label>
      ))}
      {lectura}
      {notaFacil}
      <button
        type="button"
        onClick={() =>
          cambiar({
            anchuraMinCm: undefined,
            alturaMinCm: undefined,
            pendienteTransversalMaxPct: undefined,
            pendienteMaxPct: undefined,
            sinEscalones: false,
            soloFirmeEstable: false,
            necesitaRebaje: false,
            necesitaSemaforoSonoro: false,
            evitarSinAlumbrado: false,
            pararCadaM: undefined,
            necesitaGiro: false,
            lecturaFacil: false,
          })
        }
      >
        Borrar mis preferencias
      </button>
    </details>
  )
}

function Recorrido(props: {
  resultado: Resultado
  pub: Publicacion
  facil?: boolean
  sinConfirmar: boolean
  conPeligro: Set<string>
  nombre: (id: string) => string
  destino: string
  pasoAPaso: boolean
  pasoActual: number
  irAPaso: (n: number) => void
  esfuerzo: Esfuerzo | null
  pararCadaM?: number
}) {
  const { resultado: r, pub, facil, sinConfirmar, conPeligro, nombre, destino } = props
  const contacto = <p>
          Teléfono: <Telefono numero={pub.obra.telefono} />
        </p>

  if (r.tipo === 'solo_aviso')
    return (
      <div className="resultado parar">
        <h2>Hay una obra. Este paso no está comprobado</h2>
        <p>Sigue la señalización de la calle o pide ayuda.</p>
        {contacto}
      </div>
    )
  if (r.tipo === 'sin_informacion_vigente')
    return (
      <div className="resultado parar">
        <h2>No podemos recomendar un recorrido</h2>
        <p>Nadie lo ha revisado desde el {hora(r.sinRevisarDesde)}. Sigue la señalización de la calle.</p>
        {contacto}
      </div>
    )
  const detalle = (avisos: Excepcion[], pasos: Paso[]) => (
    <>
      {avisos.length > 0 && (
        <div className="antes">
          <h3>Antes de empezar</h3>
          <ul>
            {avisos.map((a) => (
              <li key={a.tramo + a.regla}>
                {facil ? (REGLA_FACIL[a.regla] ?? a.texto) : a.texto}
                {a.alternativa && <span>{notaAlternativa(a.alternativa)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* C2-28: un paso cada vez, con su número y botones para avanzar o volver. */}
      {props.pasoAPaso && pasos.length > 0 && (
        <nav className="paso-a-paso" aria-label="Paso a paso">
          <p className="grande">
            Paso {Math.min(props.pasoActual, pasos.length - 1) + 1} de {pasos.length}
          </p>
          <div className="fila">
            <button type="button" disabled={props.pasoActual <= 0} onClick={() => props.irAPaso(props.pasoActual - 1)}>
              Paso anterior
            </button>
            <button
              type="button"
              disabled={props.pasoActual >= pasos.length - 1}
              onClick={() => props.irAPaso(props.pasoActual + 1)}
            >
              Paso siguiente
            </button>
          </div>
        </nav>
      )}
      <ol className="pasos">
        {pasos.map((p, i) => props.pasoAPaso && i !== Math.min(props.pasoActual, pasos.length - 1) ? null : (
          <li key={p.tramo} value={i + 1}>
            <span className="grande">{facil ? p.instruccion.lecturaFacil : p.instruccion.corta}</span>
            {conPeligro.has(p.tramo) && (
              <span>
                <strong>{NOTA_PELIGRO}</strong>
              </span>
            )}
            {!facil && <span>{p.instruccion.detallada}</span>}
            {/* IT-18 (C3-05): cómo es el cruce, si el paso lo es. */}
            {(() => {
              const t = pub.tramos.find((x) => x.id === p.tramo)
              return t?.cruce ? <span>{describirCruce(t.cruce, p.desde, p.hasta, nombre, facil)}</span> : null
            })()}
            <small>
              Revisado el {hora(pub.tramos.find((t) => t.id === p.tramo)?.revisadoEn ?? null)}
              {/* IT-20 (C3-03): de dónde salen las medidas. */}
              {pub.tramos.find((t) => t.id === p.tramo)?.procedencia === 'ficticia' ? ' · Medidas ficticias de demostración' : ''}
            </small>
          </li>
        ))}
      </ol>
    </>
  )
  if (r.tipo === 'sin_alternativa')
    return (
      <div className="resultado parar">
        <h2>No hay alternativa verificada hasta {destino}</h2>
        <ul>
          {r.motivos.map((m) => (
            <li key={m}>{facil ? motivoFacil(m) : m}</li>
          ))}
        </ul>
        {r.hasta && (
          <>
            <p className="grande">{fraseHasta(r.hasta, nombre(r.hasta.nodo), sinConfirmar)}</p>
            {detalle(r.hasta.avisos, r.hasta.pasos)}
          </>
        )}
        {contacto}
      </div>
    )
  const cuidado = sinConfirmar || r.avisos.length > 0 || r.pasos.some((p) => conPeligro.has(p.tramo))
  return (
    <div className={`resultado ${cuidado ? 'cuidado' : 'seguir'}`}>
      <h2>
        {sinConfirmar ? 'Último recorrido conocido, sin confirmar' : `Recorrido hasta ${destino}`} ({r.distanciaM} metros)
      </h2>
      {/* IT-22 (C3-11): tiempo a paso lento, distancia añadida, descansos y alumbrado de noche. */}
      {props.esfuerzo && (
        <>
          <p className="esfuerzo">
            Unos {props.esfuerzo.minutosLento} minutos a paso lento
            {props.esfuerzo.extraM > 0 ? ` · ${props.esfuerzo.extraM} m más que el camino más corto sin cortes` : ''}
          </p>
          {props.pararCadaM && props.esfuerzo.maxSinDescansoM > props.pararCadaM && (
            <p className="alerta">
              Hay {props.esfuerzo.maxSinDescansoM} m seguidos sin banco ni sitio para parar comprobado.
            </p>
          )}
          {props.esfuerzo.sinAlumbradoDeNoche.length > 0 && (
            <p className="alerta">
              <strong>Es de noche</strong> y estos pasos no tienen alumbrado comprobado: {props.esfuerzo.sinAlumbradoDeNoche.join('; ')}.
            </p>
          )}
        </>
      )}
      {detalle(r.avisos, r.pasos)}
    </div>
  )
}

/** Condiciones de un cruce en el sentido de la marcha (IT-18). */
function describirCruce(
  c: NonNullable<TramoPublico['cruce']>,
  desde: string,
  hasta: string,
  nombre: (id: string) => string,
  facil?: boolean,
): string {
  const rebaje = (n: string) => (c.rebajes[n] === true ? 'con rebaje' : c.rebajes[n] === false ? 'SIN rebaje' : 'rebaje sin medir')
  if (facil)
    return [
      c.rebajes[desde] && c.rebajes[hasta] ? 'El bordillo está rebajado.' : 'Cuidado: hay bordillo.',
      c.semaforo === 'sonoro' ? 'El semáforo suena.' : c.semaforo === 'visual' ? 'El semáforo no suena.' : '',
    ].join(' ').trim()
  const semaforo = c.semaforo === 'sonoro' ? 'semáforo con sonido' : c.semaforo === 'visual' ? 'semáforo sin sonido' : c.semaforo === 'ninguno' ? 'sin semáforo' : 'semáforo sin medir'
  return `Cruce: salida ${rebaje(desde)} en ${nombre(desde)}, llegada ${rebaje(hasta)} en ${nombre(hasta)}; ${c.pavimentoTactil ? 'con' : 'sin'} pavimento táctil; ${semaforo}${c.provisional ? '; cruce provisional' : ''}.`
}

const NOTA_PELIGRO = 'Aviso de peligro sin revisar en este paso.'

const notaAlternativa = (texto: string) =>
  ` Alternativa anotada por la obra, sin comprobar para tus necesidades: ${texto}`

function fraseHasta(h: { distanciaM: number; permiteGirar: boolean }, lugar: string, sinConfirmar: boolean): string {
  if (sinConfirmar) return `Sin confirmar: según el último dato, se llegaba hasta ${lugar}, a ${h.distanciaM} metros.`
  const giro = h.permiteGirar ? ', y dar la vuelta allí' : ''
  return `Puedes llegar hasta ${lugar}, a ${h.distanciaM} metros${giro}. No sigas más.`
}

function resumirParaVoz(
  r: Resultado,
  origen: string,
  destino: string,
  facil: boolean | undefined,
  pub: Publicacion,
  notaVigencia: string,
  sinRevisar: string[],
  nombre: (id: string) => string,
  conPeligro: Set<string>,
  nivel: NivelVoz = 'completo',
  pasoActual = 0,
): string {
  const alerta = sinRevisar.length ? `Atención, avisos sin revisar: ${sinRevisar.join('. ')}. ` : ''
  const inicio = `Estás en ${origen}. ${notaVigencia}${alerta}`
  const antes = (lista: Excepcion[]) =>
    lista.length
      ? `Antes de empezar: ${lista.map((a) => a.texto + (a.alternativa ? notaAlternativa(a.alternativa) : '')).join(' ')} `
      : ''
  // Cada paso con un peligro avisado lo dice también por voz (C-18).
  const decir = (lista: Paso[]) =>
    lista
      .map((p) => {
        const texto = facil ? p.instruccion.lecturaFacil : p.instruccion.detallada
        return conPeligro.has(p.tramo) ? `${texto} Atención: ${NOTA_PELIGRO}` : texto
      })
      .join(' ')
  // C2-07: solo el siguiente paso, o solo peligros y vigencia.
  const lista = r.tipo === 'ruta' ? r.pasos : r.tipo === 'sin_alternativa' ? (r.hasta?.pasos ?? []) : []
  if (nivel === 'siguiente' && lista.length) {
    const i = Math.min(pasoActual, lista.length - 1)
    return `${inicio}Paso ${i + 1} de ${lista.length}. ${decir([lista[i]])}`
  }
  if (nivel === 'peligros') {
    const excepciones = r.tipo === 'ruta' ? r.avisos : r.tipo === 'sin_alternativa' ? (r.hasta?.avisos ?? []) : []
    const peligros = lista.filter((p) => conPeligro.has(p.tramo)).map((p) => `Peligro sin revisar en ${p.nombre}.`)
    const nada = !excepciones.length && !peligros.length && !alerta ? 'No hay peligros avisados ni limitaciones en el recorrido. ' : ''
    return `${inicio}${antes(excepciones)}${peligros.join(' ')} ${nada}Teléfono: ${pub.obra.telefono}.`.replace(/\s+/g, ' ')
  }
  if (r.tipo === 'sin_alternativa' && r.hasta) {
    const frase = fraseHasta(r.hasta, nombre(r.hasta.nodo), Boolean(notaVigencia))
    return `${inicio}No hay alternativa verificada hasta ${destino}. ${frase} ${antes(r.hasta.avisos)}${decir(r.hasta.pasos)} Teléfono: ${pub.obra.telefono}.`
  }
  if (r.tipo === 'ruta') {
    const avisos = antes(r.avisos)
    const pasos = decir(r.pasos)
    const recorrido = notaVigencia ? `Último recorrido conocido, sin confirmar, hasta ${destino}` : `Hasta ${destino}`
    return `${inicio}${avisos}${recorrido}, ${r.distanciaM} metros. ${pasos}`
  }
  const motivo =
    r.tipo === 'solo_aviso'
      ? 'Hay una obra. Este paso no está comprobado.'
      : r.tipo === 'sin_informacion_vigente'
        ? 'Nadie ha revisado el recorrido a tiempo.'
        : `No hay alternativa verificada hasta ${destino}.`
  return `${inicio}${motivo} Teléfono: ${pub.obra.telefono}.`
}

function Aviso(props: { categoria: Categoria; apertura: number; nodo: string; pub: Publicacion; cerrar: () => void }) {
  const { pub, nodo } = props
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titulo.current?.focus()
  }, [props.apertura])
  const [categoria, setCategoria] = useState(props.categoria)
  const [tramo, setTramo] = useState('')
  const [peligro, setPeligro] = useState(false)
  const [texto, setTexto] = useState('')
  // C2-09: teléfono y correo por separado; se envían juntos en «contacto», sin cambiar la API.
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const contacto = [telefono.trim() && `tel. ${telefono.trim()}`, correo.trim() && correo.trim()].filter(Boolean).join(' · ')
  const [foto, setFoto] = useState<string | null>(null)
  const [fallaFoto, setFallaFoto] = useState('')
  const [envio, setEnvio] = useState<'no' | 'enviando' | 'enviado' | 'fallo'>('no')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnvio('enviando')
    try {
      await pedir('/api/reportes', { nodo, tramo: tramo || null, categoria, peligro, texto, contacto, foto })
      setEnvio('enviado')
    } catch {
      setEnvio('fallo')
    }
  }

  /** Solo PNG, JPEG o WebP de hasta 200 KB; el servidor lo vuelve a comprobar. */
  /** Las fotos grandes se reducen en el navegador (C-19); el servidor las vuelve a comprobar. */
  async function elegirFoto(e: ChangeEvent<HTMLInputElement>) {
    const campo = e.target
    const archivo = campo.files?.[0]
    setFoto(null)
    setFallaFoto('')
    if (!archivo) return
    if (!valeTalCual(archivo.type, archivo.size)) setFallaFoto('Preparando la foto…')
    const lista = await prepararFoto(archivo).catch(() => null)
    if (lista) {
      setFoto(lista)
      setFallaFoto('')
      return
    }
    campo.value = ''
    setFallaFoto(
      'La foto debe ser PNG, JPEG o WebP y este navegador no ha podido reducirla a 200 KB. Puedes enviar el aviso sin ella.',
    )
  }

  const guardia = pub.obra.fueraDeHorario

  return (
    <form className="tarjeta" id="formulario-aviso" onSubmit={enviar}>
      <h2 ref={titulo} tabIndex={-1}>
        {categoria === 'ayuda' ? 'Pedir ayuda' : 'Avisar de un problema'}
      </h2>
      {/* C2-10: siempre a la vista, antes de rellenar nada. */}
      <div className="limites" role="note">
        <p>
          <strong>No es un servicio de emergencias. En una emergencia, llama al <Telefono numero="112" />.</strong>
        </p>
        <p>
          Este aviso no es inmediato: el objetivo es revisarlo en {guardia ? 60 : 30} minutos
          {guardia ? ', porque fuera del horario de obra atiende la guardia' : ''} (plazo por confirmar con la entidad).
          Si no puedes esperar, llama a la obra: <Telefono numero={pub.obra.telefono} />. {pub.obra.horario}.
        </p>
        <p>Para señalar un peligro no hace falta dejar ningún dato personal.</p>
      </div>
      <label className="campo">
        ¿Qué pasa?
        <select value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
          {Object.entries(CATEGORIAS_PUBLICAS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        ¿En qué paso?
        <select value={tramo} onChange={(e) => setTramo(e.target.value)}>
          <option value="">En este punto</option>
          {pub.tramos
            .filter((t) => t.nodos.includes(nodo))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
        </select>
      </label>
      <label className="casilla">
        <input type="checkbox" checked={peligro} onChange={(e) => setPeligro(e.target.checked)} />
        Hay peligro
      </label>
      {peligro && !tramo && (
        <p>
          No has elegido un paso: si nadie revisa el aviso a tiempo, dejaremos de recomendar todos los pasos de este punto.
        </p>
      )}
      <label className="campo">
        Cuéntalo (opcional)
        <textarea value={texto} maxLength={500} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <p id="contacto-nota">
        {categoria === 'ayuda'
          ? 'Contacto recomendado: sin teléfono ni correo no podremos llamarte; solo podremos ir a este punto.'
          : 'Contacto opcional: sin él no podremos contestarte.'}
      </p>
      <label className="campo">
        Teléfono {categoria === 'ayuda' ? '(recomendado)' : '(opcional)'}
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={telefono}
          maxLength={30}
          aria-describedby="contacto-nota"
          onChange={(e) => setTelefono(e.target.value)}
        />
      </label>
      <label className="campo">
        Correo {categoria === 'ayuda' ? '(recomendado)' : '(opcional)'}
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={correo}
          maxLength={60}
          aria-describedby="contacto-nota"
          onChange={(e) => setCorreo(e.target.value)}
        />
      </label>
      {categoria !== 'ayuda' && (
        <label className="campo">
          Foto (opcional; se reduce antes de enviarla). Sin personas ni matrículas: solo la ve el personal y se borra al revisar el aviso
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirFoto} />
        </label>
      )}
      {fallaFoto && <p className="alerta">{fallaFoto}</p>}
      <div role="status">
        {envio === 'enviado' && <p className="bien">Aviso enviado.</p>}
        {envio === 'fallo' && (
          <p className="alerta">No se ha enviado. Llama al teléfono: <Telefono numero={pub.obra.telefono} /></p>
        )}
      </div>
      <div className="fila">
        {envio !== 'enviado' && (
          <button className="principal" disabled={envio === 'enviando'}>
            Enviar
          </button>
        )}
        <button type="button" onClick={props.cerrar}>
          Cerrar
        </button>
      </div>
    </form>
  )
}
