// Crea un certificado propio para la demo. El móvil mostrará un aviso que hay que aceptar.
// Uso:  npm run certificado -- 192.168.1.20   (la dirección que usará el móvil)
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { isIP } from 'node:net'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'

const carpeta = fileURLToPath(new URL('../certificado', import.meta.url))
mkdirSync(carpeta, { recursive: true })

const propias = Object.values(networkInterfaces())
  .flatMap((i) => i ?? [])
  .filter((i) => i.family === 'IPv4')
  .map((i) => i.address)
const extra = process.argv.slice(2).filter((a) => isIP(a))
const nombres = ['DNS:localhost', ...new Set([...propias, ...extra].map((ip) => `IP:${ip}`))].join(',')

execFileSync(
  'openssl',
  [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7',
    '-keyout', `${carpeta}/clave.pem`, '-out', `${carpeta}/certificado.pem`,
    '-subj', '/CN=AquaPath demo', '-addext', `subjectAltName=${nombres}`,
  ],
  { stdio: 'ignore' },
)
console.log(`Certificado creado para ${nombres}. Válido 7 días. No lo incluyas en la entrega.`)
