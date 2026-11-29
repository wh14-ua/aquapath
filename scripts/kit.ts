// Genera los QR de todas las caras en SVG y su ficha CSV para la dirección que se indique (DF-46).
// Uso:  npm run kit -- https://direccion-publicada
import { mkdirSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'
import { enlaceDeCara, fichaCsv } from '../src/dominio/paneles'
import { crearPublicacion } from '../src/dominio/publicacion'
import { estadoInicial } from '../src/dominio/semilla'

const base = process.argv[2]
if (!base) {
  console.error('Indica la dirección que abrirán los móviles: npm run kit -- https://direccion-publicada')
  process.exit(1)
}
const pub = crearPublicacion(estadoInicial(new Date()), new Date())
const carpeta = new URL('../kit/qr/', import.meta.url)
mkdirSync(carpeta, { recursive: true })
for (const c of pub.codigos) {
  const svg = await QRCode.toString(enlaceDeCara(base, c.codigo), { type: 'svg', margin: 4, errorCorrectionLevel: 'M' })
  writeFileSync(new URL(`${c.codigo}.svg`, carpeta), svg)
}
writeFileSync(new URL('caras.csv', carpeta), '﻿' + fichaCsv(pub, base))
console.log(`kit/qr: ${pub.codigos.length} QR y caras.csv para ${base}. Comprueba cada código con un móvil antes de imprimir.`)
