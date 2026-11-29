// Necesidades funcionales → cómo se calcula la ruta y cómo se presenta. Se configura una vez y se guarda en el móvil.
import type { Necesidad, Perfil } from './tipos'

export const NECESIDADES: { id: Necesidad; texto: string; detalle: string }[] = [
  { id: 'silla_ruedas', texto: 'Voy en silla de ruedas', detalle: 'Sin escalones ni bordillos altos, pendientes suaves' },
  { id: 'sin_escaleras', texto: 'Evito escaleras y bordillos', detalle: 'Muletas, andador, carrito o cansancio' },
  { id: 'paso_lento', texto: 'Camino despacio', detalle: 'Calculo el tiempo a tu ritmo y busco menos esfuerzo' },
  { id: 'paso_ancho', texto: 'Necesito pasos anchos', detalle: 'Andador, perro guía o acompañante al lado' },
  { id: 'vision', texto: 'Veo poco o nada', detalle: 'Te leo cada instrucción y aviso de obstáculos' },
  { id: 'audicion', texto: 'Oigo poco o nada', detalle: 'Avisos en pantalla y con vibración, nunca solo sonido' },
  { id: 'lectura_facil', texto: 'Prefiero instrucciones sencillas', detalle: 'Una acción cada vez, frases cortas' },
  { id: 'evitar_ruido', texto: 'Me agobian el ruido y las máquinas', detalle: 'Evito pasar junto a las obras' },
  { id: 'distancia_corta', texto: 'Necesito el camino más corto', detalle: 'Si hay alternativas, elijo la más corta' },
]

export const PERFIL_INICIAL: Perfil = {
  necesidades: [],
  voz: false,
  vibracion: true,
  contrasteAlto: false,
  textoGrande: false,
  reducirMovimiento: false,
  evitarSinConfirmar: false,
  configurado: false,
}

/** Aplica los efectos de elegir necesidades: quien ve poco quiere voz, quien no oye quiere vibración. */
export function conNecesidades(perfil: Perfil, necesidades: Necesidad[]): Perfil {
  const tiene = (n: Necesidad) => necesidades.includes(n)
  return {
    ...perfil,
    necesidades,
    voz: tiene('vision') ? true : perfil.voz,
    vibracion: tiene('audicion') || tiene('vision') ? true : perfil.vibracion,
    textoGrande: tiene('vision') ? true : perfil.textoGrande,
    reducirMovimiento: tiene('evitar_ruido') ? true : perfil.reducirMovimiento,
  }
}

export const tiene = (perfil: Perfil, ...ns: Necesidad[]) => ns.some((n) => perfil.necesidades.includes(n))

/** Opciones de coste peatonal de Valhalla según las necesidades (https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/). */
export function costePeatonal(perfil: Perfil) {
  const silla = tiene(perfil, 'silla_ruedas')
  const opciones: Record<string, unknown> = {
    type: silla ? 'wheelchair' : tiene(perfil, 'vision') ? 'blind' : 'foot',
    // Segundos añadidos por cada escalera: sin escaleras, prácticamente prohibidas.
    step_penalty: silla || tiene(perfil, 'sin_escaleras') ? 3600 : 30,
    // Preferencia por calles poco empinadas (0 = evitar cuestas).
    use_hills: silla || tiene(perfil, 'paso_lento', 'sin_escaleras') ? 0.05 : 0.5,
    walking_speed: tiene(perfil, 'paso_lento') ? 3.2 : silla ? 4 : 4.8,
    // Mejor aceras y calles con alumbrado cuando se ve poco.
    use_lit: tiene(perfil, 'vision') ? 0.9 : 0.5,
    sidewalk_factor: tiene(perfil, 'vision', 'silla_ruedas') ? 0.8 : 1,
  }
  return opciones
}

/** Metros alrededor de una obra que se evitan si la persona quiere alejarse del ruido y las máquinas. */
export const margenRuidoM = (perfil: Perfil) => (tiene(perfil, 'evitar_ruido') ? 25 : 0)

export function resumenPerfil(perfil: Perfil): string {
  if (!perfil.necesidades.length) return 'Ruta peatonal estándar'
  const textos = NECESIDADES.filter((n) => perfil.necesidades.includes(n.id)).map((n) => n.texto.toLowerCase())
  return textos.join(' · ')
}
