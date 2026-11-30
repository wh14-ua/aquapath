// Genera docs/v2/balizas-resultados.md a partir de resultados/*.json. Ninguna cifra del informe se escribe a mano:
// todas salen de estos archivos, que escriben experimentos.mjs, video-acercamiento.mjs y latencia-navegador.mjs.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { BALIZAS, RAIZ, RESULTADOS } from './comun.mjs'

const leer = (n) => (existsSync(path.join(RESULTADOS, n)) ? JSON.parse(readFileSync(path.join(RESULTADOS, n), 'utf8')) : null)
const S = leer('sinteticos.json')
const A = leer('alcance.json')
const F = leer('falsos-positivos.json')
const L = leer('latencia.json')
const LN = leer('latencia-navegador.json')
const V = leer('acercamiento.json')
const num = (x, d = 1) => (x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: 0 }))
const razon = (x) => (x == null || !Number.isFinite(x) ? '—' : `${x.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`)
const p = (x) => (x == null ? '—' : `${num(x, 0)} %`)
const m = (x) => (x == null ? 'no medido' : `${num(x, x < 2 ? 2 : 1)} m`)
const tabla = (cab, filas) => [`| ${cab.join(' | ')} |`, `|${cab.map((_, i) => (i ? '---:' : '---')).join('|')}|`, ...filas.map((f) => `| ${f.join(' | ')} |`)].join('\n')
const RES = ['1920x1080', '1280x720']
const nombreRes = (r) => r.replace('x', '×')
const TAM = ['A5', 'A4', 'A3', 'A2']
const cm = { A5: 11, A4: 16, A3: 22, A2: 32 }
const busca = (lista, cond) => lista?.find((f) => Object.entries(cond).every(([k, v]) => f[k] === v))
const dd = (f, dz = 'd1') => (f ? `${p(f[dz].pctDeteccion)}${f[dz].pctValidasApp !== f[dz].pctDeteccion ? ` (válidas ${p(f[dz].pctValidasApp)})` : ''}` : '—')
const alc = (res, formato, metodo) => busca(A?.detalle, { res, formato, metodo })?.alcanceM ?? null

const o = []
o.push(`# Balizas AprilTag de AquaPath 2: resultados de los experimentos

Generado por \`evaluacion/balizas/informe.mjs\` a partir de \`evaluacion/balizas/resultados/*.json\`. **Ninguna cifra está escrita a mano**: todas salen de scripts que se pueden volver a ejecutar. Lo simulado se dice en cada sección.

**Cómo reproducirlo** (desde la raíz del repositorio; Node 22, ffmpeg y Chrome en \`/usr/bin/google-chrome\`):

\`\`\`bash
cd evaluacion/balizas && npm ci
npm run experimentos          # todo, en serie: lo de abajo y este informe
# por partes:
node --experimental-transform-types --no-warnings experimentos.mjs   # sintéticos, alcance, falsos positivos, latencia en Node
npm run video                 # vídeo de acercamiento (.y4m fuera del repo) y su medida → resultados/acercamiento.json
npm run navegador             # latencia en Chrome sin cabeza → resultados/latencia-navegador.json
npm run informe               # vuelve a escribir docs/v2/balizas-resultados.md
\`\`\`

Las escenas usan semillas fijas: el mismo código da las mismas escenas. Código de la app medido: ${['apriltag-wasm.mjs', 'apriltag.ts', 'guia.ts', 'geometria.ts'].map((f) => `\`${f}\` (sha256 ${createHash('sha256').update(readFileSync(path.join(BALIZAS, f))).digest('hex').slice(0, 12)}…, modificado ${statSync(path.join(BALIZAS, f)).mtime.toISOString().slice(0, 16).replace('T', ' ')} UTC)`).join(', ')}.${(() => { const res = ['sinteticos', 'alcance', 'falsos-positivos', 'latencia', 'latencia-navegador', 'acercamiento'].map((n) => path.join(RESULTADOS, `${n}.json`)).filter(existsSync); const viejo = Math.min(...res.map((r) => statSync(r).mtimeMs)); const cambiados = ['apriltag-wasm.mjs', 'apriltag.ts', 'guia.ts', 'geometria.ts', 'cartel.ts', 'tag36h11.ts', 'datos.ts'].filter((f) => statSync(path.join(BALIZAS, f)).mtimeMs > viejo); return cambiados.length ? ` **ATENCIÓN: ${cambiados.join(', ')} cambió después de las medidas; hay que repetirlas.**` : ' Ninguno de los archivos de la app que usan los experimentos ha cambiado después de las medidas.' })()} Los tiempos dependen del ordenador${L ? ` (aquí: ${L.entorno.cpu}, ${L.entorno.nucleos} hilos, Node ${L.entorno.node}${LN ? `, Chrome ${LN.chrome}` : ''})` : ''}.
`)

// ---------- Resumen ----------
if (S && A) {
  const r10 = (res, f) => busca(S.rejilla, { res, formato: f, distancia: 10 })
  const r15 = (res, f) => busca(S.rejilla, { res, formato: f, distancia: 15 })
  const fpT = F?.totales
  const lat = (res, dz, esc = 'fondo real con 4–6 balizas') => busca(L?.filas, { res, diezmado: dz, escena: esc })?.msMediana
  o.push(`## Resumen

