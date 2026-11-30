// Vídeo SIMULADO de acercamiento: la cámara (1280×720, 15 fps, 12 s) camina de 15 m a 1 m hacia una baliza A4
// pegada sobre un vídeo de calle REAL (los fotogramas reales avanzan de fondo), con vaivén de la mano, rebote del
// paso, desenfoque de movimiento proporcional a la velocidad en la imagen (exposición 1/60 s) y 2 balizas laterales.
// Escribe el .y4m fuera del repositorio (pesa ~250 MB) y mide fotograma a fotograma con el detector REAL de la app.
// Uso: npm run video [-- --salida=/ruta/acercamiento.y4m] [-- --sin-generar]
import { openSync, writeSync, closeSync, writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { RESULTADOS, azar, cargarApp, fotogramas, redondear, mediana } from './comun.mjs'
import { camara, componer, lamina, homografia, proyectar } from './escena.mjs'

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]))
const SALIDA = args.salida ?? '/home/wentaohu/Descargas/aquapath-senales-build/acercamiento.y4m'
const W = 1280, H = 720, FPS = 15, SEGUNDOS = 12
const N = FPS * SEGUNDOS
const D0 = 15, D1 = 1
const app = await cargarApp()
const cam = camara(W, H, 66)
const rnd = azar(2026)

// ---------- Mundo: cámara en (0, 0, c(t)) mirando a +z; baliza principal A4 nº 42 al frente ----------
const rad = (g) => (g * Math.PI) / 180
const mul = (A, B) => A.map((fila, i) => B[0].map((_, j) => fila.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)))
const tr = (A) => A[0].map((_, j) => A.map((f) => f[j]))
const rotY = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]
const rotX = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]
const rotZ = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]]
const aplicar = (R, v) => R.map((f) => f[0] * v[0] + f[1] * v[1] + f[2] * v[2])

const Z_PRINCIPAL = D0 // la cámara sale de z = 0 y la baliza está en z = 15 m
const balizas = [
  { numero: 42, formato: 'A4', P: [0, 0.1, Z_PRINCIPAL], R: rotY(rad(8)), principal: true },
  { numero: 7, formato: 'A4', P: [-2.2, -0.2, 8], R: rotY(rad(-50)) }, // en la fachada izquierda, girada 50°
  { numero: 311, formato: 'A3', P: [2.6, -0.4, 11], R: rotY(rad(45)) }, // a la derecha, girada 45°
].map((b) => ({ ...b, lam: lamina(b.formato, b.numero, app.TAG36H11, 'baliza', 'baliza'), blanco: 205 + rnd() * 20, negro: 25 + rnd() * 10 }))

// Trayectoria: avance a velocidad constante (14 m en 12 s ≈ 1,17 m/s) y la mano que apunta a la baliza con vaivén.
function camaraEn(t) {
  const c = (D0 - D1) * (t / SEGUNDOS) // metros recorridos
  const yaw = 3 * Math.sin(2 * Math.PI * 0.45 * t) + 0.8 * Math.sin(2 * Math.PI * 1.3 * t + 1) // grados
  const pitch = 1.2 * Math.sin(2 * Math.PI * 1.9 * t) + 1.0 * Math.sin(2 * Math.PI * 0.7 * t + 2) // rebote del paso
  const roll = 3 * Math.sin(2 * Math.PI * 0.3 * t)
  const lateral = 0.15 * Math.sin(2 * Math.PI * 0.9 * t) // balanceo del cuerpo (m)
  const vertical = 0.03 * Math.sin(2 * Math.PI * 1.9 * t)
  const Rc = mul(mul(rotY(rad(yaw)), rotX(rad(pitch))), rotZ(rad(roll)))
  return { C: [lateral, vertical, c], Rc }
}
function enCamara(b, t) {
  const { C, Rc } = camaraEn(t)
  const Rt = tr(Rc)
  const Pc = aplicar(Rt, [b.P[0] - C[0], b.P[1] - C[1], b.P[2] - C[2]])
  return { R: mul(Rt, b.R), C: Pc }
}
const centroImagen = (p) => (p.C[2] > 0.05 ? proyectar(homografia(cam, p), 0, 0) : null)

