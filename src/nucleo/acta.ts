// Acta de comprobación y apertura de un tramo (IT-19, C3-09, DF-126).
// PROPUESTA DE MODELO: sin firma electrónica ni revisión jurídica no tiene validez como documento oficial.
import { estadoEfectivo } from '../dominio/estados'
import { comprobarTramo } from '../dominio/reglas'
import { NOMBRE_FIRME, NOMBRE_SEMAFORO, type Estado, type Tramo } from '../dominio/tipos'
import { sha256, verificarCadena } from './huella'

const esc = (v: unknown) =>
  String(v ?? '—').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const sino = (v: boolean | null | undefined) => (v === true ? 'Sí' : v === false ? 'No' : 'Sin medir')
const fecha = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Madrid' }) : '—'
const fila = (k: string, v: unknown) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`

export function actaDeTramo(e: Estado, t: Tramo, ahora: Date): string {
  const nombre = (id: string) => e.nodos.find((n) => n.id === id)?.nombre ?? id
  const hallazgos = comprobarTramo(t)
  const registro = e.auditoria.filter((a) => a.que.includes(t.id))
  const cadena = verificarCadena(e.auditoria)
  const v = t.vallado && t.vallado !== 'no_aplica' ? t.vallado : null
  const s = t.senalizacion && t.senalizacion !== 'no_aplica' ? t.senalizacion : null

  const cuerpo = `
<h1>Acta de comprobación y apertura de paso accesible</h1>
<p class="aviso"><strong>Propuesta de modelo (AquaPath, prototipo).</strong> Sin firma electrónica, sellado de tiempo ni revisión
jurídica no tiene validez como documento oficial. ${e.obra.datosFicticios ? '<strong>Datos ficticios de demostración.</strong>' : ''}</p>
<h2>Obra y tramo</h2>
<table>${[
    fila('Obra', e.obra.nombre),
    fila('Orden de trabajo', e.obra.ordenTrabajo),
    fila('Tramo', `${t.id} · ${t.nombre}`),
    fila('Entre', `${nombre(t.nodos[0])} y ${nombre(t.nodos[1])}`),
    fila('Longitud', `${t.distanciaM} m`),
    fila('Estado en la fecha del acta', estadoEfectivo(t, ahora)),
  ].join('')}</table>
<h2>Medición</h2>
<table>${[
    fila('Medido el', fecha(t.medidoEn)),
    fila('Medido por', t.medidoPor ?? 'Sin anotar'),
    fila('Anchura libre mínima', t.anchuraLibreMinCm === null ? 'Sin medir' : `${t.anchuraLibreMinCm} cm`),
    fila('Altura libre', t.alturaLibreCm === null ? 'Sin medir' : `${t.alturaLibreCm} cm`),
    fila('Pendiente transversal', t.pendienteTransversalPct === null ? 'Sin medir' : `${t.pendienteTransversalPct} %`),
    ...t.sentidos.map((x) => fila(`Pendiente de ${nombre(x.desde)} a ${nombre(x.hasta)}`, x.pendientePct === null ? 'Sin medir' : `${x.pendientePct} %`)),
    fila('Escalones', t.escalones ?? 'Sin medir'),
    fila('Firme', t.firme ? NOMBRE_FIRME[t.firme] : 'Sin medir'),
    fila('Sitio para dar la vuelta en el tramo', sino(t.espacioGiro)),
    fila('Alumbrado público suficiente de noche', sino(t.alumbrado)),
    fila('Banco o zona para parar', sino(t.descanso)),
    ...(t.esCruce && t.cruce
      ? [
          ...t.nodos.map((n) => fila(`Rebaje del bordillo en ${nombre(n)}`, sino(t.cruce!.rebajes[n]))),
          fila('Pavimento táctil en el cruce', sino(t.cruce.pavimentoTactil)),
          fila('Semáforo', t.cruce.semaforo ? NOMBRE_SEMAFORO[t.cruce.semaforo] : 'Sin medir'),
          fila('Cruce provisional o por la calzada', sino(t.cruce.provisional)),
          fila('Autorización del cruce provisional', t.cruce.autorizacion ?? '—'),
        ]
      : []),
    fila('Vallado', v ? `${v.alturaCm} cm; estable ${sino(v.estableYRigido)}; sin aristas ${sino(v.sinAristas)}; detectable ${sino(v.detectable)}; bases fuera ${sino(v.basesFuera)}; contraste ${sino(v.contraste)}; señales en ${v.senalesEnM.join(', ')} m` : 'Sin medir'),
    fila('Señalización', s ? `fondo de obra ${sino(s.fondoObra)}; reflectante ${sino(s.reflectante)}; luz de noche ${sino(s.luzNocturna)}` : 'Sin medir'),
  ].join('')}</table>