- **Alcance máximo de la baliza** (≥ 80 % de lecturas válidas para la app, escena simulada de frente, 1920×1080 y diezmado 1): A4 (16 cm) **${m(alc('1920x1080', 'A4', 'baliza-d1'))}**, A3 (22 cm) **${m(alc('1920x1080', 'A3', 'baliza-d1'))}**. A 1280×720: A4 ${m(alc('1280x720', 'A4', 'baliza-d1'))}, A3 ${m(alc('1280x720', 'A3', 'baliza-d1'))}.
- **Alcance del QR (zxing-cpp) en las mismas escenas**: QR del mismo lado que el cuadrado negro: A4 ${m(alc('1920x1080', 'A4', 'qr-mismo-lado-zxing'))}, A3 ${m(alc('1920x1080', 'A3', 'qr-mismo-lado-zxing'))}; el QR real del cartel (36 mm en A4): A4 ${m(alc('1920x1080', 'A4', 'qr-cartel-zxing'))}, A3 ${m(alc('1920x1080', 'A3', 'qr-cartel-zxing'))}. **Razón baliza/QR** a 1920×1080: A4 ${razon(A.resumen.find((x) => x.res === '1920x1080' && x.formato === 'A4')?.razonD1vsQrMismoLado)} frente al QR del mismo lado y ${razon(A.resumen.find((x) => x.res === '1920x1080' && x.formato === 'A4')?.razonD1vsQrCartel)} frente al QR del cartel; A3 ${razon(A.resumen.find((x) => x.res === '1920x1080' && x.formato === 'A3')?.razonD1vsQrMismoLado)} y ${razon(A.resumen.find((x) => x.res === '1920x1080' && x.formato === 'A3')?.razonD1vsQrCartel)}.
- **A 10 y 15 m** (1920×1080, diezmado 1): A4 ${p(r10('1920x1080', 'A4')?.d1.pctDeteccion)} y ${p(r15('1920x1080', 'A4')?.d1.pctDeteccion)}; A3 ${p(r10('1920x1080', 'A3')?.d1.pctDeteccion)} y ${p(r15('1920x1080', 'A3')?.d1.pctDeteccion)}. A 1280×720: A4 ${p(r10('1280x720', 'A4')?.d1.pctDeteccion)} y ${p(r15('1280x720', 'A4')?.d1.pctDeteccion)}; A3 ${p(r10('1280x720', 'A3')?.d1.pctDeteccion)} y ${p(r15('1280x720', 'A3')?.d1.pctDeteccion)}.
- **Confusión de número** en todas las escenas sintéticas: ${(() => { const gs = ['rejilla', 'angulo', 'movimiento', 'pocaLuz', 'fueraCentro', 'simultaneas', 'campoReal'].flatMap((g) => S[g] ?? []); const an = gs.reduce((s, f) => s + ['d1', 'd2'].filter((k) => f[k]).reduce((t, k) => t + f[k].escenas, 0), 0); const aj = gs.reduce((s, f) => s + ['d1', 'd2'].filter((k) => f[k]).reduce((t, k) => t + f[k].escenasConNumeroAjeno, 0), 0); const av = gs.reduce((s, f) => s + ['d1', 'd2'].filter((k) => f[k]).reduce((t, k) => t + f[k].ajenasValidas, 0), 0); return `${num(aj, 0)} de ${num(an, 0)} análisis con algún número que no estaba en la imagen (${num(av, 0)} lecturas ajenas válidas para la app)` })()}.
${fpT ? `- **Falsos positivos (vídeos reales de calle, sin balizas)**: ${num(fpT.analisis, 0)} análisis (${num(fpT.fotogramasPorResolucion, 0)} fotogramas × 3 resoluciones × 2 diezmados): ${num(fpT.detD1 + fpT.detD2, 0)} detecciones en bruto, ${num(fpT.validasD1 + fpT.validasD2, 0)} válidas para la app y **${num(fpT.anunciosAlterno + fpT.anunciosSoloD1 + fpT.anunciosSoloD2, 0)} anuncios** con la regla completa de la app.` : ''}
${L ? `- **Latencia del detector en Node (WebAssembly, un hilo)**, mediana con 4–6 balizas en la imagen: 1280×720 ${num(lat('1280x720', 2))} ms (diezmado 2) / ${num(lat('1280x720', 1))} ms (diezmado 1); 1920×1080 ${num(lat('1920x1080', 2))} / ${num(lat('1920x1080', 1))} ms.${LN ? ` En Chrome: 1280×720 ${num(busca(LN.filas, { res: '1280x720', diezmado: 2, escena: 'fondo real con 4–6 balizas' })?.msMediana)} / ${num(busca(LN.filas, { res: '1280x720', diezmado: 1, escena: 'fondo real con 4–6 balizas' })?.msMediana)} ms; 1920×1080 ${num(busca(LN.filas, { res: '1920x1080', diezmado: 2, escena: 'fondo real con 4–6 balizas' })?.msMediana)} / ${num(busca(LN.filas, { res: '1920x1080', diezmado: 1, escena: 'fondo real con 4–6 balizas' })?.msMediana)} ms.` : ''} En un ordenador de sobremesa, no en un móvil.` : ''}
${V ? `- **Vídeo de acercamiento** (simulado, 1280×720, de 15 a 1 m hacia una A4): primera detección a ${m(V.primeraDeteccionM.d1)} (diezmado 1) y primer anuncio de la app (diezmado alterno + 2 lecturas en 1,5 s) a ${m(V.primerAnuncioM.alterno)}.` : ''}
`)
}

o.push(`## Método

