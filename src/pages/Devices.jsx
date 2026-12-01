import { useState } from 'react'
import { supabase } from '../supabase'

const TYPES = { phone: 'Téléphone', tablet: 'Tablette', computer: 'Ordinateur' }
const ACTIONS = { disconnect: 'déconnexion', delete: 'suppression' }

export default function Devices({ user, isAdmin, devices, deviceId, setDeviceId }) {
  const [form, setForm] = useState({ name: '', brand: '', color: '#0F172A', userName: '', type: 'phone', consent: false })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function register(e) {
    e.preventDefault(); setErr('')
    const { data, error } = await supabase.from('devices').insert({
      name: form.name, brand: form.brand, color: form.color, user_name: form.userName, kind: form.type,
      owner: user.uid, status: 'active', consent_at: new Date().toISOString()
    }).select('id').single()
    if (error) return setErr('Enregistrement impossible. Votre e-mail est-il confirmé ?')
    localStorage.setItem('deviceId', data.id)
    setDeviceId(data.id)
  }
  const patch = (d, values) => supabase.from('devices').update(values).eq('id', d.id)
  const request = (d, action) => patch(d, { pending_action: action })
  const reject = (d) => patch(d, { pending_action: null })
  const approve = (d) =>
    d.pendingAction === 'delete'
      ? supabase.from('devices').delete().eq('id', d.id)
      : patch(d, { status: 'disconnected', pending_action: null })

  return (
    <>
      {!deviceId && (
        <form className="card" onSubmit={register}>
          <h2>Enregistrer cet appareil</h2>
          <label>Type
            <select value={form.type} onChange={set('type')}>
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Nom de l’appareil<input value={form.name} onChange={set('name')} maxLength={60} required /></label>
          <label>Marque<input value={form.brand} onChange={set('brand')} maxLength={60} required /></label>
          <label>Nom de l’utilisateur<input value={form.userName} onChange={set('userName')} maxLength={80} required /></label>
          <label>Couleur d’identification<input type="color" value={form.color} onChange={set('color')} /></label>
          <label className="check"><input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} required />
            J’accepte que la position de cet appareil soit suivie les jours et heures de travail.</label>
          {err && <p className="error" role="alert">{err}</p>}
          <button type="submit" disabled={!form.consent}>Enregistrer et activer le suivi</button>
        </form>
      )}

      <h2>Appareils</h2>
      {devices.length === 0 && <p className="muted">Aucun appareil enregistré.</p>}
      {devices.map((d) => (
        <div className="card row" key={d.id}>
          <span className="dot" style={{ background: d.color }} />
          <div className="grow">
            <strong>{d.name}</strong> <span className="muted">· {TYPES[d.type] || 'Appareil'} {d.brand}</span>
            <div className="muted">{d.userName} · {d.deviceStatus === 'active' ? 'actif' : 'déconnecté'}</div>
            {d.pendingAction && <div className="badge">Demande de {ACTIONS[d.pendingAction]} en attente</div>}
          </div>
          {d.pendingAction ? (
            isAdmin && (
              <>
                <button onClick={() => approve(d)}>Approuver</button>
                <button className="ghost" onClick={() => reject(d)}>Refuser</button>
              </>
            )
          ) : (
            <>
              {d.deviceStatus === 'active' && <button className="ghost" onClick={() => request(d, 'disconnect')}>Déconnecter</button>}
              <button className="ghost" onClick={() => request(d, 'delete')}>Supprimer</button>
            </>
          )}
        </div>
      ))}
    </>
  )
}
