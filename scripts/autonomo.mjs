// Une la web del modo autónomo en un solo archivo, AquaPath.html (técnica de AquaPathAlex).
// Se ejecuta después de «vite build --mode autonomo».
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import vm from 'node:vm'

const salida = new URL('../dist-autonomo/', import.meta.url)
const html = await readFile(new URL('index.html', salida), 'utf8')
const scripts = [...html.matchAll(/<script\b[^>]*type="module"[^>]*src="\.\/(assets\/[\w.-]+\.js)"[^>]*><\/script>/g)]
const hojas = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="\.\/(assets\/[\w.-]+\.css)"[^>]*>/g)]
const recursos = await readdir(new URL('assets/', salida))

if (scripts.length !== 1 || hojas.length !== 1 || recursos.filter((r) => r.endsWith('.js')).length !== 1)
  throw new Error(`Se esperaba un JS y un CSS; hay ${scripts.length} y ${hojas.length}. Revisa vite.config.ts.`)

const [js, css] = await Promise.all([
  readFile(new URL(scripts[0][1], salida), 'utf8'),
  readFile(new URL(hojas[0][1], salida), 'utf8'),
])
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('El código contiene una etiqueta de cierre que rompería el HTML.')
// Script clásico, no de módulo: funciona en file:// en cualquier navegador. Si no se puede, se dice.
new vm.Script(js, { filename: scripts[0][1] })
if (/\bimport\s*\(/.test(js)) throw new Error('El JS importa otros trozos: no cabría en un solo archivo.')
if (/@import\b|url\(\s*["']?(?!data:|#)/i.test(css)) throw new Error('La hoja de estilos pide recursos de fuera.')

// El icono, dentro del HTML como el resto (C-30).
const icono = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const iconoEnLinea = `data:image/svg+xml;base64,${Buffer.from(icono).toString('base64')}`
const licencia = await readFile(new URL('../public/licencias/pt-sans-OFL.txt', import.meta.url), 'utf8')
const unico = html
  .replace(scripts[0][0], '')
  .replace(/href="[^"]*favicon\.svg"/, () => `href="${iconoEnLinea}"`)
  // Un solo archivo no necesita manifiesto ni icono de pantalla de inicio (IT-21).
  .replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '')
  .replace(hojas[0][0], () => `<style>\n${css}\n</style>`)
  .replace(/<\/body>/i, () => `<script>\n${js}\n</script>\n</body>`)
  .replace(/<html lang="es">/, () => `<html lang="es">\n<!--\nAquaPath, modo autónomo. Demostración: medidas ficticias.\nTipografía PT Sans, © 2009 ParaType, SIL Open Font License 1.1:\n\n${licencia.replaceAll('--', '- -')}\n-->`)

await writeFile(new URL('AquaPath.html', salida), unico, 'utf8')
await rm(new URL('assets/', salida), { recursive: true, force: true })
await rm(new URL('index.html', salida), { force: true })
console.log(`dist-autonomo/AquaPath.html listo (${Math.round(unico.length / 1024)} KB): ábrelo con doble clic.`)
