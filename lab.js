(function (N) {
  'use strict';

  const {
    esc, num, dec, pct, amount, fields, button, field, option, select, input,
    heading, cardHead, chartPanel, ruledStrip, pill, badge, listen,
    warehouseOptions, productOptions, cellTable, html, interactiveTable, rowButton, plot, line, monthLabel,
  } = N;

  const q = (s) => document.querySelector(s);
  const tabs = [['forecast', 'Prévision de la demande'], ['optimizer', 'Affectation d’entrepôt'], ['anomaly', 'Anomalies de stock']];
  const config = { tab: 'forecast', p: '', w: '', alpha: 0.35, threshold: 3, anomalySite: '', compare: null, city: 'Casablanca', qty: 1, promise: 72, weights: [...N.standard] };

  function debounce(fn, wait = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function intelligence() {
    const s = N.app.state;
    const statusMap = {
      forecast: 'Lissage exponentiel et enveloppe de confiance à 95\u00a0%',
      optimizer: 'Arbitrage multicritère sur 4 facteurs et 3 sites admissibles',
      anomaly: 'Surveillance statistique des écarts d’inventaire par Z-score',
    };

    const computeInsight = () => {
      const f = N.forecast(N.series(s, config.p, config.w).values, config.alpha);
      const crit = N.anomalies(s.tables.Fact_Inventaires, config.threshold).points
        .filter((r) => r.alerte && r.gravite === 'Critique' && !s.alertes[r.InventaireID]).length;
      return crit
        ? `${num(crit)}\u00a0anomalies critiques à examiner, erreur WAPE à ${pct(f.eval?.wape)}`
        : `Aucune alerte critique en attente, erreur WAPE à ${pct(f.eval?.wape)}`;
    };

    N.app.host.innerHTML = `${heading(computeInsight(), 'Prévoir, recommander et repérer les écarts avec des calculs explicables.', '', 'Centre IA')}
      <div class="stack">
        <div class="dash-filters-bar">
          <p class="fine" id="ai-tab-summary">${esc(statusMap[config.tab])}</p>
          <div class="switch" aria-label="Fonctionnalités IA">
            ${tabs.map(([id, label]) => `<button type="button" class="${config.tab === id ? 'active' : ''}" data-ai="${id}" aria-pressed="${config.tab === id}">${esc(label)}</button>`).join('')}
          </div>
        </div>
        <div id="ai-body" class="stack"></div>
      </div>`;

    const mountTab = () => {
      const sumEl = q('#ai-tab-summary');
      if (sumEl) sumEl.textContent = statusMap[config.tab];
      for (const b of document.querySelectorAll('[data-ai]')) {
        const active = b.dataset.ai === config.tab;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      N.motion.syncSwitchThumb(q('[data-ai]')?.closest('.switch'));
      ({ forecast, optimizer, anomaly })[config.tab](s, q('#ai-body'), () => {
        const h1 = N.app.host.querySelector('.heading h1');
        if (h1) h1.textContent = computeInsight();
      });
    };

    for (const b of document.querySelectorAll('[data-ai]')) {
      b.onclick = () => {
        if (config.tab === b.dataset.ai) return;
        config.tab = b.dataset.ai;
        N.clearCharts();
        mountTab();
      };
    }

    mountTab();
  }

  function forecast(s, host, onUpdateInsight) {
    const compute = () => {
      const data = N.series(s, config.p, config.w);
      const f = N.forecast(data.values, config.alpha);
      const result = f.eval;
      const stocks = s.tables.Fact_Stocks.filter((st) => (!config.p || st.ProduitID === config.p) && (!config.w || st.EntrepotID === config.w));
      const available = N.sum(stocks.map(N.available));
      const next = f.forecasts[0];
      const suggested = Math.max(0, Math.ceil(next + (f.uncertainty || 0) + N.sum(stocks.map((st) => st.Securite)) - available));
      const targets = f.forecasts.map((v, i) => [monthLabel(data.labels.at(i - 3)), `${num(v)}\u00a0u`, f.uncertainty === null ? '—' : `${num(Math.max(0, v - f.uncertainty))} – ${num(v + f.uncertainty)}\u00a0u`]);
      return { data, f, result, available, next, suggested, targets };
    };

    const init = compute();
    host.innerHTML = `<section class="panel pad">
      <form id="forecast-config" class="form-layout">
        <div class="grid three">
          ${field('Référence', select('p', productOptions(s, config.p, 'Toutes les références')))}
          ${field('Entrepôt', select('w', warehouseOptions(s, config.w, 'Tous les entrepôts')))}
          <div class="slider-group">
            <div class="slider-head"><label for="alpha-range">Coefficient alpha</label><span class="slider-val num" id="alpha-readout">${dec(config.alpha)}</span></div>
            <input id="alpha-range" name="alpha" type="range" value="${config.alpha}" min="0" max="1" step="0.05" aria-label="Coefficient alpha">
          </div>
        </div>
        <div class="actions"><button type="submit" class="btn primary">Calculer la prévision</button></div>
      </form>
    </section>
    ${ruledStrip([
      { id: 'fc-mae', label: 'MAE', value: `${dec(init.result?.mae)}${init.result ? '\u00a0u' : ''}`, note: 'Erreur moyenne absolue' },
      { id: 'fc-wape', label: 'WAPE', value: pct(init.result?.wape), badge: init.result?.wape != null ? pill(init.result.wape < 0.2 ? 'Cible atteinte' : 'À améliorer', init.result.wape < 0.2 ? 'green' : 'amber') : '', note: 'Objectif < 20\u00a0%' },
      { id: 'fc-bias', label: 'Biais', value: pct(init.result?.biais), note: 'Prévu moins réel' },
      { id: 'fc-base', label: 'WAPE de référence', value: pct(init.result?.baseline), note: 'Dernière valeur observée' },
    ], 'Qualité de la prévision')}
    ${chartPanel('forecast-chart', 'Demande et prévision', 'Demandes mensuelles, ajustement à un pas et trois mois suivants', '', 'tall')}
    <div class="grid two">
      <section class="panel" id="fc-horizon-panel">${cardHead('Horizon à trois mois', 'Bornes indicatives et nombre d’unités')}${cellTable(['Mois', 'Prévision', 'Intervalle estimé'], init.targets, [1, 2])}</section>
      <section class="panel pad doc" id="fc-reappro-panel"></section>
    </div>`;

    function updateForecastView(animate = false) {
      const d = compute();
      q('#fc-mae').textContent = `${dec(d.result?.mae)}${d.result ? '\u00a0u' : ''}`;
      q('#fc-wape').textContent = pct(d.result?.wape);
      q('#fc-bias').textContent = pct(d.result?.biais);
      q('#fc-base').textContent = pct(d.result?.baseline);
      q('#fc-horizon-panel').innerHTML = `${cardHead('Horizon à trois mois', 'Bornes indicatives et nombre d’unités')}${cellTable(['Mois', 'Prévision', 'Intervalle estimé'], d.targets, [1, 2])}`;
      q('#fc-reappro-panel').innerHTML = `<h2>Réapprovisionnement</h2>
        <p><strong>${num(d.available)}\u00a0unités disponibles</strong> dans le périmètre. Le premier mois prévoit ${num(d.next)}\u00a0unités. Risque ${d.next > d.available ? 'élevé' : d.next + (d.f.uncertainty || 0) > d.available ? 'à surveiller' : 'modéré'} selon le point prévu et la borne haute.</p>
        <p>Proposition indicative de <strong>${num(d.suggested)}\u00a0unités</strong>, avant contrôle du responsable et validation par référence. Le calcul ajoute un mois prévu, l’incertitude et la sécurité, puis déduit le disponible.</p>
        <p class="fine">Les bornes utilisent ±\u00a01,96 écart-type des résidus chronologiques et un plancher de zéro. ${d.result ? `Apprentissage sur ${d.result.split}\u00a0mois, évaluation séquentielle sur ${d.result.test}\u00a0mois.` : 'Historique trop court pour une évaluation.'} Une demande totale nulle rend le WAPE indéfini.</p>`;

      const n = d.data.values.length;
      const blank = Array(n).fill(null);
      const empty = Array(3).fill(null);
      const datasets = [
        line('Demande', d.data.values.concat(empty), 'cobalt'),
        line('Prévision 1 pas', (d.f.fitted.length ? d.f.fitted : blank).concat(empty), 'ink2', { borderDash: [5, 4] }),
        line('Horizon 3 mois', blank.concat(d.f.forecasts), 'emerald'),
      ];
      if (d.f.uncertainty !== null) {
        datasets.push(
          line('Borne basse', blank.concat(d.f.forecasts.map((v) => Math.max(0, v - d.f.uncertainty))), 'amber', { borderDash: [3, 3], hideEndLabel: true }),
          line('Borne haute', blank.concat(d.f.forecasts.map((v) => v + d.f.uncertainty)), 'amber', { borderDash: [3, 3] })
        );
      }
      plot('forecast-chart', d.data.labels.map(monthLabel), datasets, { zero: true, animate });
      onUpdateInsight?.();
    }

    updateForecastView(false);

    const debouncedCalc = debounce(() => updateForecastView(true), 300);
    const form = q('#forecast-config');
    form.alpha.addEventListener('input', (e) => {
      config.alpha = Number(e.target.value);
      q('#alpha-readout').textContent = dec(config.alpha);
      debouncedCalc();
    });
    form.p.addEventListener('change', () => { config.p = form.p.value; updateForecastView(true); });
    form.w.addEventListener('change', () => { config.w = form.w.value; updateForecastView(true); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      Object.assign(config, { p: form.p.value, w: form.w.value, alpha: Number(form.alpha.value) });
      updateForecastView(true);
    });

    N.app.screenRefresh = () => updateForecastView(false);
  }

  function optimizer(s, host) {
    const selected = [...s.tables.Fact_Stocks].sort((a, b) => N.available(b) - N.available(a))[0]?.ProduitID;
    const prior = config.compare?.p;
    const p = s.tables.Dim_Produit.some((row) => row.ProduitID === prior) ? prior : selected;

    host.innerHTML = `<section class="panel pad">
      <form id="opt-config" class="form-layout">
        <div class="grid four">
          ${field('Référence', select('p', productOptions(s, p)))}
          ${field('Quantité', input('qty', 'number', config.qty, 'min="1" max="1000000" required'))}
          ${field('Ville', select('city', N.cityOrder.map((c) => option(c, c, c === config.city)).join('')))}
          ${field('Promesse maximale (h)', input('promise', 'number', config.promise, 'min="1" max="168" required'))}
        </div>
        <div class="grid four">
          ${['Délai (%)', 'Coût (%)', 'Distance (%)', 'Charge (%)'].map((k, i) => `
            <div class="slider-group">
              <div class="slider-head"><label for="w-range-${i}">${esc(k)}</label><span class="slider-val num" id="w-val-${i}">${num(config.weights[i])}\u00a0%</span></div>
              <input id="w-range-${i}" name="weight${i}" type="range" value="${config.weights[i]}" min="0" max="100" step="5" aria-label="${esc(k)}">
            </div>`).join('')}
        </div>
        <div class="actions"><button type="submit" class="btn primary">Comparer les trois entrepôts</button><span class="fine num" id="weights-sum">Total\u00a0: ${num(N.sum(config.weights))}\u00a0%</span></div>
      </form>
    </section><div id="opt-results" class="stack"></div>`;

    function show() {
      const form = q('#opt-config');
      const weights = Array.from({ length: 4 }, (_, i) => Number(form[`weight${i}`].value));
      const total = N.sum(weights);
      const sumEl = q('#weights-sum');
      if (sumEl) sumEl.textContent = `Total\u00a0: ${num(total)}\u00a0%${Math.abs(total - 100) > 0.01 ? ' (doit atteindre 100\u00a0%)' : ''}`;
      if (Math.abs(total - 100) > 0.01) {
        if (!form.dataset.silentSum) throw new Error('Les pondérations doivent totaliser 100\u00a0%.');
        return;
      }
      const qty = Number(form.qty.value);
      const city = form.city.value;
      const promise = Number(form.promise.value);
      const prod = form.p.value;
      const lines = N.normalizeLines(s, [{ ProduitID: prod, Quantite: qty }]);
      const r = N.routes(s, lines, city, promise, weights);
      const bench = N.comparison(s, weights);
      Object.assign(config, { compare: { p: prod }, qty, city, promise, weights });

      const explanation = r.best
        ? `<p class="notice good"><strong>${esc(r.best.name)}</strong> est recommandé avec un score de ${dec(r.best.score)}. Composantes normalisées délai, coût, distance et charge\u00a0: ${r.best.components.map(dec).join(' / ')}. Référence au plus proche\u00a0: ${esc(r.base?.name)}.</p>`
        : '<p class="notice warning">Aucun site ne remplit les exigences. Révisez le panier, les stocks ou le délai promis.</p>';

      q('#opt-results').innerHTML = `<section class="panel">${cardHead('Comparaison des sites', 'Minimum du score parmi les sites admissibles')}${N.routeTable(r)}<div class="pad form-layout">${explanation}${r.best ? `<div class="actions">${button('Utiliser la recommandation', 'use-opt', 'primary', 'check')}${button('Refuser la présélection', 'refuse-opt')}</div>` : ''}</div></section>
        <section class="panel pad doc"><h2>Comparaison avec le site admissible le plus proche</h2>
          <p>${num(bench.total)}\u00a0commandes du dernier bloc historique sont rejouées sur une même photographie de stock. ${num(bench.eligible)}\u00a0satisfont les contraintes pour les deux méthodes et ${num(bench.changes)}\u00a0changent de site.</p>
          <p>Écart moyen score pondéré moins proximité\u00a0: <strong>${amount(bench.cout)}</strong> et <strong>${dec(bench.delai)}\u00a0h</strong> par commande admissible. Le rejeu évalue chaque panier isolément.</p>
        </section>`;

      const clientID = s.tables.Dim_Client.find((c) => c.Ville === city)?.ClientID;
      listen('#use-opt', 'click', () => N.orderForm(null, { clientID, lines, promise, weights }));
      listen('#refuse-opt', 'click', () => {
        s.decisions.push({ reference: 'Essai IA', recommande: r.best.key, choisi: 'Refusé', date: new Date().toISOString() });
        N.persist();
        N.orderForm(null, { clientID, lines, promise, weights, warehouse: 'refus' });
      });
    }

    const form = q('#opt-config');
    const debouncedShow = debounce(() => {
      form.dataset.silentSum = '1';
      try { show(); } finally { delete form.dataset.silentSum; }
    }, 300);

    for (let i = 0; i < 4; i++) {
      form[`weight${i}`].addEventListener('input', (e) => {
        q(`#w-val-${i}`).textContent = `${num(Number(e.target.value))}\u00a0%`;
        debouncedShow();
      });
    }
    form.p.addEventListener('change', debouncedShow);
    form.city.addEventListener('change', debouncedShow);
    form.qty.addEventListener('input', debouncedShow);
    form.promise.addEventListener('input', debouncedShow);

    listen('#opt-config', 'submit', (e) => { e.preventDefault(); show(); });
    show();
    N.app.screenRefresh = show;
  }

  function anomaly(s, host, onUpdateInsight) {
    const computeAnom = () => {
      const analysis = N.anomalies(s.tables.Fact_Inventaires, config.threshold);
      const view = analysis.points.filter((r) => !config.anomalySite || r.EntrepotID === config.anomalySite);
      const detected = view.filter((r) => r.alerte).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
      const history = (s.historiqueAlertes || Object.entries(s.alertes).map(([id, r]) => ({ id, ...r }))).map((r) => ({ InventaireID: r.id, ...r })).reverse();
      const recent = view.filter((p) => p.z !== null).sort((a, b) => a.DateID - b.DateID).slice(-65);
      return { analysis, view, detected, history, recent };
    };

    const init = computeAnom();

    host.innerHTML = `<section class="panel pad">
      <form id="an-config" class="form-layout">
        <div class="grid two">
          <div class="slider-group">
            <div class="slider-head"><label for="z-range">Seuil absolu Z</label><span class="slider-val num" id="z-readout">${dec(config.threshold)}</span></div>
            <div class="actions" style="flex-wrap:nowrap"><input id="z-range" type="range" value="${config.threshold}" min="0.5" max="8" step="0.1" aria-label="Curseur seuil Z" style="flex:1"><input name="threshold" type="number" value="${config.threshold}" min="0.1" max="12" step="0.1" required aria-label="Seuil absolu Z" style="width:88px"></div>
          </div>
          ${field('Périmètre affiché', select('site', warehouseOptions(s, config.anomalySite, 'Tous les entrepôts')))}
        </div>
        <div><button class="btn primary" type="submit">Détecter les anomalies</button></div>
      </form>
    </section>
    ${ruledStrip([
      { id: 'an-prec', label: 'Précision', value: pct(init.analysis.precision), note: `${init.analysis.tp}\u00a0vrais positifs` },
      { id: 'an-rec', label: 'Rappel', value: pct(init.analysis.rappel), note: `${init.analysis.fn}\u00a0faux négatifs` },
      { id: 'an-f1', label: 'F1-score', value: pct(init.analysis.f1), note: 'Sur inventaires étiquetés' },
      { id: 'an-fpr', label: 'Fausses alertes', value: pct(init.analysis.fpr), note: `${init.analysis.fp}\u00a0faux positifs` },
    ], 'Métriques de détection')}
    ${chartPanel('an-chart', 'Carte de contrôle Z', '65 comptages récents du périmètre — seuil tracé en ambre')}
    <section class="panel mobile-card-list"><div id="an-head"></div><div id="an-table"></div></section>
    <section class="panel" id="an-history-panel"></section>`;

    let tableCtrl;

    function openReview(id, triggerEl) {
      const current = computeAnom();
      const row = current.detected.find((r) => r.InventaireID === id);
      if (!row) return;
      const old = s.alertes[id];
      N.modal(`Revue ${id}`, `<form id="an-review" class="form-layout">
        <p>${esc(row.EntrepotID)} — ${esc(row.ProduitID)} — écart ${num(row.Ecart)}\u00a0unités — Z\u00a0${dec(row.z)}</p>
        ${field('Décision', select('status', option('Validée', 'Accepter (anomalie validée)', old?.statut === 'Validée') + option('Modifiée', 'Modifier le commentaire / seuil', old?.statut === 'Modifiée') + option('Rejetée', 'Rejeter l’alerte', old?.statut === 'Rejetée')))}
        ${field('Commentaire du responsable', `<textarea name="comment" required maxlength="500">${esc(old?.commentaire || '')}</textarea>`)}
        <div><button class="btn primary" type="submit">Journaliser la revue</button></div>
      </form>`);

      listen('#an-review', 'submit', (e) => {
        e.preventDefault();
        const f = e.target;
        const commentaire = f.comment.value.trim();
        if (!commentaire) throw new Error('Un commentaire est obligatoire.');
        const prevDecision = old ? { ...old } : null;
        const prevHistLen = (s.historiqueAlertes || []).length;
        N.commit(() => {
          if (!s.historiqueAlertes) s.historiqueAlertes = [];
          const decision = { statut: f.status.value, commentaire, date: new Date().toISOString(), seuil: config.threshold };
          s.alertes[id] = decision;
          s.historiqueAlertes.push({ id, ...decision });
          N.trail(s, 'Revue d’anomalie', id, N.app.role);
        }, 'Décision enregistrée.', {
          undo: () => N.commit(() => {
            if (prevDecision) s.alertes[id] = prevDecision;
            else delete s.alertes[id];
            if (s.historiqueAlertes) s.historiqueAlertes.length = prevHistLen;
          }, 'Décision annulée.'),
        });
      });
      void triggerEl;
    }

    function updateAnomView(animate = false) {
      const d = computeAnom();
      q('#an-prec').textContent = pct(d.analysis.precision);
      q('#an-rec').textContent = pct(d.analysis.rappel);
      q('#an-f1').textContent = pct(d.analysis.f1);
      q('#an-fpr').textContent = pct(d.analysis.fpr);

      q('#an-head').innerHTML = cardHead('Alertes métier', `${num(d.detected.length)}\u00a0observations au-delà du seuil (${pct(N.ratio(d.detected.length, d.view.filter((r) => r.z !== null).length))}\u00a0des observations exploitables)`);
      q('#an-history-panel').innerHTML = `${cardHead('Historique des décisions', 'La décision humaine conserve le commentaire et le seuil utilisé')}${cellTable(['Inventaire', 'Décision', 'Commentaire', 'Date UTC', 'Seuil'], d.history.map((r) => [r.InventaireID, html(badge(r.statut)), html(esc(r.commentaire), true), N.humanDate(r.date, true), dec(r.seuil)]), [4])}`;

      plot('an-chart', d.recent.map((r) => `${N.fromKey(r.DateID)} — ${r.InventaireID}`), [
        line('Score Z', d.recent.map((r) => r.z), 'cobalt'),
        line(`Seuil +${dec(config.threshold)}`, d.recent.map(() => config.threshold), 'amber', { borderDash: [5, 4] }),
        line(`Seuil −${dec(config.threshold)}`, d.recent.map(() => -config.threshold), 'amber', { borderDash: [5, 4] }),
      ], { animate });

      if (!tableCtrl) {
        tableCtrl = interactiveTable(q('#an-table'), {
          rows: d.detected,
          rowKey: (r) => r.InventaireID,
          cols: [
            { key: 'InventaireID', title: 'Inventaire', format: (r) => rowButton(r.InventaireID) },
            { key: 'EntrepotID', title: 'Entrepôt' },
            { key: 'ProduitID', title: 'Produit' },
            { key: 'Ecart', title: 'Écart', isNum: true },
            { key: 'z', title: 'Score Z', isNum: true, format: (r) => `<span class="num">${esc(dec(r.z))}</span>` },
            { key: 'gravite', title: 'Gravité', format: (r) => badge(r.gravite) },
            { key: 'Etat', title: 'Décision', role: 'status', format: (r) => badge(s.alertes[r.InventaireID]?.statut || 'À vérifier') },
          ],
          action: (id, trigger) => openReview(id, trigger),
          compactToggle: true,
          mobileCards: true,
        });
      } else {
        tableCtrl.updateRows(d.detected);
      }
      onUpdateInsight?.();
    }

    updateAnomView(false);

    const form = q('#an-config');
    const range = q('#z-range');
    const debouncedAnom = debounce(() => updateAnomView(true), 300);

    range.addEventListener('input', () => {
      config.threshold = Number(range.value);
      form.threshold.value = config.threshold;
      q('#z-readout').textContent = dec(config.threshold);
      debouncedAnom();
    });
    form.threshold.addEventListener('input', () => {
      const val = Number(form.threshold.value);
      if (Number.isFinite(val) && val >= 0.1 && val <= 12) {
        config.threshold = val;
        range.value = Math.min(8, Math.max(0.5, val));
        q('#z-readout').textContent = dec(config.threshold);
        debouncedAnom();
      }
    });
    form.site.addEventListener('change', () => {
      config.anomalySite = form.site.value;
      updateAnomView(true);
    });
    listen('#an-config', 'submit', (e) => {
      e.preventDefault();
      Object.assign(config, { threshold: Number(form.threshold.value), anomalySite: form.site.value });
      updateAnomView(true);
    });

    N.app.screenRefresh = () => updateAnomView(false);
  }

  let selectedTable = 'Fact_Commandes';
  let exportMode = 'preview';

  function exportsView() {
    const s = N.app.state;
    const c = s.cfg;
    const totals = Object.entries(s.tables).filter(([n]) => n.startsWith('Fact')).reduce((sum, [, r]) => sum + r.length, 0);

    N.app.host.innerHTML = `${heading(`${num(totals)}\u00a0lignes de faits dans ${Object.keys(N.schema).length}\u00a0tables`, 'Générez les tables du système et exportez-les pour Excel ou Power BI.', '', 'Données & exports')}
      <div class="stack">
        ${ruledStrip([
          { id: 'exp-cmd', label: 'Commandes', value: num(s.tables.Fact_Commandes.length), note: 'Au grain commande' },
          { id: 'exp-facts', label: 'Lignes de faits', value: num(totals), note: `${Object.keys(N.schema).length}\u00a0tables au total` },
          { id: 'exp-seed', label: 'Graine aléatoire', value: String(c.graine), note: 'Reproduction déterministe' },
        ], 'Volumétrie des données')}
        <section class="panel pad">
          <form id="generate" class="form-layout">
            <div class="grid three">${field('Nombre de commandes', input('commandes', 'number', c.commandes, 'min="1" max="12000" required'))}${field('Nombre de produits', input('produits', 'number', c.produits, 'min="1" max="400" required'))}${field('Graine aléatoire', input('graine', 'number', c.graine, 'required'))}</div>
            <div class="grid three">${field('Début de l’historique', input('debut', 'date', c.debut, 'min="2000-01-01" max="2099-12-31" required'))}${field('Fin de l’historique', input('fin', 'date', c.fin, 'min="2000-01-01" max="2099-12-31" required'))}<label class="toggle-label"><span>Dégrader une copie pour Power Query</span><input type="checkbox" class="toggle-switch" name="defauts"${c.defauts ? ' checked' : ''}></label></div>
            <div><button class="btn primary" type="submit">${N.icon('database', 'sm')} Générer les données</button></div>
          </form>
        </section>
        <section class="panel pad form-layout">
          <div class="actions">${button('Prévisualiser', 'preview-data')}${button('Vérifier la qualité', 'validate-data', '', 'check')}${button('Exporter vers Excel', 'export-xlsx', 'primary', 'download')}${button('Exporter la table en CSV', 'export-csv', '', 'download')}${button('Sauvegarder en JSON', 'backup', '', 'download')}${button('Restaurer les données', 'restore', '', 'upload')}${button('Réinitialiser', 'reset', 'danger')}</div>
          <input type="file" accept="application/json,.json" id="restore-file" hidden>
          <p class="fine">La régénération remplace les opérations simulées et conserve le suivi Scrum. Le paramètre de défauts touche uniquement la copie d’export.</p>
        </section>
        <section class="panel" id="data-result"></section>
      </div>`;

    function show() {
      const result = q('#data-result');
      if (!result) return;
      if (exportMode === 'quality') {
        const quality = N.quality(s);
        const a = quality.qBefore;
        const b = quality.qAfter;
        result.innerHTML = `${cardHead('Contrôle qualité', 'Comparaison avec la référence propre pour Fact_Commandes')}
          ${cellTable(['Dimension', 'Avant', 'Après', 'Critère'], [
            ['Complétude', pct(1 - a.missing / a.required), pct(1 - b.missing / b.required), 'Champs requis renseignés'],
            ['Exactitude', pct(quality.accuracyBefore), pct(quality.accuracyAfter), 'Lignes de commande identiques à la référence'],
            ['Cohérence', pct(1 - (a.invalid + a.fk) / (a.required + a.checkedFK)), pct(1 - (b.invalid + b.fk) / (b.required + b.checkedFK)), 'Contrôles type, format et références'],
            ['Unicité', pct(1 - a.duplicates / a.rows), pct(1 - b.duplicates / b.rows), 'Clés primaires distinctes'],
            ['Actualité', `${dec(quality.latency)}\u00a0j`, `${dec(quality.latency)}\u00a0j`, 'Dernière commande par rapport à la clôture simulée'],
          ], [1, 2])}
          ${quality.journal.length ? cellTable(['Défaut', 'Commande', 'Champ'], quality.journal.map((r) => [r.Type, r.Cle, r.Champ])) : '<p class="pad fine">Aucun défaut injecté. Activez l’option et générez une nouvelle copie.</p>'}`;
        N.motion.observeTables(result);
        return;
      }
      result.innerHTML = `${cardHead('Prévisualisation des tables', 'Le registre du système reste propre', select('preview-table', Object.keys(N.schema).map((n) => option(n, n, n === selectedTable)).join(''), 'id="preview-table" aria-label="Table à prévisualiser"'))}<div id="preview-grid"></div>`;
      interactiveTable(q('#preview-grid'), { rows: s.tables[selectedTable], cols: fields(selectedTable).map(({ field: fn }) => ({ key: fn, title: fn })), limit: 8 });
      listen('#preview-table', 'change', (e) => { selectedTable = e.target.value; show(); });
    }
    show();

    listen('#generate', 'submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const cfg = { commandes: Number(f.get('commandes')), produits: Number(f.get('produits')), graine: Number(f.get('graine')), debut: f.get('debut'), fin: f.get('fin'), defauts: f.has('defauts') };
      N.confirm('Générer un nouveau jeu ?', 'Remplace les opérations simulées, conserve le suivi Scrum.', () => N.commit(() => {
        const next = N.generate(cfg);
        next.agile = N.app.state.agile;
        N.app.state = next;
      }, 'Jeu synthétique généré.'));
    });

    listen('#preview-data', 'click', () => { exportMode = 'preview'; show(); });
    listen('#validate-data', 'click', () => { exportMode = 'quality'; show(); });
    listen('#export-xlsx', 'click', () => {
      const bytes = XLSX.write(N.workbook(N.app.state), { bookType: 'xlsx', type: 'array', compression: true });
      N.download('NexaLog_AI_Donnees.xlsx', bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      N.flash('Classeur Excel généré.');
    });
    listen('#export-csv', 'click', () => {
      const cur = N.app.state;
      const rows = cur.cfg.defauts ? N.dirty(cur.tables).tables[selectedTable] : cur.tables[selectedTable];
      N.download(`${selectedTable}.csv`, '\uFEFF' + N.csv(rows, fields(selectedTable).map((f) => f.field)), 'text/csv;charset=utf-8');
      N.flash(`${selectedTable} exportée.`);
    });
    listen('#backup', 'click', () => {
      N.download('NexaLog_AI_Sauvegarde.json', JSON.stringify(N.app.state), 'application/json');
      N.flash('Sauvegarde JSON créée.');
    });
    listen('#restore', 'click', () => q('#restore-file').click());
    listen('#restore-file', 'change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 120_000_000) throw new Error('Sauvegarde trop volumineuse.');
      const next = N.validateState(JSON.parse(await file.text()));
      N.confirm('Restaurer cette sauvegarde ?', `Le fichier ${file.name} remplacera les données et le suivi saisi.`, () => N.commit(() => { N.app.state = next; }, 'Sauvegarde restaurée.'));
    });
    listen('#reset', 'click', () => N.confirm('Réinitialiser la simulation ?', 'Remplace les opérations simulées, conserve le suivi Scrum.', () => N.commit(() => {
      const next = N.generate();
      next.agile = N.app.state.agile;
      N.app.state = next;
    }, 'Simulation réinitialisée.')));

    N.app.screenRefresh = () => {
      const cur = N.app.state;
      const newTotals = Object.entries(cur.tables).filter(([n]) => n.startsWith('Fact')).reduce((sum, [, r]) => sum + r.length, 0);
      q('#exp-cmd').textContent = num(cur.tables.Fact_Commandes.length);
      q('#exp-facts').textContent = num(newTotals);
      q('#exp-seed').textContent = String(cur.cfg.graine);
      show();
    };
  }

  Object.assign(N, { intelligence, exportsView });
})(globalThis.Nexa ||= {});
