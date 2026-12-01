import { fleet } from './simulator'
import { DEMO } from './session'
import { isWeekend } from './schedule'

const sb = async () => (await import('../supabase')).supabase
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
const subs = new Set()
const notify = () => subs.forEach((f) => f())
const dist = (a, b, c, d) => Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos((a * Math.PI) / 180))
let reloadRemote = () => {}

export const ops = {
  zones: !DEMO ? [] : load('zones', [
    { id: 'z1', name: 'Entrepôt Akwa', lat: 4.0485, lng: 9.705, r: 900 },
    { id: 'z2', name: 'Dépôt Bastos', lat: 3.8933, lng: 11.51, r: 900 }
  ]),
  alerts: [], audit: !DEMO ? [] : load('audit', []),
  limits: { speed: 60, battery: 20 }, orgId: null, uid: null
}
export const subscribeOps = (f) => { subs.add(f); return () => subs.delete(f) }

// Acquittement : une alerte traitée sort de la liste. Partagé par l'entreprise en mode réel, local en démo.
const ackedSet = new Set(DEMO ? load('acked', []) : [])
export const isAcked = (id) => ackedSet.has(id)
export const unackedCount = () => ops.alerts.filter((a) => !ackedSet.has(a.id)).length
export function ack(ids) {
  ids.forEach((i) => ackedSet.add(i)); notify()
  if (DEMO) save('acked', [...ackedSet].slice(-500))
  else sb().then((s) => s.from('alerts').update({ acked_by: ops.uid, acked_at: new Date().toISOString() }).in('id', ids)).catch(() => {})
}

// Appareil perdu ou volé : partagé via la base en mode réel, local en démo.
const lostSet = new Set(DEMO ? load('lost', []) : [])
export const isLost = (d) => !!d.lost || lostSet.has(d.id)
export function toggleLost(d, user) {
  const lost = !isLost(d)
  if (DEMO) { if (lost) lostSet.add(d.id); else lostSet.delete(d.id); save('lost', [...lostSet]); notify() }
  else sb().then((s) => s.from('devices').update({ lost }).eq('id', d.id)).catch(() => {})
  audit(lost ? 'Appareil signalé perdu' : 'Appareil retrouvé', d.name, user)
}

export function audit(action, detail, user) {
  if (!DEMO) return sb().then((s) => s.from('audit_log').insert({ action, detail: String(detail || '').slice(0, 200), actor_email: user })).then(() => reloadRemote()).catch(() => {})
  const e = { t: Date.now(), user, action, detail }
  ops.audit = [e, ...ops.audit].slice(0, 200)
  save('audit', ops.audit); notify()
}
export function addZone(name, lat, lng, r, user) {
  r = Math.min(50000, Math.max(50, Math.round(r)))
  name = String(name).trim().slice(0, 60)
  if (!name) return
  if (!DEMO) sb().then((s) => s.from('zones').insert({ name, lat, lng, radius_m: r })).then(() => reloadRemote()).catch(() => {})
  else { ops.zones = [...ops.zones, { id: `z${Date.now()}`, name, lat, lng, r }]; save('zones', ops.zones) }
  audit('Zone créée', `${name} (${r} m)`, user)
}
export function removeZone(z, user) {
  if (!DEMO) sb().then((s) => s.from('zones').delete().eq('id', z.id)).then(() => reloadRemote()).catch(() => {})
  else { ops.zones = ops.zones.filter((x) => x.id !== z.id); save('zones', ops.zones) }
  audit('Zone supprimée', z.name, user)
}

// Démo uniquement : les alertes sont calculées ici. En mode réel, c'est la base de données qui les crée (déclencheurs SQL).
const inside = {}, cool = {}
function push(d, type, level, text, gap = 60000) {
  const k = d.id + type, now = Date.now()
  if (cool[k] && now - cool[k] < gap) return
  cool[k] = now
  ops.alerts = [{ id: `${d.id}_${type}_${Math.floor(now / 60000)}`.replace(/\W/g, '_'), t: now, level, type, deviceId: d.id, device: d.name, text }, ...ops.alerts].slice(0, 100)
}
function check() {
  if (isWeekend()) return
  for (const d of fleet.getAll()) {
    if (d.offline || d.lat == null) continue
    if (d.speed > ops.limits.speed) push(d, 'speed', 'bad', `${d.name} roule à ${Math.round(d.speed)} km/h (limite ${ops.limits.speed})`)
    if (isLost(d) && d.speed > 3) push(d, 'lost', 'bad', `${d.name} (signalé perdu) est en mouvement`, 300000)
    if (d.battery < ops.limits.battery) push(d, 'battery', 'warn', `${d.name} : batterie à ${Math.round(d.battery)} %`, 300000)
    for (const z of ops.zones) {
      const now = dist(d.lat, d.lng, z.lat, z.lng) <= z.r, k = d.id + z.id
      if (k in inside && inside[k] !== now) push(d, k, 'warn', `${d.name} ${now ? 'est entré dans' : 'a quitté'} ${z.name}`, 0)
      inside[k] = now
    }
  }
  notify()
}

async function startRemote(user) {
  const supabase = await sb()
  const admin = user.role === 'admin'
  const reload = async () => {
    const [z, a, s, au] = await Promise.all([
      supabase.from('zones').select('id, name, lat, lng, radius_m'),
      admin ? supabase.from('alerts').select('*').order('created_at', { ascending: false }).limit(100) : { data: [] },
      supabase.from('org_settings').select('speed_limit, battery_limit').maybeSingle(),
      admin ? supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200) : { data: [] }
    ])
    ops.zones = (z.data || []).map((r) => ({ id: r.id, name: r.name, lat: r.lat, lng: r.lng, r: r.radius_m }))
    ops.alerts = (a.data || []).map((r) => ({ id: r.id, t: new Date(r.created_at).getTime(), level: r.level, type: r.type, deviceId: r.device_id, text: r.text }))
    ;(a.data || []).forEach((r) => { if (r.acked_at) ackedSet.add(r.id) })
    ops.audit = (au.data || []).map((r) => ({ t: new Date(r.created_at).getTime(), user: r.actor_email, action: r.action, detail: r.detail }))
    if (s.data) { ops.limits.speed = s.data.speed_limit; ops.limits.battery = s.data.battery_limit }
    notify()
  }
  reloadRemote = reload
  await reload()
  const ch = supabase.channel('alerts-live').on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, reload).subscribe()
  const poll = setInterval(reload, 15000)
  return () => { clearInterval(poll); supabase.removeChannel(ch) }
}
let started = 0, off = null
export function startOps(user) {
  ops.orgId = user.orgId; ops.uid = user.uid
  let stop = () => {}, dead = false
  if (!DEMO) startRemote(user).then((f) => { if (dead) f(); else stop = f })
  else if (started++ === 0) off = fleet.subscribe(check)
  return () => {
    dead = true; stop()
    if (!DEMO) { ops.zones = []; ops.alerts = []; ops.audit = []; ackedSet.clear() }
    else if (--started === 0) off()
  }
}
