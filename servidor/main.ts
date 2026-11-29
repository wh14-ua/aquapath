import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createServerSeguro } from 'node:https'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { ErrorDeAlmacen } from './almacen'
import { crearAplicacion } from './app'
import { ErrorDeConfiguracion, leerDeclaracion } from './sensores'

const raiz = fileURLToPath(new URL('..', import.meta.url))
// Sin AQUAPATH_PIN, la gestión no pide PIN (DF-57). En una red que no sea de confianza, definirlo.
const pin = process.env.AQUAPATH_PIN || ''
const puerto = Number(process.env.PORT) || 3000
const puertoSeguro = Number(process.env.PORT_HTTPS) || 3443

// El estado se guarda en disco (DF-12). «memoria» lo deja solo en memoria, como el prototipo original.
const archivo = process.env.AQUAPATH_ESTADO === 'memoria' ? undefined : process.env.AQUAPATH_ESTADO || `${raiz}datos/estado.json`

let app: ReturnType<typeof crearAplicacion>
try {
  app = crearAplicacion({
    pin,
    dist: `${raiz}dist`,
    latidoS: Number(process.env.AQUAPATH_LATIDO_S) || 10,
    archivo,
    gestionAbierta: process.env.AQUAPATH_GESTION_ABIERTA === '1',
    proxies: (process.env.AQUAPATH_PROXIES ?? '').split(',').map((x) => x.trim()).filter(Boolean),
    conservacionDias: Number(process.env.AQUAPATH_CONSERVACION_DIAS) || 30,
    sensores: leerDeclaracion(process.env.AQUAPATH_SENSORES),
  })
} catch (e) {
  if (!(e instanceof ErrorDeAlmacen || e instanceof ErrorDeConfiguracion)) throw e
  console.error(`\nNo se puede arrancar: ${e.message}\n`)
  process.exit(1)
}
setInterval(app.vigilar, 2000)

const direcciones = Object.values(networkInterfaces())
  .flatMap((i) => i ?? [])
  .filter((i) => i.family === 'IPv4' && !i.internal)
  .map((i) => i.address)

createServer(app.manejar).listen(puerto, () => {
  console.log(`\nAquaPath en marcha (datos de demostración, medidas ficticias)`)
  console.log(`  Público:  http://localhost:${puerto}/`)
  console.log(`  Gestión:  http://localhost:${puerto}/gestion`)
  console.log(
    pin
      ? `  PIN de gestión: ${pin}`
      : process.env.AQUAPATH_GESTION_ABIERTA === '1'
        ? '  Gestión sin PIN y ABIERTA a toda la red (AQUAPATH_GESTION_ABIERTA=1).'
        : '  Gestión sin PIN, solo desde este ordenador. Para otros aparatos: AQUAPATH_PIN=246810 npm start',
  )
  console.log(`  Estado: ${archivo ?? 'solo en memoria'}`)
  direcciones.forEach((d) => console.log(`  En la red: http://${d}:${puerto}/`))
})

const cert = `${raiz}certificado/certificado.pem`
const clave = `${raiz}certificado/clave.pem`
if (existsSync(cert) && existsSync(clave)) {
  createServerSeguro({ cert: readFileSync(cert), key: readFileSync(clave) }, app.manejar).listen(puertoSeguro, () => {
    console.log(`  HTTPS (para los sensores del móvil): https://localhost:${puertoSeguro}/`)
    direcciones.forEach((d) => console.log(`  HTTPS en la red: https://${d}:${puertoSeguro}/`))
  })
} else {
  console.log('  Sin HTTPS: para usar los sensores de un móvil ejecuta antes «npm run certificado».')
}
