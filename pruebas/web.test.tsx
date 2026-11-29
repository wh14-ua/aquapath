// Recorridos de las pantallas contra un servidor real, en un navegador simulado.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { expect } from 'expect'
import { JSDOM } from 'jsdom'
import { crearAplicacion } from '../servidor/app'

const PIN = '123456'
const dom = new JSDOM('<!doctype html><html lang="es"><body></body></html>', { url: 'http://localhost/' })
const w = dom.window
for (const clave of [
  'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage',
  'HTMLElement', 'Node', 'FormData', 'MutationObserver', 'getComputedStyle',
] as const)
  Object.defineProperty(globalThis, clave, { value: (w as any)[clave] ?? w, configurable: true, writable: true })
Object.assign(globalThis, {
  window: w,
  IS_REACT_ACT_ENVIRONMENT: true,
  addEventListener: w.addEventListener.bind(w),
  removeEventListener: w.removeEventListener.bind(w),
  alert: () => {},
})
w.confirm = () => true

const app = crearAplicacion({ pin: PIN, dist: 'no-existe' })
const servidor = createServer(app.manejar)
const fetchReal = globalThis.fetch
let base = ''
let sinRed = false
/** La red acepta la petición pero nunca contesta. */
let colgado = false
/** PIN enviado en cada petición de gestión. */
let pinesEnviados: string[] = []

let T: typeof import('@testing-library/react')

/** Una lectura del sensor de movimiento; en reposo, solo la gravedad. */
const lectura = (z = 9.81) =>
  w.dispatchEvent(Object.assign(new w.Event('devicemotion'), { accelerationIncludingGravity: { x: 0, y: 0, z } }))
let lecturas: ReturnType<typeof setInterval> | undefined
/** Un móvil que da datos de movimiento, como el de verdad: sin parar. */
const darMovimiento = () => (lecturas = setInterval(() => lectura(), 100))
const cortarMovimiento = () => clearInterval(lecturas)

