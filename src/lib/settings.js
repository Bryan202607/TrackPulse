import { ops } from './ops'
import { DEMO } from './session'

const KEY = 'settings'
const DEFAULTS = { theme: 'auto', speed: 60, battery: 20 }
let s = { ...DEFAULTS }
try { s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) } } catch {}

const media = window.matchMedia?.('(prefers-color-scheme: dark)')
function apply() {
  const dark = s.theme === 'dark' || (s.theme === 'auto' && media?.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  ops.limits.speed = s.speed
  ops.limits.battery = s.battery
}
export const getSettings = () => s
export function updateSettings(patch) {
  s = { ...s, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
  apply()
}
// Mode réel : les seuils sont enregistrés dans la base (communs à l'entreprise, appliqués par le serveur).
export function saveOrgLimits() {
  if (DEMO) return
  import('../supabase').then(({ supabase }) => supabase.from('org_settings').update({ speed_limit: s.speed, battery_limit: s.battery }).eq('org_id', ops.orgId)).catch(() => {})
}
media?.addEventListener?.('change', apply)
apply()
