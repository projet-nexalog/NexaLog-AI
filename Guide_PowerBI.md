# Rapport Power BI NexaLog AI

Le [rapport natif PBIX](NexaLog_AI_PowerBI.pbix) a été enregistré dans Power BI Desktop après actualisation du classeur. Le projet source [PBIP](NexaLog_AI_PowerBI.pbip) associe un rapport PBIR à un modèle TMSL. Trois pages sont destinées à la navigation principale et une quatrième porte le détail par site. Le modèle contient les tables importées du classeur, des paramètres indépendants, le contrôle qualité, le calendrier et la table de mesures.

## Ouverture et actualisation

1. Ouvrir `NexaLog_AI_PowerBI.pbix` dans Power BI Desktop pour consulter la version déjà actualisée. Pour modifier les fichiers source et versionner la définition du rapport, ouvrir `NexaLog_AI_PowerBI.pbip` avec une version de Desktop compatible PBIP et PBIR.
2. Dans **Transformer les données → Gérer les paramètres**, régler `pClasseur` sur le chemin absolu de `NexaLog_AI_Donnees.xlsx` après décompression. Le chemin de travail initial est déjà configuré pour le dossier de construction.
3. Choisir **Fermer et appliquer**, puis **Actualiser**. Le premier chargement doit importer les lignes depuis Excel. Si Desktop demande le niveau de confidentialité, sélectionner la politique locale appropriée à ce fichier fictif. Les scripts se servent d’un seul classeur.
4. Dans la vue Modèle, vérifier les relations actives vers `Dim_Date`, la relation inactive de date effective pour `Fact_Livraisons` et le sens dimension → fait. Vérifier la date `Dim_Date[Date]` comme colonne de la table de dates si votre version le demande.
5. Si vous êtes parti du projet source, enregistrer un nouveau `.pbix` via **Fichier → Enregistrer sous** pour conserver les données actualisées. La première actualisation du projet source peut prendre plusieurs minutes. Pour la soutenance, utiliser directement le PBIX livré.

## Pages et interactions

| Page | Lecture | Interactions |
|---|---|---|
| Vue Direction | OTD, OTIF, rupture, exactitude, coût, délai, productivité et score composite | Entrepôt, mois de commande, tendance OTD et cible, indicateur du nombre de cibles hors seuil |
| Analyse opérationnelle | Transporteurs, délais, coûts, volumes, catégorie et référence | Segments de site/mois synchronisés avec Direction, hiérarchie année → mois → jour, détail entrepôt via clic droit lorsque la liaison est reconnue |
| Intelligence | Prévision et bornes des trois prochains mois, score, alertes et stock de sécurité | Entrepôt synchronisé, mois historique non synchronisé sur cette page, sélections simples du seuil Z et des unités additionnelles |
| Détail entrepôt | Vue filtrée des demandes, ruptures et comptages au grain produit | Menu **Exploration détaillée** sur un entrepôt, page de contrôle masquée dans la navigation principale |

En cas de format PBIR partiellement pris en charge, chargez `theme.json` dans **Affichage → Thèmes**, sélectionnez le champ `Dim_Entrepot[Entrepot]` dans **Exploration détaillée** de la page Détail, puis activez **Conserver tous les filtres**. Dans **Affichage → Synchroniser les segments**, assignez les segments d’entrepôt aux trois pages et ceux de mois aux deux pages historiques. Dans les segments **Seuil absolu Z** et **Unités de sécurité**, utiliser la sélection unique pour distinguer explicitement le choix de la valeur par défaut.

Sur le PBIX, si la liste d’un segment est masquée par son en-tête, agrandir le visuel verticalement dans Desktop. La version du projet source fournit des segments plus hauts. Le scénario de stock a été testé en sélectionnant 0 puis en effaçant la sélection pour revenir à la valeur par défaut de 2.

Configurer la mise en forme conditionnelle de `OTD` avec rouge sous 90 %, ambre de 90 % à moins de 97 % et vert à partir de 97 %. Pour la rupture, rouge au-dessus de 8 %, ambre de plus de 3 % à 8 % et vert à 3 % ou moins. Les champs **Écart OTD**, **Livraisons**, **Délai moyen de livraison** et **Coût moyen par livraison** sont prévus comme infobulles des graphiques. Le signal local **Cibles non atteintes** est calculé par le modèle. Pour une alerte Power BI Service, publier seulement si autorisé, épingler cette carte compatible et créer le seuil `> 0` avec vérification quotidienne. Aucune publication n’est nécessaire pour la démonstration locale.

