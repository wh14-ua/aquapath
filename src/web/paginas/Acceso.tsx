import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { pedir } from '../api'
import { Portada } from '../Portada'

const CLAVE = 'aquapath.pin'

function leer() {
  try {
    return sessionStorage.getItem(CLAVE) ?? ''
  } catch {
    return ''
  }
}

type Modo = 'comprobando' | 'libre' | 'conPin' | 'bloqueada'

/**
 * Acceso a la gestión. Sin PIN configurado en el servidor entra directamente (DF-57);
 * con `AQUAPATH_PIN`, lo pide y lo guarda mientras la pestaña esté abierta.
 */
export function Acceso({
  children,
}: {
  /**
   * «salir» solo existe cuando hay PIN. «caducar» es para cuando el servidor deja de admitir el PIN,
   * por ejemplo tras reiniciarse.
   */
  children: (pin: string, salir: (() => void) | null, caducar: () => void) => ReactNode
}) {
  const [pin, setPin] = useState(leer)
  const [modo, setModo] = useState<Modo>(() => (leer() ? 'conPin' : 'comprobando'))
  const [escrito, setEscrito] = useState('')
  const [error, setError] = useState('')
  const [bloqueo, setBloqueo] = useState('')

  useEffect(() => {
    if (modo !== 'comprobando') return
    let vigente = true
    // Si no se puede saber, se intenta sin PIN: el servidor contestará 401 si lo necesita.
    pedir<{ conPin: boolean; bloqueada?: string }>('/api/acceso')
      .then((r) => {
        if (!vigente) return
        if (r.bloqueada) setBloqueo(r.bloqueada)
        setModo(r.bloqueada ? 'bloqueada' : r.conPin ? 'conPin' : 'libre')
      })
      .catch(() => vigente && setModo('libre'))
    return () => {
      vigente = false
    }
  }, [modo])

  const guardar = (valor: string) => {
    try {
      sessionStorage.setItem(CLAVE, valor)
    } catch {
      // se mantiene solo en memoria
    }
    setPin(valor)
  }

  const salir = () => {
    setEscrito('')
    setError('')
    guardar('')
    setModo('conPin')
  }

  const caducar = () => {
    salir()
    setError('El PIN ya no vale. Escríbelo otra vez.')
  }

  async function entrar(e: FormEvent) {
    e.preventDefault()
    try {
      await pedir('/api/gestion/acceso', { pin: escrito })
      guardar(escrito)
    } catch (x) {
      setError((x as Error).message)
    }
  }

  if (modo === 'libre') return <>{children('', null, caducar)}</>
  if (pin) return <>{children(pin, salir, caducar)}</>
  if (modo === 'bloqueada')
    return (
      <main>
        <Portada antetitulo="Equipo de obra" titulo="Gestión no disponible desde este aparato" />
        <p className="alerta" role="alert">
          {bloqueo}
        </p>
      </main>
    )
  if (modo === 'comprobando')
    return (
      <main>
        <p role="status">Abriendo la gestión de la obra…</p>
      </main>
    )
  return (
    <main>
      <Portada antetitulo="Equipo de obra" titulo="Acceso del personal de obra" subtitulo="Este servidor pide el PIN de gestión." />
      <form className="tarjeta estrecha" onSubmit={entrar}>
        <label className="campo">
          PIN
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={escrito}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'pin-error' : undefined}
            onChange={(e) => setEscrito(e.target.value)}
          />
        </label>
        {error && (
          <p className="alerta" role="alert" id="pin-error">
            {error}
          </p>
        )}
        <button className="principal">Entrar</button>
      </form>
    </main>
  )
}
