// Foto adjunta a un aviso. Comprobación estricta por la cabecera del archivo (técnica de AquaPathAlex),
// sin Buffer para que sirva también en el navegador.

export const MAX_FOTO_BYTES = 200_000
/** Un data URL de 200 KB ocupa unos 267 000 caracteres. */
export const MAX_FOTO_CARACTERES = 267_000

const FORMATO = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/

function bytes(base64: string): Uint8Array {
  const binario = atob(base64)
  const salida = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) salida[i] = binario.charCodeAt(i)
  return salida
}

const empieza = (b: Uint8Array, firma: number[], desde = 0) => firma.every((x, i) => b[desde + i] === x)
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))

/** PNG, JPEG o WebP de hasta 200 KB, y que lo sea de verdad. */
export function fotoValida(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > MAX_FOTO_CARACTERES) return false
  const m = FORMATO.exec(v)
  if (!m || m[2].length % 4 !== 0) return false
  let b: Uint8Array
  try {
    b = bytes(m[2])
  } catch {
    return false
  }
  if (b.length === 0 || b.length > MAX_FOTO_BYTES) return false
  if (m[1] === 'png') return empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  if (m[1] === 'jpeg') return empieza(b, [0xff, 0xd8, 0xff])
  return empieza(b, ascii('RIFF')) && empieza(b, ascii('WEBP'), 8)
}
