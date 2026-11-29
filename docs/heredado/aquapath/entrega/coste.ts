// Cálculo del coste por obra. Cambia un supuesto aquí y ejecuta, desde la carpeta del proyecto:
//   npx tsx docs/entrega/coste.ts
// Reescribe las tablas de coste.md. No cambies las tablas a mano.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** F: precio publicado · P: documentos del proyecto, sin contrastar · S: supuesto nuestro. */
type Origen = 'F' | 'P' | 'S'
interface Dato {
  nombre: string
  valor: number
  unidad: string
  origen: Origen
  nota: string
}
const dato = (nombre: string, valor: number, unidad: string, origen: Origen, nota: string): Dato => ({ nombre, valor, unidad, origen, nota })

const PRECIOS = {
  hora: dato('Hora de trabajo', 23.92, '€/h', 'F', '[1] Coste laboral total en construcción'),
  panel: dato('Panel con soporte, por uso', 15.96, '€', 'F', '[2] Referencia: señal provisional con caballete, 5 usos'),
  piezas: dato('Piezas impresas de una cara, por obra', 6, '€', 'S', 'Flecha, texto, código y referencia'),
  placa: dato('Placa baja con relieve y braille', 40, '€', 'S', 'Compra'),
  franja: dato('Franja táctil provisional', 30, '€/m', 'S', 'Compra'),
  valla: dato('Valla peatonal, por metro y uso', 3.87, '€/m', 'F', '[3] Amortizada en 20 usos, con su colocación'),
  botones: dato('Pavimento de botones', 60, '€/m²', 'S', 'Compra'),
  aviso: dato('Aparato de aviso sonoro', 150, '€', 'S', 'Compra; no hemos encontrado un producto equivalente'),
  baterias: dato('Baterías de un aviso, por obra', 3, '€', 'S', ''),
  usos: dato('Usos de placa, franja y pavimento', 5, 'obras', 'S', 'Igual que la señal de [2]'),
  usosAparato: dato('Usos de aviso sonoro y sensor', 10, 'obras', 'S', ''),
  mantenimiento: dato('Mantenimiento y repuestos', 10, '% del material por mes empezado', 'S', ''),
  alojamiento: dato('Alojamiento', 25, '€/mes', 'F', '[4] Plan de 25 $; tomamos 1 $ = 1 €'),
  obras: dato('Obras a la vez que comparten la cuota', 10, 'obras', 'S', ''),
  sms: dato('SMS', 0.05, '€', 'S', '[5] Orden de magnitud; destino sin confirmar'),
  codigoNaviLens: dato('Código NaviLens', 0.5, '€/mes', 'F', '[6] 100 códigos por 49,99 €, sin impuestos'),
  sensorMin: dato('Sensor de valla, mínimo', 46, '€', 'P', 'Componentes de laboratorio'),
  sensorMax: dato('Sensor de valla, máximo', 137, '€', 'P', 'Componentes de laboratorio'),
  linea: dato('Conectividad de un sensor', 3, '€/mes', 'S', ''),
  minTramo: dato('Medir y validar un tramo', 20, 'min', 'S', 'Los dos sentidos'),
  minCara: dato('Comprobar un código por otra persona', 5, 'min', 'S', ''),
  minRevision: dato('Tiempo que añade cada revisión, por tramo', 2, 'min', 'S', 'La visita ya se hace hoy'),
}

const PERFILES = ['Urgencia', 'Acometida', 'Obra media', 'Gran obra'] as const
type Perfil = [number, number, number, number]
/** Cantidades supuestas de cada perfil, en el orden de PERFILES. */
const OBRA: Record<string, [string, Perfil]> = {
  dias: ['Duración (días)', [2, 3, 60, 270]],
  caras: ['Caras de panel', [4, 4, 10, 30]],
  tramos: ['Tramos', [2, 2, 6, 18]],
  valla: ['Valla añadida (m)', [5, 5, 20, 60]],
  franja: ['Franja táctil (m)', [3, 3, 10, 30]],
  extremos: ['Extremos de cierre', [2, 2, 2, 6]],
  montaje: ['Montar y retirar el kit (horas de persona)', [0.75, 1, 8, 24]],
  visitas: ['Revisiones al día', [2, 1, 1, 2]],
  atencion: ['Atención, llamadas y visitas (horas en toda la obra)', [1, 1, 9, 116]],
  sms: ['SMS enviados', [20, 20, 100, 400]],
  sensores: ['Sensores de valla (opcional)', [0, 0, 1, 3]],
}

const v = (clave: keyof typeof PRECIOS) => PRECIOS[clave].valor
const q = (clave: string, i: number) => OBRA[clave][1][i]

interface Variante {
  minRevision?: number
  /** Si cada revisión exige ir expresamente: minutos de desplazamiento, además de los de cada tramo. */
  minDesplazamiento?: number
  /** Factor sobre los precios supuestos de material. */
  material?: number
}

