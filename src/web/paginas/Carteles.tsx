// Carteles para imprimir: paneles de cada cara y aviso previo de portal.
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { aBraille, textoDePlaca } from '../../dominio/braille'
import { enlaceDeCara, fichaCsv, locucion } from '../../dominio/paneles'
import { calcularRuta, flechaDePanel } from '../../dominio/rutas'
import type { Codigo, Flecha, Publicacion } from '../../dominio/tipos'
import { hora, usePublicacion } from '../api'
import { Portada } from '../Portada'

function Qr({ direccion }: { direccion: string }) {
  const [imagen, setImagen] = useState('')
  useEffect(() => {
    // Al teclear se encadenan varios códigos: solo vale el de la dirección actual.
    let vigente = true
    void QRCode.toDataURL(direccion, { margin: 2, width: 360 }).then((nueva) => vigente && setImagen(nueva))
    return () => {
      vigente = false
    }
  }, [direccion])
  return (
    <figure>
      {imagen && <img src={imagen} alt={`Código QR que abre ${direccion}`} />}
      <figcaption>{direccion}</figcaption>
    </figure>
  )
}

const DIRECCION: Record<Flecha, { palabra: string; giro: number }> = {
  recto: { palabra: 'Recto', giro: -90 },
  izquierda: { palabra: 'Izquierda', giro: 180 },
  derecha: { palabra: 'Derecha', giro: 0 },
}

/** Cada hoja se usa por separado, así que todas van rotuladas. */
const ROTULO_DEMO = 'Demostración: medidas ficticias. No sirve para circular.'

/** La flecha va dibujada, para que salga igual en cualquier equipo; la palabra dice lo mismo. */
function Senal({ flecha }: { flecha: Flecha }) {
  const { palabra, giro } = DIRECCION[flecha]
  return (
    <div className="senal">
      <svg className="flecha" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path transform={`rotate(${giro} 50 50)`} d="M6 38h46V14l42 36-42 36V62H6z" />
      </svg>
      <p className="direccion">{palabra}</p>
    </div>
  )
}

export function PanelDePunto(props: { pub: Publicacion; codigo: Codigo; ahora: Date; base: string }) {
  const { pub, codigo: c, ahora, base } = props
  const nodo = pub.nodos.find((n) => n.id === c.nodo)!
  const meta = pub.nodos.find((n) => n.id === c.hacia)!
  const r = calcularRuta(pub, c.nodo, c.hacia, {}, ahora)
  const flecha = flechaDePanel(c, r)
  const primero = r.tipo === 'ruta' ? pub.tramos.find((t) => t.id === r.pasos[0].tramo) : undefined
  return (
    <article className="panel">
      {flecha && <Senal flecha={flecha} />}
      <h2>{r.tipo === 'ruta' ? r.pasos[0].instruccion.corta : 'Paso sin comprobar'}</h2>
      {primero?.condicion && <p className="grande">{primero.condicion}</p>}
      <p className="grande">Hacia {meta.nombre}</p>
      <div className="pie">
        <Qr direccion={enlaceQr(base, c.codigo)} />
        {/* C2-25: sitio reservado; no se imprime ningún código NaviLens sin autorización (DEC-08). */}
        <div className="reserva-navilens">Código NaviLens (pendiente de autorización)</div>
        <p>
          Punto {c.referencia} · {nodo.nombre} · Teléfono: {pub.obra.telefono}
        </p>
      </div>
      <p className="zona-nfc">NFC: acerca el móvil aquí</p>
      <p>{ROTULO_DEMO}</p>
    </article>
  )
}

/** Enlace de una cara; si la dirección no vale, el aviso ya se muestra arriba. */
function enlaceQr(base: string, codigo: string) {
  try {
    return enlaceDeCara(base, codigo)
  } catch {
    return `${base}/c/${codigo}`
  }
}

/**
 * Preparación de los códigos NaviLens, QR y NFC de cada cara (fusión IT-05, de AquaPathAlex).
 * El mismo enlace sirve para los tres; la locución no dice si el paso está libre.
 */
