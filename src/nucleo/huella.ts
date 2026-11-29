// SHA-256 sin dependencias (IT-19, DF-127): el núcleo también corre en el navegador y debe ser síncrono.
// Da integridad al registro (si alguien cambia una entrada, la cadena se rompe); no es un sellado de tiempo.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

const rotar = (x: number, n: number) => (x >>> n) | (x << (32 - n))

/** UTF-8 sin TextEncoder, que no existe en todos los entornos donde corre el núcleo. */
function utf8(texto: string): Uint8Array {
  const bytes: number[] = []
  for (const c of texto) {
    const p = c.codePointAt(0)!
    if (p < 0x80) bytes.push(p)
    else if (p < 0x800) bytes.push(0xc0 | (p >> 6), 0x80 | (p & 63))
    else if (p < 0x10000) bytes.push(0xe0 | (p >> 12), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63))
    else bytes.push(0xf0 | (p >> 18), 0x80 | ((p >> 12) & 63), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63))
  }
  return Uint8Array.from(bytes)
}

/** Huella SHA-256 en hexadecimal de un texto (UTF-8). */
export function sha256(texto: string): string {
  const datos = utf8(texto)
  const longitud = datos.length
  const bloques = Math.ceil((longitud + 9) / 64)
  const m = new Uint8Array(bloques * 64)
  m.set(datos)
  m[longitud] = 0x80
  const bits = longitud * 8
  const vista = new DataView(m.buffer)
  vista.setUint32(m.length - 8, Math.floor(bits / 2 ** 32))
  vista.setUint32(m.length - 4, bits >>> 0)
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19])
  const w = new Uint32Array(64)
  for (let b = 0; b < bloques; b++) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(b * 64 + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotar(w[i - 15], 7) ^ rotar(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotar(w[i - 2], 17) ^ rotar(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, bb, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const S1 = rotar(e, 6) ^ rotar(e, 11) ^ rotar(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0
      const S0 = rotar(a, 2) ^ rotar(a, 13) ^ rotar(a, 22)
      const maj = (a & bb) ^ (a & c) ^ (bb & c)
      const t2 = (S0 + maj) >>> 0
      hh = g
      g = f
      f = e
      e = (d + t1) >>> 0
      d = c
      c = bb
      bb = a
      a = (t1 + t2) >>> 0
    }
    h[0] = (h[0] + a) >>> 0
    h[1] = (h[1] + bb) >>> 0
    h[2] = (h[2] + c) >>> 0
    h[3] = (h[3] + d) >>> 0
    h[4] = (h[4] + e) >>> 0
    h[5] = (h[5] + f) >>> 0
    h[6] = (h[6] + g) >>> 0
    h[7] = (h[7] + hh) >>> 0
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('')
}

export interface Entrada {
  cuando: string
  quien: string
  que: string
  /** Huella de esta entrada, que incluye la de la anterior. */
  huella?: string
}

/** Huella de una entrada encadenada a la anterior (o al inicio). */
export const huellaDe = (anterior: string, e: Entrada) => sha256(`${anterior}|${e.cuando}|${e.quien}|${e.que}`)

/**
 * Comprueba la cadena, de la más antigua a la más reciente (la lista va de nueva a antigua).
 * La primera conservada no se puede comprobar si se recortó la anterior: se toma como punto de partida.
 */
export function verificarCadena(registro: Entrada[]): { integra: boolean; entradas: number; rotaEn?: string } {
  const lista = [...registro].reverse().filter((e) => e.huella)
  for (let i = 1; i < lista.length; i++)
    if (huellaDe(lista[i - 1].huella!, lista[i]) !== lista[i].huella) return { integra: false, entradas: lista.length, rotaEn: lista[i].cuando }
  return { integra: true, entradas: lista.length }
}
