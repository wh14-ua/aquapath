// Datos de demostración sobre el caso de la calle Reyes Católicos.
// LAS MEDIDAS SON FICTICIAS: el plano recibido no tiene escala ni anchuras.
// Las fechas son relativas para que la demo nunca llegue caducada.
import { VALIDEZ_HORAS } from './estados'
import type { Codigo, Cruce, Estado, Instruccion, Tramo } from './tipos'

const hace = (ahora: Date, horas: number) => new Date(ahora.getTime() - horas * 3_600_000).toISOString()

const instruccion = (corta: string, detallada: string, lecturaFacil: string): Instruccion => ({
  corta,
  detallada,
  lecturaFacil,
})

interface Base {
  id: string
  nombre: string
  nodos: [string, string]
  distanciaM: number
  anchura: number
  giro: boolean
  cruce?: boolean
  /** Condiciones del cruce (IT-18). Ficticias como el resto. */
  datosCruce?: Omit<Cruce, 'rebajes'> & { rebajes?: boolean }
  condicion?: string
  ida: Instruccion
  vuelta: Instruccion
  excepcion?: { motivo: string; alternativa: string }
}

function tramo(ahora: Date, b: Base): Tramo {
  const [a, z] = b.nodos
  return {
    id: b.id,
    nombre: b.nombre,
    nodos: b.nodos,
    distanciaM: b.distanciaM,
    esCruce: Boolean(b.cruce),
    // IT-22: ficticio, como el resto. Hay bancos en la acera B frente a la Seguridad Social.
    alumbrado: true,
    descanso: b.id === 'T-04' || b.id === 'T-05',
    cruce: b.cruce
      ? {
          rebajes: Object.fromEntries(b.nodos.map((n) => [n, b.datosCruce?.rebajes ?? true])),
          pavimentoTactil: b.datosCruce?.pavimentoTactil ?? true,
          semaforo: b.datosCruce?.semaforo ?? 'ninguno',
          provisional: b.datosCruce?.provisional ?? false,
          autorizacion: b.datosCruce?.autorizacion ?? null,
        }
      : null,
    condicion: b.condicion ?? null,
    sentidos: [
      { desde: a, hasta: z, pendientePct: 1, instruccion: b.ida },
      { desde: z, hasta: a, pendientePct: -1, instruccion: b.vuelta },
    ],
    anchuraLibreMinCm: b.anchura,
    alturaLibreCm: 250,
    pendienteTransversalPct: 1,
    firme: 'estable',
    escalones: 0,
    espacioGiro: b.giro,
    pasoSeguroYAccesible: true,
    vallado: {
      alturaCm: 100,
      estableYRigido: true,
      sinAristas: true,
      detectable: true,
      basesFuera: true,
      contraste: true,
      longitudM: b.distanciaM,
      senalesEnM: [0, 40, 80, 120].filter((m) => m < b.distanciaM).concat(b.distanciaM),
    },
    senalizacion: { fondoObra: true, reflectante: true, luzNocturna: true },
    estado: 'validado',
    motivoEstado: null,
    justificaciones: b.excepcion
      ? [{ regla: 'R-01', ...b.excepcion, aprobadoPor: 'Responsable de la actuación (demo)' }]
      : [],
    medidoEn: hace(ahora, 2),
    revisadoEn: hace(ahora, 1),
    ultimoEventoEn: null,
    validoHasta: new Date(ahora.getTime() + (VALIDEZ_HORAS - 1) * 3_600_000).toISOString(),
    cierre: null,
  }
}

const cara = (n: number, nodo: string, hacia: string, flechas: Codigo['flechas'] = {}): Codigo => ({
  codigo: `C-${String(n).padStart(4, '0')}`,
  nodo,
  hacia,
  referencia: `1-${n}`,
  flechas,
})

