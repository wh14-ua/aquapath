// Saca a un CSV todos los textos que deben revisar personas expertas y usuarias antes de presentarlos como
// lectura fácil validada o como valenciano correcto (IT-23, C3-06). Uso: npm run textos
import { writeFileSync } from 'node:fs'
import { textoDePlaca } from '../src/dominio/braille'
import { locucion } from '../src/dominio/paneles'
import { crearPublicacion } from '../src/dominio/publicacion'
import { estadoInicial } from '../src/dominio/semilla'
import { ESTADO_EN_PALABRAS, REGLA_FACIL } from '../src/web/facil'

const pub = crearPublicacion(estadoInicial(new Date()), new Date())
const nombre = (id: string) => pub.nodos.find((n) => n.id === id)?.nombre ?? id
const filas: string[][] = [['tipo', 'identificador', 'castellano', 'lectura_facil', 'valenciano', 'revisado_por', 'cambios']]

for (const t of pub.tramos)
  for (const s of t.sentidos)
    filas.push(['instrucción', `${t.id} ${s.desde}→${s.hasta}`, `${s.instruccion.corta} ${s.instruccion.detallada}`, s.instruccion.lecturaFacil, '', '', ''])
for (const [regla, facil] of Object.entries(REGLA_FACIL)) filas.push(['limitación', regla, '', facil, '', '', ''])
for (const [estado, palabras] of Object.entries(ESTADO_EN_PALABRAS)) filas.push(['estado', estado, palabras, '', '', '', ''])
for (const c of pub.codigos) {
  const l = locucion(pub, c)
  filas.push(['locución', c.codigo, l.es, '', l.va, '', ''])
  filas.push(['placa braille', c.codigo, textoDePlaca(nombre(c.nodo), nombre(c.hacia), pub.obra.telefono), '', '', '', ''])
}
filas.push(['aviso previo', pub.obra.id, pub.obra.avisoPrevio, '', '', '', ''])

const celda = (v: string) => `"${v.replaceAll('"', '""')}"`
const salida = new URL('../docs/validacion/textos-para-revisar.csv', import.meta.url)
writeFileSync(salida, '﻿' + filas.map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n')
console.log(`docs/validacion/textos-para-revisar.csv: ${filas.length - 1} textos para revisar.`)