- **Detector**: el de la app, sin copiarlo. Los scripts importan \`app/src/lib/balizas/apriltag.ts\` (AprilTag 3 compilado a WebAssembly, familia tag36h11, **2 bits corregidos**), \`guia.ts\` (regla \`Seguimiento\`) y \`geometria.ts\` (\`medir\`, la distancia que dice la app) con el TypeScript de Node 22. Ajustes de \`detector.ts\`: \`sigma 0\`, \`refinar\`, \`nitidez 0,25\`; cámara supuesta \`camaraTipica(ancho, alto, 66)\`.
- **Lectura válida para la app**: la que \`Seguimiento.valida\` acepta (margen ≥ 20 y, si corrige 2 bits, margen ≥ 40). **Anuncio**: 2 lecturas válidas en 1,5 s.
- **Escena (SIMULADA)** (\`escena.mjs\`): cámara estenopeica con 66° de campo en el lado largo, sin distorsión de lente; el cartel con la maqueta de \`cartel.ts\` (franja amarilla, baliza con su borde blanco, QR de respaldo de 36 mm × ancho/210; sin textos) en 3D a la distancia y el ángulo pedidos, proyectado con homografía sobre **fotogramas reales** de \`evaluacion/videos\` (640×360 escalados con ffmpeg), con supermuestreo 2×2 a 4×4, niveles de papel y tinta al azar (blanco 170–230, negro 20–40), desenfoque óptico gaussiano σ = 0,7 px, ruido gaussiano σ = 2 y redondeo a 8 bits. Cada semilla cambia el fondo, la posición (±4 % del encuadre), el giro (±2°), la inclinación y el balanceo (±4°), los niveles y el ruido.
- **Distancia** = distancia de la cámara al centro de la baliza. La estimada es la de la app: \`medir()\` (traslación de la pose de AprilTag para 1 m × lado real).
- **QR**: la URL de respaldo real (\`urlBaliza(123)\` de \`datos.ts\`, corrección M, ${S?.rejillaQrCartel?.[0]?.zxing?.modulos ?? '—'} módulos de lado). Se apunta al QR (queda en el centro de la imagen) y se lee con **zxing-wasm** (zxing-cpp, \`tryHarder\`) y, como segunda referencia, **jsQR**. (a) QR del mismo lado que el cuadrado negro, en lugar de la baliza; (b) el QR real del cartel.
- **Semillas**: ${S?.semillasPorCaso ?? '—'} por caso en las tablas (12 en las escenas con varias balizas) y ${A?.semillasPorDistancia ?? '—'} por distancia en la búsqueda de alcance. Con pocas escenas por celda la incertidumbre es grande: ${S ? `«100 %» con ${S.semillasPorCaso} escenas es ${S.semillasPorCaso} de ${S.semillasPorCaso}, compatible (intervalo de Clopper-Pearson del 95 %) con una tasa real desde el ${num(100 * Math.pow(0.025, 1 / S.semillasPorCaso), 0)} %` : '—'}${A ? `; con ${A.semillasPorDistancia}, desde el ${num(100 * Math.pow(0.025, 1 / A.semillasPorDistancia), 0)} %` : ''}. Las tablas sirven para ver dónde cae el rendimiento, no para afinar porcentajes.
`)