// ---------- Generación ----------
const fondo = fotogramas('desarrollo_hof_bismarckstrasse', W, H)
const verdad = []
if (!args['sin-generar']) {
  mkdirSync(path.dirname(SALIDA), { recursive: true })
  const fd = openSync(SALIDA, 'w')
  writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg XYSCSS=420JPEG XCOLORRANGE=FULL\n`)
  const croma = Buffer.alloc((W / 2) * (H / 2) * 2, 128)
  for (let i = 0; i < N; i++) {
    const t = i / FPS
    const poses = balizas.map((b) => enCamara(b, t))
    // Velocidad de la imagen en el centro de la baliza principal (px/fotograma): con una exposición de 1/60 s
    // (luz de día nublado o sombra) el desenfoque es 15/60 = 1/4 del desplazamiento entre fotogramas.
    const a = centroImagen(enCamara(balizas[0], t - 0.5 / FPS))
    const b = centroImagen(enCamara(balizas[0], t + 0.5 / FPS))
    const vel = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0
    const movimiento = vel * (FPS / 60)
    const objetos = balizas.map((bz, k) => ({ lam: bz.lam, pose: poses[k], negro: bz.negro, blanco: bz.blanco })).filter((o) => o.pose.C[2] > 0.3)
    const gris = componer({ W, H, cam, fondo: fondo[Math.min(fondo.length - 1, Math.floor(t * 10))], objetos, movimiento: movimiento >= 1 ? movimiento : 0, ruido: 2, semilla: 9000 + i })
    writeSync(fd, 'FRAME\n')
    writeSync(fd, gris)
    writeSync(fd, croma)
    verdad.push({
      fotograma: i, t: redondear(t, 3), desenfoquePx: redondear(movimiento, 1),
      balizas: balizas.map((bz, k) => {
        const c = centroImagen(poses[k])
        const visible = !!c && c[0] >= 0 && c[0] < W && c[1] >= 0 && c[1] < H
        return { numero: bz.numero, distancia: redondear(Math.hypot(...poses[k].C), 3), visible, centro: c && c.map((x) => redondear(x, 1)) }
      }),
    })
    if (i % 30 === 0) console.log('fotograma', i, 'distancia', verdad[i].balizas[0].distancia, 'desenfoque', verdad[i].desenfoquePx)
  }
  closeSync(fd)
  writeFileSync(SALIDA.replace(/\.y4m$/, '-verdad.json'), JSON.stringify({ W, H, fps: FPS, balizas: balizas.map((b) => ({ numero: b.numero, formato: b.formato, tamanoCm: b.lam.tamanoM * 100 })), fotogramas: verdad }))
}

// ---------- Medida con el detector real, fotograma a fotograma ----------
const v = verdad.length ? { fotogramas: verdad, balizas: balizas.map((b) => ({ numero: b.numero, formato: b.formato, tamanoCm: b.lam.tamanoM * 100 })) } : JSON.parse(readFileSync(SALIDA.replace(/\.y4m$/, '-verdad.json'), 'utf8'))
const bytes = readFileSync(SALIDA)
const cabecera = bytes.indexOf(0x0a) + 1
const tamFot = 6 + W * H * 1.5
const det = await app.crearDetector()
const camApp = app.camaraTipica(W, H, 66)
const tamano = new Map(v.balizas.map((b) => [b.numero, b.tamanoCm]))
const seguimientos = { d1: new app.Seguimiento({}, (n) => tamano.get(n) ?? null), d2: new app.Seguimiento({}, (n) => tamano.get(n) ?? null), alterno: new app.Seguimiento({}, (n) => tamano.get(n) ?? null) }
const porFot = []
for (let i = 0; i < v.fotogramas.length; i++) {
  const y = bytes.subarray(cabecera + i * tamFot + 6, cabecera + i * tamFot + 6 + W * H)
  const fila = { fotograma: i, distancia: v.fotogramas[i].balizas[0].distancia }
  const r = {}
  for (const dz of [1, 2]) {
    det.ajustar({ diezmado: dz, sigma: 0, refinar: true, nitidez: 0.25 })
    const t0 = performance.now()
    r[dz] = det.detectar(y, W, H, 'gris', camApp)
    fila[`ms${dz}`] = redondear(performance.now() - t0, 1)
    const p = r[dz].find((d) => d.numero === 42)
    fila[`d${dz}`] = !!p
    fila[`valida${dz}`] = !!p && seguimientos.d1.valida(p)
    fila[`estimada${dz}`] = p ? redondear(app.medir(p, camApp, 16).distanciaM, 2) : null
    fila[`laterales${dz}`] = r[dz].filter((d) => d.numero === 7 || d.numero === 311).map((d) => d.numero)
    fila[`ajenas${dz}`] = r[dz].filter((d) => ![42, 7, 311].includes(d.numero)).map((d) => d.numero)
  }
  const ms = (i * 1000) / FPS
  fila.eventos = {
    d1: seguimientos.d1.actualizar(r[1], camApp, ms).filter((e) => e.tipo === 'nueva').map((e) => e.numero),
    d2: seguimientos.d2.actualizar(r[2], camApp, ms).filter((e) => e.tipo === 'nueva').map((e) => e.numero),
    alterno: seguimientos.alterno.actualizar(i % 2 === 0 ? r[2] : r[1], camApp, ms).filter((e) => e.tipo === 'nueva').map((e) => e.numero),
  }
  porFot.push(fila)
}
const primera = (k) => porFot.find((f) => f[k])?.distancia ?? null
const anuncio = (modo, n) => porFot.find((f) => f.eventos[modo].includes(n))
const tramos = [[15, 12], [12, 9], [9, 6], [6, 3], [3, 1]].map(([a, b]) => {
  const fs = porFot.filter((f) => f.distancia <= a && f.distancia > b)
  const err = (k) => fs.filter((f) => f[`estimada${k}`] != null).map((f) => (100 * Math.abs(f[`estimada${k}`] - f.distancia)) / f.distancia)
  return { tramo: `${a}–${b} m`, fotogramas: fs.length, pctD1: redondear((100 * fs.filter((f) => f.d1).length) / fs.length, 0), pctD2: redondear((100 * fs.filter((f) => f.d2).length) / fs.length, 0), pctValidaD1: redondear((100 * fs.filter((f) => f.valida1).length) / fs.length, 0), pctValidaD2: redondear((100 * fs.filter((f) => f.valida2).length) / fs.length, 0), errorDistMedianoPctD1: redondear(mediana(err(1)), 1), desenfoqueMedianoPx: redondear(mediana(fs.map((f) => v.fotogramas[f.fotograma].desenfoquePx)), 1) }
})
const resumen = {
  notas: 'Vídeo SIMULADO (renderizador sobre fotogramas reales de desarrollo_hof_bismarckstrasse), medido con el detector REAL de la app en Node. Baliza principal nº 42 (A4, 16 cm); laterales nº 7 (A4, girada 50°, 2,2 m a la izquierda) y nº 311 (A3, girada 45°, 2,6 m a la derecha).',
  archivo: SALIDA, W, H, fps: FPS, fotogramas: porFot.length,
  primeraDeteccionM: { d1: primera('d1'), d2: primera('d2') },
  primeraValidaM: { d1: primera('valida1'), d2: primera('valida2') },
  primerAnuncioM: { d1: anuncio('d1', 42)?.distancia ?? null, d2: anuncio('d2', 42)?.distancia ?? null, alterno: anuncio('alterno', 42)?.distancia ?? null },
  lateralesAnunciadas: { alterno: [7, 311].map((n) => ({ numero: n, anunciadaEnFotograma: anuncio('alterno', n)?.fotograma ?? null, distanciaVerdad: anuncio('alterno', n) ? v.fotogramas[anuncio('alterno', n).fotograma].balizas.find((b) => b.numero === n).distancia : null })) },
  fotogramasConLateralD1: porFot.filter((f) => f.laterales1.length).length,
  numerosAjenos: { d1: porFot.reduce((s, f) => s + f.ajenas1.length, 0), d2: porFot.reduce((s, f) => s + f.ajenas2.length, 0) },
  tramos,
  msMediano: { d1: redondear(mediana(porFot.map((f) => f.ms1)), 1), d2: redondear(mediana(porFot.map((f) => f.ms2)), 1) },
}
writeFileSync(path.join(RESULTADOS, 'acercamiento.json'), JSON.stringify(resumen, null, 1))
// Detalle fotograma a fotograma junto al vídeo (fuera del repositorio), para compararlo con la app real.
writeFileSync(SALIDA.replace(/\.y4m$/, '-node.json'), JSON.stringify(porFot))
console.log(JSON.stringify(resumen, null, 1))
