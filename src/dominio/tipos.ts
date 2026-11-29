// Tipos compartidos por la web y el servidor. Ver docs/arquitectura.md.

export type EstadoTramo = 'pendiente' | 'validado' | 'sin_verificar' | 'caducado' | 'cerrado'

/** null significa «no medido»; 'no_aplica' es una respuesta anotada. */
export type Dato<T> = T | 'no_aplica' | null

export interface Instruccion {
  corta: string
  detallada: string
  lecturaFacil: string
}

/** Lo que cambia según hacia dónde se camine. */
export interface Sentido {
  desde: string
  hasta: string
  /** Positiva = subida. */
  pendientePct: number | null
  instruccion: Instruccion
}

export interface Vallado {
  alturaCm: number
  estableYRigido: boolean
  sinAristas: boolean
  detectable: boolean
  basesFuera: boolean
  contraste: boolean
  longitudM: number
  /** Posiciones, en metros, de las señales luminosas o de advertencia. */
  senalesEnM: number[]
}

export interface Senalizacion {
  fondoObra: boolean
  reflectante: boolean
  luzNocturna: boolean
}

/** Quien valida responde, con nombre, de que el paso es seguro y accesible. */
/**
 * Quién responde de una decisión sobre el paso (IT-19, C3-09). El identificador es profesional
 * (nº de colegiado o de empleado), nunca el DNI (DF-125). No se publica.
 */
export interface Identidad {
  quien: string
  cargo: string
  identificador: string
}

export interface Declaracion extends Identidad {
  segura: boolean
}

export interface Justificacion {
  regla: string
  motivo: string
  alternativa: string
  aprobadoPor: string
}

/** Comprobaciones del cierre físico (regla R-21). */
export interface Cierre {
  puntoConGiro: boolean
  pavimentoAdvertencia: boolean
  accesoViviendas: boolean
  avisoSonoro: boolean
  /** Tramo de cruce alternativo. Hoy no se pide ni se anuncia: espera a un aviso por extremo (S-04). */
  cruceAlternativo: string | null
  aseguradoEn: string | null
  /** Desde cuándo corre el plazo para asegurarlo, y si ya se ha escalado. Lo usa la vigilancia. */
  cerradoEn?: string
  escalado?: boolean
}

export type Motivo =
  | 'sensor_valla'
  | 'sensor_sin_conexion'
  | 'paso_estrechado'
  | 'anchura_no_fiable'
  | 'aviso_personal'
  | 'aviso_peligro_vencido'
  | 'aviso_urgente'
  | 'cambio_fase'
  | 'manual'

/** Estado del pavimento del paso (regla R-07). Solo «estable» permite validar. */
export type Firme = 'estable' | 'irregular' | 'deslizante'

export const NOMBRE_FIRME: Record<Firme, string> = {
  estable: 'Firme estable y continuo',
  irregular: 'Irregular o con resaltes',
  deslizante: 'Deslizante',
}

/** Semáforo de un cruce (R-19). */
export type Semaforo = 'ninguno' | 'visual' | 'sonoro'

export const NOMBRE_SEMAFORO: Record<Semaforo, string> = {
  ninguno: 'Sin semáforo',
  visual: 'Semáforo sin señal sonora',
  sonoro: 'Semáforo con señal sonora',
}

/**
 * Condiciones de un cruce entre aceras (IT-18, C3-05). `null` es «sin medir».
 * Los rebajes son de cada extremo: un cruce puede tenerlo en una acera y no en la otra (DF-122).
 */
export interface Cruce {
  /** Rebaje del bordillo por punto (id del nodo). */
  rebajes: Record<string, boolean | null>
  /** Pavimento táctil de advertencia y dirección en los dos extremos. */
  pavimentoTactil: boolean | null
  semaforo: Semaforo | null
  /** Cruce provisional o paso por la calzada (R-18). */
  provisional: boolean | null
  /** Autorización anotada para un cruce provisional (R-18). No se publica. */
  autorizacion: string | null
}

export interface Medidas {
  anchuraLibreMinCm: number | null
  alturaLibreCm: number | null
  /** Inclinación hacia un lado, la misma en los dos sentidos (regla R-04). */
  pendienteTransversalPct: number | null
  firme: Firme | null
  /** Solo en los tramos que son cruce. */
  cruce?: Cruce | null
  /** Alumbrado público suficiente de noche (IT-22, C3-11). No entra en R-00: es información para quien la pide. */
  alumbrado?: boolean | null
  /** Banco o zona para parar en el tramo (IT-22, C3-11). */
  descanso?: boolean | null
  escalones: number | null
  espacioGiro: boolean | null
  /** Lo declara quien valida, no quien mide (regla R-17). */
  pasoSeguroYAccesible: boolean | null
  vallado: Dato<Vallado>
  senalizacion: Dato<Senalizacion>
}