if (S) {
  o.push(`## 1. Detección por distancia y tamaño (SIMULADO)

Porcentaje de balizas leídas con el número correcto (diezmado 1 / diezmado 2), de frente y en el centro de la imagen. Entre paréntesis, si difiere, el porcentaje de lecturas válidas para la app.
`)
  for (const res of RES) {
    o.push(`**${nombreRes(res)}**\n`)
    o.push(tabla(['Tamaño', ...[1, 3, 5, 10, 15, 20].map((d) => `${d} m`)], TAM.map((f) => [`${f} (${cm[f]} cm)`, ...[1, 3, 5, 10, 15, 20].map((d) => { const x = busca(S.rejilla, { res, formato: f, distancia: d }); return x ? `${dd(x, 'd1')} / ${dd(x, 'd2')}` : '—' })])))
    o.push('')
  }
  const ajenas = S.rejilla.reduce((s, f) => s + f.d1.escenasConNumeroAjeno + f.d2.escenasConNumeroAjeno, 0)
  const escenas = S.rejilla.reduce((s, f) => s + f.d1.escenas + f.d2.escenas, 0)
  o.push(`**Confusión de número**: en ${num(escenas, 0)} análisis de esta rejilla, ${num(ajenas, 0)} con algún número que no estaba en la escena.

**QR en las mismas escenas** (lecturas correctas, zxing / jsQR). Px/módulo = tamaño de un módulo del QR en la imagen.
`)
  for (const res of RES) {
    o.push(`**${nombreRes(res)}**\n`)
    const fila = (grupo, f) => [1, 3, 5, 10].map((d) => { const x = busca(S[grupo], { res, formato: f, distancia: d }); return x ? `${p(x.zxing.pctLectura)} / ${p(x.jsqr.pctLectura)} (${num(x.zxing.pxModulo, 1)} px)` : '—' })
    o.push(tabla(['QR', ...[1, 3, 5, 10].map((d) => `${d} m`)], [...TAM.map((f) => [`(a) mismo lado, ${f} (${cm[f]} cm)`, ...fila('rejillaQrMismoLado', f)]), ...TAM.map((f) => [`(b) del cartel, ${f} (${num(busca(S.rejillaQrCartel, { res, formato: f })?.zxing.ladoQrMm, 0)} mm)`, ...fila('rejillaQrCartel', f)])]))
    o.push('')
  }
}

if (A) {
  o.push(`## 2. Alcance máximo: baliza frente a QR (SIMULADO)

Mayor distancia con ≥ ${num(A.umbral * 100, 0)} % de lecturas (${A.semillasPorDistancia} escenas por distancia). ${A.criterio}
`)
  for (const res of RES) {
    o.push(`**${nombreRes(res)}**\n`)
    o.push(tabla(['Tamaño', 'Baliza, diezmado 1', 'Baliza, diezmado 2', 'QR mismo lado (zxing)', 'QR del cartel (zxing)', 'Baliza ÷ QR mismo lado', 'Baliza ÷ QR del cartel', 'QR mismo lado (jsQR)', 'QR del cartel (jsQR)'], TAM.map((f) => {
      const r = A.resumen.find((x) => x.res === res && x.formato === f)
      return [`${f} (${cm[f]} cm)`, m(r.balizaD1), m(r.balizaD2), m(r.qrMismoLado), m(r.qrCartel), razon(r.razonD1vsQrMismoLado), razon(r.razonD1vsQrCartel), m(r.qrMismoLadoJsqr), m(r.qrCartelJsqr)]
    })))
    o.push('')
  }
  const r2 = A.resumen.filter((x) => x.balizaD1 && x.balizaD2).map((x) => x.balizaD2 / x.balizaD1)
  const rq = A.resumen.filter((x) => x.razonD1vsQrMismoLado).map((x) => x.razonD1vsQrMismoLado)
  const rc = A.resumen.filter((x) => x.razonD1vsQrCartel).map((x) => x.razonD1vsQrCartel)
  o.push(`En estas escenas, el diezmado 2 alcanza entre el ${num(100 * Math.min(...r2), 0)} % y el ${num(100 * Math.max(...r2), 0)} % de la distancia del diezmado 1 (AprilTag 3 busca los cuadriláteros en la imagen reducida pero lee los bits a resolución completa). La baliza llega entre ${num(Math.min(...rq), 1)} y ${num(Math.max(...rq), 1)} veces más lejos que un QR del mismo lado, y entre ${num(Math.min(...rc), 1)} y ${num(Math.max(...rc), 1)} veces más lejos que el QR que lleva el cartel.
`)
}

