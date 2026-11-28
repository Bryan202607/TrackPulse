import { ops } from './ops'

// Indicateurs de la « Vue d'ensemble ».
export function overview(devices) {
  const by = (s) => devices.filter((d) => d.status === s).length
  return {
    total: devices.length, moving: by('moving'), idle: by('idle'), offline: by('offline'),
    low: devices.filter((d) => !d.offline && d.battery < ops.limits.battery).length,
    km: devices.reduce((a, d) => a + (d.km || 0), 0),
    idleH: devices.reduce((a, d) => a + (d.idleSec || 0), 0) / 3600
  }
}

// Score de conduite transparent : 100 points moins 8 par excès de vitesse enregistré.
export function safetyScore(d, alerts) {
  const speeding = alerts.filter((a) => a.deviceId === d.id && a.type === 'speed').length
  return Math.max(0, 100 - 8 * speeding)
}
