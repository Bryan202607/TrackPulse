// Sans adresse Supabase (.env), l'appli tourne en mode démo : n'importe quel identifiant est accepté.
export const DEMO = !import.meta.env.VITE_SUPABASE_URL
const store = () => (localStorage.getItem('demo-user') ? localStorage : sessionStorage)
const demoUser = (email) => ({ email, uid: 'demo', role: /admin/i.test(email) ? 'admin' : 'member', orgId: 'demo', orgName: 'Entreprise démo' })
const sb = async () => (await import('../supabase')).supabase

// Pendant la création d'un compte, on ignore les changements de session (jusqu'à la déconnexion qui suit).
let registering = false

// Charge le profil. À la première connexion, termine la création de l'entreprise ou le rattachement par invitation
// (les informations saisies à l'inscription sont gardées dans les métadonnées du compte ; la base revérifie tout).
async function load(user) {
  const supabase = await sb()
  const read = async () => (await supabase.from('profiles').select('role, org_id, orgs(name)').eq('id', user.id).maybeSingle()).data
  let p = await read()
  const m = user.user_metadata || {}
  if (!p && m.company) { await supabase.rpc('create_org', { p_company: m.company, p_name: m.name || user.email }); p = await read() }
  else if (!p && m.invite) { await supabase.rpc('join_org', { p_code: m.invite, p_name: m.name || user.email }); p = await read() }
  return { email: user.email, uid: user.id, role: p?.role || 'member', orgId: p?.org_id || null, orgName: p?.orgs?.name || null, verified: !!user.email_confirmed_at }
}
export async function watchSession(cb) {
  if (DEMO) { const e = store().getItem('demo-user'); cb(e ? demoUser(e) : null); return () => {} }
  const supabase = await sb()
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // setTimeout : on n'appelle pas la base à l'intérieur de ce rappel (risque de blocage).
    setTimeout(async () => { if (!registering) cb(session?.user ? await load(session.user) : null) }, 0)
  })
  return () => data.subscription.unsubscribe()
}
export async function signIn(email, password) {
  if (DEMO) { localStorage.setItem('demo-user', email); return demoUser(email) }
  const supabase = await sb()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return load(data.user)
}

async function signUp(email, password, meta) {
  registering = true
  try {
    const { error } = await (await sb()).auth.signUp({ email, password, options: { data: meta } })
    if (error) throw error
  } catch (e) { registering = false; throw e }
}
// 1) Créer une entreprise : la personne en devient l'administrateur à sa première connexion.
export const registerCompany = (name, email, password, company) => signUp(email, password, { name: name.trim(), company: company.trim() })
// 2) Rejoindre une entreprise avec un code d'invitation (à usage unique, valable 7 jours).
export const registerWithInvite = (name, email, password, code) => signUp(email, password, { name: name.trim(), invite: code.trim().toUpperCase() })

export async function resetPassword(email) {
  await (await sb()).auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname })
}
// Suppression du compte (droit à l'effacement) : redemande le mot de passe, puis efface le compte et ses données personnelles.
export async function deleteAccount(password) {
  if (DEMO) { localStorage.clear(); sessionStorage.clear(); return }
  const supabase = await sb()
  const { data: u } = await supabase.auth.getUser()
  const { error } = await supabase.auth.signInWithPassword({ email: u.user.email, password })
  if (error) throw error
  const r = await supabase.rpc('delete_my_account')
  if (r.error) throw r.error
}
export async function signOutUser() {
  registering = false
  localStorage.removeItem('demo-user'); sessionStorage.removeItem('demo-user')
  if (!DEMO) await (await sb()).auth.signOut()
}
