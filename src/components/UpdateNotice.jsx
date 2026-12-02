import { useEffect, useState } from 'react'

// Après une mise à jour (le numéro de version a changé depuis la dernière ouverture), on le dit et on propose les nouveautés.
export default function UpdateNotice({ onOpen }) {
  const [show, setShow] = useState(() => {
    const last = localStorage.getItem('lastVersion')
    return !!last && last !== __APP_VERSION__
  })
  useEffect(() => { try { localStorage.setItem('lastVersion', __APP_VERSION__) } catch {} }, [])
  if (!show) return null
  return (
    <div className="banner" style={{ bottom: 232 }} role="status">
      Mise à jour effectuée : version <span className="mono">{__APP_VERSION__}</span>.{' '}
      <button className="link" onClick={() => { onOpen(); setShow(false) }}>Voir les nouveautés</button>{' · '}
      <button className="link" onClick={() => setShow(false)}>Fermer</button>
    </div>
  )
}