if (S) {
  const tablaGrupo = (grupo, claveCol, cols, etiqueta, dists) => {
    for (const res of RES) {
      o.push(`**${nombreRes(res)}** (diezmado 1 / diezmado 2)\n`)
      o.push(tabla([etiqueta, ...dists.map((d) => `${d} m`)], cols.map((c) => [c.nombre, ...dists.map((d) => { const x = busca(S[grupo], { res, [claveCol]: c.valor, distancia: d }); return x ? `${dd(x, 'd1')} / ${dd(x, 'd2')}` : '—' })])))
      o.push('')
    }
  }
  o.push(`## 3. Ángulo del cartel (SIMULADO, A4)

Giro del cartel sobre su eje vertical respecto a la línea de visión.
`)
  tablaGrupo('angulo', 'yaw', [0, 30, 45, 60, 70].map((v) => ({ nombre: `${v}°`, valor: v })), 'Giro', [3, 5, 10, 15])
  if (S.anguloQrMismoLado) o.push(`QR del mismo lado (A4, 16 cm) a 2 m y 1920×1080, lecturas zxing por giro: ${S.anguloQrMismoLado.map((x) => `${x.yaw}° ${p(x.zxing.pctLectura)}`).join(' · ')}.\n`)
  o.push(`## 4. Desenfoque de movimiento (SIMULADO, A4)

Núcleo lineal de la longitud indicada en una dirección al azar, sobre toda la imagen (además del desenfoque óptico).
`)
  tablaGrupo('movimiento', 'movimiento', [0, 5, 10, 20].map((v) => ({ nombre: v ? `${v} px` : 'sin movimiento', valor: v })), 'Desenfoque', [3, 5, 10])
  o.push(`## 5. Poca luz (SIMULADO, A4)

La escena se pasa a lineal (gamma 2,2), se multiplica por la exposición, el sensor suma ruido gaussiano σ = 6 (niveles lineales de 8 bits) y se vuelve a gamma: el ruido crece en las sombras, como en un móvil.
`)
  tablaGrupo('pocaLuz', 'exposicion', [1, 0.25, 0.1].map((v) => ({ nombre: v === 1 ? 'normal (σ = 2)' : `×${num(v, 2)} + σ = 6`, valor: v })), 'Exposición', [3, 5, 10])
  o.push(`## 6. Fuera del centro (SIMULADO, A4)

La persona no apunta: la baliza aparece cerca de una esquina (88 % del ancho y 85 % del alto, o simétricos), mirando a la cámara. Sin distorsión de lente: en una cámara estenopeica lo que está en la esquina se ve algo más grande (factor 1/cos θ), por eso la esquina puede salir igual o mejor que el centro; en un móvil real las esquinas están deformadas y peor enfocadas, así que esta tabla es optimista.
`)
  tablaGrupo('fueraCentro', 'posicion', [{ nombre: 'centro', valor: 'centro' }, { nombre: 'esquina', valor: 'esquina' }], 'Posición', [3, 5, 10, 15])
  o.push(`## 7. Varias balizas a la vez (SIMULADO)

4–6 carteles (A4 o A3, números distintos) en celdas distintas de la imagen, a distancias al azar en el intervalo y girados entre −50° y 50°.
`)
  o.push(tabla(['Resolución', 'Distancias', 'Balizas', 'Leídas d1', 'Leídas d2', 'Válidas d1', 'Números ajenos (d1 + d2)'], S.simultaneas.map((x) => [nombreRes(x.res), `${x.dMin}–${x.dMax} m`, num(x.d1.balizas, 0), p(x.d1.pctDeteccion), p(x.d2.pctDeteccion), p(x.d1.pctValidasApp), num(x.d1.escenasConNumeroAjeno + x.d2.escenasConNumeroAjeno, 0)])))
  o.push('')
  const errs = (grupo) => S[grupo].filter((x) => x.d1.errorDistMedianaAbsPct != null)
  o.push(`## 8. Error de la distancia estimada (SIMULADO)

Error relativo de la distancia que diría la app (\`medir()\`) frente a la real, en las lecturas conseguidas. Con la cámara exactamente de 66° (la que supone la app):
`)
  const nombres = { rejilla: 'Distancia × tamaño (§1)', angulo: 'Ángulo (§3)', movimiento: 'Desenfoque de movimiento (§4)', pocaLuz: 'Poca luz (§5)', fueraCentro: 'Fuera del centro (§6)', simultaneas: 'Varias a la vez (§7)' }
  o.push(tabla(['Experimento', 'Resolución', 'Error absoluto (mediana de las medianas por celda)', 'Peor p90 de una celda'], Object.keys(nombres).flatMap((g) => RES.map((res) => {
    const xs = errs(g).filter((x) => x.res === res)
    const med = xs.map((x) => x.d1.errorDistMedianaAbsPct).sort((a, b) => a - b)
    return [nombres[g], nombreRes(res), med.length ? `${num(med[Math.floor((med.length - 1) / 2)], 1)} %` : '—', xs.length ? `${num(Math.max(...xs.map((x) => x.d1.errorDistP90AbsPct)), 1)} %` : '—']
  }))))
  o.push('\nSolo lecturas con diezmado 1. El error es tan pequeño porque la cámara simulada es exactamente la que supone la app; en un móvil, lo que manda es su campo de visión real (tabla siguiente).')
  o.push(`
Si el móvil real no tiene 66° de campo (la app no está calibrada), la distancia se desvía en proporción. A4, 1920×1080, diezmado 1:
`)
  o.push(tabla(['Campo real de la cámara', ...[3, 5, 10].map((d) => `${d} m`)], [60, 66, 75].map((c) => [`${c}°`, ...[3, 5, 10].map((d) => { const x = busca(S.campoReal, { campo: c, distancia: d }); return x ? `${x.d1.sesgoDistMedianoPct > 0 ? '+' : ''}${num(x.d1.sesgoDistMedianoPct, 1)} %` : '—' })])))
  o.push('')
}

