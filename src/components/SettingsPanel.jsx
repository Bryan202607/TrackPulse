import { useEffect, useState } from 'react'
import { Bell, Bug, ChevronLeft, ChevronRight, FileText, Info, LifeBuoy, Lock, LogOut, MapPin, Palette, RefreshCw, ShieldCheck, Smartphone, Trash2, User } from 'lucide-react'
import { DEMO, deleteAccount, resetPassword } from '../lib/session'
import { audit } from '../lib/ops'
import { isWeekend } from '../lib/schedule'
import { BUG_URL } from '../lib/config'
import { CHANGELOG } from '../lib/changelog'
import { getSettings, saveOrgLimits, updateSettings } from '../lib/settings'

// Ligne de réglage : pastille d'icône colorée, libellé, valeur ou flèche (comme les réglages d'une appli mobile).
function Row({ icon: Icon, tone = 'blue', label, sub, value, onClick, danger }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`srow ${danger ? 'danger' : ''}`} onClick={onClick}>
      <span className={`badge-ic t-${tone}`}><Icon size={18} /></span>
      <span className="srow-label">{label}{sub && <small className="muted">{sub}</small>}</span>
      {value && <span className="muted">{value}</span>}
      {onClick && !value && !danger && <ChevronRight size={18} className="muted" />}
    </Tag>
  )
}
const Group = ({ title, children }) => <div className="sgroup">{title && <h4>{title}</h4>}{children}</div>