export interface Tramo extends Medidas {
  id: string
  nombre: string
  nodos: [string, string]
  /** Línea del tramo en WGS84, si se conoce (IT-20). */
  geo?: { lon: number; lat: number }[]
  sentidos: Sentido[]
  distanciaM: number
  esCruce: boolean
  /** Aviso fijo del paso que se imprime en su panel. No describe su estado. */
  condicion: string | null
  estado: EstadoTramo
  motivoEstado: Motivo | null
  justificaciones: Justificacion[]
  medidoEn: string | null
  revisadoEn: string | null
  ultimoEventoEn: string | null
  validoHasta: string | null
  cierre: Cierre | null
  /** Quién tomó la última medición (IT-20, C3-03). */
  medidoPor?: string | null
  /** Quién validó la última vez y cuándo (IT-19). */
  validadoPor?: (Identidad & { en: string }) | null
  /** Quién reabrió el último cierre y cuándo (IT-19). */
  reabiertoPor?: (Identidad & { en: string }) | null
}

export interface Nodo {
  id: string
  nombre: string
  /** Nombre en valenciano para las locuciones. Borrador sin revisar (DF-23). */
  nombreVa?: string
  tipo: 'cruce' | 'portal' | 'decision'
  referencia: string
  espacioGiro: boolean
  /** Coordenadas WGS84, si se conocen (IT-20, C3-08). La demo no las tiene: no se inventan (DF-130). */
  geo?: { lon: number; lat: number }
}

export type Flecha = 'recto' | 'izquierda' | 'derecha'

/** Una cara de panel: punto y sentido. */
export interface Codigo {
  codigo: string
  nodo: string
  hacia: string
  /** Pieza intercambiable «obra-cara», para quien llama por teléfono. */
  referencia: string
  /**
   * Flecha comprobada en el sitio, según el primer tramo que indique el panel.
   * Sin dato para ese tramo, el panel no lleva flecha: nunca se calcula.
   */
  flechas: Record<string, Flecha>
}

/** Lo que puede elegir quien avisa desde la calle. */
export const CATEGORIAS_PUBLICAS = {
  valla: 'Valla movida o caída',
  obstaculo: 'Obstáculo en el paso',
  zanja: 'Zanja o desnivel',
  resbaladizo: 'Superficie resbaladiza',
  senal: 'Señal confusa o ausente',
  iluminacion: 'Falta de luz',
  desvio: 'Desvío demasiado largo o sin paso de peatones',
  informacion: 'La información no es correcta',
  ayuda: 'Necesito ayuda',
  otro: 'Otro problema',
} as const

/** Incluye las que solo crean el personal y el sistema. */
export const CATEGORIAS = {
  ...CATEGORIAS_PUBLICAS,
  urgente: 'Aviso urgente: hay que ir a medir',
  cierre: 'Cierre sin asegurar',
} as const

export type Categoria = keyof typeof CATEGORIAS

export interface Incidencia {
  id: string
  nodo: string
  tramo: string | null
  origen: 'peaton' | 'sensor' | 'personal' | 'sistema'
  categoria: Categoria
  peligro: boolean
  texto: string
  contacto: string | null
  creadaEn: string
  venceEn: string | null
  estado: 'abierta' | 'resuelta'
  escalada: boolean
  resolucion: string | null
  /** Acuse de recibo: quién lo ha visto y cuándo (IT-19, C3-04). Sin él, al vencer el plazo, se escala. */
  recibidaPor?: string | null
  recibidaEn?: string | null
  /** A quién se asigna ir a la calle. */
  asignadaA?: string | null
  /** Quién comprobó en la calle lo que se hizo. Obligatorio para cerrar un aviso de peligro. */
  comprobadaPor?: string | null
  /** Cuándo se resolvió. A los 30 días se borran texto, contacto y foto (IT-13, DF-81). */
  resueltaEn?: string | null
  /** Foto de quien avisa. Solo la ve el personal y se borra al revisar el aviso (DF-27). */
  foto?: string | null
}

