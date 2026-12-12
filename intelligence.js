(function (N) {
  'use strict';
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const ratio = (a, b) => b ? a / b : null;
  const mean = (a) => ratio(sum(a), a.length);
  const sigma = (a, m = mean(a)) => a.length > 1 ? Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)) : 0;
  function months(start, end, extra = 0) {
    const a = new Date(start), b = new Date(end);
    if (!Number.isFinite(+a) || !Number.isFinite(+b) || b < a) return [];
    const y = a.getUTCFullYear(), m = a.getUTCMonth();
    const count = 12 * (b.getUTCFullYear() - y) + b.getUTCMonth() - m + 1 + extra;
    return Array.from({ length: count }, (_, i) => N.monthOf(Date.UTC(y, m + i, 1)));
  }
  function forecast(values, alpha = 0.35, future = 3) {
    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) throw new Error('Alpha doit être compris entre 0 et 1.');
    if (values.length < 2) return { forecasts: Array(future).fill(values[0] || 0), fitted: [], uncertainty: null, eval: null };
    const test = Math.max(1, Math.min(6, Math.floor(values.length / 4)));
    const split = values.length - test;
    const factors = Array(12).fill(1);
    const fitSeason = (data) => {
      const overall = mean(data);
      if (data.length < 24 || !overall) return Array(12).fill(1);
      return factors.map((_, m) => Math.max(0.5, Math.min(2, mean(data.filter((_, i) => i % 12 === m)) / overall)));
    };
    function fit(season, until) {
      let level = values[0] / season[0];
      const fitted = [null];
      for (let i = 1; i < until; i++) {
        const f = season[i % 12];
        fitted.push(level * f);
        level = alpha * values[i] / f + (1 - alpha) * level;
      }
      return { fitted, level };
    }
    const trainSeason = fitSeason(values.slice(0, split));
    const walk = fit(trainSeason, values.length);
    const errors = values.slice(split).map((v, i) => walk.fitted[split + i] - v);
    const baseline = values.slice(split).map((v, i) => values[split + i - 1] - v);
    const volume = sum(values.slice(split));
    const uncertainty = errors.length > 1 ? 1.96 * sigma(errors) : null;
    const season = fitSeason(values);
    const full = fit(season, values.length);
    return { fitted: walk.fitted, eval: { split, test, mae: mean(errors.map(Math.abs)), wape: ratio(sum(errors.map(Math.abs)), volume), biais: ratio(sum(errors), volume), baseline: ratio(sum(baseline.map(Math.abs)), volume) }, uncertainty, forecasts: Array.from({ length: future }, (_, i) => full.level * season[(values.length + i) % 12]) };
  }
  function series(state, p, w) {
    const labels = months(state.cfg.debut, state.cfg.fin, 3);
    const index = new Map(labels.slice(0, -3).map((m) => [m, 0]));
    for (const l of state.tables.Fact_LignesCommandes) {
      if (p && l.ProduitID !== p || w && l.EntrepotID !== w || !l.EntrepotID) continue;
      const d = String(l.DateID), m = `${d.slice(0, 4)}-${d.slice(4, 6)}`;
      if (index.has(m)) index.set(m, index.get(m) + l.Quantite);
    }
    return { labels, values: [...index.values()] };
  }
  function refreshForecast(state) {
    const { labels } = series(state);
    const historical = labels.slice(0, -3);
    const lookup = new Map(historical.map((m, i) => [m, i]));
    const byStock = new Map(state.tables.Fact_Stocks.map((s) => [s.StockID, Array(historical.length).fill(0)]));
    for (const l of state.tables.Fact_LignesCommandes) {
      const k = String(l.DateID), i = lookup.get(`${k.slice(0, 4)}-${k.slice(4, 6)}`);
      if (i !== undefined && l.EntrepotID) byStock.get(N.stockKey(l.EntrepotID, l.ProduitID))[i] += l.Quantite;
    }
    state.tables.Fact_Prevision = state.tables.Fact_Stocks.flatMap((s) => {
      const f = forecast(byStock.get(s.StockID));
      return f.forecasts.map((value, i) => {
        const month = labels.at(i - 3);
        const gap = f.uncertainty;
        return { PrevisionID: `${s.StockID}/${month}`, DateID: Number(`${month.replace('-', '')}01`), ProduitID: s.ProduitID, EntrepotID: s.EntrepotID, DemandePrevue: N.round(value), BorneBasse: gap === null ? null : N.round(Math.max(0, value - gap)), BorneHaute: gap === null ? null : N.round(value + gap) };
      });
    });
  }
  function anomalies(inventories, threshold = 3, byWarehouse = true) {
    if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 12) throw new Error('Seuil Z attendu entre 0 et 12, borne basse exclue.');
    const groups = new Map();
    for (const row of inventories) {
      const key = byWarehouse ? row.EntrepotID : 'total';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const points = [];
    for (const rows of groups.values()) {
      const values = rows.map((r) => r.Ecart);
      const average = mean(values), sd = sigma(values, average);
      for (const row of rows) {
        const z = values.length >= 5 && sd > 0 ? (row.Ecart - average) / sd : null;
        points.push({ ...row, z, alerte: z !== null && Math.abs(z) > threshold, gravite: z !== null && Math.abs(z) > threshold + 2 ? 'Critique' : 'À vérifier' });
      }
    }
    const eligible = points.filter((p) => p.z !== null && [0, 1].includes(p.Etiquette));
    const tp = eligible.filter((p) => p.alerte && p.Etiquette).length;
    const fp = eligible.filter((p) => p.alerte && !p.Etiquette).length;
    const fn = eligible.filter((p) => !p.alerte && p.Etiquette).length;
    const tn = eligible.length - tp - fp - fn;
    return { points, tp, fp, fn, tn, precision: ratio(tp, tp + fp), rappel: ratio(tp, tp + fn), f1: ratio(2 * tp, 2 * tp + fp + fn), fpr: ratio(fp, fp + tn) };
  }
  function comparison(state, weights = N.standard) {
    const orders = state.tables.Fact_Commandes.filter((o) => o.EntrepotID && !o.CommandeID.includes('-D')).slice(-240);
    const lines = new Map();
    const clients = new Map(state.tables.Dim_Client.map((c) => [c.ClientID, c.Ville]));
    for (const l of state.tables.Fact_LignesCommandes) {
      if (!lines.has(l.CommandeID)) lines.set(l.CommandeID, []);
      lines.get(l.CommandeID).push(l);
    }
    const trials = orders.map((o) => N.routes(state, lines.get(o.CommandeID), clients.get(o.ClientID), 72, weights));
    const pairs = trials.filter((t) => t.best);
    return { total: trials.length, eligible: pairs.length, changes: pairs.filter((t) => t.best.key !== t.base.key).length, cout: mean(pairs.map((t) => t.best.cost - t.base.cost)), delai: mean(pairs.map((t) => t.best.delay - t.base.delay)) };
  }
  const defaults = { from: '', to: '99999999', warehouse: '' };
  function measure(state, filters = defaults) {
    const { warehouse, from, to } = { ...defaults, ...filters };
    const selected = (a) => a.filter((r) => r.DateID >= Number(from) && r.DateID <= Number(to) && (!warehouse || r.EntrepotID === warehouse));
    const t = state.tables;
    const deliveries = selected(t.Fact_Livraisons).filter((l) => l.Statut === 'Livrée');
    const lines = selected(t.Fact_LignesCommandes).filter((l) => l.EntrepotID);
    const orders = selected(t.Fact_Commandes);
    const inventories = selected(t.Fact_Inventaires);
    const prep = orders.filter((o) => o.PrepHeures > 0);
    const result = {
      orders: orders.length, delivered: deliveries.length,
      otd: ratio(deliveries.filter((l) => l.ATemps).length, deliveries.length),
      otif: ratio(deliveries.filter((l) => l.ATemps && l.Complet).length, deliveries.length),
      rupture: ratio(sum(lines.map((l) => l.Rupture)), lines.length),
      exact: ratio(inventories.filter((x) => x.Ecart === 0).length, inventories.length),
      cost: mean(deliveries.map((x) => x.CoutMAD)), delay: mean(deliveries.map((x) => x.DelaiHeures)),
      productivity: ratio(prep.length, sum(prep.map((x) => x.PrepHeures))),
    };
    result.composite = [result.otd, result.rupture, result.exact, result.cost].includes(null) ? null : 100 * (0.35 * result.otd + 0.25 * (1 - result.rupture) + 0.25 * result.exact + 0.15 * Math.max(0, Math.min(1, (60 - result.cost) / 25)));
    return result;
  }
  function safety(state, extra = 2, warehouse = '', selected = () => true) {
    const lines = state.tables.Fact_LignesCommandes.filter((l) => l.EntrepotID && (!warehouse || l.EntrepotID === warehouse) && selected(l));
    const stocks = state.tables.Fact_Stocks.filter((s) => !warehouse || s.EntrepotID === warehouse);
    const seen = new Set();
    let unresolved = 0;
    for (const l of lines) {
      const key = `${l.EntrepotID}/${l.ProduitID}/${String(l.DateID).slice(0, 6)}`;
      if (l.Rupture && (seen.has(key) || l.Quantite - l.Servie > extra)) unresolved++;
      if (l.Rupture) seen.add(key);
    }
    const daily = sum(lines.map((l) => l.Quantite)) / Math.max(1, (N.stamp(state.cfg.fin) - N.stamp(state.cfg.debut)) / N.DAY + 1);
    return { rate: ratio(unresolved, lines.length), base: ratio(sum(lines.map((l) => l.Rupture)), lines.length), cost: stocks.length * extra * 1.2, coverage: ratio(sum(stocks.map(N.available)) + stocks.length * extra, daily), lines: lines.length, prevented: sum(lines.map((l) => l.Rupture)) - unresolved };
  }
  Object.assign(N, { sum, mean, ratio, sigma, months, forecast, series, refreshForecast, anomalies, comparison, measure, safety });
})(globalThis.Nexa ||= {});
