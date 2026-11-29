// Cliente mínimo de la API de App Store Connect para el flujo de iOS, sin dependencias.
// Lee ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 y APPLE_TEAM_ID del entorno; nunca imprime la clave.
// Uso: node asc.mjs comprobar | certificado <csr> <salida.cer> | perfil <certId> <salida> | esperar <build> | probadores | limpiar
import { createPrivateKey, sign } from 'node:crypto'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const API = 'https://api.appstoreconnect.apple.com'
const BUNDLE = process.env.BUNDLE_ID || 'es.aquapath.app'
const [orden, ...args] = process.argv.slice(2)

/** La clave .p8 tal cual, aunque se haya pegado sin saltos de línea o con «\n» literales. */
function claveP8() {
  const bruta = String(process.env.ASC_KEY_P8 ?? '').replace(/\\n/g, '\n').trim()
  const cuerpo = bruta.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '')
  if (!cuerpo) throw new Error('Falta el secreto ASC_KEY_P8.')
  return createPrivateKey(`-----BEGIN PRIVATE KEY-----\n${cuerpo.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`)
}

function token() {
  const ahora = Math.floor(Date.now() / 1000)
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const cabecera = b64({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' })
  const carga = b64({ iss: process.env.ASC_ISSUER_ID, iat: ahora, exp: ahora + 15 * 60, aud: 'appstoreconnect-v1' })
  const firma = sign('sha256', Buffer.from(`${cabecera}.${carga}`), { key: claveP8(), dsaEncoding: 'ieee-p1363' })
  return `${cabecera}.${carga}.${firma.toString('base64url')}`
}

async function api(metodo, ruta, cuerpo) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const texto = await r.text()
  let datos = {}
  try {
    datos = texto ? JSON.parse(texto) : {}
  } catch {
    datos = { errors: [{ status: r.status, title: texto.slice(0, 200) }] }
  }
  if (!r.ok) {
    const e = new Error(`${metodo} ${ruta.split('?')[0]} → ${r.status}\n${(datos.errors ?? []).map((x) => `  ${x.code ?? x.status}: ${x.title ?? ''} ${x.detail ?? ''}`).join('\n')}`)
    e.estado = r.status
    throw e
  }
  return datos
}

const salida = (clave, valor) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${clave}=${valor}\n`)
const resumen = (texto) => (process.env.GITHUB_STEP_SUMMARY ? appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`) : console.log(texto))