if (L) {
  o.push(`## 9. Latencia y recursos (REAL en el ordenador; escenas con balizas SIMULADAS)

Detector de la app en Node ${L.entorno.node} (WebAssembly, un hilo, sin otra carga), ${L.entorno.cpu}. ${L.filas[0]?.medidas ?? '—'} medidas por fila (16 imágenes × 3 vueltas, tras calentar). «RGBA»: las mismas imágenes en RGBA (una vez cada una), con la conversión a gris dentro del WebAssembly, como hace la app con un canvas.
`)
  o.push(tabla(['Resolución', 'Escena', 'Diezmado', 'Mediana', 'p95', 'Mínimo', 'Mediana RGBA', 'Detecciones/imagen'], L.filas.map((f) => [nombreRes(f.res), f.escena, f.diezmado, `${num(f.msMediana)} ms`, `${num(f.msP95)} ms`, `${num(f.msMin)} ms`, `${num(f.msMedianaRgba)} ms`, num(f.deteccionesPorImagen, 2)])))
  if (LN) {
    o.push(`
**En Chrome sin cabeza** (${LN.chrome}, el mismo \`apriltag-wasm.mjs\`, hilo principal de la página, mismas imágenes):
`)
    o.push(tabla(['Resolución', 'Escena', 'Diezmado', 'Mediana', 'p95', 'Mínimo'], LN.filas.map((f) => [nombreRes(f.res), f.escena, f.diezmado, `${num(f.msMediana)} ms`, `${num(f.msP95)} ms`, `${num(f.msMin)} ms`])))
  } else o.push('\nChrome: no medido.')
  const mem = L.memoria
  const t = L.tamanos
  o.push(`
**Recursos**: \`apriltag-wasm.mjs\` ocupa ${num(t.mjsBytes / 1024, 0)} KiB (${num(t.mjsGzipBytes / 1024, 0)} KiB con gzip) y lleva dentro el \`.wasm\` de ${t.wasmBytes ? `${num(t.wasmBytes / 1024, 0)} KiB (${num(t.wasmGzipBytes / 1024, 0)} KiB con gzip)` : 'tamaño no medido'}. Memoria del WebAssembly tras analizar 1920×1080: ${num(mem.memoriaWasmTras1080pMB, 1)} MiB${LN ? ` (en Chrome, tras todas las imágenes de la medida: ${num(LN.memoriaWasmMB, 1)} MiB)` : ''}. En un proceso de Node limpio (\`memoria.mjs\`): RSS ${num(mem.antes.rssMB, 0)} MiB antes de cargar el detector, ${num(mem.creado.rssMB, 0)} MiB tras crearlo y ${num(mem.tras1080pGrisYRgba.rssMB, 0)} MiB tras analizar un fotograma de 1920×1080 en gris y en RGBA.

**Carga del ordenador durante la medida** (compartido con otros agentes; se mide para poder leer las cifras): ${L.carga ? `Node: ${num(L.carga.nucleosOcupadosMedia, 1)} de ${L.carga.nucleos} hilos ocupados de media, ${num(L.carga.deOtrosProcesos, 1)} de otros procesos` : 'no registrada'}${LN?.carga ? `; Chrome: ${num(LN.carga.nucleosOcupadosMedia, 1)} ocupados de media, Chrome incluido` : ''}. Con más carga, las medianas suben.

En un móvil será más lento que en este ordenador: estas cifras no sustituyen a una medida en el teléfono.
`)
}

