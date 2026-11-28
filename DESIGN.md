# TrackPulse : contexte de design

## Produit et public
Suivi en temps réel des appareils d'une entreprise (téléphones, tablettes, ordinateurs) sur carte. Utilisateurs : administrateurs (vue complète, alertes, zones, journal) et membres (leurs propres appareils). Contexte : Cameroun (Douala, Yaoundé), connexions parfois lentes, téléphones d'entrée et de milieu de gamme, PC Windows au bureau.

## Personnalité
Fiable, sobre, respectueux. Un outil d'exploitation qui inspire confiance, jamais un outil de surveillance.

## Direction esthétique
Inspirations : Linear, Stripe, Samsara. Thème clair par défaut (fond #F8FAFC, cartes blanches, bordures #E2E8F0 de 1 px), thème sombre en option. À éviter : dégradés violets, illustrations cartoon, ombres lourdes, effet « généré par IA ».

## Principes
1. Les données d'abord : la carte occupe tout l'écran, les panneaux flottent par-dessus.
2. La couleur vive est réservée aux statuts : vert (en mouvement), ambre (à l'arrêt, avertissement), rouge (hors ligne, grave).
3. Le respect est visible : la pause du week-end, le consentement et le journal d'audit sont affichés, pas cachés.
4. Texte honnête : aucune affirmation (latence, disponibilité) sans mesure derrière ; aucun bouton qui ne fait rien.
5. Une action claire par écran ; les alertes se traitent (acquitter) au lieu de s'accumuler.

## Jetons
- Couleurs : fond #F8FAFC, carte #FFFFFF, bordure #E2E8F0, texte #0F172A, texte secondaire #64748B. Statuts : #16A34A, #D97706, #DC2626.
- Typographie : Inter (interface), JetBrains Mono (toutes les données chiffrées : coordonnées, vitesse, batterie, identifiants, heures). Titres au crénage resserré.
- Formes : rayon 6 px (champs), 10 à 14 px (cartes, panneaux). Icônes : lucide, trait 2 px.
- Mouvement : courtes entrées (260 ms), retour tactile au toucher (100 ms), respect de prefers-reduced-motion.

## Règles
- Champs de saisie à 16 px minimum sur téléphone (évite le zoom automatique sur iPhone).
- Contraste 4,5:1 minimum pour le texte courant ; focus clavier toujours visible.
- Les composants se construisent avec les variables CSS (--bg, --card, --line, --ink, --muted) pour que le thème sombre fonctionne partout.
