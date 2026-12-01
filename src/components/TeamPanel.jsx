import { useEffect, useState } from 'react'
import { Copy, Trash2, UserPlus } from 'lucide-react'
import { DEMO } from '../lib/session'
import { audit } from '../lib/ops'
import { createInvite, listInvites, listMembers, removeInvite, removeMember, setMemberRole } from '../lib/team'

export default function TeamPanel({ user }) {
  const [members, setMembers] = useState([])
  const [invites, setInvites] = useState([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    try { setMembers(await listMembers(user.orgId)); setInvites(await listInvites(user.orgId)) }
    catch { setMsg('Chargement impossible. Vérifiez votre connexion.') }
  }
  useEffect(() => { if (!DEMO) load() }, [])
  if (DEMO) return <p className="muted">L’équipe, les invitations et la séparation entre entreprises demandent de vrais comptes (mode réel avec Supabase).</p>

  const act = async (fn, okMsg) => { try { await fn(); setMsg(okMsg || ''); await load() } catch { setMsg('Action refusée ou impossible.') } }
  const invite = (role) => act(async () => { await createInvite(user.orgId, user.uid, role); audit('Invitation créée', role, user.email) }, 'Invitation créée : transmettez le code à la personne.')
  const copy = (code) => navigator.clipboard?.writeText(code).then(() => setMsg(`Code ${code} copié.`)).catch(() => setMsg(`Code : ${code}`))

  return (
    <>
      <p className="muted">Entreprise : <strong>{user.orgName}</strong>. Seules les personnes de cette entreprise voient ses appareils.</p>
      <h3 className="sub-h">Membres</h3>
      {members.map((m) => (
        <div className="kv" key={m.uid}>
          <span>{m.name}<br /><span className="muted small">{m.email}</span></span>
          {m.uid === user.uid ? <span className="muted small">vous</span> : (
            <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <select className="groupsel" style={{ margin: 0 }} value={m.role} aria-label={`Rôle de ${m.name}`}
                onChange={(e) => act(async () => { await setMemberRole(m.uid, e.target.value); audit('Rôle modifié', `${m.email} : ${e.target.value}`, user.email) })}>
                <option value="member">Membre</option><option value="admin">Admin</option>
              </select>
              <button className="icon" aria-label={`Retirer ${m.name}`} onClick={() => confirm(`Retirer ${m.name} de l’entreprise ?`) && act(async () => { await removeMember(m.uid); audit('Membre retiré', m.email, user.email) })}><Trash2 size={16} /></button>
            </span>
          )}
        </div>
      ))}
      <h3 className="sub-h">Invitations</h3>
      <div className="row-actions">
        <button className="secondary" onClick={() => invite('member')}><UserPlus size={15} /> Inviter un membre</button>
        <button className="secondary" onClick={() => invite('admin')}><UserPlus size={15} /> Inviter un admin</button>
      </div>
      {invites.length === 0 && <p className="muted small">Aucune invitation en cours. Un code est valable 7 jours et ne sert qu’une fois.</p>}
      {invites.map((i) => (
        <div className="kv" key={i.code}>
          <span><span className="mono">{i.code}</span><br /><span className="muted small">{i.role === 'admin' ? 'Administrateur' : 'Membre'}</span></span>
          <span>
            <button className="icon" aria-label="Copier le code" onClick={() => copy(i.code)}><Copy size={16} /></button>
            <button className="icon" aria-label="Annuler l’invitation" onClick={() => act(() => removeInvite(i.code))}><Trash2 size={16} /></button>
          </span>
        </div>
      ))}
      {msg && <p role="status" className="muted small">{msg}</p>}
    </>
  )
}