if (F) {
  const ft = F.totales
  o.push(`## 10. Falsos positivos en vídeo real (REAL)

${F.notas}
`)
  o.push(tabla(['Vídeo', 'Resolución', 'Fotogramas', 'Detecciones d1', 'Detecciones d2', 'Válidas (d1 + d2)', 'Anuncios (alterno)', 'Anuncios (solo d1)', 'Anuncios (solo d2)'], F.filas.map((f) => [f.video, nombreRes(f.res), num(f.fotogramas, 0), num(f.detD1, 0), num(f.detD2, 0), num(f.validasD1 + f.validasD2, 0), num(f.anunciosAlterno, 0), num(f.anunciosSoloD1, 0), num(f.anunciosSoloD2, 0)])))
  const ej = F.filas.flatMap((f) => f.ejemplos.map((e) => `nº ${e.numero} (${f.video}, ${nombreRes(f.res)}, fotograma ${e.fotograma}, ${e.hamming} bits corregidos, margen ${num(e.margen, 1)}, ${e.valida ? 'válida' : 'rechazada por la regla de la app'})`))
  o.push(`
**Total**: ${num(ft.analisis, 0)} análisis, ${num(ft.detD1 + ft.detD2, 0)} detecciones en bruto, ${num(ft.validasD1 + ft.validasD2, 0)} válidas y ${num(ft.anunciosAlterno + ft.anunciosSoloD1 + ft.anunciosSoloD2, 0)} anuncios.${ej.length ? ` Detecciones en bruto: ${ej.join('; ')}.` : ''} Son solo 4 vídeos (unos ${num(ft.fotogramasPorResolucion / 10 / 60, 1)} minutos de calle): no demuestra que no haya falsos positivos en otros lugares (carteles con cuadrículas, rejas, azulejos…).
`)
}

if (V) {
  o.push(`## 11. Vídeo de acercamiento (SIMULADO, medido con el detector REAL)

${V.notas} ${V.fotogramas} fotogramas a ${V.fps} fps (${nombreRes(`${V.W}x${V.H}`)}), cámara de 15 a 1 m con vaivén de la mano, rebote del paso y desenfoque de movimiento (exposición 1/60 s). Archivo: \`${V.archivo}\` (no está en el repositorio; se regenera con \`npm run video\`), con su verdad fotograma a fotograma (\`acercamiento-verdad.json\`) y lo que leyó el detector en Node en cada fotograma (\`acercamiento-node.json\`) a su lado.

- Primera detección de la baliza principal: ${m(V.primeraDeteccionM.d1)} (diezmado 1), ${m(V.primeraDeteccionM.d2)} (diezmado 2). Primera lectura válida: ${m(V.primeraValidaM.d1)} / ${m(V.primeraValidaM.d2)}.
- Primer anuncio con la regla de la app: ${m(V.primerAnuncioM.alterno)} (diezmados alternos, como \`detector.ts\`), ${m(V.primerAnuncioM.d1)} (solo diezmado 1), ${m(V.primerAnuncioM.d2)} (solo diezmado 2).
- Balizas laterales anunciadas (modo alterno): ${V.lateralesAnunciadas.alterno.map((x) => `nº ${x.numero} ${x.anunciadaEnFotograma == null ? 'no anunciada' : `en el fotograma ${x.anunciadaEnFotograma}, a ${m(x.distanciaVerdad)}`}`).join('; ')}. Números ajenos leídos: ${V.numerosAjenos.d1} (d1) y ${V.numerosAjenos.d2} (d2).
`)
  o.push(tabla(['Tramo', 'Fotogramas', 'Detección d1', 'Detección d2', 'Válidas d1', 'Válidas d2', 'Error de distancia (mediana, d1)', 'Desenfoque mediano'], V.tramos.map((t) => [t.tramo, t.fotogramas, p(t.pctD1), p(t.pctD2), p(t.pctValidaD1), p(t.pctValidaD2), t.errorDistMedianoPctD1 == null ? '—' : `${num(t.errorDistMedianoPctD1, 1)} %`, `${num(t.desenfoqueMedianoPx, 1)} px`])))
  o.push('')
}

