import { useEffect } from 'react'
import { STATUS, ago } from '../lib/format'
import { isLost } from '../lib/ops'

export const Signal = ({ n }) => (
  <span className="sig" aria-label={`Signal ${n}/4`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < n ? 'on' : ''} style={{ height: 4 + i * 3 }} />)}</span>
)
const FILTERS = [['all', 'Tous'], ['moving', 'En mouvement'], ['idle', 'À l’arrêt'], ['offline', 'Hors ligne']]

export default function Sidebar({ devices, loading, query, setQuery, filter, setFilter, selectedId, onSelect, group, setGroup }) {
  const count = (k) => (k === 'all' ? devices.length : devices.filter((d) => d.status === k).length)
  const list = devices.filter((d) => (filter === 'all' || d.status === filter) && (group === 'all' || d.group === group) && `${d.name} ${d.user} ${d.id}`.toLowerCase().includes(query.toLowerCase()))
  const groups = [...new Set(devices.map((d) => d.group).filter(Boolean))]
  // Clavier (PC) : ↑ ↓ pour parcourir la liste, l'appareil choisi reste visible.
  const onKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const i = list.findIndex((d) => d.id === selectedId)
    const next = list[Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]
    if (next) onSelect(next.id)
  }
  useEffect(() => { document.querySelector('.item.on')?.scrollIntoView({ block: 'nearest' }) }, [selectedId])
  return (
    <aside className="panel side" onKeyDown={onKey}>
      <div className="side-head"><strong>Appareils</strong><span className="muted mono">{loading ? '–' : devices.length}</span></div>
      <input className="search" placeholder="Rechercher (touche /)" value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.length > 1 && (
        <select className="groupsel" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Groupe">
          <option value="all">Tous les groupes</option>
          {groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      )}
      <div className="filters">
        {FILTERS.map(([k, l]) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l} <span className="mono">{loading ? '–' : count(k)}</span></button>
        ))}
      </div>
      <div className="list">
        {loading && Array.from({ length: 7 }, (_, i) => <div key={i} className="skel" />)}
        {!loading && list.length === 0 && <p className="muted pad">Aucun appareil ne correspond.</p>}
        {!loading && list.map((d) => (
          <button key={d.id} className={`item ${selectedId === d.id ? 'on' : ''}`} onClick={() => onSelect(d.id)}>
            <i className="dot" style={{ background: STATUS[d.status].color }} />
            <span className="grow"><strong>{d.name}{isLost(d) && <em className="tag">Perdu</em>}{d.locationOff && <em className="tag warn">Loc. off</em>}</strong><small>{d.user}</small></span>
            <span className="meta">
              <span className="mono">{Math.round(d.battery)}%</span>
              <Signal n={d.offline ? 0 : d.signal} />
              <small>{ago(d.lastSeen)}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="hint"><kbd>/</kbd> chercher · <kbd>↑</kbd> <kbd>↓</kbd> parcourir · <kbd>Échap</kbd> fermer</p>
    </aside>
  )
}