<h2>Comprobación de reglas</h2>
${hallazgos.length ? `<ul>${hallazgos.map((h) => `<li><strong>${esc(h.regla)}</strong> (${h.severidad === 'bloquea' ? 'bloquea' : 'se justifica'}): ${esc(h.mensaje)}</li>`).join('')}</ul>` : '<p>Cumple todas las reglas programadas.</p>'}
${t.justificaciones.length ? `<h3>Excepciones aprobadas</h3><table><tr><th>Regla</th><th>Motivo</th><th>Alternativa</th><th>Aprobada por</th></tr>${t.justificaciones.map((j) => `<tr><td>${esc(j.regla)}</td><td>${esc(j.motivo)}</td><td>${esc(j.alternativa)}</td><td>${esc(j.aprobadoPor)}</td></tr>`).join('')}</table>` : ''}
<h2>Declaración y responsables</h2>
<table>${[
    fila('Declaración de paso seguro y accesible (R-17)', t.pasoSeguroYAccesible ? 'Sí' : 'No declarada'),
    fila('Validado por', t.validadoPor ? `${t.validadoPor.quien} · ${t.validadoPor.cargo} · ${t.validadoPor.identificador}` : 'Sin validar'),
    fila('Validado el', fecha(t.validadoPor?.en)),
    fila('Fecha de revisión publicada', fecha(t.revisadoEn)),
    fila('Válido hasta', fecha(t.validoHasta)),
    ...(t.reabiertoPor ? [fila('Último cierre reabierto por', `${t.reabiertoPor.quien} · ${t.reabiertoPor.cargo} · ${t.reabiertoPor.identificador} · ${fecha(t.reabiertoPor.en)}`)] : []),
  ].join('')}</table>
<h2>Registro del tramo</h2>
<table><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Huella</th></tr>${registro
    .slice(0, 50)
    .map((a) => `<tr><td>${esc(fecha(a.cuando))}</td><td>${esc(a.quien)}</td><td>${esc(a.que)}</td><td><code>${esc(a.huella?.slice(0, 16))}…</code></td></tr>`)
    .join('')}</table>
<p>Cadena de huellas del registro completo: ${cadena.integra ? 'íntegra' : `<strong>ROTA en ${esc(fecha(cadena.rotaEn))}</strong>`} (${cadena.entradas} entradas).
Última huella: <code>${esc(e.auditoria[0]?.huella)}</code></p>
<p>Emitida el ${esc(fecha(ahora.toISOString()))}.</p>`
  const huellaActa = sha256(cuerpo)
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Acta ${esc(t.id)} · ${esc(e.obra.nombre)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#111;line-height:1.45}
table{border-collapse:collapse;width:100%;margin:.5rem 0}th,td{border:1px solid #555;padding:.35rem .5rem;text-align:left;vertical-align:top}
.aviso{border:3px solid #8a1212;padding:.75rem;background:#fdeaea}code{word-break:break-all}</style></head><body>${cuerpo}
<p>Huella SHA-256 de esta acta: <code>${huellaActa}</code></p>
<p>Firma de quien valida: ____________________ &nbsp; Firma del coordinador de seguridad y salud: ____________________</p>
</body></html>`
}