o.push(`## Qué es simulado y qué no

| Parte | ¿Real o simulada? |
|---|---|
| Detector (AprilTag 3 en WebAssembly), envoltorio \`apriltag.ts\`, regla \`Seguimiento\` y \`medir()\` | **Real**: el código de la app, importado sin copiarlo |
| Lectores de QR (zxing-wasm = zxing-cpp; jsQR) | **Reales** |
| Imágenes con balizas o QR (secciones 1–8 y 11) | **Simuladas**: cartel plano perfecto proyectado sobre fotogramas reales; cámara estenopeica sin distorsión, sin enfoque automático, sin compresión de vídeo, sin HDR ni reducción de ruido del móvil, sin reflejos, sombras, suciedad ni curvatura del papel; desenfoque, ruido y poca luz con modelos sencillos; textos del cartel sin dibujar |
| Fondos | **Reales** (4 vídeos de calle de 640×360; a 1280×720 y 1920×1080 están escalados, con menos detalle fino que una cámara de esa resolución) |
| Falsos positivos (sección 10) | **Reales** (todos los fotogramas de los 4 vídeos; escalados para 1280×720 y 1920×1080) |
| Latencia (sección 9) | **Real** en un ordenador de sobremesa (Node y Chrome); **no** en un móvil |
| Vídeo de acercamiento (sección 11) | **Simulado** (fondo real en movimiento, carteles y cámara simulados) |

Consecuencia: los alcances de este informe son un **techo** para un cartel limpio, bien iluminado y de frente; en la calle real serán menores. Las comparaciones baliza/QR son justas entre sí (misma escena, mismo renderizador), pero tampoco son medidas físicas.

## Qué falta: pruebas físicas con móvil e impresión real (no realizadas)

No se ha hecho ninguna de estas pruebas; ninguna cifra de este informe sale de ellas:

1. Imprimir los carteles A5–A2 (papel mate y brillante) y medir con 2–3 móviles reales (gama baja y alta, Android e iPhone) el alcance a 0°, 30°, 45°, 60° y 70°, de día, a contraluz, de noche con farolas y con lluvia.
2. Medir la latencia y la batería de la app en esos móviles (fotogramas por segundo reales del escáner, temperatura tras 10 minutos).
3. Calibrar el campo de visión de cada móvil (o leerlo del sistema) y medir el error de distancia real con cinta métrica.
4. Recorridos con personas ciegas o con baja visión: tiempo hasta encontrar la baliza, aciertos de dirección y distancia anunciadas, y comparación con el QR.
5. Falsos positivos en más horas de vídeo real de Alicante (fachadas, rejas, azulejos, vallas de obra con logotipos).
6. Durabilidad del cartel en la calle (sol, lluvia, pintadas) y legibilidad tras semanas.

## Comparación con NaviLens

<!-- NAVILENS -->

*Pendiente: el constructor rellenará esta sección con las cifras publicadas de NaviLens (con sus fuentes). Este informe no da cifras de NaviLens.*

## Archivos

- Scripts: \`evaluacion/balizas/\` (\`experimentos.mjs\`, \`escena.mjs\`, \`trabajador.mjs\`, \`comun.mjs\`, \`video-acercamiento.mjs\`, \`latencia-navegador.mjs\`, \`informe.mjs\`, \`memoria.mjs\`, \`ver-escena.mjs\` para mirar escenas sueltas). \`app-chrome.mjs\` es de otro agente (la app real en Chrome con este vídeo) y no forma parte de estos resultados.
- Resultados en bruto: \`evaluacion/balizas/resultados/\` (${['sinteticos', 'alcance', 'falsos-positivos', 'latencia', 'latencia-navegador', 'acercamiento'].filter((n) => existsSync(path.join(RESULTADOS, `${n}.json`))).map((n) => `\`${n}.json\``).join(', ')}).
- Vídeo de acercamiento: \`/home/wentaohu/Descargas/aquapath-senales-build/acercamiento.y4m\` (fuera del repositorio).
`)

writeFileSync(path.join(RAIZ, 'docs/v2/balizas-resultados.md'), o.join('\n'))
console.log('escrito docs/v2/balizas-resultados.md')