## Nettoyage Power Query

- `pClasseur` et `SourceExcel` définissent la source unique. Le dossier [Power_Query_M](Power_Query_M) contient une copie des expressions qui sont déjà embarquées dans `model.bim`.
- `Fact_Commandes` garde toutes les colonnes métier, écarte les doublons exacts, nettoie les textes, récupère le code client depuis les lignes puis contrôle les clés et leurs contradictions.
- Les tables convertissent les nombres, dates et heures et comparent les références de dimension. `Fact_Livraisons` recalcule la ponctualité et détecte toute divergence avec la colonne exportée. `Fact_Stocks` calcule le disponible. `Fact_LignesCommandes` calcule le mois de l’épisode de rupture.
- `Controle_Qualite` compare les compteurs avant et après. Pour le jeu livré, vérifier 5 010 puis 5 000 commandes, avec 10 doublons, 10 clients vides et 10 formats sites à corriger. Le test indépendant Node rapproche les 5 000 lignes de référence.

## Contrôles chiffrés de référence

Comparer les mesures sans filtres et avec le jeu d’origine. Les écarts d’arrondi à l’affichage n’affectent pas les valeurs sources.

| Mesure | Attendu du jeu synthétique |
|---|---:|
| Commandes | 5 000 |
| Livraisons | 4 809 |
| OTD | 78,81 % |
| OTIF | 70,72 % |
| Rupture | 11,03 % |
| Exactitude des stocks | 85,59 % |
| Coût moyen par livraison | 45,60 MAD |
| Délai moyen | 72,97 h |
| Productivité | 1,32 commande/h |
| Score du réseau | 79,86 / 100 |
| Stock +2 · rupture simulée | 4,01 % |
| Stock +2 · coût additionnel | 1 080 MAD/mois |

Le [fichier de résultats](../tests/resultats_reference.json) fournit les résultats non arrondis, interventions contrefactuelles et valeurs par site. Les requêtes [mesures DAX](mesures_DAX.txt) sont regroupées en KPI classiques, objectifs, paramètres et KPI intelligents. Comme exercice manuel, trois livraisons dont deux à temps et une seule complète à temps donnent OTD 2/3 et OTIF 1/3. L’absence de dénominateur donne une valeur vide.

Les prévisions sont additionnées par produit et entrepôt. La somme des bornes est une enveloppe descriptive et ne correspond pas à un intervalle de couverture global calibré. La vue Intelligence laisse l’historique complet pour les statistiques de référence de seuil Z. La couverture de sécurité dépend de la période analytique, de la demande et du stock actuel. Le surcoût inclut les couples produit-site filtrés et ignore la date du snapshot.

## Vérification dans Desktop

Le projet PBIP a été ouvert dans Power BI Desktop, puis le classeur a été actualisé et le résultat enregistré en PBIX. Les cartes affichées sur la vue Direction concordent avec le site à la précision de l’affichage. La vue Intelligence affiche environ 1,7 % d’anomalies. À +2 unités, la rupture simulée atteint 4,0 %, avec 1 080 MAD de surcoût et 167,5 jours de couverture. À +0, la rupture revient à 11,0 % et le surcoût à 0 MAD. Les trois pages principales ont été ouvertes et capturées dans Desktop. Les règles de mise en forme conditionnelle et l’alerte Service restent documentées à appliquer si le contexte de restitution les demande.

Captures. [Vue Direction](captures/direction.jpg), [Analyse opérationnelle](captures/analyse.jpg), [Intelligence](captures/intelligence.jpg).

## Références techniques

- [Microsoft Learn · Power BI Desktop projects](https://learn.microsoft.com/en-us/power-bi/developer/projects/projects-overview)
- [Microsoft Learn · Rapport PBIR](https://learn.microsoft.com/en-us/power-bi/developer/projects/projects-report)
- [Microsoft Learn · Modèle sémantique PBIP](https://learn.microsoft.com/en-us/power-bi/developer/projects/projects-dataset)
