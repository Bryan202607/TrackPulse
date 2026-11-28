import { useEffect, useState } from 'react'
import { isWeekend } from '../lib/schedule'

// Rappelle à l'utilisateur d'un appareil enregistré d'activer la localisation (jours ouvrés).
// Une appli web ne peut pas l'activer de force : elle l'indique et en informe les administrateurs.
export default function LocationGate() {
  const [state, setState] = useState('granted')
  useEffect(() => {
    let p
    navigator.permissions?.query({ name: 'geolocation' }).then((r) => { p = r; setState(r.state); r.onchange = () => setState(r.state) }).catch(() => {})
    return () => { if (p) p.onchange = null }
  }, [])
  if (state === 'granted' || isWeekend()) return null
  return (
    <div className="banner bad" style={{ bottom: 192 }} role="alert">
      Localisation désactivée sur cet appareil : le suivi est impossible.{' '}
      {state === 'prompt'
        ? <button className="link" onClick={() => navigator.geolocation?.getCurrentPosition(() => {}, () => {})}>Activer</button>
        : 'Activez-la dans les réglages du téléphone (Localisation), puis revenez ici.'}
    </div>
  )
}
