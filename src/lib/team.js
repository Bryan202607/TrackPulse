// Gestion de l'équipe d'une entreprise (mode réel). Les règles de la base limitent chaque appel à l'entreprise de l'administrateur.
const sb = async () => (await import('../supabase')).supabase
const ok = ({ data, error }) => { if (error) throw error; return data }

export async function listMembers(orgId) {
  const rows = ok(await (await sb()).from('profiles').select('id, name, email, role').eq('org_id', orgId))
  return rows.map((r) => ({ uid: r.id, name: r.name, email: r.email, role: r.role }))
}
export async function listInvites() {
  const rows = ok(await (await sb()).from('invites').select('code, role, expires_at, used_at'))
  return rows.filter((i) => !i.used_at && new Date(i.expires_at) > new Date()).map((i) => ({ code: i.code, role: i.role }))
}
export async function createInvite(orgId, uid, role) { return ok(await (await sb()).rpc('create_invite', { p_role: role })) }
export async function removeInvite(code) { ok(await (await sb()).from('invites').delete().eq('code', code)) }
export async function setMemberRole(uid, role) { ok(await (await sb()).rpc('set_member_role', { p_user: uid, p_role: role })) }
// Retirer un membre lui retire l'accès à l'entreprise (son compte de connexion n'est pas supprimé).
export async function removeMember(uid) { ok(await (await sb()).rpc('remove_member', { p_user: uid })) }
