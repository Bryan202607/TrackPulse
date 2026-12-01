# Supabase : mise en place

1. Créer un projet sur supabase.com (région proche de vos utilisateurs). Authentication > Providers > Email : activer la confirmation d'e-mail.
2. SQL Editor : coller et exécuter `migrations/0001_init.sql`.
3. Project Settings > API : copier l'adresse du projet et la clé `anon` dans `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Ne jamais mettre la clé `service_role` dans l'appli ni sur GitHub.
4. Tester l'isolation : créer deux entreprises (deux comptes), et vérifier qu'aucune ne voit les appareils de l'autre.
5. Boîtiers GPS (engins) : déployer `functions/ingest` et configurer le transfert depuis Traccar.

L'interface est branchée sur Supabase (variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env). Sans elles, elle tourne en mode démo.
