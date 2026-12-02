import { useState } from 'react'
import { useDraggable, useMedia } from '../lib/useDraggable'
import { Check, X } from 'lucide-react'
import { STATUS, hms } from '../lib/format'
import { overview, safetyScore } from '../lib/stats'
import { ack, isAcked, isLost, ops, removeZone, unackedCount } from '../lib/ops'

export function Sheet({ title, onClose, onFocus, z, pos, onMove, children }) {
  const wide = useMedia('(min-width: 1101px)')
  const { ref, handlers } = useDraggable({ pos, onMove, enabled: wide })
  return (
    <aside className="panel sheet" ref={ref} style={{ zIndex: z }} onPointerDown={onFocus}>
      <header className="drag-handle" {...handlers} title={wide ? 'Glisser pour déplacer · double-clic pour replacer' : undefined}>
        <strong>{title}</strong>
        <button className="icon" onClick={onClose} aria-label={`Fermer : ${title}`}><X size={16} /></button>
      </header>
      <div className="sheet-body">{children}</div>
    </aside>
  )
}

export function AlertsPanel() {
  const [level, setLevel] = useState('all')
  const [showAcked, setShowAcked] = useState(false)
  const list = ops.alerts.filter((a) => (level === 'all' || a.level === level) && (showAcked || !isAcked(a.id)))
  return (
    <>
      <div className="row-actions">
        <div className="seg" role="group" aria-label="Gravité">
          {[['all', 'Toutes'], ['bad', 'Graves'], ['warn', 'Avertissements']].map(([k, l]) => (
            <button key={k} className={level === k ? 'on' : ''} aria-pressed={level === k} onClick={() => setLevel(k)}>{l}</button>
          ))}
        </div>
        <button className="secondary" disabled={!list.length} onClick={() => ack(list.map((a) => a.id))}>Tout acquitter</button>
      </div>
      <label className="check"><input type="checkbox" checked={showAcked} onChange={(e) => setShowAcked(e.target.checked)} /> Afficher les alertes acquittées</label>
      {!list.length && <p className="muted">Aucune alerte à traiter. Limites : {ops.limits.speed} km/h, batterie {ops.limits.battery} %.</p>}
      {list.map((a) => (
        <div className="kv" key={a.id} style={{ opacity: isAcked(a.id) ? 0.55 : 1 }}>
          <span><i className="dot" style={{ background: a.level === 'bad' ? '#DC2626' : '#D97706' }} /> {a.text}<br /><span className="mono muted small">{hms(a.t)}</span></span>
          {!isAcked(a.id) && <button className="icon txt" onClick={() => ack([a.id])} aria-label="Acquitter"><Check size={16} /> Acquitter</button>}
        </div>
      ))}
    </>
  )
}

export function OverviewPanel({ devices, onOpen }) {
  const o = overview(devices)
  const watch = devices.filter((d) => isLost(d) || d.offline || d.locationOff || d.battery < ops.limits.battery).slice(0, 6)
  const cards = [['Appareils', o.total], ['En mouvement', o.moving], ['À l’arrêt', o.idle], ['Hors ligne', o.offline], ['Batterie faible', o.low], ['Alertes à traiter', unackedCount()], ['Km cette semaine', o.km.toFixed(0)], ['Arrêt cumulé', `${o.idleH.toFixed(0)} h`]]
  return (
    <>
      <div className="kpis">{cards.map(([k, v]) => <div className="kpi" key={k}><span className="mono big">{v}</span><span className="muted small">{k}</span></div>)}</div>
      <h3 className="sub-h">À surveiller</h3>
      {watch.length === 0 && <p className="muted">Rien à signaler.</p>}
      {watch.map((d) => (
        <button className="item" key={d.id} onClick={() => onOpen(d.id)}>
          <i className="dot" style={{ background: STATUS[d.status].color }} />
          <span className="grow"><strong>{d.name}</strong><small>{isLost(d) ? 'Signalé perdu' : d.locationOff ? 'Localisation désactivée' : d.offline ? 'Hors ligne' : `Batterie ${Math.round(d.battery)} %`}</small></span>
        </button>
      ))}
    </>
  )
}

export function ZonesPanel({ isAdmin, user }) {
  return (
    <>
      {ops.zones.map((z) => (
        <div className="kv" key={z.id}>
          <span>{z.name} <span className="mono muted">{z.r} m</span></span>
          {isAdmin && <button className="icon txt" onClick={() => confirm(`Supprimer la zone « ${z.name} » ?`) && removeZone(z, user.email)}>Supprimer</button>}
        </div>
      ))}
      <p className="muted small">{isAdmin ? 'Pour créer une zone : ouvrez un appareil, puis « Créer une zone ici ».' : 'Seul un administrateur peut modifier les zones.'}</p>
    </>
  )
}

export function ReportPanel({ devices, onExport }) {
  const rows = [...devices].sort((a, b) => b.km - a.km)
  return (
    <>
      <p className="muted small">Semaine en cours. Distance, temps de route et temps d’arrêt par appareil.</p>
      <table>
        <thead><tr><th>Appareil</th><th>Km</th><th>Route</th><th>Arrêt</th><th>Alertes</th><th>Score</th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <td>{d.name}</td>
              <td className="mono">{d.km.toFixed(1)}</td>
              <td className="mono">{(d.movingSec / 3600).toFixed(1)} h</td>
              <td className="mono">{(d.idleSec / 3600).toFixed(1)} h</td>
              <td className="mono">{ops.alerts.filter((a) => a.deviceId === d.id).length}</td>
              <td className="mono">{safetyScore(d, ops.alerts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Score de conduite : 100 points, moins 8 par excès de vitesse. La formule est volontairement simple et visible.</p>
      <button className="secondary" onClick={() => onExport(rows)}>Exporter en CSV</button>
    </>
  )
}

export function AuditPanel() {
  if (!ops.audit.length) return <p className="muted">Aucune action enregistrée.</p>
  return ops.audit.map((a) => (
    <div className="kv" key={a.t + a.action}>
      <span><strong>{a.action}</strong> <span className="muted">{a.detail}</span><br /><span className="muted small">{a.user}</span></span>
      <span className="mono">{hms(a.t)}</span>
    </div>
  ))
}
