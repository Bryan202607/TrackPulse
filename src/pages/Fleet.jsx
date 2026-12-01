import { lazy, Suspense, useEffect, useReducer, useState } from 'react'
import { Bell, FileText, LayoutDashboard, PanelLeft, Radar, ScrollText, Settings, Smartphone, Users } from 'lucide-react'
import { useFleet, useOnline } from '../lib/useFleet'
import { isWeekend } from '../lib/schedule'
import { csvCell, exportTrail, hms } from '../lib/format'
import { DEMO } from '../lib/session'
import { startSource } from '../lib/source'
import { addZone, audit, ops, startOps, subscribeOps, toggleLost, unackedCount } from '../lib/ops'
import MapView from '../components/MapView.jsx'
import Sidebar from '../components/Sidebar.jsx'
import Drawer from '../components/Drawer.jsx'
import SettingsPanel from '../components/SettingsPanel.jsx'
import TeamPanel from '../components/TeamPanel.jsx'
import LocationGate from '../components/LocationGate.jsx'
import { Logo } from '../components/Icons.jsx'
import { AlertsPanel, AuditPanel, OverviewPanel, ReportPanel, Sheet, ZonesPanel } from '../components/Panels.jsx'

const Devices = lazy(() => import('./Devices.jsx'))
const Tracker = lazy(() => import('../Tracker.jsx'))
const TITLES = { team: 'Équipe', overview: 'Vue d’ensemble', alerts: 'Alertes', zones: 'Zones', report: 'Rapport hebdomadaire', audit: 'Journal d’audit', devices: 'Appareils', settings: 'Paramètres' }

