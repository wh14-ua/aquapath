// IT-17 (C2-14, DF-115): contraste WCAG de los pares de colores que usa la web, en los dos temas.
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { expect } from 'expect'

const css = readFileSync('src/web/estilos.css', 'utf8')

function variables(selector: string): Record<string, string> {
  const inicio = css.indexOf(`${selector} {`)
  const bloque = css.slice(inicio, css.indexOf('}', inicio))
  return Object.fromEntries([...bloque.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
}

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** [primer plano, fondo, mínimo]. Texto 4,5:1; contornos, foco y trazos 3:1. */
const PARES: [string, string, number][] = [
  ['texto', 'fondo', 4.5],
  ['texto', 'superficie', 4.5],
  ['titulo', 'fondo', 4.5],
  ['titulo', 'superficie', 4.5],
  ['enlace', 'superficie', 4.5],
  ['enlace', 'fondo', 4.5],
  ['acento', 'superficie', 4.5], // texto de los botones
  ['sobre-acento', 'acento', 4.5], // botón principal
  ['sobre-marca', 'marca', 4.5], // cabecera y portada
  ['texto', 'mal-fondo', 4.5], // alertas
  ['texto', 'ojo-fondo', 4.5], // cuidado y límites
  ['texto', 'bien-fondo', 4.5], // seguir
  ['superficie', 'mal', 4.5], // botón «Llamar al 112»
  ['bien-fondo', 'bien', 4.5], // número de paso en el plano
  ['borde', 'superficie', 3],
  ['acento', 'fondo', 3], // foco
  ['mal', 'superficie', 4.5], // texto de error de un campo
  ['bien', 'superficie', 3],
]

for (const [tema, selector] of [
  ['normal', ':root'],
  ['contraste alto', ':root.contraste'],
] as const)
  describe(`IT-17 (C2-14): contraste del tema ${tema}`, () => {
    const v = variables(selector)
    for (const [primero, fondo, minimo] of PARES)
      it(`${primero} sobre ${fondo} llega a ${minimo}:1`, () => {
        expect(v[primero]).toBeDefined()
        expect(v[fondo]).toBeDefined()
        expect(Number(contraste(v[primero], v[fondo]).toFixed(2))).toBeGreaterThanOrEqual(minimo)
      })
  })

describe('IT-17 (C2-14): colores fijos', () => {
  it('texto negro sobre el amarillo de obra y blanco sobre el azul de la portada', () => {
    expect(contraste('#000000', '#ffd400')).toBeGreaterThanOrEqual(7)
    expect(contraste('#ffffff', '#0b4f8f')).toBeGreaterThanOrEqual(4.5)
  })
})
