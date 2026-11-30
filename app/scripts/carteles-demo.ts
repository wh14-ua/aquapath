// Genera los carteles imprimibles de las balizas desde el servidor real: un PDF con todas (una por página) y, por
// baliza, PDF, SVG y PNG (con Inkscape, si está instalado). Uso: cd app && npx tsx scripts/carteles-demo.ts [salida]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { formatoPara, nombreArchivo, pdfCartel, pdfCarteles, svgCartel, type DatosCartel } from '../src/lib/balizas/cartel'

const raiz = path.resolve(import.meta.dirname, '..')
const salida = path.resolve(process.argv[2] ?? path.join(raiz, '..', 'entregables', 'balizas'))
const env = Object.fromEntries(
  fs.readFileSync(path.join(raiz, '.env.local'), 'utf8').split('\n').filter((l) => l.startsWith('VITE_')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
)
const r = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/balizas_mapa?select=numero,tipo,titulo,tamano_cm,activa&order=numero`, {
  headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}` },
})
if (!r.ok) throw new Error(`No se pudo leer las balizas: ${r.status}`)
// Las balizas de las pruebas automáticas («[PRUEBA AUTOMÁTICA]») no se imprimen nunca.
const balizas: DatosCartel[] = (await r.json())
  .filter((b: any) => !String(b.titulo).includes('[PRUEBA AUTOMÁTICA]'))
  .map((b: any) => ({ numero: b.numero, tipo: b.tipo, titulo: b.titulo, tamanoCm: Number(b.tamano_cm) }))
fs.mkdirSync(salida, { recursive: true })
const hayInkscape = (() => {
  try {
    execFileSync('inkscape', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()
for (const b of balizas) {
  const svg = svgCartel(b)
  fs.writeFileSync(path.join(salida, nombreArchivo(b, 'svg')), svg)
  fs.writeFileSync(path.join(salida, nombreArchivo(b, 'pdf')), pdfCartel(b))
  if (hayInkscape) execFileSync('inkscape', [path.join(salida, nombreArchivo(b, 'svg')), '--export-type=png', '--export-dpi=150', `--export-filename=${path.join(salida, nombreArchivo(b, 'png'))}`], { stdio: 'ignore' })
  console.log(`Baliza ${b.numero} (${formatoPara(b.tamanoCm)}, ${b.tamanoCm} cm): ${b.titulo}`)
}
fs.writeFileSync(path.join(salida, 'balizas-todas.pdf'), pdfCarteles(balizas))
// Copia pública (web y APK): https://wh14-ua.github.io/aquapath/balizas/balizas-todas.pdf
fs.mkdirSync(path.join(raiz, 'public', 'balizas'), { recursive: true })
fs.writeFileSync(path.join(raiz, 'public', 'balizas', 'balizas-todas.pdf'), pdfCarteles(balizas))
console.log(`Listo: ${balizas.length} carteles en ${salida}`)
