// Operaciones de la obra: lo que antes hacía el servidor, sin HTTP ni Node.
// Lo usan el servidor (servidor/app.ts) y el modo autónomo del navegador (src/web/local.ts).
import * as estados from '../dominio/estados'
import { crearPublicacion, mensajeDeCierre, MENSAJE_CORTADO } from '../dominio/publicacion'
import { estadoInicial } from '../dominio/semilla'
import { evaluarAnchura, sensoresDelTramo, tramoDeSensor, type Lectura } from '../dominio/sensor'
import { CATEGORIAS, CATEGORIAS_PUBLICAS, NOMBRE_MODO, type Categoria, type Estado, type Incidencia, type ModoPublicacion, type Motivo, type Tramo } from '../dominio/tipos'
import { actaDeTramo } from './acta'
import { exportarObra, importarObra } from './geojson'
import { leerIdentidad, leerJustificaciones, leerMedidas, leerNumero, nuevoId, recortar } from './entrada'
import { huellaDe, verificarCadena, type Entrada } from './huella'
import { ErrorDeOperacion } from './errores'
import { fotoValida } from './foto'

export interface OpcionesObra {
  /** Periodo del latido del sensor, en segundos. Tres perdidos = sin conexión. */
  latidoS?: number
  /**
   * Minutos para atender un aviso. Vencido, escala; si indica peligro, además retira el tramo.
   * Es también el margen para asegurar un cierre.
   */
  plazoMin?: number
  ahora?: () => Date
  /** Estado guardado. Sin él se empieza por la semilla. */
  estado?: Estado
  /** Días que se conservan texto, contacto y foto de un aviso resuelto (DF-81). */
  conservacionDias?: number
  /** Minutos para atender un aviso con la guardia fuera de horario activa. */
  plazoGuardiaMin?: number
  /** Sensores físicos de anchura declarados: identificador → tramo. Las claves las guarda el servidor. */
  sensoresAnchura?: Record<string, string>
  /** Se llama tras cada cambio publicado, con el estado nuevo. */
  alCambiar?: (estado: Estado) => void
}

const MAX_AVISOS = 300
/** Entradas del registro que se conservan (antes 200; IT-19 lo amplía porque el acta se apoya en él). */
const MAX_REGISTRO = 2000
/** Fotos que se conservan a la vez; al pasar, se borran las de los avisos más antiguos (DF-51). */
const MAX_FOTOS = 30
/** Lo más que puede haber esperado en el aparato un evento sin enviar. */
const MAX_ANTIGUEDAD_S = 7 * 86_400

const EVENTOS_SENSOR: Record<string, { motivo: Motivo; categoria: Categoria; texto: string }> = {
  vuelco: { motivo: 'sensor_valla', categoria: 'valla', texto: 'El sensor detecta un vuelco.' },
  golpe: { motivo: 'sensor_valla', categoria: 'valla', texto: 'El sensor detecta un golpe.' },
  movimiento: { motivo: 'sensor_valla', categoria: 'valla', texto: 'El sensor detecta movimiento.' },
  estrechamiento: { motivo: 'paso_estrechado', categoria: 'obstaculo', texto: 'El paso se ha estrechado.' },
  anchura_no_fiable: { motivo: 'anchura_no_fiable', categoria: 'obstaculo', texto: 'El sensor de anchura no da una lectura fiable.' },
}

export type Obra = ReturnType<typeof crearObra>

