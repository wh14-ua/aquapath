// Piezas comunes de los experimentos de balizas: carga el código REAL de la app (TypeScript de app/src/lib/balizas,
// sin copiarlo), los fondos reales de evaluacion/videos y un generador pseudoaleatorio con semilla (reproducible).
import { registerHooks } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'
import { performance } from 'node:perf_hooks'

// Node 22 ejecuta TypeScript quitando los tipos; los imports de la app no llevan extensión: se resuelven a .ts.
let ganchos = false
function registrarGanchos() {
  if (ganchos) return
  ganchos = true
  registerHooks({
    resolve(especificador, contexto, siguiente) {
      try {
        return siguiente(especificador, contexto)
      } catch (e) {
        if (especificador.startsWith('.') && !/\.[cm]?[jt]s$/.test(especificador)) return siguiente(especificador + '.ts', contexto)
        throw e
      }
    },
  })
}

export const AQUI = path.dirname(fileURLToPath(import.meta.url))
export const RAIZ = path.resolve(AQUI, '../..')
export const BALIZAS = path.join(RAIZ, 'app/src/lib/balizas')
export const VIDEOS = path.join(RAIZ, 'evaluacion/videos')
export const RESULTADOS = path.join(AQUI, 'resultados')

export async function cargarApp() {
  registrarGanchos()
  const at = await import(path.join(BALIZAS, 'apriltag.ts'))
  const tags = await import(path.join(BALIZAS, 'tag36h11.ts'))
  const guia = await import(path.join(BALIZAS, 'guia.ts'))
  const geo = await import(path.join(BALIZAS, 'geometria.ts'))
  return { ...at, ...tags, ...guia, ...geo }
}

/** Formatos de papel leídos del propio cartel.ts (no se copian a mano: si cambian allí, cambian aquí). */
export function formatos() {
  const src = readFileSync(path.join(BALIZAS, 'cartel.ts'), 'utf8')
  const f = {}
  for (const m of src.matchAll(/(A[2-5]): \{ ancho: (\d+), alto: (\d+), tamanoCm: (\d+) \}/g)) f[m[1]] = { ancho: +m[2], alto: +m[3], tamanoCm: +m[4] }
  if (Object.keys(f).length !== 4) throw new Error('No se han podido leer los formatos de cartel.ts')
  return f
}

/** URL del QR de respaldo, leída de datos.ts. */
export function urlBaliza(n) {
  const src = readFileSync(path.join(BALIZAS, 'datos.ts'), 'utf8')
  const base = src.match(/URL_PUBLICA = '([^']+)'/)[1]
  return `${base}#/b/${n}`
}

/** Generador con semilla (mulberry32). */
export function azar(semilla) {
  let a = semilla >>> 0 || 1
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.normal = () => {
    const u = Math.max(1e-12, f())
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * f())
  }
  f.entre = (a0, b0) => a0 + (b0 - a0) * f()
  return f
}

export const listaVideos = () => ['indep_chicago_acera_cerrada', 'indep_liubliana_zanja_excavadora', 'indep_saintetienne_zanja', 'desarrollo_hof_bismarckstrasse']

/** Fotogramas en gris de los vídeos reales, escalados con ffmpeg (bicúbico). cada = 1 toma todos. */
export function fotogramas(video, ancho, alto, cada = 1) {
  const filtro = `${cada > 1 ? `select=not(mod(n\\,${cada})),` : ''}scale=${ancho}:${alto}:flags=bicubic,format=gray`
  const crudo = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(VIDEOS, `${video}.mp4`), '-vf', filtro, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 })
  const n = Math.floor(crudo.length / (ancho * alto))
  const salida = []
  for (let i = 0; i < n; i++) salida.push(new Uint8Array(crudo.buffer, crudo.byteOffset + i * ancho * alto, ancho * alto))
  return salida
}

export const mediana = (xs) => cuantil(xs, 0.5)
export function cuantil(xs, q) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const i = (s.length - 1) * q
  const lo = Math.floor(i)
  return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo)
}
export const redondear = (x, d = 1) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d)

// Carga del ordenador durante una medida (el ordenador es compartido): núcleos ocupados de media según /proc/stat,
// cuántos de ellos son de este proceso y la carga media del sistema. Sirve para leer las latencias con cautela.
function cpuTotal() {
  const c = readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number)
  const ocioso = c[3] + c[4]
  return { total: c.reduce((a, b) => a + b, 0), ocioso }
}
export function cargaInicio() {
  return { t: performance.now(), cpu: cpuTotal(), propio: process.cpuUsage(), carga1: os.loadavg()[0] }
}
export function cargaFin(c0) {
  const c1 = cpuTotal()
  const seg = (performance.now() - c0.t) / 1000
  const hz = 100 // USER_HZ de Linux
  const ocupados = (c1.total - c0.cpu.total - (c1.ocioso - c0.cpu.ocioso)) / hz / seg
  const p = process.cpuUsage(c0.propio)
  const propios = (p.user + p.system) / 1e6 / seg
  return { segundos: redondear(seg, 1), nucleosOcupadosMedia: redondear(ocupados, 2), deEsteProceso: redondear(propios, 2), deOtrosProcesos: redondear(ocupados - propios, 2), cargaMedia1minAntes: redondear(c0.carga1, 2), cargaMedia1minDespues: redondear(os.loadavg()[0], 2), nucleos: os.cpus().length }
}