async function idBundle(crear) {
  const r = await api('GET', `/v1/bundleIds?filter[identifier]=${BUNDLE}&limit=50`)
  const b = r.data.find((x) => x.attributes.identifier === BUNDLE)
  if (b || !crear) return b ?? null
  const n = await api('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: 'AquaPath', platform: 'IOS' } } })
  console.log(`Identificador ${BUNDLE} registrado en el portal de desarrolladores.`)
  return n.data
}

async function idApp() {
  const r = await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE}&limit=5`)
  return r.data.find((x) => x.attributes.bundleId === BUNDLE) ?? null
}

const ordenes = {
  /** Comprueba que la clave funciona y que existen el identificador y la ficha de la app. */
  async comprobar() {
    try {
      await api('GET', '/v1/apps?limit=1')
    } catch (e) {
      if (e.estado === 401) throw new Error('Las credenciales de App Store Connect no funcionan (401): revisa ASC_KEY_ID, ASC_ISSUER_ID y el contenido de ASC_KEY_P8.')
      throw e
    }
    console.log('✔ La clave de la API de App Store Connect funciona.')
    const b = await idBundle(true)
    const equipo = b?.attributes?.seedId
    console.log(`✔ Identificador ${BUNDLE} registrado${equipo && process.env.APPLE_TEAM_ID ? (equipo === process.env.APPLE_TEAM_ID ? ' en el mismo equipo que APPLE_TEAM_ID' : ' (OJO: con un prefijo distinto de APPLE_TEAM_ID)') : ''}.`)
    const certs = await api('GET', '/v1/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=50')
    console.log(`  Certificados de distribución en el equipo: ${certs.data.length}.`)
    try {
      const u = await api('GET', '/v1/users?limit=50')
      console.log(`  Usuarios de App Store Connect (posibles probadores internos): ${u.data.length}.`)
    } catch (e) {
      console.log(`  No se pueden listar usuarios (${e.estado}): la clave no es de Administrador; habrá que añadir probadores a mano.`)
    }
    const app = await idApp()
    if (!app) {
      resumen('### Falta la ficha de la app en App Store Connect\nCréala en https://appstoreconnect.apple.com/apps → «+» → «Nueva app» → iOS, nombre «AquaPath Alicante», idioma español, Bundle ID `es.aquapath.app`, SKU `aquapath-2026`.')
      throw new Error('No existe la app con Bundle ID es.aquapath.app en App Store Connect (paso «Nueva app»).')
    }
    console.log(`✔ Ficha de la app: «${app.attributes.name}» (id ${app.id}).`)
    salida('app_id', app.id)
  },

  /** Crea un certificado de distribución temporal a partir de una solicitud CSR generada en el ejecutor. */
  async certificado([csr, destino]) {
    let r
    try {
      r = await api('POST', '/v1/certificates', { data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: readFileSync(csr, 'utf8') } } })
    } catch (e) {
      if (e.estado === 409) {
        const certs = await api('GET', '/v1/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=50')
        console.log(certs.data.map((c) => `  - ${c.attributes.name} · ${c.attributes.certificateType} · caduca ${c.attributes.expirationDate} · id ${c.id}`).join('\n'))
        throw new Error('El equipo ya tiene el máximo de certificados de distribución. Revoca uno que no uses en https://developer.apple.com/account/resources/certificates/list o vuelve a lanzar el flujo con «revocar_certificado».')
      }
      throw e
    }
    writeFileSync(destino, Buffer.from(r.data.attributes.certificateContent, 'base64'))
    console.log(`Certificado temporal creado (caduca ${r.data.attributes.expirationDate}).`)
    salida('cert_id', r.data.id)
  },

  /** Perfil de aprovisionamiento App Store para el certificado temporal. */
  async perfil([certId, destino]) {
    const b = await idBundle(true)
    const nombre = `AquaPath CI ${process.env.GITHUB_RUN_NUMBER ?? Date.now()}`
    const r = await api('POST', '/v1/profiles', {
      data: {
        type: 'profiles',
        attributes: { name: nombre, profileType: 'IOS_APP_STORE' },
        relationships: { bundleId: { data: { type: 'bundleIds', id: b.id } }, certificates: { data: [{ type: 'certificates', id: certId }] } },
      },
    })
    writeFileSync(destino, Buffer.from(r.data.attributes.profileContent, 'base64'))
    console.log(`Perfil «${nombre}» creado.`)
    salida('perfil_id', r.data.id)
    salida('perfil_nombre', nombre)
    salida('perfil_uuid', r.data.attributes.uuid)
  },

  /** Espera a que Apple procese la compilación subida. */
  async esperar([version]) {
    const app = await idApp()
    const limite = Date.now() + Number(process.env.ESPERA_MIN ?? 50) * 60000
    let ultimo = ''
    while (Date.now() < limite) {
      const r = await api('GET', `/v1/builds?filter[app]=${app.id}&filter[version]=${version}&limit=5`)
      const b = r.data[0]
      const estado = b?.attributes?.processingState ?? 'AUN_NO_VISIBLE'
      if (estado !== ultimo) console.log(`${new Date().toISOString().slice(11, 19)} compilación ${version}: ${estado}`)
      ultimo = estado
      if (estado === 'VALID') {
        salida('build_id', b.id)
        return
      }
      if (estado === 'FAILED' || estado === 'INVALID') throw new Error(`Apple ha rechazado la compilación ${version} (${estado}). Revisa el correo de App Store Connect.`)
      await new Promise((ok) => setTimeout(ok, 30000))
    }
    salida('procesando', 'true')
    throw new Error(`La compilación ${version} sigue sin procesarse tras la espera.`)
  },

  /** Grupo interno de TestFlight con acceso a todas las compilaciones y los usuarios del equipo dentro. */
  async probadores() {
    const app = await idApp()
    const grupos = await api('GET', `/v1/apps/${app.id}/betaGroups?limit=50`)
    let grupo = grupos.data.find((g) => g.attributes.isInternalGroup)
    if (!grupo) {
      grupo = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Equipo AquaPath', isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data
      console.log('Grupo interno «Equipo AquaPath» creado.')
    }
    if (process.env.BUILD_ID && !grupo.attributes.hasAccessToAllBuilds) {
      await api('POST', `/v1/betaGroups/${grupo.id}/relationships/builds`, { data: [{ type: 'builds', id: process.env.BUILD_ID }] })
    }
    let anadidos = 0
    try {
      const usuarios = await api('GET', '/v1/users?limit=50')
      const ya = await api('GET', `/v1/betaGroups/${grupo.id}/betaTesters?limit=200`)
      const correos = new Set(ya.data.map((t) => String(t.attributes.email).toLowerCase()))
      for (const u of usuarios.data) {
        const correo = String(u.attributes.username).toLowerCase()
        if (correos.has(correo)) continue
        try {
          await api('POST', '/v1/betaTesters', { data: { type: 'betaTesters', attributes: { email: u.attributes.username, firstName: u.attributes.firstName, lastName: u.attributes.lastName }, relationships: { betaGroups: { data: [{ type: 'betaGroups', id: grupo.id }] } } } })
          anadidos++
        } catch (e) {
          console.log(`  No se pudo añadir a un usuario (${e.estado}).`)
        }
      }
    } catch (e) {
      console.log(`No se pudieron añadir probadores automáticamente (${e.estado}).`)
    }
    const enlace = `https://beta.itunes.apple.com/v1/app/${app.id}`
    resumen(`### AquaPath en TestFlight\nCompilación procesada y disponible para el grupo interno «${grupo.attributes.name}» (${anadidos} probadores añadidos ahora).\n\nEn el iPhone: instala TestFlight (https://apps.apple.com/app/testflight/id899247664), entra con el Apple ID de la cuenta de desarrollador y abre ${enlace}`)
    salida('enlace', enlace)
  },

  /** Revoca el certificado temporal y borra su perfil (las compilaciones ya procesadas no se ven afectadas). */
  async limpiar() {
    if (process.env.PERFIL_ID) await api('DELETE', `/v1/profiles/${process.env.PERFIL_ID}`).catch((e) => console.log(`Perfil: ${e.message}`))
    if (process.env.CERT_ID) {
      await api('DELETE', `/v1/certificates/${process.env.CERT_ID}`).then(() => console.log('Certificado temporal revocado.')).catch((e) => console.log(`Certificado: ${e.message}`))
    }
  },
}

if (!ordenes[orden]) {
  console.error(`Orden desconocida: ${orden}`)
  process.exit(2)
}
try {
  await ordenes[orden](args)
} catch (e) {
  console.error(`✖ ${e.message}`)
  process.exit(1)
}
