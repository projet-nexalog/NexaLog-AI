# Rapport de tests NexaLog AI

Exécution le 10 décembre 2026. Les scénarios sont détaillés dans le [plan de tests](test_cases.md). Les valeurs détaillées et non arrondies sont dans [resultats_reference.json](resultats_reference.json).

## Automatisation métier et données

**13 groupes de tests Node réussis.** Les tests contrôlent les états du système et les classeurs lus depuis le disque.

| IDs | Résultat observé | Statut |
|---|---|---|
| T01 à T04 | Brouillon modifiable, confirmation avec réservation, refus du manque et libération à l’annulation. | Réussi |
| T05 à T06 | Transition hors séquence refusée, suivi créé, décrément unique, livraison tardive classée en retard. | Réussi |
| T07 à T10 | Réception, ajustement contrôlé, transfert à deux écritures, retour après contrôle et refus du retour excédentaire. | Réussi |
| T11 à T13 | Détection d’un écart rare, cas courts et constants gérés, WAPE manuel 20/150, exclusions et pondérations validées. | Réussi |
| T15 à T16 | Égalité des états à graine identique, ordre des dates et quantités vérifiés, clé orpheline refusée. | Réussi |
| T17 | OTD 2/3, OTIF 1/3, coût 40 MAD, délai 20 h, exactitude 0,5 et productivité 0,4. Valeur vide sans dénominateur. | Réussi |
| T18 à T19 | 18 feuilles, 30 défauts identifiés, montants réconciliés et 5 000 commandes corrigées égales à la référence. | Réussi |
| T20 | À +0 le taux reste 11,03 %. À +2, rupture estimée à 4,01 % et coût additionnel de 1 080 MAD par mois. | Réussi |
| T24, structure | Les 15 tables communes, les liens dimension → fait, la relation inactive, les trois pages visibles et les mesures référencées dans les visuels sont vérifiés. | Réussi |

## Vérification du navigateur

**Suite Playwright réussie dans Chrome, en `file://`, avec requêtes HTTP(S) bloquées.** Le test a intercepté zéro requête réseau et zéro erreur de console. Le navigateur a effectivement enregistré les exports temporaires après autorisation de l’environnement de test à écrire dans son dossier de téléchargement.

Captures du navigateur de test. [Vue ordinateur](preuves/tableau_de_bord.png), [vue mobile en mode sombre](preuves/tableau_mobile.png).

| IDs | Résultat observé | Statut |
|---|---|---|
| T01, T05, T06, T14 | Commande créée, actualisation, préparation, expédition, livraison retardée et restauration JSON après réinitialisation. Elle réapparaît avec le bon identifiant et le registre revient à 5 001 commandes. | Réussi |
| T11 et T19 | Revue d’anomalie motivée enregistrée, contrôle qualité accessible et téléchargement Excel au nom attendu. | Réussi |
| T21 | La carte US01 a changé d’état dans la session de test. L’état de démonstration reste isolé de l’historique de l’équipe. | Réussi |
| T22 | 17 écrans ouverts, graphique actif, recherche, fermeture par Échap, notifications et thème sombre. Aucun débordement horizontal sur le tableau de bord à 390 px. | Réussi |
| T23 | Le code `DEMO000000001` a filtré le registre sur `SKU-001`. Navigation et tri WMS testés. | Réussi |

## Corrections après essais

- Correction de la parenthèse du formulaire d’affectation. Les 17 routes se chargent désormais.
- Le stock des petits jeux de test est préparé par une réception métier explicite. Les cas de succès ne dépendent plus d’une quantité aléatoire présente lors du test.
- L’export navigateur utilise un objet Blob avec téléchargement déclenché par le bouton. La suite vérifie l’enregistrement réel de l’export Excel et JSON.
- Le raccourci Échap ferme la recherche, même lorsque le champ de recherche natif a le focus. Vérification après correction dans Chrome.

## Vérification dans Power BI Desktop

**T24 réussi pour l’ouverture, l’actualisation et le rapprochement à la précision de l’affichage.** Les trois pages principales ont été visitées. Vue Direction affiche 4 809 livraisons, OTD 78,8 %, OTIF 70,7 %, rupture 11,0 %, exactitude 85,6 %, coût 45,60 MAD et productivité 1,32 commande/h. Intelligence affiche 1,7 % d’anomalies. Le test du segment de sécurité passe de 4,0 % de rupture à +2 unités à 11,0 % à +0, avec passage du surcoût de 1 080 MAD à 0 MAD. Le PBIX contient un modèle de données et son intégrité ZIP a été contrôlée. Voir le [guide Power BI](../Guide_PowerBI.md) pour les captures et les interactions à finaliser.
