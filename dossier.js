(function (N) {
  'use strict';

  const {
    num, dec, pct, amount, esc, html, cellTable, heading, link, button, icon, listen,
    select, input, field, option, chartPanel, ruledStrip, line, plot, pill, interactiveTable, badge,
  } = N;

  const host = () => N.app.host;
  const q = (s) => document.querySelector(s);

  function slug(text) {
    return String(text || '')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function panel(title, body, heavy = false) {
    const id = slug(title);
    return `<section id="${esc(id)}" class="panel pad doc${heavy ? ' heavy-section' : ''}"><div class="doc-h2-wrap"><h2>${esc(title)}</h2><a class="heading-anchor" href="#${esc(id)}" data-anchor="${esc(id)}" aria-label="Lien vers ${esc(title)}">#</a></div>${body}</section>`;
  }

  function doc(n, desc, body) {
    host().innerHTML = `<div class="print-header"><img src="nexashop-full-print.png" alt="NexaShop"><span>NexaLog AI — ${esc(N.sections[n - 1][1])}</span></div>
      ${heading(N.sections[n - 1][1], desc, '', 'Dossier du projet')}
      <div class="doc-layout">
        <div class="doc-column">${body}</div>
        <aside class="doc-side-toc">
          <div class="doc-side-toc-title">Sur cette page</div>
          <nav class="doc-side-toc-links" aria-label="Sur cette page"></nav>
        </aside>
      </div>`;

    host().querySelectorAll('[data-anchor]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        N.motion.goTo(a.dataset.anchor);
      });
    });

    host().querySelectorAll('.acc-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.acc-item');
        const next = item.dataset.open !== 'true';
        item.dataset.open = String(next);
        btn.setAttribute('aria-expanded', String(next));
      });
    });

    host().querySelectorAll('pre').forEach((pre) => {
      if (pre.parentElement?.classList.contains('code-copy-wrap')) return;
      const wrap = document.createElement('div');
      wrap.className = 'code-copy-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.append(pre);
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn small code-copy-btn';
      copyBtn.textContent = 'Copier';
      copyBtn.onclick = () => {
        navigator.clipboard?.writeText(pre.textContent).catch(() => {});
        copyBtn.textContent = 'Copié';
        setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = 'Copier'; }, 1000);
      };
      wrap.append(copyBtn);
    });
  }

  function accordion(label, body) {
    return `<div class="acc-item" data-open="false"><button type="button" class="acc-trigger" aria-expanded="false"><span>${esc(label)}</span>${icon('chevron', 'sm')}</button><div class="acc-body-wrap"><div class="acc-body"><div>${body}</div></div></div></div>`;
  }

  function arrows(labels) {
    const width = labels.length * 125;
    return `<svg class="steps-svg" viewBox="0 0 ${width} 49" role="img" aria-label="${esc(labels.join(' puis '))}">${labels.map((name, i) => `<rect x="${i * 125 + 2}" y="6" width="99" height="36" rx="6"/><text x="${i * 125 + 51}" y="28" text-anchor="middle">${esc(name)}</text>${i < labels.length - 1 ? `<path d="M${i * 125 + 103} 24h19m-5-4 5 4-5 4"/>` : ''}`).join('')}</svg>`;
  }

  function comparisonTable(m) {
    return cellTable(['Indicateur', 'Hypothèse initiale', 'Mesuré sur le jeu', 'Objectif à 12 mois', 'Pilote'], N.targets.map(([name, hyp, target, key, value, dir, owner]) => {
      const v = m[key];
      const met = v !== null && (dir === 'bas' ? v <= value : v >= value);
      const measured = key === 'delay' ? `${num(v)}\u00a0h` : key === 'cost' ? amount(v) : pct(v);
      return [name, hyp, html(pill(measured, met ? 'green' : 'amber')), target, owner];
    }));
  }

  function home() {
    const s = N.app.state;
    const t = s.tables;
    const stats = ruledStrip([
      { label: 'Catalogue produits', value: `${num(t.Dim_Produit.length)}\u00a0SKU`, note: 'Références high-tech' },
      { label: 'Comptes clients', value: num(t.Dim_Client.length), note: 'Répartis sur 6 villes' },
      { label: 'Entrepôts actifs', value: num(t.Dim_Entrepot.length), note: 'Casablanca, Tanger, Marrakech' },
      { label: 'Commandes tracées', value: num(t.Fact_Commandes.length), note: 'Historique sur 24 mois' },
    ], 'Volumétrie du SI NexaShop');

    doc(1, 'Sujet A — Distributeur e-commerce multi-entrepôts au Maroc.', stats
      + panel('NexaShop', `<img class="doc-intro-logo logo-light" src="nexashop-full-clair.webp" alt="Logo NexaShop"><img class="doc-intro-logo logo-dark" src="nexashop-full-sombre.webp" alt="Logo NexaShop">
        
        <p>NexaLog AI est le système d’information du distributeur fictif NexaShop. Son objectif est de tenir la promesse de livraison avec des stocks fiables à Casablanca, Tanger et Marrakech.</p>
        <p>«\u00a0La logistique intelligente, de la commande à la livraison.\u00a0»</p>
        <p>${num(t.Dim_Produit.length)}\u00a0références, ${num(t.Dim_Client.length)}\u00a0codes clients fictifs, ${num(t.Dim_Fournisseur.length)}\u00a0fournisseurs, ${num(t.Dim_Transporteur.length)}\u00a0transporteurs et ${num(t.Fact_Commandes.length)}\u00a0commandes dans le jeu courant. Les références couvrent smartphones, portables, accessoires, audio, écrans, chargeurs et produits connectés.</p>
        ${arrows(['Casablanca', 'Tanger', 'Marrakech'])}
        <p>Casablanca reçoit les approvisionnements principaux et sert le Centre. Tanger dessert le Nord. Marrakech couvre le Sud.</p>`)
      + panel('Situation et objectifs SMART', `<p>Les écarts d’inventaire, la réservation tardive et le manque de coordination entre entrepôts font dériver délais et coûts. Le comité de pilotage relèvera chaque indicateur mensuellement pendant 12\u00a0mois à compter du lancement d’un pilote. Les cibles de baisse sont contrôlées en fin de mois sur les volumes explicités dans les fiches KPI.</p>${comparisonTable(N.measure(s))}<p class="fine">Les hypothèses initiales sont des ordres de grandeur du cadrage. La colonne mesurée provient intégralement du jeu synthétique.</p>`, true)
      + `<div class="grid two">${panel('Périmètre et exclusions', '<p>Inclut réceptions, inventaires, affectation, commandes, réservation, transport, retours, prévision, qualité, export et BI. Paiement, comptabilité, places de marché, GPS et interfaces réelles avec des transporteurs sont hors périmètre.</p>', true)}${panel('Acteurs, contraintes et gains', '<p>Direction et responsable logistique pilotent le service. ERP gère la demande, WMS les articles et TMS les colis. Approvisionnement décide des volumes. Qualité et administrateur assurent référentiels et sauvegardes.</p><p>Le prototype fonctionne hors connexion avec des données fictives, un budget de licences nul pour le site et un périmètre étudiant. Les gains attendus concernent promesse, disponibilité et coût.</p>', true)}</div>`);
  }

  let agileSprint = 2;
  let agileView = 'kanban';

  function agile() {
    const s = N.app.state;
    const plan = cellTable(['Sprint', 'Objet', 'But planifié', 'PO', 'Scrum Master', 'Développement', 'Durée'], N.sprints.map(([i, n, g, a, b, c]) => [i, n, html(esc(g), true), `Membre ${a}`, `Membre ${b}`, `Membre ${c}`, i === '0' ? 'Cadrage' : '7\u00a0jours']));

    doc(2, 'Scrum adapté — Planification, suivi saisi et modèles de preuve.',
      panel('Organisation et rotation proposées', `<p>Le tableau propose une rotation des responsabilités. Les lettres A, B et C désignent les trois postes à pourvoir à chaque sprint. Les quatre membres se répartissent les rôles et les tests selon le travail effectué.</p>${plan}<p><strong>Ready</strong> — story comprise, estimée, testable et réalisable pendant le sprint. <strong>Done</strong> — story codée, testée, documentée et validée par le Product Owner.</p><p>Planifier avant chaque sprint. Tenir un daily de 10 à 15\u00a0minutes par séance ou un point écrit. Montrer un incrément en revue et suivre au sprint suivant une amélioration décidée en rétrospective.</p>`)
      + `<section id="suivi-de-sprint" class="panel pad doc"><div class="doc-h2-wrap"><h2>Suivi de sprint</h2><a class="heading-anchor" href="#suivi-de-sprint" data-anchor="suivi-de-sprint" aria-label="Lien vers Suivi de sprint">#</a></div><div class="section-head"><p class="fine">Tableau interactif ou liste complète des user stories</p><div class="switch" aria-label="Vue Agile"><button type="button" id="ag-board" class="${agileView === 'kanban' ? 'active' : ''}" aria-pressed="${agileView === 'kanban'}">Kanban</button><button type="button" id="ag-backlog" class="${agileView === 'backlog' ? 'active' : ''}" aria-pressed="${agileView === 'backlog'}">Product Backlog</button></div></div><div id="ag-detail" class="stack"></div></section>`
      + panel('Modèles et preuves', `<p>Un changement de colonne journalise la date réelle de saisie et le statut. La vitesse d’un sprint reste vide jusqu’à la clôture des sept jours renseignés. Attribuez les membres, inscrivez les liens réels du dépôt partagé et joignez les preuves de revue, rétrospective et contributions.</p><div class="actions" style="margin-top:12px">${link('Classeur du backlog', 'Product_Backlog.xlsx', '', 'download')}${link('Modèles de cérémonies', 'Ceremonies.md')}${link('Journal des contributions', 'Contributions.md')}${link('Journal IA', 'Journal_IA.md')}${link('Sprint 0', 'Sprint_0-Plan.md')}${link('Sprint 1', 'Sprint_1-Plan.md')}${link('Sprint 2', 'Sprint_2-Plan.md')}${link('Sprint 3', 'Sprint_3-Plan.md')}</div>`, true));

    const box = q('#ag-detail');

    function mountAgileBody() {
      const live = N.backlog.map((row) => ({ ...row, Statut: N.agileStatus(s, row.ID) }));
      const progress = N.agileProgress(s, agileSprint);
      const velocity = [1, 2, 3].map((i) => [i, N.agileProgress(s, i).velocity]);

      for (const btn of [q('#ag-board'), q('#ag-backlog')]) {
        if (!btn) continue;
        const active = (btn.id === 'ag-board' && agileView === 'kanban') || (btn.id === 'ag-backlog' && agileView === 'backlog');
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
      N.motion.syncSwitchThumb(q('#ag-board')?.closest('.switch'));

      if (agileView === 'backlog') {
        box.innerHTML = `<div class="actions">${button('Exporter le backlog courant', 'ag-download', '', 'download')}</div><div id="ag-table"></div>`;
        interactiveTable(q('#ag-table'), {
          rows: live,
          cols: [
            { key: 'ID', title: 'Story', format: (r) => N.rowButton(r.ID) },
            { key: 'Epic', title: 'Epic' },
            { key: 'Story', title: 'User story', wrap: true },
            { key: 'MoSCoW', title: 'Priorité' },
            { key: 'Points', title: 'Points', isNum: true },
            { key: 'Sprint', title: 'Sprint', isNum: true },
            { key: 'Statut', title: 'État', role: 'status', format: (r) => badge(r.Statut) },
          ],
          filters: [{ key: 'Sprint', label: 'Tous les sprints', values: [0, 1, 2, 3] }],
          action: (id, trigger) => storyDetails(id, trigger),
          compactToggle: true,
        });
        listen('#ag-download', 'click', () => N.download('NexaLog_AI_Backlog.csv', '\uFEFF' + N.csv(live, Object.keys(live[0])), 'text/csv;charset=utf-8'));
      } else {
        const stories = live.filter((r) => r.Sprint === agileSprint);
        box.innerHTML = `<form class="tool-strip" id="ag-form">${field('Sprint', select('sprint', N.sprints.map(([i, name]) => option(i, `${i} — ${name}`, Number(i) === agileSprint)).join('')))}${field('Date réelle de démarrage', input('start', 'date', s.agile.debut[agileSprint] || ''))}<button type="submit" class="btn small">Enregistrer la date</button></form>
          <p class="fine">${num(progress.total)}\u00a0points planifiés — Déplacez une carte ou choisissez son statut.</p>
          <div class="kanban">${N.agileStates.map((v) => `<section class="lane" data-lane="${esc(v)}"><h3>${esc(v)} (${stories.filter((r) => r.Statut === v).length})</h3>${stories.filter((r) => r.Statut === v).map((r) => `<article class="kan-card" draggable="true" data-card="${r.ID}">${N.rowButton(r.ID)} <span class="fine num">${r.Points}\u00a0pts</span><p>${esc(r.Story)}</p>${select('status', N.agileStates.map((z) => option(z, z, z === r.Statut)).join(''), `aria-label="Statut de ${r.ID}"`)}</article>`).join('')}</section>`).join('')}</div>
          <div class="grid two">${progress.dates.length ? chartPanel('burndown', 'Burndown du sprint', 'Points restants par date saisie', '', 'compact') : '<p class="notice">Renseignez la date réelle de démarrage pour afficher le burndown.</p>'}<section class="panel">${N.cardHead('Vitesse', 'Points terminés à la clôture')}${cellTable(['Sprint', 'Points validés au Kanban'], velocity.map(([i, v]) => [i, num(v)]), [0, 1])}</section></div>`;

        if (progress.dates.length) {
          plot('burndown', progress.dates, [
            line('Restant', progress.remaining, 'cobalt'),
            line('Idéal', progress.ideal, 'ink2', { borderDash: [5, 4] }),
          ], { zero: true });
        }

        const move = (id, v) => {
          if (!N.backlog.some((r) => r.ID === id && r.Sprint === agileSprint)) return;
          const prevStatus = N.agileStatus(s, id);
          if (prevStatus === v) return;
          const prevLen = s.agile.journal.length;
          N.commit(() => N.agileMove(s, id, v), `Story ${id} déplacée vers «\u00a0${v}\u00a0».`, {
            undo: () => N.commit(() => { s.agile.journal.length = prevLen; }, `Statut de ${id} rétabli.`),
          });
        };

        box.querySelectorAll('[data-card]').forEach((a) => {
          a.ondragstart = (e) => e.dataTransfer.setData('text/plain', a.dataset.card);
          a.querySelector('select').onchange = (e) => move(a.dataset.card, e.target.value);
          a.querySelector('button').onclick = (e) => storyDetails(a.dataset.card, e.currentTarget);
        });
        box.querySelectorAll('[data-lane]').forEach((a) => {
          a.ondragover = (e) => { e.preventDefault(); a.classList.add('over'); };
          a.ondragleave = () => a.classList.remove('over');
          a.ondrop = (e) => { e.preventDefault(); a.classList.remove('over'); move(e.dataTransfer.getData('text/plain'), a.dataset.lane); };
        });

        listen('#ag-form select', 'change', (e) => { agileSprint = Number(e.target.value); mountAgileBody(); });
        listen('#ag-form', 'submit', (e) => {
          e.preventDefault();
          const date = e.target.start.value;
          if (date && Date.parse(date) > Date.now()) throw new Error('Indiquez une date de démarrage réelle, au plus tard aujourd’hui.');
          N.commit(() => { if (date) s.agile.debut[agileSprint] = date; else delete s.agile.debut[agileSprint]; }, 'Date de démarrage enregistrée.');
        });
      }
      N.motion.observeTables(box);
    }

    mountAgileBody();
    listen('#ag-board', 'click', () => { if (agileView !== 'kanban') { agileView = 'kanban'; mountAgileBody(); } });
    listen('#ag-backlog', 'click', () => { if (agileView !== 'backlog') { agileView = 'backlog'; mountAgileBody(); } });
    N.app.screenRefresh = mountAgileBody;
  }

  function storyDetails(id, triggerEl) {
    const r = N.backlog.find((b) => b.ID === id);
    N.drawer(`${id} — ${r.Epic}`, `<div class="stack doc">
      <p>${esc(r.Story)}</p>
      <p><strong>Given</strong> ${esc(r.Given)}<br><strong>When</strong> ${esc(r.When)}<br><strong>Then</strong> ${esc(r.Then)}</p>
      <p>${esc(r.MoSCoW)} — ${r.Points}\u00a0points — Sprint\u00a0${r.Sprint} — ${esc(r.Responsable)}</p>
      <p>${esc(r.Processus)} — ${esc(r.Regle)} — ${esc(r.Test)}</p>
      <div><a class="btn ghost" href="#${r.Ecran}">Ouvrir l’écran associé</a></div>
    </div>`, triggerEl);
  }

  function functional() {
    const p = N.processes.map(([id, name, actors, entry, route, out, rules, kpi, except, goal]) =>
      accordion(`${id} — ${name}`, `<p>${esc(goal)}</p><p><strong>Acteurs\u00a0:</strong> ${esc(actors)}<br><strong>Entrées\u00a0:</strong> ${esc(entry)}<br><strong>Sorties\u00a0:</strong> ${esc(out)}<br><strong>Règles\u00a0:</strong> ${esc(rules)}<br><strong>KPI\u00a0:</strong> ${esc(kpi)}<br><strong>Exceptions\u00a0:</strong> ${esc(except)}</p>${arrows(route.split(' > '))}`)
    ).join('');

    doc(3, 'Processus, règles testables et traçabilité des besoins.',
      panel('Cas d’utilisation', arrows(['Client fictif', 'Saisir la demande', 'Réserver / Préparer', 'Livrer', 'Piloter']) + cellTable(['Acteur', 'Cas d’utilisation', 'Collaborateur'], [['Gestionnaire des commandes', 'Créer, modifier, confirmer, annuler', 'Client fictif'], ['Magasinier', 'Réceptionner, inventorier, préparer', 'Responsable des stocks'], ['Responsable transport', 'Expédier, enregistrer la livraison', 'Transporteur fictif'], ['Responsable approvisionnement', 'Évaluer le besoin futur', 'Responsable logistique'], ['Responsable qualité des données', 'Contrôler, nettoyer, valider les anomalies', 'Administrateur SI'], ['Direction générale', 'Piloter les objectifs et scénarios', 'Responsable logistique']]))
      + panel('Processus métier', p)
      + panel('Règles de gestion', cellTable(['ID', 'Règle', 'Test'], N.rules.map(([i, r, t]) => [i, html(esc(r), true), t])), true)
      + panel('Exigences non fonctionnelles', '<ul><li>Performance — démarrage visé sous cinq secondes pour le jeu par défaut sur poste de démonstration.</li><li>Disponibilité — navigation et export sans Internet, depuis le fichier local.</li><li>Ergonomie — recherche, filtres, actions clavier, mobile et thème sombre.</li><li>Sécurité — validation des saisies, rendu échappé, données synthétiques et choix d’un rôle déclaratif.</li><li>Traçabilité et intégrité — journal, identifiants déterministes, conservation des soldes et des clés.</li><li>Sauvegarde — export JSON versionné et contrôle d’intégrité avant restauration.</li><li>Maintenabilité — moteur sans DOM, contrat des tables partagé et scripts de tests.</li></ul>', true)
      + panel('Traçabilité des user stories', `<div id="traceability"></div>`, true));

    interactiveTable(q('#traceability'), {
      rows: N.backlog,
      cols: [
        { key: 'ID', title: 'Story', format: (r) => N.rowButton(r.ID) },
        { key: 'Processus', title: 'Processus' },
        { key: 'Regle', title: 'Règle' },
        { key: 'Ecran', title: 'Écran', format: (r) => `<a href="#${r.Ecran}">${esc(r.Ecran)}</a>` },
        { key: 'Test', title: 'Test' },
      ],
      action: (id, trigger) => storyDetails(id, trigger),
      compactToggle: true,
    });
  }

  function aiDoc() {
    const s = N.app.state;
    const f = N.forecast(N.series(s, '', '').values);
    const o = N.comparison(s);
    const a = N.anomalies(s.tables.Fact_Inventaires);

    doc(4, 'Trois familles d’algorithmes et validation humaine.',
      panel('Prévision de la demande (US23 et US24)', `<p>Les quantités demandées par mois, article et site alimentent un lissage exponentiel simple.</p><pre>F(t+1) = α × D(t) + (1 − α) × F(t)</pre><p>Pour au moins 24\u00a0mois de données, un indice saisonnier borné par mois est utilisé au réajustement final. Le test à un pas actualise le niveau une fois chaque observation mensuelle connue.</p><p>Le gel chronologique utilise les ${f.eval?.split || 0}\u00a0premiers mois et valide sur les ${f.eval?.test || 0}\u00a0suivants. WAPE global du centre IA\u00a0: ${pct(f.eval?.wape)}, MAE\u00a0: ${dec(f.eval?.mae)}\u00a0unités, biais\u00a0: ${pct(f.eval?.biais)}. La cible initiale est < 20\u00a0%. Les bornes indicatives s’appuient sur l’écart-type des résidus et leur couverture réelle reste à calibrer. Le planificateur arbitre le réapprovisionnement.</p><p>Limites — demande intermittente sur petites références, saisonnalité courte et promotions hors modèle. Surveiller le WAPE par segment, le biais et la dérive après campagne.</p>`)
      + panel('Affectation multicritère (US10 à US12)', `<p>Stock et délai promis filtrent les sites. Délai 35\u00a0%, coût 30\u00a0%, distance 20\u00a0% et charge 15\u00a0% sont ramenés entre 0 et 1 par min–max sur les seuls sites admissibles. Une variable constante contribue zéro. Le score minimal est proposé au gestionnaire ERP, qui peut le refuser ou sélectionner un autre site admissible.</p><p>Dans le rejeu isolé sur ${o.total}\u00a0commandes, ${o.eligible}\u00a0sont admissibles pour les deux méthodes. Écarts de ${amount(o.cout)} et ${dec(o.delai)}\u00a0h par rapport au plus proche. Critères proposés — aucune violation des contraintes du modèle et coût moyen au plus égal à la référence. Les durées et distances sont simulées. Contrôler les biais par ville et la saturation par site lors d’un pilote.</p>`, true)
      + panel('Anomalies d’inventaire (US25 et US26)', `<p>Les écarts compté moins théorique de ${num(s.tables.Fact_Inventaires.length)}\u00a0inventaires donnent des Z-scores par entrepôt avec écart-type échantillonnal. Il faut cinq observations et un écart-type positif. La validation utilise l’étiquette synthétique des écarts injectés. Seuil initial |Z| > 3. Au-delà de seuil + 2, le signal est critique.</p><p>Précision ${pct(a.precision)}, rappel ${pct(a.rappel)}, F1 ${pct(a.f1)}, fausses alertes ${pct(a.fpr)}. Seuils exploratoires — rappel ≥ 80\u00a0% et fausses alertes ≤ 5\u00a0%. La référence est ajustée sur le même ensemble. Rejouer avec une fenêtre gelée et de nouveaux types d’écarts avant toute utilisation réelle. Le responsable confirme ou rejette avec commentaire.</p>`, true)
      + panel('Applicabilité et maîtrise', `<p>Les codes et historiques synthétiques ne correspondent à aucune personne physique. Pour un pilote utilisant des adresses ou identifiants réels, vérifier la loi marocaine 09‑08 et les formalités CNDP. Examiner le RGPD si un établissement de l’Union traite les données, ou en cas d’offre de biens ou services à des personnes dans l’Union ou de suivi de leur comportement, selon les conditions de l’article\u00a03.</p><p>Le prototype marocain de simulation n’est ni mis sur le marché ni utilisé dans l’Union. Une extension européenne demanderait un examen des critères de l’article\u00a02 du règlement IA et de la définition de l’article\u00a03, puis de la finalité au regard de l’article\u00a06 et de l’annexe\u00a0III. L’aide interne à l’affectation et au comptage ne relève d’aucun cas haut risque identifié dans ce périmètre. Un usage pour noter les travailleurs modifierait cette analyse.</p><p>Pour un SI réel, limiter les données par rôle, documenter les paramètres et les décisions, surveiller la dérive et prévoir une procédure de retour à une règle métier. Les méthodes statistiques implémentées ne génèrent aucun texte et n’utilisent aucun modèle de langage.</p><div class="actions">${link('Loi 09‑08 (CNDP)', 'https://www.cndp.ma/textes-et-lois/')}${link('RGPD (EUR-Lex)', 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX%3A32016R0679')}${link('Règlement IA (EUR-Lex)', 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj')}${link('Essayer le centre IA', '#intelligence', 'primary', 'spark')}</div>`, true));
  }

  function technical() {
    const s = N.app.state;
    doc(5, 'Architecture logicielle, sécurité, stockage et exploitation.',
      panel('Démonstrateur local', `<p>HTML5, CSS3 et scripts JavaScript classiques, Chart.js et SheetJS distribués dans le dossier. Les scripts utilisent un espace de noms commun et chargent les dépendances avec des chemins relatifs. Le moteur métier, le générateur et les algorithmes s’exécutent aussi sous Node pour reproduire les livrables.</p>${arrows(['Navigateur', 'Règles métier', 'IndexedDB', 'Excel / JSON'])}<p>IndexedDB conserve une transaction par écriture applicative. JSON version\u00a01 contient tables, graine, période, horloge simulée, journaux, séquence et décisions. Les configurations légères utilisent LocalStorage, avec repli en mémoire. Export JSON recommandé avant de déplacer le dossier, car le stockage d’un fichier local dépend du navigateur et de l’emplacement.</p><p>La sélection du profil étiquette les écritures. L’isolation d’un navigateur et la saisie d’un rôle ne fournissent pas l’authentification d’un SI d’entreprise. Les imports JSON sont contrôlés sur la structure, les références et la conservation. Évitez les écritures simultanées depuis plusieurs onglets.</p>`)
      + panel('Architecture de production cible', '<p>Passerelle HTTPS, identité centralisée avec RBAC, API transactionnelles, base relationnelle avec contraintes, middleware d’événements et entrepôt analytique. Utiliser contrôle de concurrence des réservations, clés d’idempotence, traces corrélées et reprise de messages. Séparer les environnements. Superviser erreurs, retards de traitement, dépassements de SLA et qualité par référentiel.</p><p>Sauvegardes chiffrées quotidiennes, restauration testée, alertes d’exploitation et dimensionnement par mesure de charge. Partitionner l’historique par date, exporter en lots et séparer les requêtes analytiques des écritures opérationnelles. Les objectifs RPO 24\u00a0h et RTO 4\u00a0h sont des hypothèses de dimensionnement.</p>', true)
      + panel('Dernières écritures locales', cellTable(['Heure réelle UTC', 'Horloge simulée', 'Action', 'Référence', 'Rôle'], [...s.audit].reverse().slice(0, 15).map((r) => [N.humanDate(r.horodatage, true), N.humanDate(r.simulation, true), r.action, r.reference, r.role])), true));
  }

  function architecture() {
    const systems = [
      { id: 'ecom', label: 'E-commerce', role: 'Prise de commande client et promesse affichée' },
      { id: 'erp', label: 'ERP', role: 'Commandes, facturation, référentiels articles et clients' },
      { id: 'wms', label: 'WMS', role: 'Stocks physiques, réservations, réceptions et inventaires' },
      { id: 'tms', label: 'TMS', role: 'Affectation transporteur, suivi colis et ponctualité' },
      { id: 'gs1', label: 'Lecteurs GS1', role: 'Scan de code produit et suivi colis à la lecture' },
      { id: 'dwh', label: 'Entrepôt BI', role: 'Schéma en étoile à 15 tables pour analytique' },
      { id: 'ia', label: 'Moteur IA', role: 'Prévision, arbitrage multicritère et Z-score' },
      { id: 'pbi', label: 'Power BI', role: 'Tableaux de bord Direction, Analyse et Intelligence' },
    ];
    let archMode = 'star';

    doc(6, 'Intégration ERP, WMS, TMS, traçabilité et BI.',
      panel('Topologie d’intégration avec middleware', `<div class="dash-filters-bar" style="margin-bottom:12px">
        <p class="fine">Huit systèmes reliés autour du concentrateur middleware NexaLog (8 liens contre 28 en point-à-point).</p>
        <div class="switch" aria-label="Mode topologique"><button type="button" id="arch-star" class="active" aria-pressed="true">Middleware (8 liens)</button><button type="button" id="arch-mesh" aria-pressed="false">Point-à-point (28 liens)</button></div>
      </div>
      <div id="arch-diagram-host" class="form-layout"></div>
      <p class="fine" id="arch-hover-info" style="margin-top:8px">Sélectionnez ou survolez un système pour inspecter son rôle.</p>`)
      + panel('Contrats d’intégration cible', cellTable(['Source', 'Destination', 'Données', 'Mode', 'Fréquence', 'Contrôle'], N.flows.map((r) => r.map((v, i) => i === 2 || i === 5 ? html(esc(v), true) : v))), true)
      + panel('Traçabilité et chaîne d’événements', `<p>Les codes-barres GS1 sont la technologie cible pour les produits et les colis. En production, utiliser un identifiant attribué, un contrôle de lecture et un lien entre le code, le produit et la transaction. Le scanner simulé reconnaît uniquement les codes fictifs du catalogue et les numéros de suivi internes.</p>${arrows(['Identifier', 'Lire', 'Événement', 'WMS', 'Stock', 'Alerte', 'BI'])}<p>Le journal associe chaque lecture à un horodatage et un rôle. Déduplication, file d’attente locale et surveillance des événements retardés font partie de la cible d’intégration.</p><div>${link('Tester un code', '#stocks', 'primary', 'scan')}</div>`, true));

    function drawArchSvg() {
      const cx = 310;
      const cy = 148;
      const rx = 210;
      const ry = 104;
      const pts = systems.map((sys, idx) => {
        const ang = (idx / systems.length) * Math.PI * 2 - Math.PI / 2;
        return { ...sys, x: Math.round(cx + Math.cos(ang) * rx), y: Math.round(cy + Math.sin(ang) * ry) };
      });
      const lines = [];
      if (archMode === 'star') {
        for (const p of pts) lines.push(`<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="var(--cobalt)" stroke-width="1.5" stroke-opacity="0.72"/>`);
      } else {
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            lines.push(`<line x1="${pts[i].x}" y1="${pts[i].y}" x2="${pts[j].x}" y2="${pts[j].y}" stroke="var(--amber-ui)" stroke-width="1.15" stroke-opacity="0.45"/>`);
          }
        }
      }
      q('#arch-diagram-host').innerHTML = `<svg class="steps-svg" viewBox="0 0 620 296" role="img" aria-label="Schéma d’intégration ${archMode === 'star' ? 'en étoile avec 8 liens' : 'point à point avec 28 liens'}">
        ${lines.join('')}
        ${archMode === 'star' ? `<rect x="${cx - 64}" y="${cy - 20}" width="128" height="40" rx="6" style="fill:var(--marine);stroke:var(--cobalt)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" style="fill:#EAF1FB">Middleware</text>` : ''}
        ${pts.map((p) => `<g data-arch-node="${p.id}" tabindex="0" role="button" aria-label="${esc(p.label)} : ${esc(p.role)}" style="cursor:pointer"><rect x="${p.x - 54}" y="${p.y - 16}" width="108" height="32" rx="6"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle">${esc(p.label)}</text></g>`).join('')}
      </svg>`;

      q('#arch-diagram-host').querySelectorAll('[data-arch-node]').forEach((node) => {
        const sys = systems.find((x) => x.id === node.dataset.archNode);
        const showRole = () => {
          const info = q('#arch-hover-info');
          if (info) info.textContent = `${sys.label} — ${sys.role}`;
        };
        node.addEventListener('pointerenter', showRole);
        node.addEventListener('focus', showRole);
        node.addEventListener('click', showRole);
      });
    }

    drawArchSvg();
    listen('#arch-star', 'click', () => {
      archMode = 'star';
      q('#arch-star')?.classList.add('active');
      q('#arch-mesh')?.classList.remove('active');
      q('#arch-star')?.setAttribute('aria-pressed', 'true');
      q('#arch-mesh')?.setAttribute('aria-pressed', 'false');
      N.motion.syncSwitchThumb(q('#arch-star')?.closest('.switch'));
      drawArchSvg();
    });
    listen('#arch-mesh', 'click', () => {
      archMode = 'mesh';
      q('#arch-mesh')?.classList.add('active');
      q('#arch-star')?.classList.remove('active');
      q('#arch-mesh')?.setAttribute('aria-pressed', 'true');
      q('#arch-star')?.setAttribute('aria-pressed', 'false');
      N.motion.syncSwitchThumb(q('#arch-mesh')?.closest('.switch'));
      drawArchSvg();
    });
  }

  function dataDoc() {
    const s = N.app.state;
    const relationships = Object.keys(N.schema).flatMap((name) =>
      N.fields(name).filter((f) => f.target).map((f) => [f.target, name, f.field, f.target === 'Fact_Commandes' || name.startsWith('Dim') ? 'MLD opérationnel' : f.field === 'DateLivraisonID' ? 'Étoile, inactive' : 'Étoile, active'])
    );

    doc(7, 'Grains, clés, qualité du modèle et dictionnaire.',
      panel('Modèles conceptuel et logique', `<p>Un CLIENT passe plusieurs COMMANDES. Une COMMANDE comprend plusieurs LIGNES et au plus une LIVRAISON. Une ligne concerne un PRODUIT et un ENTREPÔT. Un site tient un STOCK par produit et conserve ses MOUVEMENTS, RÉCEPTIONS et INVENTAIRES. Un fournisseur référence plusieurs produits.</p>${arrows(['Client', 'Commande', 'Ligne', 'Produit'])}${arrows(['Fournisseur', 'Réception', 'Entrepôt', 'Stock', 'Inventaire'])}<p>Les relations opérationnelles entre faits évitent les enregistrements orphelins. Dans l’étoile, les dimensions filtrent directement les faits sur une seule direction. La livraison utilise la date de commande en lien actif et une date effective en lien inactif. Dans la BI, les associations entre deux faits et entre dimensions restent dans le MLD opérationnel.</p><div>${link('Schéma du modèle en étoile', 'Modele_Etoile.svg', '', 'network')}</div>`)
      + panel('Relations et cardinalité 1 vers n', cellTable(['Table parente', 'Table enfant', 'Clé étrangère', 'Usage'], relationships), true)
      + panel('Dictionnaire des champs', `<div id="dictionary"></div>`, true)
      + panel('Qualité et référentiels', `<p>Les propriétaires et exemples figurent dans le dictionnaire. Mesures disponibles — champs requis remplis, conformité aux types et clés étrangères, unicité des clés, exactitude par rapprochement avec la référence synthétique, dernière commande rapportée à la clôture.</p><p>Les anomalies métier et les défauts d’ETL sont évalués dans deux circuits. Dans le TP, on enlève les doublons strictement identiques et on renseigne le client depuis les lignes du même ID. Les conflits de clés restent signalés.</p><div>${link('Vérifier la qualité du jeu courant', '#exports', 'primary', 'check')}</div>`, true));

    interactiveTable(q('#dictionary'), {
      rows: N.dictionary(s.tables),
      cols: ['Table', 'Champ', 'Type', 'Description', 'Regle', 'Exemple', 'Proprietaire'].map((k) => ({ key: k, title: k, wrap: ['Description', 'Regle'].includes(k) })),
      limit: 10,
      compactToggle: true,
    });
  }

  function demo() {
    const descs = [
      'Analysez la période, les sites et les indicateurs calculés.',
      'Créez un panier, affectez le site et confirmez la réservation.',
      'Recevez, réservez, ajustez ou transférez des unités.',
      'Expédiez, enregistrez une livraison et suivez la ponctualité.',
      'Contrôlez les produits et réintégrez les unités revendables.',
      'Testez la demande, l’affectation et les anomalies.',
      'Générez, vérifiez, sauvegardez et exportez le jeu.',
    ];
    doc(8, 'Modules fonctionnels et chaîne de démonstration.',
      `<div class="grid three">${N.modules.map(([id, label], i) => `<article class="panel pad"><h3>${esc(label)}</h3><p class="sub" style="margin-top:6px">${esc(descs[i])}</p><div class="actions" style="margin-top:12px">${link('Ouvrir', `#${id}`, 'ghost')}</div></article>`).join('')}</div>`
      + panel('Scénario de soutenance', `<p>Créez une commande, comparez les sites puis confirmez. Retrouvez la réservation dans WMS. Préparez, expédiez et livrez depuis le suivi. Affichez le centre IA, exportez le fichier Excel, puis ouvrez le rapport BI.</p><div class="actions" style="margin-top:12px">${link('Scénario détaillé', 'Scenario_Demonstration.md')}${link('PowerPoint de soutenance', 'Presentation_NexaLog_AI.pptx', '', 'download')}</div>`));
  }

  let extra = 2;

  function kpis() {
    const s = N.app.state;
    const test = N.safety(s, extra);
    const m = N.measure(s);
    const forecastRows = s.tables.Fact_Prevision;
    const future = [...new Set(forecastRows.map((r) => r.DateID))];

    const defs = N.kpis.map(([id, name, type, formula, dax, source, target, alert, owner, unit, lever]) =>
      accordion(`${id} — ${name} (${type})`, `<p><strong>Objectif et levier\u00a0:</strong> ${esc(lever)}</p><p><strong>Formule\u00a0:</strong> ${esc(formula)}<br><strong>Mesure DAX\u00a0:</strong> ${esc(dax)}<br><strong>Sources\u00a0:</strong> ${esc(source)}<br><strong>Fréquence\u00a0:</strong> mensuelle et à chaque actualisation<br><strong>Cible\u00a0:</strong> ${esc(target)}<br><strong>Alerte\u00a0:</strong> ${esc(alert)}<br><strong>Responsable\u00a0:</strong> ${esc(owner)}<br><strong>Unité\u00a0:</strong> ${esc(unit)}</p><p>Interpréter la valeur pour une période et un site donnés. En l’absence de dénominateur, la mesure est vide.</p>`)
    ).join('');

    doc(9, 'Mesures partagées, modèle en étoile et scénario de pilotage.',
      panel('Arbre des KPI', `<p>La performance globale du réseau s’explique par quatre branches. Le score à 100 combine ponctualité, disponibilité, exactitude et coût. Le coût est normalisé entre 35\u00a0MAD (score 1) et 60\u00a0MAD (score 0), bornes de cadrage.</p>${cellTable(['Branche', 'Indicateurs', 'Leviers'], [['Satisfaction client', 'OTD, OTIF', 'Promesse, disponibilité, traitement des exceptions'], ['Performance des stocks', 'Rupture, Exactitude, Anomalies, Prévision', 'Sécurité et comptages tournants'], ['Performance du transport', 'Coût moyen, Délai', 'Comparaison et allocation transporteurs'], ['Performance des entrepôts', 'Productivité, Score composite', 'Organisation de la préparation et arbitrage des sites']])}<p>Score actuel\u00a0: <strong>${dec(m.composite)} / 100</strong>.</p>`)
      + panel('Fiches des indicateurs', defs, true)
      + `<div class="grid two">
        <section id="scenario-stock-de-securite" class="panel pad doc"><div class="doc-h2-wrap"><h2>Scénario stock de sécurité</h2><a class="heading-anchor" href="#scenario-stock-de-securite" data-anchor="scenario-stock-de-securite" aria-label="Lien vers Scénario stock de sécurité">#</a></div>
          <form id="safety-form" class="form-layout">${field('Unités additionnelles par produit et site', input('extra', 'number', extra, 'min="0" max="20" required'))}<div><button type="submit" class="btn primary">Simuler</button></div></form>
          <p class="sub" id="safety-readout" style="margin-top:10px">Rupture de ${pct(test.base)} à <strong>${pct(test.rate)}</strong>, ${num(test.prevented)}\u00a0lignes évitables, couverture globale ${dec(test.coverage)}\u00a0j. Coût additionnel estimé\u00a0: ${amount(test.cost)}/mois.</p>
          <p class="fine">Le scénario teste le premier épisode de rupture par référence, site et mois. L’unité additionnelle est valorisée à 1,20\u00a0MAD par mois. Couverture agrégée indicative, sensible à la concentration du stock.</p>
        </section>
        ${panel('Prévision BI à trois mois', cellTable(['Mois', 'Unités', 'Bornes indicatives'], future.map((d) => {
          const bucket = forecastRows.filter((f) => f.DateID === d);
          return [N.fromKey(d).slice(0, 7), num(N.sum(bucket.map((f) => f.DemandePrevue))), bucket.every((f) => f.BorneBasse !== null) ? `${num(N.sum(bucket.map((f) => f.BorneBasse)))} – ${num(N.sum(bucket.map((f) => f.BorneHaute)))}` : '—'];
        }), [1, 2]) + `<p class="fine" style="margin-top:8px">Somme des estimations par SKU et site. Addition des bornes à titre descriptif. Le centre IA calcule aussi une série agrégée optionnelle.</p>`, true)}
      </div>`
      + panel('Rapport Power BI et ETL', `<p>Vue Direction suit cibles et tendances. Analyse opérationnelle explore les performances par site, période, produit ou transporteur. Intelligence regroupe prévision, seuil Z et scénario de sécurité.</p><p>Les sources Excel sont typées en Power Query. Les doublons exacts sont supprimés, le texte est normalisé et les clients manquants sont rétablis depuis les lignes de commande. Les clés, les agrégats et la qualité après correction sont contrôlés.</p><div class="actions" style="margin-top:12px">${link('Télécharger le projet Power BI', 'NexaLog_AI_PowerBI.zip', 'primary', 'chart')}${link('Guide Power BI', 'Guide_PowerBI.md')}${link('Mesures DAX', 'mesures_DAX.txt')}${link('Modèle en étoile', 'Modele_Etoile.svg')}${link('Classeur Excel', 'NexaLog_AI_Donnees.xlsx', '', 'download')}</div><div id="pbi-evidence" style="margin-top:12px"></div>`, true));

    q('#pbi-evidence').innerHTML = `<p>Rapport actualisé dans Power BI Desktop. Les captures présentent les valeurs du jeu livré.</p><div class="actions" style="margin-top:9px">${link('Rapport natif actualisé', 'NexaLog_AI_PowerBI.pbix', 'primary', 'download')}</div><div class="grid three" style="margin-top:12px">${[['direction', 'Vue Direction'], ['analyse', 'Analyse opérationnelle'], ['intelligence', 'Intelligence']].map(([file, label]) => `<figure style="margin:0"><a href="${file}.jpg" title="Agrandir ${esc(label)}"><img class="report-capture" src="${file}.jpg" alt="Capture Power BI Desktop — ${esc(label)}" loading="lazy"></a><figcaption class="fine">${esc(label)}</figcaption></figure>`).join('')}</div>`;

    listen('#safety-form', 'submit', (e) => {
      e.preventDefault();
      extra = Number(e.target.extra.value);
      const next = N.safety(s, extra);
      q('#safety-readout').innerHTML = `Rupture de ${pct(next.base)} à <strong>${pct(next.rate)}</strong>, ${num(next.prevented)}\u00a0lignes évitables, couverture globale ${dec(next.coverage)}\u00a0j. Coût additionnel estimé\u00a0: ${amount(next.cost)}/mois.`;
    });
  }

  function recommendations(s) {
    const allocation = N.comparison(s);
    const security = N.safety(s, 2);
    const carriers = s.tables.Dim_Transporteur.map((c) => {
      const rows = s.tables.Fact_Livraisons.filter((l) => l.Statut === 'Livrée' && l.TransporteurID === c.TransporteurID);
      return { name: c.Transporteur, count: rows.length, otd: N.ratio(rows.filter((l) => l.ATemps === 1).length, rows.length), cost: N.mean(rows.map((l) => l.CoutMAD)) };
    }).filter((x) => x.count).sort((a, b) => b.otd - a.otd);
    const best = carriers[0];
    const lo = carriers.at(-1);
    const volume = lo ? Math.floor(lo.count * 0.2) : 0;
    const shift = best && lo ? { best, lo, volume, ots: volume * (best.otd - lo.otd), delta: volume * (best.cost - lo.cost) } : null;
    return { allocation, security, shift };
  }

  function bilan() {
    const s = N.app.state;
    const { allocation: a, security: b, shift: c } = recommendations(s);

    doc(10, 'Résultats, leviers quantifiés, risques et limites.',
      panel('Mesures et objectifs', comparisonTable(N.measure(s)))
      + panel('Recommandations chiffrées', `<ol><li><strong>Affectation</strong> — La méthode pondérée change ${num(a.changes)} des ${num(a.eligible)}\u00a0affectations admissibles. Le rejeu donne ${amount(a.cout)} et ${dec(a.delai)}\u00a0h par commande, sans consommation séquentielle. Le responsable logistique teste sur deux semaines en contrôlant charge et promesse. Vérifier OTD et coût face à la règle de proximité, au même périmètre.</li><li><strong>Stock de sécurité</strong> — Tester +2\u00a0unités par couple produit/site. Le modèle estime ${num(b.prevented)}\u00a0lignes évitables et un passage de ${pct(b.base)} à ${pct(b.rate)} pour ${amount(b.cost)}/mois. L’approvisionnement valide sur un mois avec un groupe témoin par catégorie. Surveiller surstock, manquants reportés et coût d’immobilisation.</li><li><strong>Transporteurs</strong> — ${c ? `La ponctualité observée va de ${pct(c.lo.otd)} chez ${esc(c.lo.name)} à ${pct(c.best.otd)} chez ${esc(c.best.name)}. Réallouer ${c.volume}\u00a0livraisons de la base étudiée, à mix constant, donnerait ${dec(c.ots)}\u00a0livraisons ponctuelles supplémentaires et un écart de coût total de ${amount(c.delta)}.` : 'Le volume courant est insuffisant pour chiffrer un transfert.'} Le responsable transport pilote pendant quatre semaines sur des liaisons comparables et contrôle la capacité, le coût et l’OTD.</li></ol><p class="fine">Le rejeu et les scénarios sont des estimations sur données fictives. Le gain opérationnel devra être établi à l’issue d’un pilote.</p>`, true)
      + panel('Limites, risques et évolutions', `<p>Le réseau, les commandes et la référence d’évaluation sont fictifs. Le navigateur simule les rôles et un registre mono-utilisateur. La distribution régionale, la disponibilité et la saisonnalité sont simplifiées. Les métriques de détection dépendent de la manière dont les anomalies ont été injectées.</p><p>En entreprise, tester une base transactionnelle, les restaurations, les habilitations et la validation chronologique. Comparer les performances par site, catégorie et période, mesurer la capacité réelle et conserver l’arbitrage humain pour chaque décision engageante.</p><div class="actions" style="margin-top:12px">${link('Audit de conformité', 'AUDIT_CONFORMITE.md')}${link('Rapport des tests', 'rapport_tests.md')}${link('Questions de soutenance', 'Questions_Soutenance.md')}</div>`, true));
  }

  Object.assign(N, { recommendations, dossierViews: { besoin: home, agile, fonctionnel: functional, 'ia-projet': aiDoc, technique: technical, architecture, donnees: dataDoc, demo, kpi: kpis, bilan } });
})(globalThis.Nexa ||= {});