export default function Fleet({ user, onSignOut }) {
  const { devices, loading } = useFleet()
  const { online, since } = useOnline()
  const weekend = isWeekend()
  const isAdmin = user.role === 'admin'
  const [, force] = useReducer((x) => x + 1, 0)
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [group, setGroup] = useState('all')
  const [open, setOpen] = useState(true)
  const [focus, setFocus] = useState(null)
  const [replay, setReplay] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [deviceId, setDeviceId] = useState(localStorage.getItem('deviceId'))
  const selected = devices.find((d) => d.id === selectedId)

  useEffect(() => startOps(user), [user])
  useEffect(() => subscribeOps(force), [])
  useEffect(() => { let off = () => {}; startSource(user).then((f) => { off = f }); return () => off() }, [user])
  useEffect(() => {
    const f = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      if (e.key === '/' && !typing) { e.preventDefault(); setOpen(true); setTimeout(() => document.querySelector('.search')?.focus(), 0); return }
      if (e.key !== 'Escape') return
      if (sheet) setSheet(null)
      else if (selectedId) { setSelectedId(null); setReplay(null) }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [sheet, selectedId])
  // Onglet du navigateur : le nombre d'alertes s'affiche même si la fenêtre est en arrière-plan.
  useEffect(() => { document.title = unackedCount() ? `(${unackedCount()}) TrackPulse` : 'TrackPulse' })

  const select = (id) => { setSelectedId(id); setReplay(null); setFocus({ id, n: Date.now() }) }
  const doExport = (d) => { exportTrail(d); audit('Export du trajet', d.name, user.email) }
  const doZone = (d) => {
    const name = prompt('Nom de la zone ?'); const r = Number(prompt('Rayon en mètres ?', '500'))
    if (name && r > 0) addZone(name, d.lat, d.lng, r, user.email)
  }
  const exportReport = (rows) => {
    const csv = ['appareil,km,heures_route,heures_arret', ...rows.map((d) => `${csvCell(d.name)},${d.km.toFixed(1)},${(d.movingSec / 3600).toFixed(1)},${(d.idleSec / 3600).toFixed(1)}`)].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'rapport-hebdo.csv'; a.click()
    audit('Export du rapport', 'rapport-hebdo.csv', user.email)
  }
  const logout = async () => {
    await Promise.race([audit('Déconnexion', '', user.email), new Promise((r) => setTimeout(r, 1500))])
    onSignOut()
  }
  const nav = [
    ['overview', LayoutDashboard, 'Vue d’ensemble', 0],
    ['alerts', Bell, 'Alertes', unackedCount()],
    ['zones', Radar, 'Zones', 0],
    ['report', FileText, 'Rapports', 0],
    ...(isAdmin ? [['team', Users, 'Équipe', 0], ['audit', ScrollText, 'Journal', 0]] : []),
    ...(!DEMO ? [['devices', Smartphone, 'Appareils', 0]] : [])
  ]
  const toggle = (k) => setSheet(sheet === k ? null : k)

  return (
    <div className="fleet">
      <MapView hidden={weekend} selectedId={selectedId} onSelect={select} focus={focus} replay={replay} />
      <nav className="rail" aria-label="Navigation principale">
        <div className="rail-logo"><Logo size={30} /></div>
        <button className={open ? 'on' : ''} onClick={() => setOpen(!open)} title="Liste des appareils" aria-label="Liste des appareils" aria-pressed={open}><PanelLeft size={20} /></button>
        {nav.map(([k, Icon, label, n]) => (
          <button key={k} className={sheet === k ? 'on' : ''} onClick={() => toggle(k)} title={label} aria-label={label}>
            <Icon size={20} />{n > 0 && <span className="count">{n > 9 ? '9+' : n}</span>}
          </button>
        ))}
        <span className="spacer" />
        <button className={sheet === 'settings' ? 'on' : ''} onClick={() => toggle('settings')} title="Paramètres" aria-label="Paramètres"><Settings size={20} /></button>
        <div className="avatar" title={user.email}>{(user.email || '?')[0].toUpperCase()}</div>
      </nav>
      {open && <Sidebar {...{ devices, loading, query, setQuery, filter, setFilter, group, setGroup, selectedId, onSelect: select }} />}
      {sheet && (
        <Sheet title={TITLES[sheet]} onClose={() => setSheet(null)}>
          {sheet === 'overview' && <OverviewPanel devices={devices} onOpen={(id) => { select(id); setSheet(null) }} />}
          {sheet === 'alerts' && <AlertsPanel />}
          {sheet === 'zones' && <ZonesPanel isAdmin={isAdmin} user={user} />}
          {sheet === 'report' && <ReportPanel devices={devices} onExport={exportReport} />}
          {sheet === 'team' && <TeamPanel user={user} />}
          {sheet === 'audit' && <AuditPanel />}
          {sheet === 'settings' && <SettingsPanel user={user} isAdmin={isAdmin} onSignOut={logout} openSheet={setSheet} />}
          {sheet === 'devices' && <Suspense fallback={null}><Devices user={user} isAdmin={isAdmin} devices={devices} deviceId={deviceId} setDeviceId={setDeviceId} /></Suspense>}
        </Sheet>
      )}
      {selected && <Drawer d={selected} isAdmin={isAdmin} replay={replay} setReplay={setReplay} onClose={() => { setSelectedId(null); setReplay(null) }} onCenter={(id) => setFocus({ id, n: Date.now() })} onExport={doExport} onZone={doZone} onLost={(d) => toggleLost(d, user.email)} />}
      {!online && <div className="banner bad" role="status">Connexion perdue. Données figées à <span className="mono">{hms(since)}</span>.</div>}
      {!DEMO && user.verified === false && <div className="banner" style={{ bottom: 152 }} role="status">E-mail non vérifié : vérifiez-le puis reconnectez-vous pour enregistrer un appareil.</div>}
      {weekend && <div className="banner" role="status">Suivi suspendu pendant le week-end. Il reprend lundi.</div>}
      {!DEMO && deviceId && <LocationGate />}
      {!DEMO && deviceId && <Suspense fallback={null}><Tracker deviceId={deviceId} orgId={user.orgId} onGone={() => { localStorage.removeItem('deviceId'); setDeviceId(null) }} /></Suspense>}
    </div>
  )
}
