import { DEMO } from './session'
import { fleet } from './simulator'

const trails = new Map()
// Convertit une ligne de la table « devices » au format utilisé par l'interface.
function fromRow(v) {
  const seen = v.last_seen ? new Date(v.last_seen).getTime() : 0
  const tr = trails.get(v.id) || []
  if (v.lat != null && (!tr.length || tr.at(-1)[1] !== v.lat || tr.at(-1)[2] !== v.lng)) tr.push([seen || Date.now(), v.lat, v.lng])
  if (tr.length > 600) tr.shift()
  trails.set(v.id, tr)
  const off = v.status !== 'active' || v.lat == null || Date.now() - seen > 300000
  const kmh = (v.speed || 0) * 3.6
  return {
    id: v.id, name: v.name, brand: v.brand, color: v.color, type: v.kind, deviceStatus: v.status,
    status: off ? 'offline' : kmh > 3 ? 'moving' : 'idle', offline: off,
    user: v.user_name, userName: v.user_name, ownerUid: v.owner, pendingAction: v.pending_action, lost: v.lost, group: null,
    lat: v.lat, lng: v.lng, heading: v.heading || 0, speed: kmh, battery: v.battery ?? 100, signal: 3,
    accuracy: Math.round(v.accuracy || 0), lastSeen: seen || Date.now(), trail: tr, km: 0, movingSec: 0, idleSec: 0,
    locationOff: v.location_state === 'denied'
  }
}
// La base ne renvoie que les appareils autorisés (entreprise et rôle) : le filtrage est fait côté serveur (RLS).
export async function startSource() {
  if (DEMO) return () => {}
  const { supabase } = await import('../supabase')
  const refresh = async () => {
    const { data } = await supabase.from('devices').select('*')
    fleet.setAll((data || []).map(fromRow))
  }
  await refresh()
  let t
  const soon = () => { clearTimeout(t); t = setTimeout(refresh, 500) }
  const channel = supabase.channel('devices-live').on('postgres_changes', { event: '*', schema: 'public', table: 'devices' }, soon).subscribe()
  const poll = setInterval(refresh, 30000) // filet de sécurité si le temps réel s'interrompt
  return () => { clearInterval(poll); clearTimeout(t); supabase.removeChannel(channel); trails.clear(); fleet.setAll([]) }
}