function CodigosDeCara({ pub, base }: { pub: Publicacion; base: string }) {
  const [codigo, setCodigo] = useState(pub.codigos[0]?.codigo ?? '')
  const [qr, setQr] = useState({ para: '', imagen: '' })
  const [nota, setNota] = useState('')
  const cara = pub.codigos.find((c) => c.codigo === codigo) ?? pub.codigos[0]
  let direccion = ''
  try {
    direccion = cara ? enlaceDeCara(base, cara.codigo) : ''
  } catch {
    // la dirección no es válida: el aviso ya está a la vista
  }
  useEffect(() => {
    let vigente = true
    if (direccion)
      void QRCode.toDataURL(direccion, { width: 480, margin: 4, errorCorrectionLevel: 'M' }).then(
        (imagen) => vigente && setQr({ para: direccion, imagen }),
      )
    return () => {
      vigente = false
    }
  }, [direccion])
  if (!cara) return null
  const voz = locucion(pub, cara)
  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setNota('Copiado.')
    } catch {
      setNota('No se ha podido copiar: selecciona el texto del campo y cópialo a mano.')
    }
  }

  function descargarFicha() {
    const archivo = URL.createObjectURL(new Blob(['\ufeff', fichaCsv(pub, base)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = archivo
    a.download = 'aquapath-caras.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(archivo), 1000)
    setNota('Ficha descargada.')
  }

  return (
    <section className="tarjeta" aria-labelledby="codigos-cara">
      <h2 id="codigos-cara">Códigos NaviLens, QR y NFC</h2>
      <p>
        Cada cara de panel tiene un enlace fijo. Sirve igual para el QR impreso, la etiqueta NFC y el código NaviLens: si
        cambia el paso, cambia lo que abre, no lo impreso.
      </p>
      <label className="campo">
        Cara del panel
        <select value={cara.codigo} onChange={(e) => setCodigo(e.target.value)}>
          {pub.codigos.map((c) => (
            <option key={c.codigo} value={c.codigo}>
              {`${c.codigo} · ${nombre(c.nodo)}, hacia ${nombre(c.hacia)}`}
            </option>
          ))}
        </select>
      </label>
      <label className="campo">
        Enlace de la cara
        <input readOnly value={direccion} />
      </label>
      <label className="campo">
        Locución en castellano
        <textarea readOnly value={voz.es} />
      </label>
      <label className="campo">
        Locución en valenciano (borrador sin revisar)
        <textarea readOnly lang="ca-valencia" value={voz.va} />
      </label>
      <div className="fila">
        <button type="button" disabled={!direccion} onClick={() => copiar(direccion)}>
          Copiar enlace
        </button>
        <button type="button" onClick={() => copiar(voz.es)}>
          Copiar locución
        </button>
        <button type="button" disabled={!direccion} onClick={descargarFicha}>
          Descargar ficha de todas las caras (CSV)
        </button>
      </div>
      <p role="status">{nota}</p>
      {qr.para === direccion && qr.imagen && (
        <figure>
          <img width="200" height="200" src={qr.imagen} alt={`Código QR de la cara ${cara.codigo}`} />
          <figcaption>
            <a download={`${cara.codigo}.png`} href={qr.imagen}>
              Descargar el QR de {cara.codigo} (PNG)
            </a>
          </figcaption>
        </figure>
      )}
      <p>
        NaviLens: los códigos oficiales se emiten en el{' '}
        <a href="https://www.navilens.com/qr-accesible" target="_blank" rel="noreferrer">
          generador de NaviLens
        </a>{' '}
        con este enlace y esta locución. Usarlos en la calle necesita su autorización escrita. Las etiquetas NFC se escriben
        como registro URI con el mismo enlace y se bloquean después de probarlas.
      </p>
    </section>
  )
}

/**
 * Placa táctil y braille de cada cara (IT-21, C3-01). La pantalla no es táctil: este texto es para encargar la placa.
 * Borrador de transcripción que debe revisar la ONCE antes de fabricarla (DF-133).
 */
function Placas({ pub }: { pub: Publicacion }) {
  const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
  return (
    <details className="tarjeta">
      <summary>Placas táctiles y braille (borrador para encargar)</summary>
      <p>
        <strong>Borrador sin revisar.</strong> Transcripción en signografía española, grado 1. Antes de fabricar, debe revisarla la
        ONCE o una persona experta, que también decide tamaño, relieve, flecha táctil y altura de colocación. Hoy no hay ninguna
        placa instalada.
      </p>
      <table className="placas">
        <thead>
          <tr>
            <th scope="col">Cara</th>
            <th scope="col">Texto</th>
            <th scope="col">Braille</th>
          </tr>
        </thead>
        <tbody>
          {pub.codigos.map((c) => {
            const texto = textoDePlaca(nombre(c.nodo), nombre(c.hacia), pub.obra.telefono)
            const { braille, sinTranscribir } = aBraille(texto)
            return (
              <tr key={c.codigo}>
                <th scope="row">{c.codigo}</th>
                <td>{texto}</td>
                <td>
                  <span className="braille" aria-label={`Braille de: ${texto}`}>
                    {braille}
                  </span>
                  {sinTranscribir.length > 0 && <span className="error-campo">Revisar a mano: {sinTranscribir.join(' ')}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </details>
  )
}

/** Qué le pasa a la dirección que llevarán los códigos, si le pasa algo. */
function defectoDeDireccion(direccion: string): string | null {
  if (!/^https?:\/\/[^/]/.test(direccion)) return 'La dirección debe empezar por http:// o https://.'
  if (/^https?:\/\/(localhost|127\.|\[::1\])/.test(direccion))
    return 'Con esta dirección los códigos solo funcionan en este ordenador. Pon la dirección de red.'
  return null
}

export function Carteles() {
  const { publicacion: pub, ahora, sinConexion, comprobando } = usePublicacion()
  // La dirección del QR debe ser la que pueda abrir un móvil, no «localhost».
  const [escrita, setEscrita] = useState(location.origin)
  // Se limpia al usarla: hacerlo al teclear impediría escribir las barras.
  const base = escrita.trim().replace(/\/+$/, '')
  const defecto = defectoDeDireccion(base)
  // Lo impreso no se puede corregir solo: sin datos confirmados no se dibuja ningún cartel.
  const motivo = sinConexion
    ? 'Sin conexión con el servidor: no se pueden imprimir los carteles, porque podrían no estar al día.'
    : comprobando || !pub
      ? 'Comprobando los datos: todavía no se pueden imprimir los carteles.'
      : null

  return (
    <main className="ancho">
      {/* Solo esta pantalla pide papel A3. */}
      <style>{'@page { size: A3 portrait; margin: 8mm }'}</style>
      <div className="no-imprimir">
        <Portada
          antetitulo="Paneles"
          titulo="Carteles y códigos"
          subtitulo="Paneles A3 para imprimir y códigos NaviLens, QR y NFC de cada cara."
        />
        <label className="campo">
          Dirección que abrirán los móviles
          <input value={escrita} onChange={(e) => setEscrita(e.target.value)} />
        </label>
        {defecto && <p className="alerta">{defecto}</p>}
        <button type="button" className="principal" disabled={Boolean(motivo)} onClick={() => print()}>
          Imprimir
        </button>
        <p>El texto impreso nunca afirma que un paso esté libre. Falta la placa en relieve y braille, que va aparte.</p>
        <p>Un panel sin flecha es que su dirección no se ha comprobado en el sitio.</p>
        <p>
          Imprimir en <strong>A3 a tamaño real</strong>: la indicación se lee a 2 m. En A4 con «ajustar a la página», las
          letras quedan al 70 %.
        </p>
      </div>

      {pub && !motivo && (
        <div className="no-imprimir">
          <CodigosDeCara pub={pub} base={base} />
          <Placas pub={pub} />
        </div>
      )}

      {/* Fuera de «no-imprimir»: si se imprime desde el menú, sale la explicación y no una hoja vieja. */}
      {motivo || !pub ? (
        <p className="alerta" role="status">
          {motivo}
        </p>
      ) : (
        <>
          <article className="panel previo">
            <p className="simbolo" aria-hidden="true">⚠</p>
            <h2>Obras en esta calle</h2>
            <p className="grande">{pub.obra.avisoPrevio}</p>
            <div className="pie">
              <Qr direccion={`${base}/`} />
              <p>
                Hasta el {hora(pub.obra.fin)}. Teléfono: {pub.obra.telefono}
              </p>
            </div>
            <p>{ROTULO_DEMO}</p>
          </article>

          {pub.codigos.map((c) => (
            <PanelDePunto key={c.codigo} pub={pub} codigo={c} ahora={ahora} base={base} />
          ))}
        </>
      )}
    </main>
  )
}
