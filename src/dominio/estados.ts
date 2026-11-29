// Transiciones de un tramo. Funciones puras: devuelven un tramo nuevo.
// Ninguna transición automática llega a «validado».
import { puedeValidar } from './reglas'
import type { Cierre, Declaracion, EstadoTramo, Identidad, Justificacion, Medidas, Motivo, Tramo } from './tipos'

export const VALIDEZ_HORAS = 28 // 24 h entre revisiones y 4 h de margen (propuesta)

export class ErrorDeEstado extends Error {}

const sumarHoras = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000).toISOString()

export function estadoEfectivo(
  t: { estado: EstadoTramo; validoHasta: string | null },
  ahora: Date,
): EstadoTramo {
  if (t.estado === 'validado' && (!t.validoHasta || new Date(t.validoHasta) <= ahora)) return 'caducado'
  return t.estado
}

export function medir(t: Tramo, medidas: Medidas, pendientes: (number | null)[], ahora: Date): Tramo {
  if (t.estado === 'cerrado') throw new ErrorDeEstado('El tramo está cerrado: ábrelo antes de medir.')
  return {
    ...t,
    ...medidas,
    sentidos: t.sentidos.map((s, i) => ({ ...s, pendientePct: pendientes[i] ?? null })),
    estado: 'pendiente',
    motivoEstado: null,
    justificaciones: [],
    medidoEn: ahora.toISOString(),
    revisadoEn: null,
    validoHasta: null,
  }
}

export function validar(
  t: Tramo,
  justificaciones: Justificacion[],
  ahora: Date,
  declaracion: Declaracion,
): Tramo {
  if (t.estado !== 'pendiente') throw new ErrorDeEstado('Solo se valida un tramo medido y pendiente.')
  if (!t.medidoEn || (t.ultimoEventoEn && t.medidoEn <= t.ultimoEventoEn))
    throw new ErrorDeEstado('Hace falta una medición posterior al último aviso.')
  // La revisión es la visita a la calle: validar más tarde no la rejuvenece (DEC-10).
  const validoHasta = sumarHoras(new Date(t.medidoEn), VALIDEZ_HORAS)
  if (new Date(validoHasta) <= ahora)
    throw new ErrorDeEstado(`La medición tiene ${VALIDEZ_HORAS} horas o más: vuelve a medir antes de validar.`)
  if (!declaracion.segura || !declaracion.quien.trim())
    throw new ErrorDeEstado(
      'No se puede validar. R-17: hay que declarar, con nombre, que el paso es seguro y accesible. Si no puede declararse, ciérralo.',
    )
  exigirIdentidad(declaracion, 'validar')
  const r = puedeValidar(t, justificaciones)
  if (!r.ok) {
    const motivos = r.hallazgos
      .filter((h) => h.severidad === 'bloquea' || r.faltanJustificar.includes(h.regla))
      .map((h) => `${h.regla}: ${h.mensaje}`)
    throw new ErrorDeEstado(`No se puede validar. ${motivos.join(' ')}`)
  }
  const usadas = justificaciones.filter((j) => r.hallazgos.some((h) => h.regla === j.regla))
  return {
    ...t,
    estado: 'validado',
    motivoEstado: null,
    pasoSeguroYAccesible: true,
    justificaciones: usadas,
    revisadoEn: t.medidoEn,
    validoHasta,
    cierre: null,
    validadoPor: { quien: declaracion.quien.trim(), cargo: declaracion.cargo.trim(), identificador: declaracion.identificador.trim(), en: ahora.toISOString() },
  }
}

/** Validar y reabrir exigen cargo e identificador profesional además del nombre (IT-19, C3-09). */
export function exigirIdentidad(i: Partial<Identidad>, accion: string) {
  if (!i.quien?.trim() || !i.cargo?.trim() || !i.identificador?.trim())
    throw new ErrorDeEstado(
      `Para ${accion} hace falta el nombre, el cargo y el identificador profesional (nº de colegiado o de empleado; no el DNI) de quien responde.`,
    )
}

/** «Sigue igual»: renueva la vigencia sin cambiar datos. Requiere estar en la calle. */
export function confirmarSigueIgual(t: Tramo, ahora: Date): Tramo {
  if (t.estado !== 'validado' && t.estado !== 'caducado')
    throw new ErrorDeEstado('«Sigue igual» solo sirve para un tramo validado o caducado.')
  return { ...t, estado: 'validado', revisadoEn: ahora.toISOString(), validoHasta: sumarHoras(ahora, VALIDEZ_HORAS) }
}

/** Un aviso marca el tramo en cualquier estado salvo «cerrado». */
export function registrarEvento(t: Tramo, motivo: Motivo, ocurridoEn: Date): Tramo {
  if (t.estado === 'cerrado') return t
  const cuando = ocurridoEn.toISOString()
  // Un aviso anterior a la última medición ya está recogido en ella.
  if (t.medidoEn && cuando < t.medidoEn) return t
  const ultimo = t.ultimoEventoEn && t.ultimoEventoEn > cuando ? t.ultimoEventoEn : cuando
  return { ...t, estado: 'sin_verificar', motivoEstado: motivo, ultimoEventoEn: ultimo, validoHasta: null }
}

export function cerrar(t: Tramo): Tramo {
  return {
    ...t,
    estado: 'cerrado',
    motivoEstado: 'manual',
    validoHasta: null,
    cierre: {
      puntoConGiro: false,
      pavimentoAdvertencia: false,
      accesoViviendas: false,
      avisoSonoro: false,
      cruceAlternativo: null,
      aseguradoEn: null,
    },
  }
}

export function confirmarCierre(
  t: Tramo,
  c: Omit<Cierre, 'aseguradoEn' | 'cerradoEn' | 'escalado'>,
  ahora: Date,
): Tramo {
  if (t.estado !== 'cerrado') throw new ErrorDeEstado('Primero hay que cerrar el tramo.')
  const faltan = [
    !c.puntoConGiro && 'valla donde todavía se puede girar',
    !c.pavimentoAdvertencia && 'pavimento de botones delante',
    !c.accesoViviendas && 'acceso a las viviendas',
    !c.avisoSonoro && 'aviso sonoro colocado',
  ].filter(Boolean)
  // Si estaba asegurado y deja de estarlo, el plazo vuelve a contar.
  const sePierde = Boolean(t.cierre?.aseguradoEn) && faltan.length > 0
  const cierre: Cierre = {
    ...t.cierre,
    ...c,
    aseguradoEn: faltan.length ? null : ahora.toISOString(),
    ...(sePierde && { cerradoEn: ahora.toISOString(), escalado: false }),
  }
  return { ...t, cierre }
}

export function reabrir(t: Tramo, quien: Identidad, ahora: Date): Tramo {
  if (t.estado !== 'cerrado') throw new ErrorDeEstado('El tramo no está cerrado.')
  exigirIdentidad(quien, 'reabrir')
  return {
    ...t,
    estado: 'pendiente',
    motivoEstado: null,
    medidoEn: null,
    justificaciones: [],
    cierre: null,
    reabiertoPor: { quien: quien.quien.trim(), cargo: quien.cargo.trim(), identificador: quien.identificador.trim(), en: ahora.toISOString() },
  }
}