/** Vídeo signado servido desde la propia web (IT-23, C3-10). */
export interface VideoLSE {
  /** Ruta en la misma web, p. ej. «/lse/aviso-previo.mp4». */
  video: string
  /** Subtítulos WebVTT, p. ej. «/lse/aviso-previo.vtt». */
  subtitulos?: string
  transcripcion?: string
}

export type ModoPublicacion = 'aviso' | 'guia' | 'rutas'

export const NOMBRE_MODO: Record<ModoPublicacion, string> = {
  aviso: 'Aviso: hay una obra y el paso no está comprobado',
  guia: 'Guía: instrucciones por punto y sentido',
  rutas: 'Rutas: además, según lo que necesita cada persona',
}

export interface Obra {
  id: string
  ordenTrabajo: string
  nombre: string
  descripcion: string
  inicio: string
  fin: string
  telefono: string
  horario: string
  avisoPrevio: string
  /** Vídeos en LSE de los mensajes críticos, si se han grabado (IT-23). */
  lse?: { avisoPrevio?: VideoLSE; cortado?: VideoLSE; peligro?: VideoLSE }
  /** Los datos son de demostración, no medidos en la calle (IT-20, C3-03). */
  datosFicticios?: boolean
  /** Quién responde a los avisos en horario de obra y en guardia (IT-19, C3-04). Datos de demostración. */
  responsables?: { horario: string; guardia: string }
  /** Guardia fuera de horario: los avisos nuevos tienen más plazo (DF-29). */
  fueraDeHorario?: boolean
  /**
   * Forma de publicar (propuesta §4, IT-13): «aviso», solo que hay obra y el teléfono; «guia», instrucciones por
   * punto y sentido y hasta dónde llegar; «rutas», además rutas según lo que necesita cada persona.
   */
  modo?: ModoPublicacion
  /** Obra cambiando de fase desde esta fecha: no se recomienda ningún recorrido (fusión IT-08). */
  cambioDeFaseDesde?: string | null
}

export interface Sensor {
  armado: boolean
  /** false: armado solo para simular, sin datos de movimiento (DEC-12). */
  deteccion: boolean
  ultimoLatido: string | null
  sinConexion: boolean
  /**
   * Tramo que vigila. Sin él, la clave en `Estado.sensores` es el propio tramo (sensor de valla, IT-12).
   * Así un tramo puede tener a la vez sensor de valla y de anchura (DF-64).
   */
  tramo?: string
  /** Sensor físico de anchura (fusión IT-07): su identificador y la referencia tomada al armarlo. */
  fisico?: string
  referenciaCm?: number
}

export interface Estado {
  version: number
  obra: Obra
  nodos: Nodo[]
  tramos: Tramo[]
  codigos: Codigo[]
  incidencias: Incidencia[]
  sensores: Record<string, Sensor>
  /** Registro de cambios con huellas encadenadas (IT-19, DF-127). */
  auditoria: { cuando: string; quien: string; que: string; huella?: string }[]
}

/** Un incumplimiento aceptado, con el valor real que se enseña al peatón. */
export interface Aviso {
  tramo: string
  regla: string
  texto: string
  /** Lo que anotó la obra al validar. No está comprobado para las necesidades de nadie. */
  alternativa: string | null
}

/** Lo que ve el público. Nunca lleva medidas de borradores. */
export interface TramoPublico {
  id: string
  nombre: string
  nodos: [string, string]
  geo?: { lon: number; lat: number }[]
  /** «ficticia» si la obra es de demostración (IT-20, C3-03). */
  procedencia: 'ficticia' | 'medida'
  distanciaM: number
  condicion: string | null
  sentidos: Sentido[]
  estado: EstadoTramo
  motivoEstado: Motivo | null
  revisadoEn: string | null
  validoHasta: string | null
  anchuraLibreMinCm: number | null
  alturaLibreCm: number | null
  pendienteTransversalPct: number | null
  firme: Firme | null
  esCruce: boolean
  alumbrado: boolean | null
  descanso: boolean | null
  /** Condiciones del cruce, sin la autorización. Solo si está validado. */
  cruce: Omit<Cruce, 'autorizacion'> | null
  escalones: number | null
  espacioGiro: boolean | null
  excepciones: Aviso[]
  cierreAsegurado: boolean
}

export interface Publicacion {
  version: number
  obra: Obra
  nodos: Nodo[]
  codigos: Codigo[]
  tramos: TramoPublico[]
  avisosSinRevisar: { nodo: string; tramo: string | null; categoria: Categoria; peligro: boolean }[]
}
