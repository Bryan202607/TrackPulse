// Reçoit les positions d'un serveur Traccar (boîtiers GPS montés sur les engins) et les enregistre.
// Déploiement : supabase functions deploy ingest --no-verify-jwt ; secret : supabase secrets set INGEST_SECRET=...
// Côté Traccar (traccar.xml) : forward.enable=true, forward.json=true, forward.url=<adresse de la fonction>, en-tête x-ingest-secret.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.headers.get('x-ingest-secret') !== Deno.env.get('INGEST_SECRET')) return new Response('forbidden', { status: 403 })
  const { position: p, device } = await req.json()
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: d } = await db.from('devices').select('id').eq('tracker_id', String(device?.uniqueId)).eq('status', 'active').maybeSingle()
  if (!d) return new Response('unknown device', { status: 404 })
  const { error } = await db.from('device_positions').insert({
    device_id: d.id,
    t: p.fixTime ?? p.deviceTime ?? new Date().toISOString(),
    lat: p.latitude, lng: p.longitude, accuracy: p.accuracy ?? null,
    speed: (p.speed ?? 0) * 0.514444, // Traccar donne des nœuds ; la base stocke des m/s
    heading: p.course ?? null, battery: p.attributes?.batteryLevel ?? null
  })
  return new Response(error ? error.message : 'ok', { status: error ? 500 : 200 })
})
