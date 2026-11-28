import { ops } from './ops'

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
media?.addEventListener?.('change', apply)
apply()
