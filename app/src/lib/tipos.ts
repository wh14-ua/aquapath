// Tipos comunes de AquaPath 2. Coordenadas siempre [longitud, latitud] (orden GeoJSON).
export type LonLat = [number, number]

/** Necesidades funcionales: lo que la persona necesita, no una categoría médica. Se combinan libremente. */
export type Necesidad =
  | 'silla_ruedas'
  | 'sin_escaleras'
  | 'paso_lento'
  | 'paso_ancho'
  | 'vision'
  | 'audicion'
  | 'lectura_facil'
  | 'evitar_ruido'
  | 'distancia_corta'

export interface Perfil {
  necesidades: Necesidad[]
  /** Leer las instrucciones en voz alta. */
  voz: boolean
  vibracion: boolean
  contrasteAlto: boolean
  textoGrande: boolean
  reducirMovimiento: boolean
  /** Evitar también los avisos que nadie ha confirmado todavía. */
  evitarSinConfirmar: boolean
  configurado: boolean
}

export type CategoriaBarrera =
  | 'acera_cortada'
  | 'valla'
  | 'zanja'
  | 'escalon'
  | 'bordillo_sin_rebaje'
  | 'rampa_pronunciada'
  | 'pavimento_irregular'
  | 'estrechamiento'
  | 'obstaculo_en_itinerario'
  | 'elemento_sobresaliente'
  | 'senalizacion_insuficiente'
  | 'maquinaria'
  | 'sin_paso_alternativo'
  | 'otro'

/** bloquea: no se puede pasar · dificulta: se pasa con riesgo o esfuerzo · aviso: conviene saberlo. */
export type Gravedad = 'bloquea' | 'dificulta' | 'aviso'

/** detectado: lo propone la IA o un ciudadano · confirmado: lo valida el personal · resuelto: ya no está. */
export type EstadoObstaculo = 'detectado' | 'confirmado' | 'rechazado' | 'resuelto'

export type MetodoMedida = 'medida_manual' | 'estimacion_ia' | 'desconocida'

export interface Obstaculo {
  id: string
  categoria: CategoriaBarrera
  descripcion: string
  posicion: LonLat
  /** Radio aproximado de la zona afectada, en metros. */
  radioM: number
  gravedad: Gravedad
  estado: EstadoObstaculo
  /** A quién afecta. Vacío: a todo el mundo. */
  necesidades: Necesidad[]
  /** Confianza de la IA (0–1) cuando la propuso la IA; null si lo dijo una persona. */
  confianza: number | null
  origen: 'ciudadano' | 'inspeccion' | 'gestion'
  fotoUrl?: string | null
  analisis?: AnalisisFoto | null
  anchuraLibreCm?: number | null
  metodoMedida?: MetodoMedida
  recomendacion?: string | null
  obraId?: string | null
  creado: string
  actualizado?: string | null
  validadoPor?: string | null
}

export interface Obra {
  id: string
  nombre: string
  descripcion: string
  entidad: string
  estado: 'activa' | 'planificada' | 'finalizada'
  /** Zona vallada: anillo cerrado de coordenadas. Nadie puede pasar por dentro. */
  zona: LonLat[]
  inicio?: string | null
  fin?: string | null
  /** De dónde sale el dato: URL de la fuente o «registro en la obra». */
  fuente: string
  /** Itinerarios peatonales comprobados en persona (líneas). */
  pasosVerificados: LonLat[][]
  inspeccionadaEn?: string | null
  creado: string
}

// ---------- IA ----------

/** Caja normalizada 0–1000 en el orden [ymin, xmin, ymax, xmax], el que devuelven los modelos de visión. */
export type Caja = [number, number, number, number]

export interface BarreraDetectada {
  categoria: CategoriaBarrera
  descripcion: string
  caja: Caja | null
  gravedad: Gravedad
  necesidades: Necesidad[]
  confianza: number
  /** observado: se ve en la foto · inferido: deducción (p. ej. «no parece haber rampa»). */
  evidencia: 'observado' | 'inferido'
  anchuraLibreCm: number | null
  metodoMedida: MetodoMedida
  recomendacion: string
}

export interface AnalisisFoto {
  modelo: string
  escena: string
  barreras: BarreraDetectada[]
  pasoLibre: { existe: boolean | null; comentario: string }
  /** Lo que la foto no permite saber. */
  desconocido: string[]
  /** Zonas a difuminar antes de guardar la foto (caras, matrículas). */
  privacidad: Caja[]
  duracionMs: number
}

// ---------- Rutas ----------

export interface Paso {
  instruccion: string
  /** Versión en lectura fácil: una acción y una distancia redonda. */
  facil: string
  distanciaM: number
  duracionS: number
  tipo: number
  inicio: LonLat
  indiceInicio: number
}

/** inspeccionada: alguien la recorrió y la validó · cartografia: solo datos de OpenStreetMap · incierta: hay avisos sin confirmar. */
export type Evidencia = 'inspeccionada' | 'cartografia' | 'incierta'

export interface Tramo {
  desde: number
  hasta: number
  evidencia: Evidencia
}

export interface AvisoRuta {
  tipo: 'sin_confirmar' | 'obra_cerca' | 'evitado' | 'escaleras'
  texto: string
  posicion?: LonLat
  obstaculoId?: string
}

export interface Ruta {
  id: string
  distanciaM: number
  duracionS: number
  geometria: LonLat[]
  pasos: Paso[]
  tramos: Tramo[]
  avisos: AvisoRuta[]
  motor: string
}

export interface Lugar {
  nombre: string
  detalle: string
  posicion: LonLat
}
