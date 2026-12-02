-- Appliqué sur le projet. Les fonctions de déclencheur ne doivent pas être appelables par l'API ;
-- tracking_allowed n'est utilisée que par la base elle-même.
revoke execute on function public.devices_guard(), public.positions_before(), public.positions_after() from public, anon, authenticated;
revoke execute on function public.tracking_allowed(uuid, timestamptz) from authenticated;
