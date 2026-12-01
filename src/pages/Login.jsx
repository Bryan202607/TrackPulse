import { useState } from 'react'
import { Logo } from '../components/Icons.jsx'
import { DEMO, registerCompany, registerWithInvite, resetPassword, signIn, signOutUser } from '../lib/session'

const TITLES = { login: 'Connexion à votre espace', company: 'Créer le compte de votre entreprise', join: 'Rejoindre votre entreprise' }
const messageFor = (err, mode) => {
  const c = err?.code || ''
  if (c === 'auth/email-already-in-use') return 'Cette adresse e-mail a déjà un compte.'
  if (c === 'auth/weak-password') return 'Mot de passe trop court (6 caractères minimum).'
  if (mode === 'join') return 'Code d’invitation invalide, expiré ou déjà utilisé.'
  if (mode === 'company') return 'Création impossible. Vérifiez les champs et votre connexion.'
  return 'E-mail ou mot de passe incorrect.'
}

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', company: '', code: '', email: '', password: '' })
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const switchTo = (m) => { setMode(m); setError(''); setNotice('') }

  async function submit(e) {
    e.preventDefault(); setError(''); setNotice(''); setBusy(true)
    try {
      if (mode === 'login') { onLogin(await signIn(f.email, f.password, remember)); return }
      if (mode === 'company') await registerCompany(f.name, f.email, f.password, f.company)
      else await registerWithInvite(f.name, f.email, f.password, f.code)
      await signOutUser()
      setMode('login'); setNotice('Compte créé. Cliquez sur le lien reçu par e-mail, puis connectez-vous.')
    } catch (err) { setError(messageFor(err, mode)) }
    setBusy(false)
  }
  async function forgot() {
    if (!f.email) return setError('Saisissez d’abord votre e-mail.')
    setError('')
    try { await resetPassword(f.email) } catch {}
    setNotice('Si ce compte existe, un e-mail de réinitialisation vient d’être envoyé.')
  }

  return (
    <div className="login">
      <section className="login-form">
        <div className="brand"><Logo size={24} />TrackPulse</div>
        <form onSubmit={submit}>
          <h1>{TITLES[mode]}</h1>
          <p className="muted">{DEMO ? 'Mode démo : tout identifiant est accepté. Un e-mail contenant « admin » donne le rôle administrateur.' : mode === 'login' ? 'Accès réservé aux équipes autorisées.' : 'Les données de chaque entreprise sont strictement séparées.'}</p>
          {mode !== 'login' && <label>Votre nom<input value={f.name} onChange={set('name')} autoComplete="name" required /></label>}
          {mode === 'company' && <label>Nom de l’entreprise<input value={f.company} onChange={set('company')} autoComplete="organization" required /></label>}
          {mode === 'join' && <label>Code d’invitation<input value={f.code} onChange={set('code')} autoCapitalize="characters" spellCheck="false" required /></label>}
          <label>E-mail professionnel
            <input type="email" autoComplete="username" value={f.email} onChange={set('email')} placeholder="prenom.nom@entreprise.com" required />
          </label>
          <label>Mot de passe
            <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? undefined : 6} value={f.password} onChange={set('password')} required />
          </label>
          {mode === 'login' && DEMO && <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Rester connecté</label>}
          {notice && <p className="muted" role="status">{notice}</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Patientez…' : mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
          {mode === 'login' && !DEMO && <button type="button" className="link muted" onClick={forgot}>Mot de passe oublié ?</button>}
          {mode === 'login' && !DEMO && <button type="button" className="secondary" onClick={() => switchTo('company')}>Créer le compte de mon entreprise</button>}
          {mode === 'login' && !DEMO && <button type="button" className="secondary" onClick={() => switchTo('join')}>J’ai un code d’invitation</button>}
          {mode !== 'login' && <button type="button" className="secondary" onClick={() => switchTo('login')}>J’ai déjà un compte</button>}
        </form>
        <p className="muted small">Les positions ne sont pas suivies le week-end.</p>
      </section>
      <section className="login-preview" aria-hidden="true">
        <div className="chip"><i className="dot" style={{ background: '#16A34A' }} />Suivi en temps réel de vos appareils</div>
        <svg viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice">
          <defs><pattern id="g" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#1E293B" strokeWidth="1" /></pattern></defs>
          <rect width="600" height="420" fill="url(#g)" />
          <path d="M0 300 C150 280 220 200 340 190 S520 120 600 90" stroke="#334155" strokeWidth="8" fill="none" />
          <path d="M180 0 C200 120 260 250 240 420" stroke="#334155" strokeWidth="5" fill="none" />
          <path d="M60 380 L220 240 L330 190" stroke="#16A34A" strokeWidth="2" strokeDasharray="4 6" fill="none" />
          {[[330, 190, '#16A34A', 40], [220, 240, '#D97706', 200], [430, 150, '#16A34A', 70], [120, 330, '#DC2626', 0]].map(([x, y, c, r], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><circle r="10" fill={c} stroke="#0F172A" strokeWidth="3" /><path d="M0 -20L6 -9H-6Z" fill={c} /></g>
          ))}
        </svg>
        <p className="caption">Chaque entreprise ne voit que ses propres appareils.</p>
      </section>
    </div>
  )
}