export function estadoInicial(ahora: Date): Estado {
  return {
    version: 1,
    obra: {
      id: 'OB-2026-001',
      ordenTrabajo: 'OT-DEMO-0001 (simulada)',
      nombre: 'Obra en la calle Reyes Católicos',
      descripcion: 'Renovación de la red de saneamiento, entre Óscar Esplá y Portugal.',
      inicio: hace(ahora, 24 * 10),
      fin: new Date(ahora.getTime() + 24 * 40 * 3_600_000).toISOString(),
      telefono: '900 000 000 (ficticio)',
      horario: 'Atención las 24 horas por la guardia (demo)',
      fueraDeHorario: false,
      datosFicticios: true,
      responsables: { horario: 'Responsable de la actuación (demo)', guardia: 'Guardia de 24 horas de la entidad (demo, por confirmar)' },
      modo: 'rutas',
      cambioDeFaseDesde: null,
      avisoPrevio:
        'Hay obras en la calle Reyes Católicos. Algunas aceras son más estrechas y hay un desvío. Consulta el recorrido antes de salir.',
    },
    nodos: [
      { id: 'N-ESP', nombreVa: 'Cantonada amb Òscar Esplà', nombre: 'Esquina con Óscar Esplá', tipo: 'cruce', referencia: 'Al inicio de la obra', espacioGiro: true },
      { id: 'N-CHA', nombreVa: 'Churruca, vorera A', nombre: 'Churruca, acera A', tipo: 'decision', referencia: 'Al final de la pasarela', espacioGiro: false },
      { id: 'N-CHB', nombreVa: 'Churruca, vorera B', nombre: 'Churruca, acera B', tipo: 'cruce', referencia: 'Esquina con Churruca', espacioGiro: true },
      { id: 'N-SS', nombreVa: 'Edifici de la Seguretat Social', nombre: 'Edificio de la Seguridad Social', tipo: 'portal', referencia: 'Puerta principal', espacioGiro: true },
      { id: 'N-APA', nombreVa: 'Cantonada amb Pintor Aparicio', nombre: 'Esquina con Pintor Aparicio', tipo: 'cruce', referencia: 'Antes de la obra de agua', espacioGiro: true },
      { id: 'N-POR', nombreVa: 'Cantonada amb Portugal', nombre: 'Esquina con Portugal', tipo: 'cruce', referencia: 'Fin del desvío', espacioGiro: true },
    ],
    tramos: [
      tramo(ahora, {
        id: 'T-01',
        nombre: 'Acera A con pasarela, de Óscar Esplá a Churruca',
        nodos: ['N-ESP', 'N-CHA'],
        distanciaM: 60,
        anchura: 100,
        giro: false,
        condicion: 'Pasarela estrecha sin sitio para girar',
        ida: instruccion(
          'Sigue por la acera A hasta Churruca.',
          'Sigue por la acera A con la valla a un lado. Hay una pasarela estrecha sin sitio para girar. Termina en Churruca.',
          'Sigue recto. Hay una pasarela estrecha. Llegas a la calle Churruca.',
        ),
        vuelta: instruccion(
          'Sigue por la acera A hasta Óscar Esplá.',
          'Desde Churruca, sigue por la acera A. Hay una pasarela estrecha sin sitio para girar. Termina en Óscar Esplá.',
          'Sigue recto. Hay una pasarela estrecha. Llegas a Óscar Esplá.',
        ),
        excepcion: { motivo: 'La zanja ocupa parte de la acera.', alternativa: 'Acera B, cruzando en Óscar Esplá.' },
      }),
      tramo(ahora, {
        id: 'T-02',
        nombre: 'Cruce en Óscar Esplá y acera B hasta Churruca',
        nodos: ['N-ESP', 'N-CHB'],
        distanciaM: 120,
        anchura: 130,
        giro: true,
        cruce: true,
        datosCruce: { pavimentoTactil: true, semaforo: 'sonoro', provisional: false, autorizacion: null },
        ida: instruccion(
          'Cruza en la esquina y sigue por la acera B.',
          'En la esquina, cruza por el paso de peatones a la acera B. Sigue con la valla a un lado hasta Churruca.',
          'Cruza por el paso de peatones. Después sigue recto.',
        ),
        vuelta: instruccion(
          'Sigue por la acera B y cruza en Óscar Esplá.',
          'Desde Churruca, sigue por la acera B hasta Óscar Esplá y cruza por el paso de peatones.',
          'Sigue recto. Al final, cruza por el paso de peatones.',
        ),
        excepcion: { motivo: 'El vallado reduce la acera.', alternativa: 'Acera A con pasarela.' },
      }),
      tramo(ahora, {
        id: 'T-03',
        nombre: 'Cruce provisional en Churruca',
        nodos: ['N-CHA', 'N-CHB'],
        distanciaM: 15,
        anchura: 200,
        giro: true,
        cruce: true,
        datosCruce: { pavimentoTactil: true, semaforo: 'ninguno', provisional: true, autorizacion: 'Autorización municipal de ocupación de calzada (ficticia, demostración)' },
        ida: instruccion('Cruza a la acera B.', 'Cruza por el paso provisional a la acera B.', 'Cruza la calle.'),
        vuelta: instruccion('Cruza a la acera A.', 'Cruza por el paso provisional a la acera A.', 'Cruza la calle.'),
      }),
      tramo(ahora, {
        id: 'T-04',
        nombre: 'Acera B, de Churruca a la Seguridad Social',
        nodos: ['N-CHB', 'N-SS'],
        distanciaM: 40,
        anchura: 200,
        giro: true,
        ida: instruccion('Sigue hasta la Seguridad Social.', 'Sigue recto por la acera B. La puerta del edificio está a 40 metros.', 'Sigue recto. El edificio está cerca.'),
        vuelta: instruccion('Sigue hasta Churruca.', 'Desde la puerta, sigue por la acera B hasta Churruca.', 'Sigue recto hasta la esquina.'),
      }),
      tramo(ahora, {
        id: 'T-05',
        nombre: 'Acera B, de la Seguridad Social a Pintor Aparicio',
        nodos: ['N-SS', 'N-APA'],
        distanciaM: 30,
        anchura: 200,
        giro: true,
        ida: instruccion('Sigue hasta Pintor Aparicio.', 'Sigue recto por la acera B hasta Pintor Aparicio.', 'Sigue recto hasta la esquina.'),
        vuelta: instruccion('Sigue hasta la Seguridad Social.', 'Sigue recto por la acera B hasta la puerta del edificio.', 'Sigue recto. El edificio está cerca.'),
      }),
      tramo(ahora, {
        id: 'T-06',
        nombre: 'Itinerario junto a la obra, de Pintor Aparicio a Portugal',
        nodos: ['N-APA', 'N-POR'],
        distanciaM: 80,
        anchura: 150,
        giro: true,
        ida: instruccion('Sigue el desvío hasta Portugal.', 'Sigue el itinerario vallado hasta la calle Portugal. Allí termina el desvío.', 'Sigue la valla. Llegas a la calle Portugal.'),
        vuelta: instruccion('Sigue el desvío hasta Pintor Aparicio.', 'Sigue el itinerario vallado hasta Pintor Aparicio.', 'Sigue la valla hasta la esquina.'),
        excepcion: { motivo: 'La obra de abastecimiento ocupa parte de la acera.', alternativa: 'Ninguna en este lado.' },
      }),
    ],
    // Las flechas se rellenan mirando el plano y el sitio (docs/iterations/it-04-pantallas-y-senal.md).
    codigos: [
      cara(1, 'N-ESP', 'N-SS'),
      cara(2, 'N-CHA', 'N-SS'),
      cara(3, 'N-CHB', 'N-SS'),
      cara(4, 'N-SS', 'N-ESP'),
      cara(5, 'N-APA', 'N-SS'),
      cara(6, 'N-POR', 'N-SS'),
      cara(7, 'N-CHA', 'N-ESP'),
      cara(8, 'N-CHB', 'N-ESP'),
      cara(9, 'N-SS', 'N-APA'),
      cara(10, 'N-APA', 'N-POR'),
    ],
    incidencias: [],
    sensores: {},
    auditoria: [],
  }
}