function calcular(i: number, x: Variante = {}) {
  const f = x.material ?? 1
  const meses = q('dias', i) / 30
  const paneles = q('caras', i) * (v('panel') + f * (v('piezas') + v('placa') / v('usos'))) + (q('franja', i) * f * v('franja')) / v('usos')
  const vallas = q('valla', i) * v('valla') + (q('extremos', i) * f * v('botones')) / v('usos')
  const avisos = q('extremos', i) * f * (v('aviso') / v('usosAparato') + v('baterias'))
  const montaje = (q('montaje', i) + (q('tramos', i) * v('minTramo') + q('caras', i) * v('minCara')) / 60) * v('hora')
  const minutos = q('tramos', i) * (x.minRevision ?? v('minRevision')) + (x.minDesplazamiento ?? 0)
  const revisiones = ((q('dias', i) * q('visitas', i) * minutos) / 60) * v('hora')
  const atencion = q('atencion', i) * v('hora')
  const mantenimiento = (paneles + vallas + avisos) * (v('mantenimiento') / 100) * Math.max(1, Math.ceil(meses))
  const alojamiento = (v('alojamiento') / v('obras')) * meses + q('sms', i) * v('sms')
  const filas: [string, string, number][] = [
    ['Paneles, placas y franja', 'Compra ÷ usos × unidades', paneles],
    ['Vallas adicionales y pavimento de botones', 'Igual', vallas],
    ['Aviso sonoro', 'Compra ÷ usos + baterías', avisos],
    ['Códigos', 'QR propios', 0],
    ['Montaje y medición', 'Horas × coste por hora', montaje],
    ['Revisiones', 'Visitas × tiempo añadido × coste', revisiones],
    ['Atención, llamadas y visitas', 'Horas × coste', atencion],
    ['Mantenimiento y repuestos', 'Porcentaje del material', mantenimiento],
    ['Alojamiento y notificaciones', 'Cuota repartida + SMS', alojamiento],
  ]
  const total = filas.reduce((n, [, , c]) => n + c, 0)
  const trabajo = montaje + revisiones + atencion
  const naviLens = q('caras', i) * v('codigoNaviLens') * meses
  const sensor = (precio: number) => q('sensores', i) * (precio / v('usosAparato') + v('linea') * meses)
  return { filas, total, trabajo, naviLens, sensorMin: sensor(v('sensorMin')), sensorMax: sensor(v('sensorMax')) }
}

const numero = (n: number, decimales = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: decimales, useGrouping: true })
const euros = (n: number) => `${numero(Math.round(n))} €`
const tabla = (cabecera: string[], filas: string[][]) =>
  [cabecera, cabecera.map(() => '---'), ...filas].map((f) => `| ${f.join(' | ')} |`).join('\n')
const porPerfil = (f: (i: number) => string) => PERFILES.map((_, i) => f(i))

const resultados = PERFILES.map((_, i) => calcular(i))
const bloques: Record<string, string> = {
  resumen: tabla(
    ['', ...PERFILES],
    [
      ['Duración supuesta (días)', ...porPerfil((i) => numero(q('dias', i)))],
      ['**Total por obra**', ...porPerfil((i) => `**${euros(resultados[i].total)}**`)],
      ['Por día', ...porPerfil((i) => euros(resultados[i].total / q('dias', i)))],
      ['Parte que es tiempo de personas', ...porPerfil((i) => `${Math.round((100 * resultados[i].trabajo) / resultados[i].total)} %`)],
    ],
  ),
  detalle: tabla(
    ['Concepto', 'Cálculo', ...PERFILES],
    [
      ...resultados[0].filas.map(([concepto, como], n) => [concepto, como, ...porPerfil((i) => euros(resultados[i].filas[n][2]))]),
      ['**Total sin opcionales**', '', ...porPerfil((i) => `**${euros(resultados[i].total)}**`)],
      ['Opcional: códigos NaviLens', 'Caras × cuota × meses', ...porPerfil((i) => euros(resultados[i].naviLens))],
      ['Opcional: sensores y conectividad', 'Compra ÷ usos + línea', ...porPerfil((i) => (q('sensores', i) ? `${euros(resultados[i].sensorMin)} a ${euros(resultados[i].sensorMax)}` : 'Sin sensores'))],
    ],
  ),
  sensibilidad: tabla(
    ['Si cambia…', ...PERFILES],
    (
      [
        ['Nada (base)', {}],
        ['Cada revisión añade 5 min por tramo', { minRevision: 5 }],
        ['Cada revisión exige además 30 min de desplazamiento', { minDesplazamiento: 30 }],
        ['El material supuesto cuesta el doble', { material: 2 }],
      ] as [string, Variante][]
    ).map(([texto, x]) => [texto, ...porPerfil((i) => euros(calcular(i, x).total))]),
  ),
  cantidades: tabla(['Cantidad', ...PERFILES], Object.values(OBRA).map(([nombre, valores]) => [nombre, ...valores.map((n) => numero(n, 2))])),
  precios: tabla(
    ['Dato', 'Valor', 'Origen', 'De dónde sale'],
    Object.values(PRECIOS).map((d) => [d.nombre, `${numero(d.valor, 2)} ${d.unidad}`, d.origen, d.nota || '-']),
  ),
}

const ruta = fileURLToPath(new URL('coste.md', import.meta.url))
let texto = readFileSync(ruta, 'utf8')
for (const [nombre, contenido] of Object.entries(bloques)) {
  const marca = new RegExp(`(<!-- ${nombre} -->\\n)[\\s\\S]*?(<!-- /${nombre} -->)`)
  if (!marca.test(texto)) throw new Error(`Falta la marca «${nombre}» en coste.md`)
  texto = texto.replace(marca, (_, abre, cierra) => `${abre}\n${contenido}\n\n${cierra}`)
}
writeFileSync(ruta, texto)
console.log(bloques.resumen)
console.log(bloques.sensibilidad)
