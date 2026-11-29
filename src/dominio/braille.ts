// Transcripción a braille (signografía española, grado 1) para encargar la placa táctil de cada cara
// (IT-21, C3-01, DF-133). BORRADOR: debe revisarlo la ONCE o una persona experta antes de fabricar nada.

const LETRAS: Record<string, string> = {
  a: '⠁', b: '⠃', c: '⠉', d: '⠙', e: '⠑', f: '⠋', g: '⠛', h: '⠓', i: '⠊', j: '⠚', k: '⠅', l: '⠇', m: '⠍',
  n: '⠝', o: '⠕', p: '⠏', q: '⠟', r: '⠗', s: '⠎', t: '⠞', u: '⠥', v: '⠧', w: '⠺', x: '⠭', y: '⠽', z: '⠵',
  á: '⠷', é: '⠮', í: '⠌', ó: '⠬', ú: '⠾', ü: '⠳', ñ: '⠻',
}
const DIGITOS = '⠚⠁⠃⠉⠙⠑⠋⠛⠓⠊' // 0 a 9: las letras a-j tras el signo de número
const SIGNOS: Record<string, string> = { '.': '⠄', ',': '⠂', ';': '⠆', ':': '⠒', '-': '⠤', '¿': '⠢', '?': '⠢', '¡': '⠖', '!': '⠖', '(': '⠣', ')': '⠜', '"': '⠦', '«': '⠦', '»': '⠦', '/': '⠠⠂' }
const MAYUSCULA = '⠨'
const NUMERO = '⠼'

export interface Transcripcion {
  braille: string
  /** Caracteres que no se han sabido transcribir: hay que revisarlos a mano. */
  sinTranscribir: string[]
}

export function aBraille(texto: string): Transcripcion {
  const sinTranscribir = new Set<string>()
  const palabras = texto.normalize('NFC').split(/(\s+)/)
  const salida = palabras.map((palabra) => {
    if (/^\s+$/.test(palabra)) return ' '
    // Palabra entera en mayúsculas (más de una letra): doble signo de mayúscula.
    const letras = palabra.replace(/[^\p{L}]/gu, '')
    const todaMayuscula = letras.length > 1 && letras === letras.toLocaleUpperCase('es') && letras !== letras.toLocaleLowerCase('es')
    let r = todaMayuscula ? MAYUSCULA + MAYUSCULA : ''
    let enNumero = false
    for (const c of palabra) {
      if (/\d/.test(c)) {
        if (!enNumero) r += NUMERO
        r += DIGITOS[Number(c)]
        enNumero = true
        continue
      }
      // La coma o el punto entre cifras siguen dentro del número.
      if (enNumero && (c === ',' || c === '.')) {
        r += SIGNOS[c]
        continue
      }
      enNumero = false
      const minuscula = c.toLocaleLowerCase('es')
      if (LETRAS[minuscula]) {
        if (c !== minuscula && !todaMayuscula) r += MAYUSCULA
        r += LETRAS[minuscula]
      } else if (SIGNOS[c]) r += SIGNOS[c]
      else sinTranscribir.add(c)
    }
    return r
  })
  return { braille: salida.join(''), sinTranscribir: [...sinTranscribir] }
}

/** Texto corto de la placa de una cara: dónde estás, hacia dónde y el teléfono. Pensado para leerse con los dedos. */
export function textoDePlaca(nodo: string, hacia: string, telefono: string): string {
  const cifras = telefono.replace(/\(.*?\)/g, '').replace(/[^\d]/g, '')
  return `Obras. ${nodo}. Hacia ${hacia}.${cifras ? ` Teléfono ${cifras}.` : ''}`
}
