import { useEffect, useRef, useState } from 'react'

// Vrai quand la fenêtre correspond à la requête (ex. grand écran) ; se met à jour au redimensionnement.
export function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const f = () => setMatches(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [query])
  return matches
}

// Rend un panneau déplaçable en glissant son en-tête (souris, stylet ou doigt). Double-clic sur l'en-tête : position d'origine.
// Le panneau garde sa place CSS ; on ajoute seulement un décalage (translate), limité pour que l'en-tête reste atteignable.
export function useDraggable({ ref: external, pos, onMove, enabled = true }) {
  const own = useRef(null)
  const ref = external || own
  const drag = useRef(null)
  const apply = (p) => { if (ref.current) ref.current.style.transform = p ? `translate(${p.x}px, ${p.y}px)` : '' }
  useEffect(() => { apply(enabled ? pos : null) }, [pos, enabled])

  const handlers = enabled ? {
    onPointerDown(e) {
      if (e.button !== 0 || e.target.closest('button')) return
      drag.current = { sx: e.clientX, sy: e.clientY, x0: pos?.x || 0, y0: pos?.y || 0, r: ref.current.getBoundingClientRect(), last: null }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e) {
      const d = drag.current
      if (!d) return
      const dx = Math.min(window.innerWidth - 80 - d.r.left, Math.max(80 - d.r.right, e.clientX - d.sx))
      const dy = Math.min(window.innerHeight - 48 - d.r.top, Math.max(-d.r.top, e.clientY - d.sy))
      d.last = { x: d.x0 + dx, y: d.y0 + dy }
      apply(d.last)
    },
    onPointerUp() {
      const d = drag.current
      drag.current = null
      if (d?.last) onMove(d.last)
    },
    onDoubleClick(e) { if (!e.target.closest('button')) onMove(null) }
  } : {}
  return { ref, handlers }
}