function NumField({ label, value, min, max, onCommit, disabled }) {
  const [v, setV] = useState(String(value))
  const commit = () => { const n = Math.min(max, Math.max(min, Math.round(Number(v)) || value)); setV(String(n)); onCommit(n) }
  return (
    <label>{label}
      <input type="number" disabled={disabled} min={min} max={max} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}

function ProfilePage({ user, isAdmin }) {
  return (
    <>
      <div className="kv"><span>E-mail</span><span className="mono">{user.email}</span></div>
      {user.orgName && <div className="kv"><span>Entreprise</span><span>{user.orgName}</span></div>}
      <div className="kv"><span>Rôle</span><span>{isAdmin ? 'Administrateur' : 'Membre'}</span></div>
      <p className="muted small">Un administrateur voit tous les appareils et gère les zones. Un membre ne voit que ses propres appareils.</p>
    </>
  )
}
function AppearancePage() {
  const [s, setS] = useState(getSettings())
  return (
    <div className="seg" role="group" aria-label="Thème">
      {[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => (
        <button key={k} aria-pressed={s.theme === k} className={s.theme === k ? 'on' : ''} onClick={() => { updateSettings({ theme: k }); setS({ ...getSettings() }) }}>{l}</button>
      ))}
    </div>
  )
}
function AlertsPage({ canEdit }) {
  const s = getSettings()
  return (
    <>
      <NumField label="Limite de vitesse (km/h)" value={s.speed} min={10} max={200} disabled={!canEdit} onCommit={(n) => { updateSettings({ speed: n }); saveOrgLimits() }} />
      <NumField label="Batterie faible (%)" value={s.battery} min={5} max={50} disabled={!canEdit} onCommit={(n) => { updateSettings({ battery: n }); saveOrgLimits() }} />
      <p className="muted small">{DEMO ? 'Ces seuils s’appliquent à cet écran.' : 'Ces seuils sont communs à l’entreprise et appliqués par le serveur. Seul un administrateur peut les modifier.'}</p>
    </>
  )
}
function LocationPage() {
  const [perm, setPerm] = useState('inconnue')
  useEffect(() => { navigator.permissions?.query({ name: 'geolocation' }).then((p) => setPerm(p.state)).catch(() => {}) }, [])
  const L = { granted: 'Autorisée', denied: 'Refusée', prompt: 'À demander', inconnue: 'Inconnue' }
  return (
    <>
      <div className="kv"><span>Suivi aujourd’hui</span><span>{isWeekend() ? 'Suspendu (week-end)' : 'Actif en semaine'}</span></div>
      <div className="kv"><span>Autorisation de l’appareil</span><span>{L[perm] || perm}</span></div>
      {perm === 'prompt' && <button className="primary" onClick={() => navigator.geolocation?.getCurrentPosition(() => setPerm('granted'), () => setPerm('denied'))}>Activer la localisation</button>}
      <p className="muted">Sur un téléphone, gardez la localisation activée les jours ouvrés pour que le suivi fonctionne.</p>
      <p className="muted">Seuls les appareils enregistrés envoient leur position, jamais le samedi ni le dimanche (heure du Cameroun).</p>
      {perm === 'denied' && <p className="muted small">Pour autoriser : réglages du navigateur ou de l’appareil, rubrique Localisation.</p>}
    </>
  )
}
function PasswordPage({ user }) {
  const [msg, setMsg] = useState('')
  const send = async () => {
    if (DEMO) return setMsg('Indisponible en mode démo : aucun compte réel.')
    try { await resetPassword(user.email); setMsg(`E-mail envoyé à ${user.email}. Suivez le lien pour choisir un nouveau mot de passe.`) }
    catch { setMsg('Envoi impossible. Réessayez dans un instant.') }
  }
  return (
    <>
      <p className="muted">Nous envoyons un lien de réinitialisation à votre adresse e-mail.</p>
      <button className="primary" onClick={send}>Envoyer le lien</button>
      {msg && <p role="status">{msg}</p>}
    </>
  )
}
function DeletePage({ user, onDone }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (!confirm('Supprimer définitivement votre compte ?')) return
    setBusy(true); setErr('')
    try {
      await Promise.race([audit('Compte supprimé', '', user.email), new Promise((r) => setTimeout(r, 1500))])
      await deleteAccount(pw)
      onDone()
    } catch { setErr('Suppression impossible. Vérifiez le mot de passe.'); setBusy(false) }
  }
  return (
    <>
      <p className="muted">Votre compte et votre profil seront supprimés. Les appareils que vous avez enregistrés doivent être supprimés par un administrateur. Cette action est définitive.</p>
      {!DEMO && <label>Mot de passe<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="danger-btn" disabled={busy || (!DEMO && !pw)} onClick={go}>Supprimer mon compte</button>
    </>
  )
}
export function UpdatePage() {
  const [msg, setMsg] = useState('')
  const mm = __APP_VERSION__.split('.').slice(0, 2).join('.')
  const news = CHANGELOG.find((c) => c.v === mm)
  const check = async () => {
    setMsg('Vérification…')
    try {
      const reg = await navigator.serviceWorker?.getRegistration()
      if (reg) { await reg.update(); setMsg('Vérification terminée. Si une nouvelle version existe, l’appli se recharge d’elle-même.') }
      else setMsg('Cette version (application de bureau ou aperçu local) se met à jour en installant la nouvelle version.')
    } catch { setMsg('Vérification impossible. Vérifiez votre connexion.') }
  }
  return (
    <>
      <div className="kv"><span>Version installée</span><span className="mono">{__APP_VERSION__}</span></div>
      <div className="kv"><span>Compilée le</span><span className="mono">{__BUILD_DATE__}</span></div>
      {news && <><h3 className="sub-h">Nouveautés de la version {mm}</h3><ul className="news">{news.items.map((t) => <li key={t}>{t}</li>)}</ul></>}
      <p className="muted">Le numéro augmente automatiquement à chaque nouvelle version publiée.</p>
      <button className="primary" onClick={check}><RefreshCw size={15} /> Vérifier maintenant</button>
      {msg && <p role="status">{msg}</p>}
    </>
  )
}
const Legal = ({ items }) => <div className="legal">{items.map(([t, p]) => <div key={t}><h4>{t}</h4><p>{p}</p></div>)}<p className="muted small" style={{ marginTop: 14 }}>Texte de travail : à faire valider par un juriste avant tout déploiement.</p></div>
const PrivacyPage = () => (
  <Legal items={[
    ['Données traitées', 'Adresse e-mail, nom et rôle du compte. Pour chaque appareil enregistré : nom, marque, utilisateur, position (latitude, longitude, précision), vitesse, cap, niveau de batterie et heure de dernière mise à jour. Journal des actions (qui a fait quoi).'],
    ['Quand la position est envoyée', 'Uniquement par un appareil enregistré, du lundi au vendredi. Aucune position n’est envoyée ni acceptée le samedi et le dimanche (heure du Cameroun).'],
    ['Qui voit quoi', 'Les administrateurs voient tous les appareils. Un membre ne voit que les siens. Le journal d’audit est réservé aux administrateurs.'],
    ['Durée de conservation', 'À définir par l’entreprise avant le déploiement.'],
    ['Vos droits', 'Accès, correction et suppression de vos données. Vous pouvez supprimer votre compte dans Paramètres. Contact : à compléter par l’entreprise.']
  ]} />
)
const TermsPage = () => (
  <Legal items={[
    ['Usage', 'TrackPulse est réservé aux personnes autorisées par l’entreprise, pour localiser les appareils de l’entreprise.'],
    ['Information et consentement', 'Les personnes concernées doivent être informées avant l’activation du suivi. Il est interdit d’utiliser TrackPulse pour suivre quelqu’un à son insu.'],
    ['Précision', 'La position est celle fournie par l’appareil (GPS), de l’ordre de quelques mètres. Elle peut être absente ou approximative à l’intérieur des bâtiments.'],
    ['Disponibilité', 'Le service est fourni sans garantie de disponibilité continue.']
  ]} />
)
const HelpPage = () => (
  <div className="help">
    {[
      ['Voir où sont les appareils', 'La carte affiche chaque appareil avec son statut et son cap. Touchez-en un, ou choisissez-le dans la liste, pour ouvrir ses détails.'],
      ['Créer une zone', 'Un administrateur ouvre un appareil, puis « Créer une zone ici ». Une alerte part quand un appareil entre ou sort de la zone.'],
      ['Traiter les alertes', 'Dans Alertes, « Acquitter » retire une alerte traitée de la liste. Le badge ne compte que celles à traiter.'],
      ['Relire un trajet', 'Dans les détails d’un appareil, « Relire le trajet » affiche un curseur pour rejouer ses derniers déplacements.'],
      ['Pause du week-end', 'Le samedi et le dimanche, le suivi est suspendu et la carte reste vide.'],
      ['Raccourcis clavier (PC)', '/ pour rechercher, ↑ et ↓ pour parcourir la liste, Échap pour fermer un panneau.']
    ].map(([t, p]) => <details key={t}><summary>{t}</summary><p className="muted">{p}</p></details>)}
  </div>
)

export default function SettingsPanel({ user, isAdmin, onSignOut, openSheet }) {
  const [page, setPage] = useState(null)
  const pages = {
    profile: ['Mon profil', <ProfilePage key="p" user={user} isAdmin={isAdmin} />],
    appearance: ['Apparence', <AppearancePage key="a" />],
    alerts: ['Alertes', <AlertsPage key="l" canEdit={DEMO || isAdmin} />],
    location: ['Localisation', <LocationPage key="o" />],
    password: ['Changer le mot de passe', <PasswordPage key="w" user={user} />],
    privacy: ['Politique de confidentialité', <PrivacyPage key="c" />],
    terms: ['Conditions d’utilisation', <TermsPage key="t" />],
    help: ['Aide et tutoriels', <HelpPage key="h" />],
    update: ['Mises à jour', <UpdatePage key="u" />],
    delete: ['Supprimer mon compte', <DeletePage key="d" user={user} onDone={onSignOut} />]
  }
  if (page) {
    return (
      <>
        <button className="back" onClick={() => setPage(null)}><ChevronLeft size={18} /> Paramètres</button>
        <h3 className="page-title">{pages[page][0]}</h3>
        {pages[page][1]}
      </>
    )
  }
  const go = (k) => () => setPage(k)
  return (
    <>
      <Group title="Mon compte">
        <Row icon={User} tone="blue" label={user.email} sub={`${user.orgName ? user.orgName + ' · ' : ''}${isAdmin ? 'Administrateur' : 'Membre'}`} onClick={go('profile')} />
      </Group>
      <Group title="Appareil et localisation">
        {!DEMO && <Row icon={Smartphone} tone="teal" label="Mon appareil" onClick={() => openSheet('devices')} />}
        <Row icon={MapPin} tone="blue" label="Localisation" value={isWeekend() ? 'Suspendue' : 'Active'} onClick={go('location')} />
      </Group>
      <Group title="Affichage et alertes">
        <Row icon={Palette} tone="purple" label="Apparence" onClick={go('appearance')} />
        <Row icon={Bell} tone="green" label="Alertes" onClick={go('alerts')} />
      </Group>
      <Group title="Sécurité et confidentialité">
        <Row icon={ShieldCheck} tone="indigo" label="Politique de confidentialité" onClick={go('privacy')} />
        <Row icon={Lock} tone="indigo" label="Changer le mot de passe" onClick={go('password')} />
      </Group>
      <Group title="Assistance">
        <Row icon={LifeBuoy} tone="green" label="Aide et tutoriels" onClick={go('help')} />
        <Row icon={Bug} tone="purple" label="Signaler un bug" onClick={() => window.open(BUG_URL, '_blank', 'noopener')} />
      </Group>
      <Group title="À propos de TrackPulse">
        <Row icon={Info} tone="gray" label="Version" value={__APP_VERSION__} onClick={go('update')} />
        <Row icon={FileText} tone="gray" label="Conditions d’utilisation" onClick={go('terms')} />
      </Group>
      <Group>
        <Row icon={LogOut} tone="red" label="Se déconnecter" danger onClick={onSignOut} />
        <Row icon={Trash2} tone="red" label="Supprimer mon compte" danger onClick={go('delete')} />
      </Group>
    </>
  )
}
