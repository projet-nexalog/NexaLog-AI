# Questions possibles en soutenance

**Pourquoi optimiser l’affectation avant la réservation ?** La réservation immobilise une quantité sur un site. L’affectation compare d’abord les sites qui peuvent honorer la demande et le délai. Le gestionnaire arbitre puis la confirmation engage le stock de son site.

**Pourquoi le stock physique ne change-t-il pas à la confirmation ?** Les unités sont encore dans l’entrepôt. On augmente le réservé et on déduit le disponible. L’expédition déduit le physique et le réservé de la même quantité, ce qui évite une double consommation du disponible.

**Quelle différence entre OTD et OTIF ?** OTD mesure le délai. OTIF exige à la fois le délai et les quantités complètes. Avec trois livraisons, deux à temps et une seule complète à temps, l’OTD est de 66,67 % et l’OTIF de 33,33 %.

**Pourquoi un modèle en étoile ?** Les dimensions communes filtrent chaque fait au grain approprié. Relier directement les lignes de commande aux livraisons pour additionner les coûts répéterait le coût d’une même expédition. Les liens métier restent exploitables dans le modèle opérationnel.

**Pourquoi deux dates pour la livraison ?** La date de commande situe la demande au moment de la promesse. La date effective situe l’activité de livraison. La relation standard utilise la première. La mesure par date de livraison active explicitement la seconde.

**Comment corrigez-vous les clients manquants ?** La commande est liée à ses lignes et toutes portent le même code client. On rétablit le client depuis ces lignes seulement si elles sont d’accord. Le test compare les 5 000 commandes corrigées au classeur propre.

**Pourquoi faut-il une validation chronologique ?** Dans une série, une observation future doit rester cachée au moment de produire la prévision. Les six derniers mois sont évalués à un pas et le niveau du modèle ne voit le mois réel qu’après sa prédiction.

**WAPE de 19,67 %, est-ce satisfaisant ?** La cible exploratoire de 20 % est atteinte sur la série agrégée avec le jeu livré, et la dernière valeur donne 25,54 %. Le biais de −8,31 % indique une sous-prévision. Il faut compléter l’analyse par référence et sur d’autres périodes avant d’en déduire une performance en production.

**Comment un entrepôt reçoit-il son score ?** On écarte les sites qui manquent d’unités ou dépassent le délai maximal. Les quatre coûts sont ramenés de 0 à 1 sur les sites restants, puis multipliés par les pondérations, dont la somme est 100 %. Le minimum est recommandé.

**Pourquoi une précision de 100 % sur les anomalies ?** Les écarts rares injectés ont une amplitude élevée par rapport au bruit ordinaire du générateur. La métrique décrypte ce scénario. Elle doit être recalculée sur des anomalies faibles et de nouveaux profils de comptage avant un usage réel.

**Les données de détection sont-elles les défauts d’Excel ?** Les écarts d’inventaire décrivent une différence métier entre l’observé et le théorique. Les défauts d’Excel modifient une copie de commandes et démontrent l’ETL. Leur traitement et leur validation utilisent des sources différentes.

**Quelle hypothèse commande la simulation de sécurité ?** Deux unités supplémentaires peuvent résoudre le premier épisode de rupture du mois sur un couple référence-site. Le modèle facture 1,20 MAD par unité et par mois et donne une estimation conditionnelle, sans optimisation des coûts de possession du portefeuille.

**Que prouver par les commits et le Kanban ?** Un commit trace un changement réellement fait, un ticket aide à établir son besoin, et la revue atteste un incrément présenté. Les noms et les dates de l’équipe doivent provenir des éléments existants et être vérifiés par les membres.

**Quelle est la limite du profil navigateur ?** C’est un rôle qui étiquette le journal. Un déploiement demande preuve d’identité, contrôles d’accès réseau et métier, gestion de concurrence et journalisation durable.
