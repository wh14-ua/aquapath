// Indicadores operativos calculados del estado de la obra (IT-24, C3-12, DF-140).
// Son datos de la demo mientras no haya piloto. Los de personas (recorridos completados, errores, satisfacción)
// solo salen de las sesiones del protocolo de pruebas: aquí no se calculan.
import { estadoEfectivo } from './estados'
import type { Estado, EstadoTramo } from './tipos'

const minutos = (desde: string, hasta: string) => (Date.parse(hasta) - Date.parse(desde)) / 60_000
const media = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

export interface Indicadores {
  avisos: number
  conAcuse: number
  minutosHastaAcuse: number | null
  escalados: number
  peligros: number
  peligrosResueltos: number
  minutosHastaResolverPeligro: number | null
  tramos: Record<EstadoTramo, number>
  cierresSinAsegurar: number
}

export function indicadores(e: Estado, ahora: Date): Indicadores {
  // Solo avisos que vienen de fuera (peatones y sensores); las tareas internas no cuentan.
  const avisos = e.incidencias.filter((i) => i.origen === 'peaton' || i.origen === 'sensor')
  const peligros = avisos.filter((i) => i.peligro)
  const resueltos = peligros.filter((i) => i.estado === 'resuelta' && i.resueltaEn)
  const tramos = { pendiente: 0, validado: 0, sin_verificar: 0, caducado: 0, cerrado: 0 }
  for (const t of e.tramos) tramos[estadoEfectivo(t, ahora)]++
  return {
    avisos: avisos.length,
    conAcuse: avisos.filter((i) => i.recibidaEn).length,
    minutosHastaAcuse: media(avisos.filter((i) => i.recibidaEn).map((i) => minutos(i.creadaEn, i.recibidaEn!))),
    escalados: avisos.filter((i) => i.escalada).length,
    peligros: peligros.length,
    peligrosResueltos: resueltos.length,
    minutosHastaResolverPeligro: media(resueltos.map((i) => minutos(i.creadaEn, i.resueltaEn!))),
    tramos,
    cierresSinAsegurar: e.tramos.filter((t) => t.estado === 'cerrado' && !t.cierre?.aseguradoEn).length,
  }
}
