// Abre dist-autonomo/AquaPath.html como lo haría un navegador desde el disco (file://) y recorre
// lo básico: aviso previo, punto y gestión sin PIN. Sin red.
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'

const archivo = new URL('../dist-autonomo/AquaPath.html', import.meta.url)
const html = await readFile(archivo, 'utf8')
if (/<(script|link|img)\b[^>]*\b(src|href)=["'](?!data:|#)/i.test(html)) throw new Error('El HTML pide archivos de fuera.')

const errores = []
const dom = new JSDOM(html, { url: archivo.href, runScripts: 'dangerously', pretendToBeVisual: true })
const w = dom.window
w.addEventListener('error', (e) => errores.push(e.message))
w.fetch = () => Promise.reject(new Error('En modo autónomo no debe haber peticiones de red.'))
w.speechSynthesis = undefined
// «Cerrar paso» pide confirmación (C-22): se acepta.
w.confirm = () => true
const esperar = async (condicion, que) => {
  for (let i = 0; i < 100; i++) {
    if (condicion()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error(`No aparece: ${que}. Errores: ${errores.join('; ') || 'ninguno'}`)
}
// Solo lo que pinta la aplicación: el código en línea también contiene estos textos.
const texto = () => w.document.getElementById('raiz')?.textContent ?? ''

await esperar(() => texto().includes('Obras en tu zona'), 'el aviso previo')
await esperar(() => texto().includes('Modo local'), 'el rótulo de modo local')
w.location.hash = '#/c/C-0001'
await esperar(() => /Recorrido hasta Edificio de la Seguridad Social \(115 metros\)/.test(texto()), 'el recorrido de C-0001')
const enlace = w.document.querySelector('a.boton, header a')
if (!enlace?.getAttribute('href')?.startsWith('#')) throw new Error('Los enlaces no usan la almohadilla.')

w.location.hash = '#/gestion'
// Sin PIN en el modo local (DF-59).
await esperar(() => texto().includes('Tramos y revisión'), 'la gestión sin PIN')
// Sensor de anchura simulado (IT-12, C-16).
await esperar(() => texto().includes('anchura-sim · T-04'), 'el sensor de anchura simulado')
;[...w.document.querySelectorAll('button')].find((b) => b.textContent === 'Simular paso libre y armar').click()
await esperar(() => texto().includes('Armado, referencia 200 cm'), 'el sensor de anchura armado')
const cerrar = [...w.document.querySelectorAll('[data-tramo="T-04"] button')].find((b) => b.textContent === 'Cerrar paso')
cerrar.click()
await esperar(() => w.document.querySelector('[data-tramo="T-04"] .estado')?.textContent === 'Cerrado', 'el tramo cerrado en gestión')
// jsdom no da localStorage a file:// (los navegadores sí): de paso se prueba la copia en memoria.
w.location.hash = '#/'
await esperar(() => texto().includes('Cortado: Acera B, de Churruca a la Seguridad Social'), 'el corte en el aviso previo')

if (errores.length) throw new Error(`Errores en la página: ${errores.join('; ')}`)
console.log('AquaPath.html comprobado desde file://: aviso previo, punto, gestión sin PIN, sensor de anchura simulado y cierre visible en la parte pública.')
w.close()
