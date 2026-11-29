// Prepara la foto de un aviso en el navegador (IT-13, C-19, DF-77). Las fotos de un móvil pesan varios MB:
// se reducen a 1 280 px de lado mayor y JPEG hasta caber en 200 KB. El servidor vuelve a comprobarla.
import { MAX_FOTO_BYTES, MAX_FOTO_CARACTERES } from '../nucleo/foto'

const ADMITIDOS = ['image/png', 'image/jpeg', 'image/webp']

/** ¿Se puede enviar tal cual? */
export const valeTalCual = (tipo: string, bytes: number) => ADMITIDOS.includes(tipo) && bytes <= MAX_FOTO_BYTES

const leer = (archivo: Blob) =>
  new Promise<string>((ok, mal) => {
    const lector = new FileReader()
    lector.onload = () => ok(String(lector.result))
    lector.onerror = () => mal(lector.error)
    lector.readAsDataURL(archivo)
  })

/** Data URL lista para enviar, o null si este navegador no puede reducirla. */
export async function prepararFoto(archivo: File): Promise<string | null> {
  if (valeTalCual(archivo.type, archivo.size)) return leer(archivo)
  if (!archivo.type.startsWith('image/') || typeof createImageBitmap === 'undefined') return null
  let imagen: ImageBitmap
  try {
    imagen = await createImageBitmap(archivo)
  } catch {
    return null
  }
  let lado = 1280
  for (let intento = 0; intento < 4; intento++, lado = Math.round(lado * 0.75)) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.max(1, Math.round(imagen.width * escala))
    lienzo.height = Math.max(1, Math.round(imagen.height * escala))
    const dibujo = lienzo.getContext('2d')
    if (!dibujo) return null
    dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    for (const calidad of [0.8, 0.65, 0.5, 0.4]) {
      const url = lienzo.toDataURL('image/jpeg', calidad)
      if (url.startsWith('data:image/jpeg') && url.length <= MAX_FOTO_CARACTERES) return url
    }
  }
  return null
}
