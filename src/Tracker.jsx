import { useEffect } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { isWeekend } from './lib/schedule'

const BG = registerPlugin('BackgroundGeolocation')
const native = Capacitor.isNativePlatform()

// Envoie la position de CET appareil (web : appli ouverte ; appli native : aussi en arrière-plan).
// Les points sont mis en file d'attente hors réseau. Le serveur refuse tout point hors des jours et heures de travail.
export default function Tracker({ deviceId, onGone }) {
  useEffect(() => {
    if (!deviceId) return
    let watchId = null, active = false, perm = null, sb = null, alive = true
    const queue = []

    const flush = async () => {
      if (!queue.length || !sb) return
      const batch = queue.splice(0, 50)
      const { error } = await sb.from('device_positions').insert(batch)
      // Refus du serveur (suivi suspendu) : points abandonnés. Autre erreur (réseau) : on réessaiera.
      if (error && !/suspendu|non autoris|refus/i.test(error.message)) queue.unshift(...batch)
      if (queue.length > 500) queue.splice(0, queue.length - 500)
    }
    const onPos = async ({ latitude, longitude, accuracy, speed, heading }) => {
      if (isWeekend()) return stop()
      const b = await navigator.getBattery?.().catch(() => null)
      queue.push({
        device_id: deviceId, t: new Date().toISOString(), lat: latitude, lng: longitude,
        accuracy, speed: speed ?? 0, heading: heading ?? 0, battery: b ? Math.round(b.level * 100) : null
      })
      flush()
    }
    const stop = () => {
      if (watchId !== null && watchId !== 'pending') native ? BG.removeWatcher({ id: watchId }) : navigator.geolocation.clearWatch(watchId)
      watchId = null
    }
    const start = () => {
      if (watchId !== null) return
      if (native) {
        watchId = 'pending'
        BG.addWatcher(
          { backgroundTitle: 'TrackPulse', backgroundMessage: 'Suivi actif pendant les jours ouvrés', requestPermissions: true, stale: false, distanceFilter: 5 },
          (loc) => loc && onPos({ ...loc, heading: loc.bearing })
        ).then((id) => { if (watchId === 'pending') watchId = id; else BG.removeWatcher({ id }) })
      } else if ('geolocation' in navigator) {
        watchId = navigator.geolocation.watchPosition((p) => onPos(p.coords), () => {}, { enableHighAccuracy: true, maximumAge: 5000 })
      }
    }
    const tick = () => (active && !isWeekend() ? start() : stop())
    // L'appareil a-t-il été déconnecté ou supprimé par un administrateur ?
    const check = async () => {
      const { data } = await sb.from('devices').select('status').eq('id', deviceId).maybeSingle()
      if (!alive) return
      if (!data) { stop(); onGone(); return }
      active = data.status === 'active'
      tick()
    }

    import('./supabase').then((m) => {
      if (!alive) return
      sb = m.supabase
      // Les administrateurs voient si la localisation est désactivée sur cet appareil.
      navigator.permissions?.query({ name: 'geolocation' }).then((p) => {
        perm = p
        const report = () => sb.from('devices').update({ location_state: p.state }).eq('id', deviceId).then(() => {})
        report(); p.onchange = report
      }).catch(() => {})
      check()
    })
    const timer = setInterval(() => { if (sb) { check(); flush() } }, 30000)
    return () => { alive = false; stop(); clearInterval(timer); if (perm) perm.onchange = null }
  }, [deviceId])

  return null
}
