import { createClient } from '@supabase/supabase-js'

// Clé publique (anon / publishable) : conçue pour être visible. La sécurité vient des règles RLS de la base.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