before(async () => {
  await new Promise<void>((r) => servidor.listen(0, r))
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`
  globalThis.fetch = ((ruta: string, opciones?: RequestInit) => {
    const pin = (opciones?.headers as Record<string, string> | undefined)?.['x-pin']
    if (pin) pinesEnviados.push(pin)
    return colgado
      ? new Promise<Response>(() => {})
      : sinRed
        ? Promise.reject(new Error('sin red'))
        : fetchReal(base + ruta, opciones)
  }) as typeof fetch
  T = await import('@testing-library/react')
})

beforeEach(async () => {
  sinRed = false
  colgado = false
  pinesEnviados = []
  localStorage.clear()
  sessionStorage.clear()
  // IT-17 (C2-17, DF-118): si el servidor de pruebas tarda en aceptar la conexión, se reintenta.
  for (let intento = 1; ; intento++) {
    try {
      await api('/api/gestion/reiniciar', {})
      break
    } catch (e) {
      if (intento === 3) throw e
      await new Promise((r) => setTimeout(r, 200))
    }
  }
})

afterEach(() => {
  cortarMovimiento()
  T.cleanup()
})

after(async () => {
  app.cerrar()
  servidor.closeAllConnections()
  await new Promise((r) => servidor.close(r))
})

async function api(ruta: string, cuerpo?: unknown) {
  const r = await fetchReal(base + ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: { 'x-pin': PIN },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  return (await r.json()) as any
}
const estadoDe = async (id: string) =>
  (await api('/api/gestion/estado')).estado.tramos.find((t: any) => t.id === id)

async function abrir(ruta: string) {
  history.pushState({}, '', ruta)
  const { App } = await import('../src/web/App')
  return T.render(<App />)
}

const pulsar = (nombre: string | RegExp, dentro?: HTMLElement) =>
  T.fireEvent.click((dentro ? T.within(dentro) : T.screen).getByRole('button', { name: nombre }))
const escribir = (etiqueta: string | RegExp, valor: string, dentro?: HTMLElement) =>
  T.fireEvent.change((dentro ? T.within(dentro) : T.screen).getByLabelText(etiqueta), { target: { value: valor } })

describe('pantalla del punto', () => {
  it('muestra los avisos antes del recorrido y cambia la ruta con la anchura', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en: Esquina con Óscar Esplá/ })
    expect(T.screen.getByRole('heading', { name: /Recorrido hasta Edificio.*115 metros/ })).toBeTruthy()
    expect(T.screen.getByRole('heading', { name: 'Antes de empezar' })).toBeTruthy()
    escribir(/^Anchura que necesito/, '110')
    expect(T.screen.getByRole('heading', { name: /160 metros/ })).toBeTruthy()
    escribir(/^Anchura que necesito/, '140')
    expect(T.screen.getByRole('heading', { name: /No hay alternativa verificada/ })).toBeTruthy()
  })

  it('un código desconocido lo dice y da teléfono', async () => {
    await abrir('/c/C-9999')
    await T.screen.findByRole('heading', { name: /ninguna obra activa/ })
  })

  it('envía un aviso y llega a gestión', async () => {
    await abrir('/c/C-0003')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    pulsar('Avisar de un problema')
    escribir(/Cuéntalo/, 'Una valla en medio')
    pulsar('Enviar')
    await T.screen.findByText('Aviso enviado.')
    expect((await api('/api/gestion/estado')).estado.incidencias[0].texto).toBe('Una valla en medio')
  })

  it('A-09 y A-06: sin red dice que no se ha enviado y no afirma vigencia', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    sinRed = true
    pulsar('Pedir ayuda')
    // IT-14: el 112 es un enlace tel:, así que el texto está repartido en dos elementos.
    expect(T.screen.getByText((_, el) => el?.tagName === 'STRONG' && /llama al 112/.test(el.textContent ?? ''))).toBeTruthy()
    pulsar('Enviar')
    await T.screen.findByText(/No se ha enviado/)
    await T.screen.findByText(/No puedo confirmar que sigan siendo ciertos/, {}, { timeout: 5000 })
    expect(T.screen.getByRole('heading', { name: /sin confirmar/ })).toBeTruthy()
  })
})

describe('gestión', () => {
  async function entrar() {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
  }
  const ficha = (id: string) => document.querySelector<HTMLElement>(`[data-tramo="${id}"]`)!

  it('rechaza un PIN incorrecto', async () => {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', '000000')
    pulsar('Entrar')
    await T.screen.findByText('PIN incorrecto.')
  })

  it('cierra un paso y confirma el cierre físico', async () => {
    await entrar()
    pulsar('Cerrar paso', ficha('T-01'))
    await T.screen.findByText('Cierre SIN ASEGURAR')
    expect(T.within(ficha('T-01')).queryByLabelText(/Cruce que se puede ofrecer/)).toBeNull()
    for (const c of T.within(ficha('T-01')).getAllByRole('checkbox')) T.fireEvent.click(c)
    pulsar('Confirmar cierre', ficha('T-01'))
    await T.screen.findByText(/^Asegurado el/)
    expect((await estadoDe('T-01')).cierre.aseguradoEn).toBeTruthy()
  })

  it('mide, justifica y valida un tramo', async () => {
    await entrar()
    pulsar('Ha cambiado: medir', ficha('T-05'))
    const f = ficha('T-05')
    escribir('Quién mide', 'Capataz', f)
    escribir('Anchura libre (cm)', '150', f)
    escribir('Altura libre (cm)', '250', f)
    escribir('Pendiente transversal (%)', '1', f)
    escribir('Firme', 'estable', f)
    escribir('Escalones', '0', f)
    escribir('Pendiente de ida (%)', '1', f)
    escribir('Pendiente de vuelta (%)', '-1', f)
    escribir('Altura de la valla (cm)', '100', f)
    escribir(/Señales del vallado/, '0, 30', f)
    escribir(/^Sitio para dar la vuelta dentro del tramo/, 'si', f)
    expect(T.within(f).getByText(/Las rutas usan el de cada punto/)).toBeTruthy()
    for (const c of T.within(f).getAllByRole('checkbox')) T.fireEvent.click(c)
    pulsar('Guardar medición', f)
    await T.screen.findByText(/Excepción R-01/)
    escribir('Motivo', 'Material acopiado', f)
    escribir('Alternativa que se ofrece', 'Acera A', f)
    escribir('Quién la aprueba', 'Responsable', f)
    T.fireEvent.click(T.within(f).getByLabelText('Declaro que el paso es seguro y accesible'))
    escribir('Quién lo declara', 'Responsable', f)
    // IT-19 (C3-09): identidad profesional.
    escribir('Cargo', 'Jefe de obra', f)
    escribir(/^Identificador profesional/, 'EMP-0001', f)
    pulsar('Validar y publicar', f)
    await T.waitFor(async () => expect((await estadoDe('T-05')).estado).toBe('validado'))
    expect((await estadoDe('T-05')).anchuraLibreMinCm).toBe(150)
  })
})

describe('aparatos simulados y carteles', () => {
  it('el sensor retira el tramo al simular un vuelco', async () => {
    sessionStorage.setItem('aquapath.pin', PIN)
    await abrir('/gestion/baliza')
    await T.screen.findByRole('option', { name: /T-04/ })
    pulsar('Armar solo para simular')
    await T.screen.findByRole('button', { name: /desarmar/ })
    pulsar('Simular vuelco')
    await T.screen.findByText('Enviado: vuelco')
    expect((await estadoDe('T-04')).estado).toBe('sin_verificar')
  })

  it('A-21 y A-44: el aviso sonoro no anuncia ningún cruce, con red ni sin ella', async () => {
    await api('/api/gestion/tramos/T-01/cerrar', {})
    await api('/api/gestion/tramos/T-01/confirmar-cierre', {
      puntoConGiro: true, pavimentoAdvertencia: true, accesoViviendas: true, avisoSonoro: true, cruceAlternativo: 'T-03',
    })
    await abrir('/aviso/T-01')
    await T.screen.findByText('Aviso sonoro de cierre (simulado)')
    await T.screen.findByText(/Acera A con pasarela/)
    expect(T.screen.getByText('Paso cortado por obras. Dé la vuelta.')).toBeTruthy()
    expect(T.screen.queryByText(/cruzar/)).toBeNull()
    sinRed = true
    await T.screen.findByText(/Sin conexión/, {}, { timeout: 5000 })
    expect(T.screen.getByText('Paso cortado por obras. Dé la vuelta.')).toBeTruthy()
  })

  it('genera un cartel con código por cada punto', async () => {
    await abrir('/gestion/carteles')
    // Fusión IT-05: se cuentan los QR de los carteles; el de «Códigos NaviLens, QR y NFC» no se imprime.
    await T.waitFor(() => expect(document.querySelectorAll('article.panel img')).toHaveLength(11), { timeout: 5000 })
  })

  it('el aviso previo enseña la obra y los puntos', async () => {
    await abrir('/')
    await T.screen.findByRole('heading', { name: /Reyes Católicos/ })
    const nombre = 'Edificio de la Seguridad Social, hacia Esquina con Óscar Esplá'
    expect(T.screen.getByRole('link', { name: nombre }).getAttribute('href')).toBe('/c/C-0004')
  })
})

async function abrirSensor() {
  sessionStorage.setItem('aquapath.pin', PIN)
  await abrir('/gestion/baliza')
  await T.screen.findByRole('option', { name: /T-04/ })
}

async function armarSensor() {
  await abrirSensor()
  darMovimiento()
  pulsar('Armar sensor')
  await T.screen.findByRole('button', { name: /desarmar/ }, { timeout: 5000 })
}

describe('IT-04', () => {
  it('A-24: muestra los avisos sin revisar de toda la ruta', async () => {
    await api('/api/reportes', { nodo: 'N-SS', tramo: 'T-04', categoria: 'zanja', peligro: true })
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    expect(T.screen.getAllByText(/Zanja o desnivel/).length).toBeGreaterThan(0)
  })

  it('A-27: sin red no dice que se puede seguir', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    sinRed = true
    await T.screen.findByText(/No puedo confirmar/, {}, { timeout: 5000 })
    expect(T.screen.queryByText(/Puedes seguir hacia/)).toBeNull()
  })

  it('A-30: si la orden no llega, no dice que está armado', async () => {
    sessionStorage.setItem('aquapath.pin', PIN)
    await abrir('/gestion/baliza')
    await T.screen.findByRole('option', { name: /T-04/ })
    darMovimiento()
    sinRed = true
    pulsar('Armar sensor')
    await T.screen.findByText(/No se ha enviado/, {}, { timeout: 5000 })
    await T.act(() => new Promise((r) => setTimeout(r, 100)))
    expect(T.screen.queryByRole('button', { name: /desarmar/ })).toBeNull()
  })

  const peligroEnT04 = () => api('/api/reportes', { nodo: 'N-SS', tramo: 'T-04', categoria: 'zanja', peligro: true })

  it('A-24: la voz y el aviso previo también cuentan el aviso sin revisar', async () => {
    const dicho: string[] = []
    Object.assign(globalThis, {
      speechSynthesis: { cancel: () => {}, speak: (v: { text: string }) => dicho.push(v.text) },
      SpeechSynthesisUtterance: class {
        lang = ''
        text: string
        constructor(text: string) {
          this.text = text
        }
      },
    })
    try {
      await peligroEnT04()
      await abrir('/c/C-0001')
      await T.screen.findByText(/Zanja o desnivel.*paso 3/)
      pulsar('Escuchar')
      expect(dicho[0]).toMatch(/sin revisar.*Zanja o desnivel/)
      T.cleanup()
      await abrir('/')
      await T.screen.findByText(/Aviso sin revisar/)
    } finally {
      Reflect.deleteProperty(globalThis, 'speechSynthesis')
      Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance')
    }
  })

  it('A-30: si el servidor deja de tenerlo armado, lo dice', async () => {
    await armarSensor()
    await api('/api/gestion/reiniciar', {})
    await T.screen.findByText(/El servidor no tiene este sensor armado/, {}, { timeout: 8000 })
    expect(T.screen.getByRole('button', { name: 'Armar sensor' })).toBeTruthy()
  })

  it('A-30: si no llega la orden de desarmar, sigue armado', async () => {
    await armarSensor()
    sinRed = true
    pulsar(/desarmar/)
    await T.screen.findByText(/el sensor sigue armado/)
    expect(T.screen.getByRole('button', { name: /desarmar/ })).toBeTruthy()
  })

  it('A-34: los carteles llevan referencia y ninguna flecha sin comprobar', async () => {
    await abrir('/gestion/carteles')
    await T.screen.findByText(/Punto 1-10/)
    expect(document.querySelectorAll('.panel .flecha')).toHaveLength(0)
    expect(T.screen.getAllByText('Pasarela estrecha sin sitio para girar').length).toBeGreaterThan(0)
  })

  it('A-38: cada hoja impresa va rotulada como demostración', async () => {
    await abrir('/gestion/carteles')
    await T.screen.findByText(/Punto 1-10/)
    const paneles = [...document.querySelectorAll('.panel')]
    expect(paneles).toHaveLength(11)
    for (const panel of paneles) expect(panel.textContent).toContain('Demostración: medidas ficticias')
  })

  it('A-34: una flecha comprobada se imprime con su palabra', async () => {
    const { publicacion, ahora } = await api('/api/publicacion')
    const codigo = { ...publicacion.codigos[0], flechas: { 'T-01': 'izquierda' } }
    const { PanelDePunto } = await import('../src/web/paginas/Carteles')
    T.render(<PanelDePunto pub={publicacion} codigo={codigo} ahora={new Date(ahora)} base="http://x" />)
    expect(T.screen.getByText('Izquierda')).toBeTruthy()
    expect(document.querySelectorAll('.panel .flecha')).toHaveLength(1)
  })
})

describe('IT-06', () => {
  /** Visita una página para dejar guardada su copia y la cierra. */
  async function dejarCopia(ruta: string, titulo: RegExp) {
    await abrir(ruta)
    await T.screen.findByRole('heading', { name: titulo })
    T.cleanup()
  }

  it('A-28: una copia guardada se marca sin confirmar hasta que el servidor contesta', async () => {
    await dejarCopia('/c/C-0001', /Estás en/)
    colgado = true
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /sin confirmar/ })
    expect(T.screen.getByText(/Comprobando si los datos siguen vigentes/)).toBeTruthy()
    expect(T.screen.queryByText(/Puedes seguir hacia/)).toBeNull()
    expect(document.querySelector('.resultado.seguir')).toBeNull()
  })

  it('A-29: sin red y con la copia caducada, el aviso previo no da nada por revisado', async () => {
    await dejarCopia('/', /Reyes Católicos/)
    const copia = JSON.parse(localStorage.getItem('aquapath.publicacion')!)
    for (const t of copia.publicacion.tramos) t.validoHasta = new Date(Date.now() - 3600_000).toISOString()
    localStorage.setItem('aquapath.publicacion', JSON.stringify(copia))
    sinRed = true
    await abrir('/')
    await T.screen.findByText(/Sin conexión/)
    expect(T.screen.getAllByText('Sin comprobar:')).toHaveLength(6)
    expect(T.screen.queryByText('Con limitaciones:')).toBeNull()
    expect(T.screen.queryByText(/Todos los pasos están revisados/)).toBeNull()
    expect(T.screen.getAllByText(/Última revisión:/)).toHaveLength(6)
  })

  async function entrarEnGestion() {
    sessionStorage.setItem('aquapath.pin', PIN)
    await abrir('/gestion')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
  }

  it('A-35: un botón publica el aviso urgente de un punto', async () => {
    await entrarEnGestion()
    pulsar('Aviso urgente en Esquina con Óscar Esplá')
    await T.waitFor(async () => expect((await estadoDe('T-02')).motivoEstado).toBe('aviso_urgente'))
    T.cleanup()
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Este paso no está comprobado/ })
  })

  it('A-32: la coma decimal se entiende al medir', async () => {
    await entrarEnGestion()
    const f = document.querySelector<HTMLElement>('[data-tramo="T-05"]')!
    pulsar('Ha cambiado: medir', f)
    // IT-20 (C3-03): quién mide es obligatorio en el formulario.
    escribir('Quién mide', 'Capataz', f)
    escribir('Pendiente de ida (%)', '1,5', f)
    pulsar('Guardar medición', f)
    await T.waitFor(async () => expect((await estadoDe('T-05')).sentidos[0].pendientePct).toBe(1.5))
  })

  it('A-37: sin ruta, la pantalla dice hasta dónde llegar y avisa de la alternativa anotada', async () => {
    await api('/api/gestion/tramos/T-04/cerrar', {})
    await abrir('/c/C-0001?ancho=90')
    await T.screen.findByText(/Puedes llegar hasta Churruca, acera B, a 75 metros, y dar la vuelta allí/)
    expect(T.screen.getByText(/sin comprobar para tus necesidades: Acera B, cruzando en Óscar Esplá/)).toBeTruthy()
  })
})

describe('IT-09: sensor', () => {
  const sensorEnServidor = async () => (await api('/api/gestion/estado')).estado.sensores['T-04']

  it('A-41: sin datos de movimiento no queda armado, y simular se rotula', async () => {
    await abrirSensor()
    pulsar('Armar sensor')
    await T.screen.findByText(/NO está armado: este aparato no da datos de movimiento/, {}, { timeout: 8000 })
    expect(T.screen.queryByRole('button', { name: /desarmar/ })).toBeNull()
    expect(await sensorEnServidor()).toBeUndefined()
    pulsar('Armar solo para simular')
    await T.screen.findByRole('button', { name: /desarmar/ })
    expect(T.screen.getByText(/Armado solo para simular, sin detección/)).toBeTruthy()
    expect(await sensorEnServidor()).toMatchObject({ armado: true, deteccion: false })
    T.cleanup()
    await abrir('/gestion')
    await T.screen.findByText(/Sensor de valla: armado, sin detección/)
  })

  it('A-41: si dejan de llegar datos, lo dice y deja de dar señal', async () => {
    await armarSensor()
    expect(await sensorEnServidor()).toMatchObject({ armado: true, deteccion: true })
    cortarMovimiento()
    await T.screen.findByText(/Armado, sin datos de movimiento/, {}, { timeout: 12_000 })
    const { ultimoLatido } = await sensorEnServidor()
    await T.act(() => new Promise((r) => setTimeout(r, 4000)))
    expect((await sensorEnServidor()).ultimoLatido).toBe(ultimoLatido)
  })

  it('A-42: un golpe detectado sin red llega al volver', async () => {
    await armarSensor()
    sinRed = true
    lectura(40)
    await T.screen.findByText(/1 aviso sin enviar/, {}, { timeout: 5000 })
    expect((await estadoDe('T-04')).estado).toBe('validado')
    sinRed = false
    await T.waitFor(async () => expect((await estadoDe('T-04')).estado).toBe('sin_verificar'), { timeout: 8000 })
    expect((await api('/api/gestion/estado')).estado.incidencias[0].texto).toBe('El sensor detecta un golpe.')
    await T.waitFor(() => expect(T.screen.queryByText(/sin enviar/)).toBeNull(), { timeout: 5000 })
  })
})

const esperar = (ms: number) => T.act(() => new Promise<void>((r) => setTimeout(r, ms)))

describe('IT-10: carteles', () => {
  const campo = () => T.screen.getByLabelText(/Dirección que abrirán los móviles/) as HTMLInputElement

  it('A-45: la dirección se puede teclear entera y los códigos la usan', async () => {
    await abrir('/gestion/carteles')
    await T.screen.findByText(/Punto 1-10/)
    expect(T.screen.getByText(/solo funcionan en este ordenador/)).toBeTruthy()
    T.fireEvent.change(campo(), { target: { value: '' } })
    for (const letra of 'http://192.168.1.5:3000/')
      T.fireEvent.change(campo(), { target: { value: campo().value + letra } })
    expect(campo().value).toBe('http://192.168.1.5:3000/')
    await T.screen.findByText('http://192.168.1.5:3000/c/C-0001')
    expect(T.screen.queryByText(/solo funcionan en este ordenador/)).toBeNull()
    T.fireEvent.change(campo(), { target: { value: '192.168.1.5:3000' } })
    expect(T.screen.getByText(/debe empezar por http/)).toBeTruthy()
  })

  for (const [caso, cortar, motivo] of [
    ['sin red', () => (sinRed = true), /Sin conexión.*no se pueden imprimir/],
    ['sin respuesta todavía', () => (colgado = true), /Comprobando.*no se pueden imprimir/],
  ] as const)
    it(`A-46: ${caso}, no hay carteles que imprimir`, async () => {
      await abrir('/c/C-0001')
      await T.screen.findByRole('heading', { name: /Estás en/ })
      T.cleanup()
      cortar()
      await abrir('/gestion/carteles')
      await T.screen.findByText(motivo)
      expect(document.querySelectorAll('.panel')).toHaveLength(0)
      expect((T.screen.getByRole('button', { name: 'Imprimir' }) as HTMLButtonElement).disabled).toBe(true)
      sinRed = false
      colgado = false
      await T.screen.findByText(/Punto 1-10/, {}, { timeout: 8000 })
    })
})

describe('IT-10: gestión', () => {
  it('A-47: con un PIN que ya no vale, el sensor lo pide y deja de insistir', async () => {
    sessionStorage.setItem('aquapath.pin', '000000')
    await abrir('/gestion/baliza')
    await T.screen.findByText(/El PIN ya no vale/, {}, { timeout: 5000 })
    expect(T.screen.getByLabelText('PIN')).toBeTruthy()
    const intentos = pinesEnviados.length
    expect(intentos).toBeLessThanOrEqual(3)
    await esperar(5000)
    expect(pinesEnviados).toHaveLength(intentos)
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('option', { name: /T-04/ })
  })

  it('A-47: gestión con un PIN que ya no vale lo vuelve a pedir', async () => {
    sessionStorage.setItem('aquapath.pin', '000000')
    await abrir('/gestion')
    await T.screen.findByText(/El PIN ya no vale/, {}, { timeout: 5000 })
  })

  it('A-47: sin datos todavía, gestión permite salir', async () => {
    sessionStorage.setItem('aquapath.pin', PIN)
    sinRed = true
    await abrir('/gestion')
    await T.screen.findByText(/Sin conexión con el servidor/)
    pulsar('Salir')
    expect(T.screen.getByLabelText('PIN')).toBeTruthy()
  })

  it('A-48: el aviso de conexión dice de cuándo son los datos y desaparece al volver la red', async () => {
    sessionStorage.setItem('aquapath.pin', PIN)
    await abrir('/gestion')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
    sinRed = true
    await T.screen.findByText(/Sin conexión con el servidor\. Datos del/, {}, { timeout: 5000 })
    sinRed = false
    await T.waitFor(() => expect(T.screen.queryByText(/Sin conexión con el servidor/)).toBeNull(), { timeout: 5000 })
  })
})

describe('IT-10: punto', () => {
  async function abrirPunto(codigo = 'C-0003') {
    await abrir(`/c/${codigo}`)
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
  }

  /** La pantalla queda abierta, la red deja de contestar y pasa una hora. */
  async function unaHoraDespues(hacer: () => Promise<unknown>) {
    colgado = true
    const real = Date.now
    Date.now = () => real() + 3_600_000
    try {
      await hacer()
    } finally {
      Date.now = real
    }
  }

  it('A-49: al volver a la pestaña, una copia envejecida no se da por vigente', async () => {
    await abrirPunto()
    await unaHoraDespues(async () => {
      T.fireEvent(document, new w.Event('visibilitychange'))
      expect(T.screen.getByRole('heading', { name: /sin confirmar/ })).toBeTruthy()
      expect(T.screen.queryByText(/Puedes seguir hacia/)).toBeNull()
    })
  })

  it('A-49: sin cambiar de pestaña, una copia de más de 10 segundos tampoco', async () => {
    await abrirPunto()
    await unaHoraDespues(() => T.screen.findByRole('heading', { name: /sin confirmar/ }, { timeout: 5000 }))
  })

  it('A-50: con un peligro avisado, ni el recorrido ni ese paso salen en verde', async () => {
    await api('/api/reportes', { nodo: 'N-CHB', tramo: 'T-04', categoria: 'zanja', peligro: true })
    await abrirPunto()
    expect(document.querySelector('.resultado.seguir')).toBeNull()
    expect(document.querySelector('.pasos')!.textContent).toContain('Aviso de peligro sin revisar en este paso')
    const opcion = (nombre: RegExp) =>
      [...document.querySelectorAll<HTMLElement>('.opciones li')].find((l) => nombre.test(l.querySelector('strong')!.textContent!))!
    const avisado = opcion(/Edificio de la Seguridad Social/)
    expect(avisado.className).not.toBe('apto')
    expect(avisado.textContent).toContain('Con peligro avisado')
    expect(avisado.textContent).not.toContain('Puedes seguir')
    expect(opcion(/Churruca, acera A/).className).toBe('apto')
  })

  it('A-50: un peligro sin paso elegido marca todos los del punto', async () => {
    await api('/api/reportes', { nodo: 'N-CHB', categoria: 'zanja', peligro: true })
    await abrirPunto()
    expect(document.querySelectorAll('.opciones li.apto')).toHaveLength(0)
  })

  it('A-51: al pedir ayuda el foco va al formulario, y al cerrar vuelve al botón', async () => {
    await abrirPunto()
    const boton = T.screen.getByRole('button', { name: 'Pedir ayuda' })
    pulsar('Pedir ayuda')
    const titulo = T.screen.getByRole('heading', { name: 'Pedir ayuda' })
    expect(document.activeElement === titulo).toBe(true)
    boton.focus()
    pulsar('Pedir ayuda')
    expect(document.activeElement === titulo).toBe(true)
    pulsar('Cerrar')
    expect(document.activeElement === boton).toBe(true)
  })

  it('A-52: la pendiente máxima descarta lo que la supera y se puede borrar', async () => {
    await api('/api/gestion/tramos/T-04/medir', { medidas: await estadoDe('T-04'), pendientes: [8, -8] })
    await api('/api/gestion/tramos/T-04/validar', {
      declaracion: { segura: true, quien: 'Responsable', cargo: 'Jefe de obra', identificador: 'EMP-0001' },
      justificaciones: [{ regla: 'R-05', motivo: 'm', alternativa: 'a', aprobadoPor: 'q' }],
    })
    await abrirPunto()
    escribir(/^Pendiente máxima/, '6')
    expect(T.screen.getByRole('heading', { name: /No hay alternativa verificada/ })).toBeTruthy()
    expect(T.screen.getAllByText(/Pendiente del 8 %\./).length).toBeGreaterThan(0)
    pulsar('Borrar mis preferencias')
    expect(T.screen.getByRole('heading', { name: /Recorrido hasta/ })).toBeTruthy()
  })
})

describe('fusión IT-04: plano', () => {
  // IT-17: en la página de un punto el plano es un grupo con botones; en la portada, una imagen.
  const plano = () => document.querySelector<SVGElement>('.plano > svg')!

  it('dibuja la ruta numerada y la describe en texto', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(plano().getAttribute('aria-label')).toMatch(/Estás en Esquina con Óscar Esplá\. Vas a Edificio de la Seguridad Social\. Tu recorrido tiene 3 pasos/)
    expect(plano().querySelectorAll('.plano-ruta')).toHaveLength(3)
    expect([...plano().querySelectorAll('.plano-paso text')].map((t) => t.textContent)).toEqual(['1', '2', '3'])
    expect(T.screen.getByText('Tu recorrido, con el número de cada paso')).toBeTruthy()
  })

  it('marca los pasos cortados y sin comprobar en el dibujo, la descripción y la leyenda', async () => {
    await api('/api/gestion/tramos/T-03/cerrar', {})
    await api('/api/gestion/tramos/T-05/sin-verificar', {})
    await abrir('/')
    await T.screen.findByRole('heading', { name: /Obras en tu zona/ })
    expect(plano().querySelector('[data-tramo="T-03"]')?.getAttribute('class')).toContain('cerrado')
    expect(plano().querySelector('[data-tramo="T-05"]')?.getAttribute('class')).toContain('dudoso')
    expect(plano().querySelectorAll('.plano-aspa')).toHaveLength(1)
    expect(plano().getAttribute('aria-label')).toMatch(/Cortados: Cruce provisional en Churruca\. Sin comprobar: Acera B, de la Seguridad Social/)
    expect(T.screen.getByText('Paso cortado')).toBeTruthy()
  })
})

describe('fusión IT-05: códigos de cada cara', () => {
  it('prepara enlace, locuciones y QR de la cara elegida', async () => {
    await abrir('/gestion/carteles')
    const seccion = (await T.screen.findByRole('heading', { name: 'Códigos NaviLens, QR y NFC' })).closest('section')!
    escribir(/^Dirección que abrirán los móviles/, 'https://obra.example/demo/')
    escribir('Cara del panel', 'C-0004', seccion)
    expect((T.within(seccion).getByLabelText('Enlace de la cara') as HTMLInputElement).value).toBe('https://obra.example/demo/c/C-0004')
    expect((T.within(seccion).getByLabelText(/Locución en valenciano/) as HTMLTextAreaElement).value).toMatch(/^Obres en aquest carrer/)
    await T.within(seccion).findByRole('link', { name: /Descargar el QR de C-0004/ })
  })
})

describe('fusión IT-06: foto y guardia', () => {
  it('el formulario ofrece foto, rechaza un formato no admitido y gestión cambia a guardia', async () => {
    await abrir('/c/C-0003')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    pulsar('Avisar de un problema')
    const archivo = new w.File(['GIF89a'], 'valla.gif', { type: 'image/gif' })
    T.fireEvent.change(T.screen.getByLabelText(/^Foto \(opcional/), { target: { files: [archivo] } })
    expect(await T.screen.findByText(/La foto debe ser PNG, JPEG o WebP/)).toBeTruthy()

    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    const boton = await T.screen.findByRole('button', { name: 'Guardia fuera de horario' })
    expect(boton.getAttribute('aria-pressed')).toBe('false')
    T.fireEvent.click(boton)
    await T.screen.findByText(/Guardia fuera de horario\. Los avisos nuevos se escalan si no se revisan en 60 minutos/)
  })
})

describe('fusión IT-07: sensores de anchura en gestión', () => {
  it('sin sensores declarados no aparece la sección', async () => {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
    expect(T.screen.queryByRole('heading', { name: 'Sensores de anchura' })).toBeNull()
  })
})

describe('fusión IT-08: cambio de fase', () => {
  it('gestión lo empieza y el público ve «obra cambiando» sin recorrido', async () => {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    pulsar(await T.screen.findByRole('button', { name: 'Empezar cambio de fase' }).then(() => 'Empezar cambio de fase'))
    await T.screen.findByRole('button', { name: 'Terminar cambio de fase' })

    await abrir('/c/C-0001')
    await T.screen.findByText(/Las vallas se están moviendo/)
    expect(T.screen.getByRole('heading', { name: /Este paso no está comprobado/ })).toBeTruthy()
    expect(T.screen.queryByRole('heading', { name: /Recorrido hasta/ })).toBeNull()
  })
})

describe('fusión IT-11: interfaz sin PIN y navegación', () => {
  it('sin PIN configurado, gestión entra directamente y no ofrece «Salir»', async () => {
    app.fijarPin('')
    try {
      await abrir('/gestion')
      await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
      expect(T.screen.queryByLabelText('PIN')).toBeNull()
      expect(T.screen.queryByRole('button', { name: 'Salir' })).toBeNull()
    } finally {
      app.fijarPin(PIN)
    }
  })

  it('la cabecera lleva a Peatón, Equipo de obra y Paneles y marca dónde estás', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    const nav = T.screen.getByRole('navigation', { name: 'Vista' })
    const enlaces = T.within(nav).getAllByRole('link')
    expect(enlaces.map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([
      ['Peatón', '/', 'page'],
      ['Equipo de obra', '/gestion', null],
      ['Paneles', '/gestion/carteles', null],
    ])
    expect(T.screen.getByText('Demostración · Medidas ficticias')).toBeTruthy()
  })
})

describe('IT-13: correcciones de prioridad media', () => {
  async function gestionAbierta() {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
  }
  const ficha = (id: string) => document.querySelector<HTMLElement>(`[data-tramo="${id}"]`)!

  it('C-21: un tramo reabierto sin medir ofrece medir, no validar', async () => {
    await api('/api/gestion/tramos/T-05/cerrar', {})
    await api('/api/gestion/tramos/T-05/reabrir', { quien: 'Responsable', cargo: 'Jefe de obra', identificador: 'EMP-0001' })
    await gestionAbierta()
    await T.waitFor(() => expect(ficha('T-05').textContent).toContain('Pendiente de validar'))
    expect(T.within(ficha('T-05')).queryByRole('button', { name: 'Validar' })).toBeNull()
    expect(T.within(ficha('T-05')).getByRole('button', { name: 'Ha cambiado: medir' }).className).toBe('principal')
  })

  it('C-22: cerrar y marcar sin comprobar piden confirmación', async () => {
    await gestionAbierta()
    const confirmar = w.confirm
    w.confirm = () => false
    try {
      pulsar('Cerrar paso', ficha('T-04'))
      pulsar('Marcar sin comprobar', ficha('T-04'))
      await esperar(500)
      expect((await estadoDe('T-04')).estado).toBe('validado')
    } finally {
      w.confirm = confirmar
    }
  })

  it('C-23: en modo Guía no hay preferencias de ruta', async () => {
    await api('/api/gestion/modo', { modo: 'guia' })
    await abrir('/c/C-0001')
    await T.screen.findByText(/Las rutas según lo que necesitas no están activas/)
    expect(T.screen.queryByLabelText(/^Anchura que necesito/)).toBeNull()
    expect(T.screen.getByLabelText('Lectura fácil')).toBeTruthy()
  })

  it('C-18: la voz avisa del peligro sin revisar en el paso afectado', async () => {
    const dichos: string[] = []
    Object.assign(globalThis, {
      speechSynthesis: { cancel() {}, speak: (u: { text: string }) => dichos.push(u.text) },
      SpeechSynthesisUtterance: class {
        lang = ''
        constructor(public text: string) {}
      },
    })
    try {
      await api('/api/reportes', { nodo: 'N-CHA', tramo: 'T-03', categoria: 'obstaculo', peligro: true })
      await abrir('/c/C-0001')
      await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
      pulsar('Escuchar')
      expect(dichos[0]).toMatch(/Cruza por el paso provisional a la acera B\. Atención: Aviso de peligro sin revisar en este paso\./)
    } finally {
      delete (globalThis as any).speechSynthesis
      delete (globalThis as any).SpeechSynthesisUtterance
    }
  })
})

describe('IT-14: correcciones de prioridad baja', () => {
  it('C-26 y C-27: teléfonos con un toque y título de la página', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(document.title).toBe('Punto C-0001 · AquaPath')
    const enlaces = [...document.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute('href'))
    expect(enlaces).toContain('tel:900000000')
    expect(enlaces).toContain('tel:112')
  })

  it('C-32: el alto contraste guardado se aplica también en la portada', async () => {
    localStorage.setItem('aquapath.preferencias', JSON.stringify({ contraste: true }))
    document.documentElement.classList.remove('contraste')
    await abrir('/')
    await T.screen.findByRole('heading', { name: 'Obras en tu zona' })
    expect(document.documentElement.classList.contains('contraste')).toBe(true)
    expect(document.title).toBe('Obras en tu zona · AquaPath')
    document.documentElement.classList.remove('contraste')
  })

  it('C-28: al pedir ayuda se recomienda dejar contacto', async () => {
    await abrir('/c/C-0003')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    pulsar('Pedir ayuda')
    // IT-16 (C2-09): teléfono y correo van ahora en campos separados.
    expect(T.screen.getByLabelText('Teléfono (recomendado)')).toBeTruthy()
    expect(T.screen.getByText(/sin teléfono ni correo no podremos llamarte/)).toBeTruthy()
  })

  it('C-11: gestión rotula que los datos son de prueba', async () => {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByText('Entorno de simulación · Datos de prueba')
  })
})

describe('IT-15: accesibilidad, prioridad alta de correcciones2', () => {
  it('C2-01: el primer elemento salta al contenido sin cambiar la dirección', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    const saltar = document.querySelector('a')!
    expect(saltar.textContent).toBe('Saltar al contenido principal')
    const antes = location.href
    T.fireEvent.click(saltar)
    expect(document.activeElement?.id).toBe('contenido')
    expect(location.href).toBe(antes)
  })

  it('C2-02: «Contraste alto» está en la cabecera de todas las páginas y se recuerda', async () => {
    await abrir('/gestion/carteles')
    const boton = await T.screen.findByRole('button', { name: 'Contraste alto' })
    expect(boton.getAttribute('aria-pressed')).toBe('false')
    T.fireEvent.click(boton)
    expect(document.documentElement.classList.contains('contraste')).toBe(true)
    expect(localStorage.getItem('aquapath.contraste')).toBe('si')
    T.cleanup()
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    expect(T.screen.getByRole('button', { name: 'Contraste alto' }).getAttribute('aria-pressed')).toBe('true')
    // Ya no está repetido en «Lo que necesito».
    expect(T.screen.queryByLabelText('Alto contraste')).toBeNull()
    T.fireEvent.click(T.screen.getByRole('button', { name: 'Contraste alto' }))
    expect(document.documentElement.classList.contains('contraste')).toBe(false)
  })

  it('C2-03: en modo Aviso «Lo que necesito» no ofrece filtros que no se usan', async () => {
    await api('/api/gestion/modo', { modo: 'aviso' })
    await abrir('/c/C-0001')
    await T.screen.findByText(/Esta obra no publica un recorrido comprobado/)
    expect(T.screen.queryByLabelText(/^Anchura que necesito/)).toBeNull()
    expect(T.screen.getByLabelText('Lectura fácil')).toBeTruthy()
  })

  it('C2-04: sin voz lo dice junto al botón y deja el texto a la vista; con voz se puede detener', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    pulsar('Escuchar')
    expect(T.screen.getByText(/Este navegador no tiene voz/)).toBeTruthy()
    expect(T.screen.getByText('Texto de lo que se escucha').closest('details')!.open).toBe(true)

    let cancelado = 0
    Object.assign(globalThis, {
      speechSynthesis: { cancel: () => cancelado++, speak() {} },
      SpeechSynthesisUtterance: class {
        lang = ''
        constructor(public text: string) {}
      },
    })
    try {
      pulsar('Repetir')
      const detener = T.screen.getByRole('button', { name: 'Detener' }) as HTMLButtonElement
      expect(detener.disabled).toBe(false)
      const antes = cancelado
      T.fireEvent.click(detener)
      expect(cancelado).toBe(antes + 1)
      expect(detener.disabled).toBe(true)
    } finally {
      delete (globalThis as any).speechSynthesis
      delete (globalThis as any).SpeechSynthesisUtterance
    }
  })

  it('C2-19: medir despliega su formulario, lleva el foco a su título y lo devuelve al cancelar', async () => {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
    const ficha = document.querySelector<HTMLElement>('[data-tramo="T-05"]')!
    const boton = T.within(ficha).getByRole('button', { name: 'Ha cambiado: medir' })
    expect(boton.getAttribute('aria-expanded')).toBe('false')
    expect(boton.getAttribute('aria-controls')).toBe('medir-T-05')
    T.fireEvent.click(boton)
    expect(boton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById('medir-T-05')).toBeTruthy()
    expect(document.activeElement?.textContent).toMatch(/^Medición en la calle/)
    T.fireEvent.click(T.within(ficha).getByRole('button', { name: 'Cancelar' }))
    expect(document.activeElement).toBe(boton)

    await abrir('/c/C-0003')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    const avisar = T.screen.getByRole('button', { name: 'Avisar de un problema' })
    expect(avisar.getAttribute('aria-expanded')).toBe('false')
    T.fireEvent.click(avisar)
    expect(avisar.getAttribute('aria-expanded')).toBe('true')
    expect(avisar.getAttribute('aria-controls')).toBe('formulario-aviso')
  })
})

describe('IT-16: accesibilidad, prioridad media de correcciones2', () => {
  const vozSimulada = () => {
    const dichos: string[] = []
    Object.assign(globalThis, {
      speechSynthesis: { cancel() {}, speak: (u: { text: string }) => dichos.push(u.text) },
      SpeechSynthesisUtterance: class {
        lang = ''
        constructor(public text: string) {}
      },
    })
    return dichos
  }
  const sinVoz = () => {
    delete (globalThis as any).speechSynthesis
    delete (globalThis as any).SpeechSynthesisUtterance
  }

  it('C2-24 y C2-20: tres tarjetas de contacto, con el 112 aparte y un camino por escrito', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    const contactos = T.screen.getByRole('heading', { name: '¿Necesitas ayuda?' }).closest('section')!
    expect(T.within(contactos).getByRole('link', { name: 'Llamar al 112' }).getAttribute('href')).toBe('tel:112')
    expect(T.within(contactos).getByRole('link', { name: /Llamar al 900 000 000/ }).getAttribute('href')).toBe('tel:900000000')
    expect(T.within(contactos).getByText(/si no puedes llamar/i)).toBeTruthy()
  })

  it('C2-09 y C2-10: teléfono y correo separados, y los límites del canal a la vista', async () => {
    await abrir('/c/C-0003')
    await T.screen.findByRole('heading', { name: /Estás en/ })
    pulsar('Avisar de un problema')
    expect(T.screen.getByLabelText('Teléfono (opcional)').getAttribute('type')).toBe('tel')
    expect(T.screen.getByLabelText('Correo (opcional)').getAttribute('type')).toBe('email')
    expect(T.screen.getByText(/el objetivo es revisarlo en 30 minutos/)).toBeTruthy()
    escribir('Teléfono (opcional)', '600 111 222')
    escribir('Correo (opcional)', 'ana@example.org')
    pulsar('Enviar')
    await T.screen.findByText('Aviso enviado.')
    expect((await api('/api/gestion/estado')).estado.incidencias[0].contacto).toBe('tel. 600 111 222 · ana@example.org')
  })

  it('C2-07: «Solo el siguiente paso» y «Peligros y vigencia» leen menos', async () => {
    const dichos = vozSimulada()
    try {
      await abrir('/c/C-0001')
      await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
      escribir('Qué escuchar', 'siguiente')
      pulsar('Escuchar')
      expect(dichos.at(-1)).toMatch(/Paso 1 de 3\. Sigue por la acera A con la valla a un lado/)
      expect(dichos.at(-1)).not.toMatch(/Cruza por el paso provisional/)
      escribir('Qué escuchar', 'peligros')
      pulsar('Repetir')
      expect(dichos.at(-1)).toMatch(/Antes de empezar: Anchura de 100 cm/)
      expect(dichos.at(-1)).toMatch(/Teléfono: 900 000 000/)
    } finally {
      sinVoz()
    }
  })

  it('C2-28: «Paso a paso» enseña un paso cada vez', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    T.fireEvent.click(T.screen.getByLabelText('Paso a paso: ver un paso cada vez'))
    expect(T.screen.getByText('Paso 1 de 3')).toBeTruthy()
    expect(document.querySelectorAll('.pasos li')).toHaveLength(1)
    expect((T.screen.getByRole('button', { name: 'Paso anterior' }) as HTMLButtonElement).disabled).toBe(true)
    pulsar('Paso siguiente')
    expect(T.screen.getByText('Paso 2 de 3')).toBeTruthy()
    expect(document.querySelector('.pasos li')!.textContent).toMatch(/Cruza la calle|Cruza a la acera B/)
  })

  it('C2-21 y C2-12: lectura fácil en las limitaciones y estado en palabras', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(T.screen.getAllByText(/^Estado: validado/).length).toBeGreaterThan(0)
    T.fireEvent.click(T.screen.getByLabelText('Lectura fácil'))
    const antes = T.screen.getByRole('heading', { name: 'Antes de empezar' }).parentElement!
    expect(antes.textContent).toContain('El paso es estrecho.')
    expect(antes.textContent).not.toContain('180 cm')
    T.cleanup()
    await abrir('/')
    await T.screen.findByRole('heading', { name: 'Obras en tu zona' })
    expect((T.screen.getByLabelText('Lectura fácil') as HTMLInputElement).checked).toBe(true)
  })

  it('C2-08: gestión anuncia el número de avisos, no la lista entera', async () => {
    await api('/api/reportes', { nodo: 'N-SS', categoria: 'valla' })
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByText('1 aviso abierto.')
    expect(document.querySelectorAll('[aria-live="polite"] .tarjeta')).toHaveLength(0)
  })

  it('C2-23: al volver la red se anuncia que los datos vuelven a estar confirmados', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    sinRed = true
    await T.screen.findByText(/No puedo confirmar que sigan siendo ciertos/, {}, { timeout: 8000 })
    sinRed = false
    await T.screen.findByText(/^Conexión restablecida\. Datos confirmados a las \d\d:\d\d\.$/, {}, { timeout: 8000 })
  })

  it('C2-13 y C2-25: el plano explica cómo leerlo y los carteles reservan NaviLens y NFC', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(T.screen.getByText(/Óscar Esplá a la izquierda y Portugal a la derecha/)).toBeTruthy()
    expect(document.querySelector('.plano details')!.textContent).toContain('Edificio de la Seguridad Social: Puerta principal')
    T.cleanup()
    await abrir('/gestion/carteles')
    await T.waitFor(() => expect(document.querySelectorAll('article.panel .reserva-navilens')).toHaveLength(10), { timeout: 5000 })
    expect(document.querySelectorAll('article.panel .zona-nfc')).toHaveLength(10)
  })
})

describe('IT-17: accesibilidad, prioridad baja de correcciones2', () => {
  async function gestion() {
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
  }

  it('C2-27: los puntos del plano se eligen con el dedo o con el teclado', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    const destino = () => (T.screen.getByLabelText('¿A dónde vas?') as HTMLSelectElement).value
    T.fireEvent.click(T.screen.getByRole('button', { name: 'Ir a Churruca, acera B' }))
    expect(destino()).toBe('N-CHB')
    T.fireEvent.keyDown(T.screen.getByRole('button', { name: 'Ir a Esquina con Portugal' }), { key: 'Enter' })
    expect(destino()).toBe('N-POR')
    expect(T.screen.getByRole('button', { name: 'Ir a Esquina con Portugal (destino elegido)' }).getAttribute('aria-pressed')).toBe('true')
    // El punto donde estás no se puede elegir.
    expect(T.screen.queryByRole('button', { name: /Ir a Esquina con Óscar Esplá/ })).toBeNull()
  })

  it('C2-16: validar sin datos enseña un resumen con enlaces y marca los campos', async () => {
    await api('/api/gestion/tramos/T-05/sin-verificar', {})
    const t = (await api('/api/gestion/estado')).estado.tramos.find((x: any) => x.id === 'T-05')
    await api('/api/gestion/tramos/T-05/medir', { medidas: { ...t, anchuraLibreMinCm: 150 }, pendientes: [1, -1] })
    await gestion()
    const ficha = document.querySelector<HTMLElement>('[data-tramo="T-05"]')!
    pulsar('Validar', ficha)
    pulsar('Validar y publicar', ficha)
    const resumen = await T.within(ficha).findByRole('alert')
    // IT-19: además, cargo e identificador profesional.
    expect(resumen.textContent).toMatch(/completa 7 datos/)
    await T.waitFor(() => expect(document.activeElement).toBe(resumen))
    const motivo = T.within(ficha).getByLabelText(/^Motivo/)
    expect(motivo.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(motivo.getAttribute('aria-describedby')!)!.textContent).toBe('R-01: falta el motivo.')
    T.fireEvent.click(T.within(resumen).getByRole('link', { name: 'R-01: falta el motivo.' }))
    expect(document.activeElement).toBe(motivo)
    expect((await estadoDe('T-05')).estado).toBe('pendiente')
  })

  it('C2-15: un doble toque no repite la operación', async () => {
    await gestion()
    const boton = T.screen.getByRole('button', { name: 'Empezar cambio de fase' })
    T.fireEvent.click(boton)
    T.fireEvent.click(boton)
    await T.screen.findByRole('button', { name: 'Terminar cambio de fase' })
    expect(T.screen.queryByText('La obra ya está cambiando de fase.')).toBeNull()
  })

  it('C2-26: el nombre de la calle del plano no usa transparencia', () => {
    const css = readFileSync('src/web/estilos.css', 'utf8')
    const regla = css.match(/\.plano-calle-nombre \{[^}]*\}/)![0]
    expect(regla).not.toMatch(/opacity/)
    expect(regla).toMatch(/font-size: 15px/)
  })
})

describe('IT-18 (C3-05): cruces en pantalla', () => {
  it('cada paso de cruce dice cómo es, y gestión pide sus condiciones al medir', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(document.querySelector('.pasos')!.textContent).toMatch(/Cruce: salida con rebaje en Churruca, acera A, llegada con rebaje en Churruca, acera B; con pavimento táctil; sin semáforo; cruce provisional\./)
    expect(T.screen.getByLabelText('Necesito rebajes en los cruces')).toBeTruthy()
    T.cleanup()
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
    const ficha = document.querySelector<HTMLElement>('[data-tramo="T-03"]')!
    pulsar('Ha cambiado: medir', ficha)
    expect(T.within(ficha).getByLabelText('Rebaje del bordillo en Churruca, acera B')).toBeTruthy()
    expect(T.within(ficha).getByLabelText('Semáforo')).toBeTruthy()
    expect(document.querySelector<HTMLElement>('[data-tramo="T-04"]')!.querySelector('[name="semaforo"]')).toBeNull()
  })
})

describe('IT-19 (C3-04): circuito del aviso en gestión', () => {
  it('se acusa recibo, se asigna y un peligro no se cierra sin quien lo comprobó', async () => {
    await api('/api/reportes', { nodo: 'N-SS', tramo: 'T-04', categoria: 'zanja', peligro: true })
    await abrir('/gestion')
    await T.screen.findByLabelText('PIN')
    escribir('PIN', PIN)
    pulsar('Entrar')
    await T.screen.findByRole('heading', { name: 'Tramos y revisión' })
    const ficha = (await T.screen.findByText(/Responde: Responsable de la actuación \(demo\)/)).closest('article')!
    const cerrar = T.within(ficha).getByRole('button', { name: 'Marcar como revisado' }) as HTMLButtonElement
    expect(cerrar.disabled).toBe(true)
    escribir('Quién acusa recibo', 'Responsable', ficha)
    escribir('Quién va a la calle (opcional)', 'Capataz', ficha)
    pulsar('Acusar recibo', ficha)
    await T.within(ficha).findByText(/Recibido por Responsable .* Va a la calle: Capataz/)
    escribir(/^Quién lo ha comprobado en la calle/, 'Capataz', ficha)
    expect(cerrar.disabled).toBe(false)
  })
})

describe('IT-20 (C3-03, C3-08): procedencia y plano desde coordenadas', () => {
  it('la demo dice que sus medidas son ficticias; una obra importada se dibuja desde su geometría', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(document.querySelector('.pasos')!.textContent).toContain('Medidas ficticias de demostración')
    T.cleanup()
    await api('/api/gestion/obra/importar', JSON.parse(readFileSync('docs/ejemplos/obra-ejemplo.geojson', 'utf8')))
    await abrir('/')
    await T.screen.findByRole('heading', { name: 'Obras en tu zona' })
    await T.waitFor(() => expect(document.querySelector('.plano > svg')!.getAttribute('aria-label')).toMatch(/dibujado desde las coordenadas/), { timeout: 5000 })
    const svg = document.querySelector('.plano > svg')!
    expect(svg.querySelectorAll('.plano-tramo')).toHaveLength(4)
    expect(svg.querySelectorAll('.plano-tramo.dudoso')).toHaveLength(4)
    expect(svg.querySelector('.plano-calle-nombre')).toBeNull()
  })
})

describe('IT-22 (C3-11): esfuerzo en pantalla', () => {
  it('dice el tiempo a paso lento y avisa si hay mucho trecho sin parar', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    expect(T.screen.getByText('Unos 3 minutos a paso lento')).toBeTruthy()
    escribir('Necesito parar cada', '100')
    expect(T.screen.getByText('Hay 115 m seguidos sin banco ni sitio para parar comprobado.')).toBeTruthy()
    escribir(/^Anchura que necesito/, '110')
    expect(T.screen.getByText(/Unos 4 minutos a paso lento · 45 m más que el camino más corto sin cortes/)).toBeTruthy()
  })
})

describe('IT-23 (C3-10, C3-06): LSE y lectura fácil en borrador', () => {
  it('sin vídeos dice que faltan; con vídeos de la propia web, controles y subtítulos', async () => {
    await abrir('/')
    await T.screen.findByRole('heading', { name: 'Obras en tu zona' })
    expect(T.screen.getByText(/Vídeo en lengua de signos \(LSE\) de este aviso: pendiente de grabar/)).toBeTruthy()
    const nota = document.getElementById(T.screen.getByLabelText('Lectura fácil').getAttribute('aria-describedby')!)!
    expect(nota.textContent).toMatch(/borrador/)
    T.cleanup()
    const obra = JSON.parse(readFileSync('docs/ejemplos/obra-ejemplo.geojson', 'utf8'))
    obra.obra.lse = {
      avisoPrevio: { video: '/lse/aviso-previo.mp4', subtitulos: '/lse/aviso-previo.vtt' },
      cortado: { video: 'https://otra.example/video.mp4' },
    }
    await api('/api/gestion/obra/importar', obra)
    await abrir('/')
    await T.screen.findByText('Ver este aviso en lengua de signos (LSE)')
    const video = document.querySelector('.lse video')!
    expect(video.getAttribute('src')).toBe('/lse/aviso-previo.mp4')
    expect(video.hasAttribute('controls')).toBe(true)
    expect(video.querySelector('track')!.getAttribute('kind')).toBe('captions')
    // Un vídeo de fuera no se acepta: la política de contenido no lo dejaría cargar.
    expect((await api('/api/publicacion')).publicacion.obra.lse.cortado).toBeUndefined()
  })

  it('el símbolo de emergencia no se lee: solo el texto', async () => {
    await abrir('/c/C-0001')
    await T.screen.findByRole('heading', { name: /Recorrido hasta/ })
    const emergencia = document.querySelector('.contacto.emergencia strong')!
    expect(emergencia.querySelector('[aria-hidden="true"]')!.textContent).toBe('⚠ ')
  })
})