export function crearObra(opciones: OpcionesObra = {}) {
  const reloj = opciones.ahora ?? (() => new Date())
  const latidoS = opciones.latidoS ?? 10
  const plazoBaseMin = opciones.plazoMin ?? 30
  const plazoGuardiaMin = opciones.plazoGuardiaMin ?? 60
  let estado: Estado = opciones.estado ?? estadoInicial(reloj())
  const oyentes = new Set<(e: Estado) => void>()
  if (opciones.alCambiar) oyentes.add(opciones.alCambiar)

  // ---------- cambios ----------
  function publicar(quien: string, que: string) {
    estado.version += 1
    // Cada entrada lleva la huella de la anterior: un cambio posterior rompe la cadena (DF-127).
    const entrada: Entrada = { cuando: reloj().toISOString(), quien, que }
    entrada.huella = huellaDe(estado.auditoria[0]?.huella ?? 'inicio', entrada)
    estado.auditoria.unshift(entrada)
    estado.auditoria.length = Math.min(estado.auditoria.length, MAX_REGISTRO)
    for (const oyente of oyentes) oyente(estado)
  }

  function tramo(id: unknown): Tramo {
    const t = estado.tramos.find((x) => x.id === id)
    if (!t) throw new ErrorDeOperacion(404, 'No existe ese tramo.')
    return t
  }

  const guardar = (t: Tramo) => {
    estado.tramos = estado.tramos.map((x) => (x.id === t.id ? t : x))
  }

  /** Dar un paso por revisado exige que todos sus sensores estén armados y con señal (DF-65). */
  function exigirSensorAlDia(id: string) {
    const fallan = sensoresDelTramo(estado.sensores, id).filter(([, s]) => !s.armado || s.sinConexion)
    if (fallan.length)
      throw new ErrorDeOperacion(
        409,
        `Hay sensores de este tramo en mantenimiento o sin señal (${fallan.map(([clave, s]) => (s.fisico ? `anchura ${clave}` : 'valla')).join(', ')}): ármalos o quítalos del tramo.`,
      )
  }

  /** Minutos para atender un aviso nuevo. */
  const plazoMin = () => (estado.obra.fueraDeHorario ? plazoGuardiaMin : plazoBaseMin)

  function nuevaIncidencia(
    datos: Pick<Incidencia, 'nodo' | 'tramo' | 'origen' | 'categoria' | 'peligro' | 'texto' | 'contacto'>,
  ): Incidencia {
    const ahora = reloj()
    const i: Incidencia = {
      ...datos,
      id: nuevoId(),
      creadaEn: ahora.toISOString(),
      // Todo aviso espera respuesta en un plazo.
      venceEn: new Date(ahora.getTime() + plazoMin() * 60_000).toISOString(),
      estado: 'abierta',
      escalada: false,
      resolucion: null,
    }
    estado.incidencias.unshift(i)
    recortarAvisos()
    return i
  }

  /**
   * Con la lista llena salen primero los resueltos y después los ya escalados, dejando para el final
   * los de peligro y de ayuda. Un aviso con el plazo sin vencer no se descarta nunca.
   */
  function recortarAvisos() {
    const descartables = [
      (i: Incidencia) => i.estado === 'resuelta',
      (i: Incidencia) => i.escalada && !i.peligro && i.categoria !== 'ayuda',
      (i: Incidencia) => i.escalada,
    ]
    for (const descartable of descartables)
      // Los más antiguos están al final. El recién creado, el primero, no se toca.
      for (let n = estado.incidencias.length - 1; n > 0 && estado.incidencias.length > MAX_AVISOS; n--)
        if (descartable(estado.incidencias[n])) estado.incidencias.splice(n, 1)
  }

  /**
   * Un solo aviso abierto por tramo y tipo de evento: repetirlo no añade nada y llena la lista.
   * Si el tramo se ha medido después de ese aviso, el evento es nuevo y vuelve a avisar.
   */
  function avisoDeSensor(t: Tramo, categoria: Categoria, texto: string) {
    const repetido = estado.incidencias.some(
      (i) =>
        i.estado === 'abierta' &&
        i.origen === 'sensor' &&
        i.tramo === t.id &&
        i.texto === texto &&
        (!t.medidoEn || i.creadaEn >= t.medidoEn),
    )
    if (!repetido)
      nuevaIncidencia({ nodo: t.nodos[0], tramo: t.id, origen: 'sensor', categoria, peligro: false, texto, contacto: null })
  }

  /** Caducidades, sensores sin latido, cierres sin asegurar y avisos sin atender. */
  function vigilar() {
    const ahora = reloj()
    const cambios: string[] = []
    for (const t of estado.tramos)
      if (t.estado === 'validado' && estados.estadoEfectivo(t, ahora) === 'caducado') {
        guardar({ ...t, estado: 'caducado' })
        cambios.push(`${t.id} caducado`)
      }
    for (const [id, s] of Object.entries(estado.sensores)) {
      if (!s.armado || s.sinConexion || !s.ultimoLatido) continue
      if (ahora.getTime() - new Date(s.ultimoLatido).getTime() <= 3 * latidoS * 1000) continue
      s.sinConexion = true
      const t = tramo(tramoDeSensor(id, s))
      guardar(estados.registrarEvento(t, 'sensor_sin_conexion', ahora))
      avisoDeSensor(t, s.fisico ? 'obstaculo' : 'valla', s.fisico ? `El sensor de anchura ${id} ha dejado de dar señal.` : 'El sensor ha dejado de dar señal.')
      cambios.push(`${t.id} sin conexión con el sensor ${id}`)
    }
    for (const t of estado.tramos) {
      const c = t.cierre
      if (t.estado !== 'cerrado' || !c?.cerradoEn || c.aseguradoEn || c.escalado) continue
      if (ahora.getTime() - Date.parse(c.cerradoEn) < plazoMin() * 60_000) continue
      guardar({ ...t, cierre: { ...c, escalado: true } })
      const aviso = nuevaIncidencia({ nodo: t.nodos[0], tramo: t.id, origen: 'sistema', categoria: 'cierre', peligro: false, texto: 'El cierre sigue sin asegurar en la calle.', contacto: null })
      // Nace escalado: su plazo era el que tenía el propio cierre.
      Object.assign(aviso, { escalada: true, venceEn: null })
      cambios.push(`cierre de ${t.id} sin asegurar, escalado`)
    }
    for (const i of estado.incidencias) {
      if (i.estado !== 'abierta' || i.escalada || !i.venceEn || new Date(i.venceEn) > ahora) continue
      // Sin acuse de recibo en plazo, se escala (C3-04). Un peligro sin resolver retira el paso igualmente.
      if (i.recibidaEn && !i.peligro) continue
      i.escalada = !i.recibidaEn
      if (i.recibidaEn) i.venceEn = null
      if (i.peligro) {
        // Sin paso elegido no se sabe cuál es el peligroso: se retiran todos los del punto.
        const afectados = i.tramo ? [tramo(i.tramo)] : estado.tramos.filter((t) => t.nodos.includes(i.nodo))
        for (const t of afectados) guardar(estados.registrarEvento(t, 'aviso_peligro_vencido', ahora))
      }
      cambios.push(i.escalada ? `aviso ${i.id} sin acuse de recibo en plazo, escalado` : `aviso de peligro ${i.id} sin resolver en plazo: pasos retirados`)
    }
    // Minimización de datos (C-10): pasado el plazo, del aviso resuelto quedan categoría, lugar y fechas.
    const limite = ahora.getTime() - (opciones.conservacionDias ?? 30) * 86_400_000
    let borrados = 0
    for (const i of estado.incidencias) {
      if (i.estado !== 'resuelta' || Date.parse(i.resueltaEn ?? i.creadaEn) > limite) continue
      if (!i.texto && !i.contacto && !i.foto) continue
      Object.assign(i, { texto: '', contacto: null, foto: null })
      borrados++
    }
    if (borrados) cambios.push(`datos personales borrados de ${borrados} avisos resueltos hace más de ${opciones.conservacionDias ?? 30} días`)
    if (cambios.length) publicar('sistema', cambios.join('; '))
  }

  /**
   * Al cargar un estado guardado nadie sabe qué pasó mientras el servidor estaba parado:
   * los sensores armados quedan sin conexión y sus tramos sin comprobar (DF-14).
   */
  function trasCargar() {
    const ahora = reloj()
    const afectados: string[] = []
    for (const [id, s] of Object.entries(estado.sensores)) {
      if (!s.armado || s.sinConexion) continue
      s.sinConexion = true
      const t = tramo(tramoDeSensor(id, s))
      guardar(estados.registrarEvento(t, 'sensor_sin_conexion', ahora))
      avisoDeSensor(t, 'valla', 'El servidor se ha reiniciado: el sensor no estaba vigilado.')
      afectados.push(t.id)
    }
    if (afectados.length) publicar('sistema', `reinicio: sensores sin vigilar en ${afectados.join(', ')}`)
  }

  // ---------- operaciones ----------
  function reportar(c: Record<string, unknown>) {
    const nodo = estado.nodos.find((n) => n.id === c.nodo)
    if (!nodo) throw new ErrorDeOperacion(400, 'Falta el punto.')
    const categoria = c.categoria as Categoria
    if (!Object.hasOwn(CATEGORIAS_PUBLICAS, categoria)) throw new ErrorDeOperacion(400, 'Falta el tipo de problema.')
    const t = c.tramo ? tramo(c.tramo) : null
    if (c.foto !== undefined && c.foto !== null && !fotoValida(c.foto))
      throw new ErrorDeOperacion(400, 'La foto debe ser PNG, JPEG o WebP de hasta 200 KB.')
    const i = nuevaIncidencia({
      nodo: nodo.id,
      tramo: t?.id ?? null,
      origen: 'peaton',
      categoria,
      peligro: c.peligro === true,
      texto: recortar(c.texto, 500),
      contacto: recortar(c.contacto, 100) || null,
    })
    if (fotoValida(c.foto)) {
      i.foto = c.foto
      const conFoto = estado.incidencias.filter((x) => x.foto)
      for (const vieja of conFoto.slice(MAX_FOTOS)) vieja.foto = null
    }
    publicar('peatón', `aviso ${i.id}: ${CATEGORIAS[categoria]}${i.foto ? ', con foto' : ''}`)
    return { id: i.id }
  }

  function resolverAvisosDeCierre(id: string, resolucion: string) {
    for (const i of estado.incidencias)
      if (i.categoria === 'cierre' && i.tramo === id && i.estado === 'abierta')
        Object.assign(i, { estado: 'resuelta', resolucion })
  }

  /** Encargo de ir a medir, con plazo. No se publica como aviso. */
  function tareaUrgente(nodo: string, tramo: string | null, texto = 'Aviso urgente publicado desde gestión.') {
    nuevaIncidencia({ nodo, tramo, origen: 'personal', categoria: 'urgente', peligro: false, texto, contacto: null })
  }

  /** Obra urgente: deja de recomendar los pasos de un punto y encarga ir a medirlos. */
  function avisoUrgente(id: string) {
    if (!estado.nodos.some((n) => n.id === id)) throw new ErrorDeOperacion(404, 'No existe ese punto.')
    const afectados = estado.tramos.filter((t) => t.nodos.includes(id) && t.estado !== 'cerrado')
    if (!afectados.length) throw new ErrorDeOperacion(409, 'Todos los pasos de este punto ya están cerrados.')
    for (const t of afectados) guardar(estados.registrarEvento(t, 'aviso_urgente', reloj()))
    tareaUrgente(id, null)
    publicar('gestión', `aviso urgente en ${id}: ${afectados.map((t) => t.id).join(', ')}`)
    return { tramos: afectados.map((t) => t.id) }
  }

  function accionTramo(id: string, accion: string, c: Record<string, any>) {
    const t = tramo(id)
    const ahora = reloj()
    let nuevo: Tramo
    let nota = ''
    switch (accion) {
      case 'medir': {
        if (!c.medidas || !Array.isArray(c.pendientes)) throw new ErrorDeOperacion(400, 'Faltan las medidas.')
        nuevo = estados.medir(t, leerMedidas(c.medidas, t), c.pendientes.map((x: unknown) => leerNumero(x, 'la pendiente', -100, 100)), ahora)
        // IT-20 (C3-03): quién midió. No se publica.
        nuevo = { ...nuevo, medidoPor: recortar(c.medidoPor, 100) || null }
        if (nuevo.medidoPor) nota = `, mide ${nuevo.medidoPor}`
        break
      }
      case 'validar': {
        if (c.medidoEn !== undefined && c.medidoEn !== t.medidoEn)
          throw new ErrorDeOperacion(409, 'El tramo se ha medido de nuevo: revisa los datos antes de validar.')
        exigirSensorAlDia(id)
        const declaracion = {
          segura: c.declaracion?.segura === true,
          ...leerIdentidad(c.declaracion),
        }
        nuevo = estados.validar(t, leerJustificaciones(c.justificaciones ?? t.justificaciones), ahora, declaracion)
        nota = `, declara ${declaracion.quien} (${declaracion.cargo}, ${declaracion.identificador})`
        break
      }
      case 'sigue-igual':
        exigirSensorAlDia(id)
        nuevo = estados.confirmarSigueIgual(t, ahora)
        break
      case 'sin-verificar':
        nuevo = estados.registrarEvento(t, 'aviso_personal', ahora)
        break
      case 'aviso-urgente':
        nuevo = estados.registrarEvento(t, 'aviso_urgente', ahora)
        break
      case 'cerrar':
        nuevo = estados.cerrar(t)
        nuevo = { ...nuevo, cierre: { ...nuevo.cierre!, cerradoEn: ahora.toISOString() } }
        break
      case 'confirmar-cierre':
        nuevo = estados.confirmarCierre(
          t,
          {
            puntoConGiro: c.puntoConGiro === true,
            pavimentoAdvertencia: c.pavimentoAdvertencia === true,
            accesoViviendas: c.accesoViviendas === true,
            avisoSonoro: c.avisoSonoro === true,
            cruceAlternativo: typeof c.cruceAlternativo === 'string' && c.cruceAlternativo ? c.cruceAlternativo : null,
          },
          ahora,
        )
        break
      case 'reabrir': {
        const quien = leerIdentidad(c)
        nuevo = estados.reabrir(t, quien, ahora)
        nota = `, reabre ${quien.quien} (${quien.cargo}, ${quien.identificador})`
        break
      }
      default:
        throw new ErrorDeOperacion(404, 'Acción desconocida.')
    }
    guardar(nuevo)
    if (accion === 'aviso-urgente' && nuevo.estado !== 'cerrado') tareaUrgente(t.nodos[0], id)
    if (accion === 'reabrir') resolverAvisosDeCierre(id, 'Paso reabierto')
    if (accion === 'confirmar-cierre' && nuevo.cierre?.aseguradoEn) resolverAvisosDeCierre(id, 'Cierre asegurado')
    publicar('gestión', `${id}: ${accion} → ${nuevo.estado}${nota}`)
    return { tramo: nuevo }
  }

  function sensor(c: Record<string, unknown>) {
    const t = tramo(c.tramo)
    const ahora = reloj()
    const tipo = String(c.tipo)
    // Solo «armar» pone un sensor en un tramo: un mensaje tardío no lo recrea.
    const s = estado.sensores[t.id]
    if (tipo === 'armar') {
      const deteccion = c.deteccion === true
      estado.sensores[t.id] = { armado: true, deteccion, ultimoLatido: ahora.toISOString(), sinConexion: false }
      publicar('sensor', `${t.id}: sensor armado${deteccion ? '' : ' sin detección (simulación)'}`)
    } else if (tipo === 'desarmar') {
      if (s) {
        Object.assign(s, { armado: false, ultimoLatido: ahora.toISOString(), sinConexion: false })
        publicar('sensor', `${t.id}: sensor en mantenimiento`)
      }
    } else if (tipo === 'retirar') {
      if (s) {
        delete estado.sensores[t.id]
        publicar('gestión', `${t.id}: sensor quitado del tramo`)
      }
    } else if (tipo === 'latido') {
      // Un latido nunca revalida nada.
      if (s?.armado) {
        const volvia = s.sinConexion
        Object.assign(s, { ultimoLatido: ahora.toISOString(), sinConexion: false })
        if (volvia) publicar('sensor', `${t.id}: el sensor vuelve a dar señal`)
      }
    } else if (Object.hasOwn(EVENTOS_SENSOR, tipo)) {
      const e = EVENTOS_SENSOR[tipo]
      const hace = leerNumero(c.antiguedadS, 'la antigüedad del evento', 0, MAX_ANTIGUEDAD_S) ?? 0
      guardar(estados.registrarEvento(t, e.motivo, new Date(ahora.getTime() - hace * 1000)))
      avisoDeSensor(t, e.categoria, e.texto)
      publicar('sensor', `${t.id}: ${tipo}`)
    } else throw new ErrorDeOperacion(400, 'Tipo de mensaje desconocido.')
    return { armado: estado.sensores[t.id]?.armado ?? false, estado: tramo(t.id).estado }
  }

  /** Acuse de recibo y, si se indica, a quién se asigna ir a la calle (IT-19, C3-04). */
  function recibir(id: string, c: Record<string, unknown>) {
    const i = estado.incidencias.find((x) => x.id === id)
    if (!i) throw new ErrorDeOperacion(404, 'No existe ese aviso.')
    if (i.estado !== 'abierta') throw new ErrorDeOperacion(409, 'El aviso ya está resuelto.')
    const quien = recortar(c.quien, 100)
    if (!quien) throw new ErrorDeOperacion(400, 'Indica quién acusa recibo.')
    i.recibidaPor = quien
    i.recibidaEn = reloj().toISOString()
    i.asignadaA = recortar(c.asignadaA, 100) || i.asignadaA || null
    publicar('gestión', `aviso ${id}: recibido por ${quien}${i.asignadaA ? `, asignado a ${i.asignadaA}` : ''}`)
    return { ok: true }
  }

  function resolver(id: string, c: Record<string, unknown>) {
    const i = estado.incidencias.find((x) => x.id === id)
    if (!i) throw new ErrorDeOperacion(404, 'No existe ese aviso.')
    // Un peligro no se da por resuelto sin una persona que lo haya comprobado en la calle (C3-04).
    const comprobadaPor = recortar(c.comprobadaPor, 100)
    if (i.peligro && !comprobadaPor) throw new ErrorDeOperacion(400, 'Un aviso de peligro necesita el nombre de quien lo ha comprobado en la calle.')
    i.comprobadaPor = comprobadaPor || null
    i.estado = 'resuelta'
    i.resueltaEn = reloj().toISOString()
    i.resolucion = recortar(c.resolucion, 300) || 'Revisado'
    // Revisado el aviso, la foto ya no hace falta (DF-27).
    i.foto = null
    // Dar el aviso por revisado no asegura el cierre: el plazo vuelve a contar.
    const t = i.categoria === 'cierre' ? estado.tramos.find((x) => x.id === i.tramo) : undefined
    if (t?.estado === 'cerrado' && t.cierre && !t.cierre.aseguradoEn)
      guardar({ ...t, cierre: { ...t.cierre, cerradoEn: reloj().toISOString(), escalado: false } })
    publicar('gestión', `aviso ${id} resuelto${i.comprobadaPor ? `, comprobado por ${i.comprobadaPor}` : ''}`)
    return { ok: true }
  }

  /**
   * Cambio de fase (S-08 reducida): antes de mover vallas, todos los pasos dejan de recomendarse,
   * los sensores quedan en mantenimiento y se encarga medir y validar cada paso (DF-36).
   */
  function empezarFase() {
    if (estado.obra.cambioDeFaseDesde) throw new ErrorDeOperacion(409, 'La obra ya está cambiando de fase.')
    const ahora = reloj()
    const afectados = estado.tramos.filter((t) => t.estado !== 'cerrado')
    for (const t of afectados) guardar(estados.registrarEvento(t, 'cambio_fase', ahora))
    for (const s of Object.values(estado.sensores)) Object.assign(s, { armado: false, sinConexion: false })
    estado.obra = { ...estado.obra, cambioDeFaseDesde: ahora.toISOString() }
    tareaUrgente(estado.nodos[0].id, null, 'Cambio de fase: mover vallas y paneles, medir, rearmar sensores y validar cada paso.')
    publicar('gestión', `cambio de fase: ${afectados.map((t) => t.id).join(', ')} sin comprobar; sensores en mantenimiento`)
    return { tramos: afectados.map((t) => t.id) }
  }

  /** Quita el aviso general. Cada paso sigue sin comprobar hasta medirlo y validarlo (DF-37). */
  function terminarFase() {
    if (!estado.obra.cambioDeFaseDesde) throw new ErrorDeOperacion(409, 'La obra no está cambiando de fase.')
    estado.obra = { ...estado.obra, cambioDeFaseDesde: null }
    const validados = estado.tramos.filter((t) => estados.estadoEfectivo(t, reloj()) === 'validado').length
    publicar('gestión', `fin del cambio de fase; ${validados} pasos validados`)
    return { validados }
  }

  /** Forma de publicar: aviso, guía o rutas (DF-74). */
  function modo(c: Record<string, unknown>) {
    if (!Object.hasOwn(NOMBRE_MODO, String(c.modo))) throw new ErrorDeOperacion(400, 'Modo no válido: aviso, guia o rutas.')
    estado.obra = { ...estado.obra, modo: c.modo as ModoPublicacion }
    publicar('gestión', `modo de publicación: ${c.modo}`)
    return { modo: c.modo }
  }

  /** Sitio para dar la vuelta en un punto: lo usan las rutas al momento (DF-73). */
  function giro(id: string, c: Record<string, unknown>) {
    const nodo = estado.nodos.find((n) => n.id === id)
    if (!nodo) throw new ErrorDeOperacion(404, 'No existe ese punto.')
    if (typeof c.espacioGiro !== 'boolean') throw new ErrorDeOperacion(400, 'Indica si hay sitio para dar la vuelta.')
    estado.nodos = estado.nodos.map((n) => (n.id === id ? { ...n, espacioGiro: c.espacioGiro as boolean } : n))
    publicar('gestión', `${id}: ${c.espacioGiro ? 'hay' : 'no hay'} sitio para dar la vuelta`)
    return { espacioGiro: c.espacioGiro }
  }

  /** Guardia fuera de horario: cambia el plazo de los avisos que lleguen a partir de ahora. */
  function guardia(c: Record<string, unknown>) {
    if (typeof c.activa !== 'boolean') throw new ErrorDeOperacion(400, 'Indica si la guardia está activa.')
    estado.obra = { ...estado.obra, fueraDeHorario: c.activa }
    publicar('gestión', c.activa ? `guardia fuera de horario: plazo de ${plazoGuardiaMin} min` : 'horario de obra')
    return { fueraDeHorario: c.activa, plazoMin: plazoMin() }
  }

  /** Sustituye la obra por otra importada en GeoJSON: todo pendiente y sin medir (DF-129). */
  function importar(c: Record<string, unknown>) {
    const nueva = importarObra(c, reloj())
    nueva.version = estado.version
    nueva.auditoria = estado.auditoria
    estado = nueva
    for (const s of anchura.values()) s.lecturas = []
    publicar('gestión', `obra importada: ${nueva.obra.nombre}, ${nueva.nodos.length} puntos y ${nueva.tramos.length} tramos, todos pendientes de medir`)
    return { nodos: nueva.nodos.length, tramos: nueva.tramos.length, codigos: nueva.codigos.length }
  }

  function reiniciar() {
    // También las lecturas de los sensores de anchura: un reinicio no arrastra nada (C-34).
    for (const s of anchura.values()) s.lecturas = []
    const version = estado.version
    estado = estadoInicial(reloj())
    estado.version = version
    publicar('gestión', 'demo reiniciada')
    return { ok: true }
  }

  // ---------- sensores físicos de anchura (fusión IT-07) ----------
  const anchura = new Map<string, { tramo: string; lecturas: { en: number; cm: number | null }[] }>(
    Object.entries(opciones.sensoresAnchura ?? {}).map(([id, t]) => [id, { tramo: tramo(t).id, lecturas: [] }]),
  )

  function sensorFisico(id: string) {
    const s = anchura.get(id)
    if (!s) throw new ErrorDeOperacion(404, 'Ese sensor de anchura no está declarado.')
    return s
  }

  /** El registro de este aparato en el estado, si está puesto en su tramo. */
  const delTramo = (id: string, tramoId: string) => {
    const s = estado.sensores[id]
    return s?.fisico === id && s.tramo === tramoId ? s : undefined
  }

  /**
   * Una lectura del aparato. Vale como latido; armado, se compara con la referencia y si se aparta
   * 10 cm o deja de ser fiable durante 10 s, el tramo pasa a «sin comprobar» y el sensor se desarma.
   */
  function lecturaAnchura(id: string, c: Record<string, unknown>) {
    const s = sensorFisico(id)
    const cm = c.cm === null ? null : leerNumero(c.cm, 'la lectura', 0.1, 800)
    if (c.cm === undefined) throw new ErrorDeOperacion(400, 'Falta la lectura: envía { "cm": número o null }.')
    const en = reloj().getTime()
    const ultima = s.lecturas.at(-1)
    if (ultima && en - ultima.en < 350) throw new ErrorDeOperacion(429, 'Envía como máximo una lectura cada 350 ms.')
    s.lecturas = [...s.lecturas.filter((l) => en - l.en <= 15_000), { en, cm }]
    revisarAnchura(id, s, en)
    return { aceptada: true }
  }

  /** Tras recibir lecturas: latido y, si está armado, comparación con la referencia. */
  function revisarAnchura(id: string, s: { tramo: string; lecturas: { en: number; cm: number | null }[] }, en: number) {
    const registrado = delTramo(id, s.tramo)
    if (!registrado?.armado) return
    const volvia = registrado.sinConexion
    Object.assign(registrado, { ultimoLatido: new Date(en).toISOString(), sinConexion: false })
    const serie: Lectura[] = s.lecturas.map((l) => ({ t: l.en / 1000, cm: l.cm }))
    const deteccion = registrado.referenciaCm === undefined ? null : evaluarAnchura(serie, registrado.referenciaCm)
    if (deteccion) {
      const e = EVENTOS_SENSOR[deteccion]
      guardar(estados.registrarEvento(tramo(s.tramo), e.motivo, reloj()))
      avisoDeSensor(tramo(s.tramo), e.categoria, e.texto)
      // Hasta que alguien inspeccione y lo vuelva a armar, no vigila: así lo indica gestión.
      registrado.armado = false
      publicar('sensor', `${s.tramo}: ${deteccion} (sensor ${id}), sensor en mantenimiento`)
    } else if (volvia) publicar('sensor', `${s.tramo}: el sensor ${id} vuelve a dar señal`)
  }

  /**
   * Solo modo autónomo (DF-66): en el HTML no hay aparato que envíe una lectura por segundo, así que
   * se inyecta de una vez la serie de los últimos segundos. «libre» calibra y arma; «estrecho» simula
   * un estrechamiento de 12 cm durante 11 s.
   */
  function simularAnchura(id: string, c: Record<string, unknown>) {
    const s = sensorFisico(id)
    const en = reloj().getTime()
    const serie = (n: number, cm: number) => Array.from({ length: n }, (_, i) => ({ en: en - (n - 1 - i) * 1000, cm }))
    if (c.tipo === 'libre') {
      s.lecturas = serie(3, tramo(s.tramo).anchuraLibreMinCm ?? 180)
      return armarAnchura(id)
    }
    if (c.tipo === 'estrecho') {
      const registrado = delTramo(id, s.tramo)
      if (!registrado?.armado || registrado.referenciaCm === undefined)
        throw new ErrorDeOperacion(409, 'Arma antes el sensor con el paso libre.')
      s.lecturas = serie(11, registrado.referenciaCm - 12)
      revisarAnchura(id, s, en)
      return { estado: tramo(s.tramo).estado }
    }
    throw new ErrorDeOperacion(400, 'Simulación desconocida: usa «libre» o «estrecho».')
  }

  /** Calibrar y armar: tramo validado y tres lecturas recientes y estables; la referencia es su mediana. */
  function armarAnchura(id: string) {
    const s = sensorFisico(id)
    const t = tramo(s.tramo)
    const ahora = reloj()
    if (estados.estadoEfectivo(t, ahora) !== 'validado')
      throw new ErrorDeOperacion(409, 'Inspecciona y valida el tramo antes de armar el sensor.')
    const tres = s.lecturas.slice(-3)
    const en = ahora.getTime()
    const valores = tres.map((l) => l.cm).filter((x): x is number => x !== null).sort((a, b) => a - b)
    if (tres.length < 3 || valores.length < 3 || en - tres[0].en > 4500 || en - tres[2].en > 2000 || valores[2] - valores[0] > 5)
      throw new ErrorDeOperacion(409, 'Hacen falta tres lecturas recientes y estables (menos de 5 cm de diferencia) con el paso libre.')
    estado.sensores[id] = {
      tramo: t.id,
      armado: true,
      deteccion: true,
      ultimoLatido: ahora.toISOString(),
      sinConexion: false,
      fisico: id,
      referenciaCm: valores[1],
    }
    publicar('gestión', `${t.id}: sensor de anchura ${id} armado con referencia de ${valores[1]} cm`)
    return { armado: true, referenciaCm: valores[1] }
  }

  function desarmarAnchura(id: string) {
    const s = sensorFisico(id)
    const registrado = delTramo(id, s.tramo)
    if (registrado?.armado) {
      Object.assign(registrado, { armado: false, sinConexion: false })
      publicar('gestión', `${s.tramo}: sensor de anchura ${id} en mantenimiento`)
    }
    return { armado: false }
  }

  function listaAnchura() {
    const en = reloj().getTime()
    return [...anchura].map(([id, s]) => {
      const ultima = s.lecturas.at(-1)
      const registrado = delTramo(id, s.tramo)
      return {
        id,
        tramo: s.tramo,
        ultimaCm: ultima && en - ultima.en <= 2500 ? ultima.cm : null,
        conLecturas: Boolean(ultima && en - ultima.en <= 2500),
        armado: Boolean(registrado?.armado),
        referenciaCm: registrado?.referenciaCm ?? null,
      }
    })
  }

  // ---------- consultas ----------
  function publicacion() {
    vigilar()
    return { publicacion: crearPublicacion(estado, reloj()), ahora: reloj().toISOString() }
  }

  function estadoGestion() {
    vigilar()
    return { estado, ahora: reloj().toISOString(), latidoS, plazoMin: plazoMin(), anchura: listaAnchura() }
  }

  /** Con extremo, el mensaje puede indicar un recorrido comprobado desde ese punto (DF-75). */
  function avisoSonoro(id: string, extremo?: string) {
    vigilar()
    const t = tramo(id)
    if (extremo !== undefined && !t.nodos.includes(extremo)) throw new ErrorDeOperacion(404, 'Ese punto no es un extremo del tramo.')
    const mensaje = extremo ? mensajeDeCierre(crearPublicacion(estado, reloj()), t.id, extremo, reloj()) : MENSAJE_CORTADO
    const lugar = extremo ? estado.nodos.find((n) => n.id === extremo)?.nombre : undefined
    return { nombre: t.nombre, cortado: t.estado === 'cerrado', mensaje, ...(lugar && { extremo: lugar }), ...(estado.obra.lse?.cortado && { lse: estado.obra.lse.cortado }) }
  }

  return {
    get estado() {
      return estado
    },
    get version() {
      return estado.version
    },
    /** Devuelve la función para dejar de escuchar. */
    escuchar(oyente: (e: Estado) => void) {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    trasCargar,
    vigilar,
    reportar,
    avisoUrgente,
    accionTramo,
    sensor,
    resolver,
    guardia,
    recibir,
    importar,
    exportar: () => exportarObra(crearPublicacion(estado, reloj()), reloj()),
    acta: (id: string) => actaDeTramo(estado, tramo(id), reloj()),
    verificarRegistro: () => verificarCadena(estado.auditoria),
    modo,
    giro,
    empezarFase,
    terminarFase,
    lecturaAnchura,
    simularAnchura,
    armarAnchura,
    desarmarAnchura,
    reiniciar,
    publicacion,
    estadoGestion,
    avisoSonoro,
  }
}
