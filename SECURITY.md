# Sécurité
- Ne jamais commiter `.env` (déjà dans `.gitignore`). La clé « anon » de Supabase est publique par conception : la protection des données vient des règles RLS de `supabase/migrations`.
- Ne jamais mettre la clé `service_role` dans l'appli, dans un fichier ou sur GitHub.
- Vérifier régulièrement les « Advisors » de Supabase (Security) après chaque modification de la base.
- Signaler une faille en privé au responsable du dépôt (pas dans une issue publique).
