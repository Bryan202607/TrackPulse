# Supabase : état du projet

Projet **trackpulse** (région eu-west-3, Paris), organisation TrackPulse, offre gratuite.
- Adresse : `https://zvsimunfsomjqgbwwbjx.supabase.co` (clé publique dans `.env.example`).
- Migrations déjà appliquées : `0001_init.sql` (schéma, règles RLS, déclencheurs, fonctions) et `0002_harden_function_privileges.sql`.
- Test d'isolation réalisé sur la base (puis annulé) : une entreprise ne voit ni les appareils, ni les alertes, ni les positions, ni les profils d'une autre ; un membre ne voit que ses appareils ; une invitation ne sert qu'une fois ; le suivi est refusé hors des jours de travail ; les alertes de vitesse, batterie et zone se créent toutes seules.
- Avertissements restants du contrôle de sécurité (voulus) : les fonctions `create_org`, `join_org`, `create_invite`, `set_member_role`, `remove_member`, `delete_my_account` sont appelables par une personne connectée (elles vérifient leurs droits elles-mêmes) ; `my_org`, `is_admin` et `email_confirmed` servent aux règles RLS.

## À faire dans le tableau de bord Supabase (non faisable par l'assistant)
1. **Authentication, URL Configuration** : Site URL = adresse de l'aperçu publié (ex. `https://bryan202607.github.io/TrackPulse/`). Sans cela, le lien de confirmation e-mail pointe vers un mauvais site.
2. **Authentication, Providers, Email** : laisser « Confirm email » activé.
3. Envoi d'e-mails : l'offre gratuite limite les e-mails de confirmation (quelques par heure). Pour un vrai déploiement, configurer un service d'e-mail (SMTP).
4. Boîtiers GPS : déployer `functions/ingest` et configurer le transfert depuis Traccar.
