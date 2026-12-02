// Nouveautés affichées dans Paramètres > Version. À chaque version majeure ou mineure (1.1, 1.2...) :
// 1) changer « version » dans package.json  2) ajouter une entrée en tête de cette liste.
// Le troisième nombre (1.1.57) augmente tout seul à chaque envoi sur GitHub.
export const CHANGELOG = [
  { v: '1.1', items: [
    'Panneaux déplaçables : glissez l’en-tête ; double-clic pour le replacer',
    'Plusieurs panneaux ouverts en même temps, chacun avec son bouton Fermer',
    'Message après une mise à jour, avec les nouveautés'
  ] },
  { v: '1.0', items: ['Première version : carte, alertes, zones, rapports, équipe, comptes par entreprise'] }
]
