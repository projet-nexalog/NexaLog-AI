(function (N) {
  'use strict';
  const DAY = 86400000;
  const HOUR = 3600000;
  const bounds = { commandes: 5000, produits: 150, debut: '2024-12-01', fin: '2026-11-30', graine: 20261210 };
  const warehouses = [
    { EntrepotID: 'WH-CAS', Entrepot: 'Casablanca', Zone: 'Centre', Capacite: 180 },
    { EntrepotID: 'WH-TNG', Entrepot: 'Tanger', Zone: 'Nord', Capacite: 95 },
    { EntrepotID: 'WH-MRK', Entrepot: 'Marrakech', Zone: 'Sud', Capacite: 85 },
  ];
  const carriers = ['Atlas Express', 'Rif Colis', 'Souss Route', 'Ocre Livraison', 'Médina Transit'].map((nom, i) => ({ TransporteurID: `TR-${i + 1}`, Transporteur: nom, TarifBase: 24 + 3 * i, Fiabilite: [0.91, 0.86, 0.80, 0.78, 0.73][i] }));
  const categories = ['Smartphone', 'Ordinateur portable', 'Accessoire', 'Casque audio', 'Écran', 'Chargeur', 'Objet connecté'];
  const prices = [2350, 4900, 145, 310, 1410, 118, 520];
  const cities = ['Casablanca', 'Tanger', 'Marrakech', 'Rabat', 'Fès', 'Agadir'];
  const dateKey = (value) => Number(new Date(value).toISOString().slice(0, 10).replaceAll('-', ''));
  const iso = (value) => new Date(value).toISOString();
  const round = (x) => Math.round(x * 100) / 100;
  const str = (n, width = 3) => String(n).padStart(width, '0');
  const stamp = (value) => Date.parse(value);
  const monthOf = (value) => iso(value).slice(0, 7);
  const stockKey = (w, p) => `${w}/${p}`;
  function random(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), state | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function calendar(t, start, end) {
    const dates = new Set(t.Dim_Date.map((x) => x.DateID));
    if (t.Dim_Date.length) {
      start = Math.min(start, stamp(t.Dim_Date[0].Date));
      end = Math.max(end, stamp(t.Dim_Date.at(-1).Date));
    }
    for (let d = Math.floor(start / DAY) * DAY; d <= end; d += DAY) {
      const key = dateKey(d);
      if (dates.has(key)) continue;
      const date = iso(d).slice(0, 10);
      t.Dim_Date.push({ DateID: key, Date: date, Annee: Number(date.slice(0, 4)), Mois: date.slice(0, 7), Jour: Number(date.slice(8)) });
    }
    t.Dim_Date.sort((a, b) => a.DateID - b.DateID);
  }
  function generate(configuration = {}) {
    const cfg = { ...bounds, ...configuration };
    const start = stamp(cfg.debut);
    const end = stamp(cfg.fin);
    if (!Number.isInteger(cfg.commandes) || cfg.commandes < 1 || cfg.commandes > 12000 || !Number.isInteger(cfg.produits) || cfg.produits < 1 || cfg.produits > 400 || !Number.isSafeInteger(cfg.graine) || !Number.isFinite(start) || !Number.isFinite(end) || end < start || end - start > 3653 * DAY) throw new Error('Paramètres invalides. Limites : 12 000 commandes, 400 références et dix ans.');
    const r = random(cfg.graine);
    const t = {
      Dim_Date: [], Dim_Produit: [], Dim_Client: [], Dim_Entrepot: structuredClone(warehouses), Dim_Transporteur: structuredClone(carriers), Dim_Fournisseur: [],
      Fact_Commandes: [], Fact_LignesCommandes: [], Fact_Livraisons: [], Fact_Stocks: [], Fact_MouvementsStocks: [], Fact_Receptions: [], Fact_Inventaires: [], Fact_Retours: [], Fact_Prevision: [],
    };
    for (let i = 0; i < 15; i++) t.Dim_Fournisseur.push({ FournisseurID: `FO-${str(i + 1)}`, Fournisseur: `Partenaire électronique ${str(i + 1, 2)}` });
    for (let i = 0; i < cfg.produits; i++) {
      const c = i % categories.length;
      t.Dim_Produit.push({ ProduitID: `SKU-${str(i + 1)}`, Produit: `${categories[c]} ${str(Math.floor(i / categories.length) + 1, 2)}`, Categorie: categories[c], PrixMAD: Math.round(prices[c] * (0.75 + r() * 0.7)), FournisseurID: t.Dim_Fournisseur[i % 15].FournisseurID, CodeDemo: `DEMO${str(i + 1, 9)}` });
    }
    for (let i = 0; i < 1200; i++) t.Dim_Client.push({ ClientID: `CL-${str(i + 1, 4)}`, Ville: cities[i % cities.length], Segment: i % 7 === 0 ? 'Professionnel' : 'Particulier' });
    for (const w of warehouses) for (const p of t.Dim_Produit) t.Fact_Stocks.push({ StockID: stockKey(w.EntrepotID, p.ProduitID), EntrepotID: w.EntrepotID, ProduitID: p.ProduitID, Physique: 0, Reserve: 0, Securite: 2, Seuil: 5, DateID: dateKey(start) });
    const state = { version: 1, cfg, tables: t, sequence: 0, horloge: iso(end + 8 * DAY), agile: { journal: [], debut: {} }, alertes: {}, decisions: [], audit: [] };
    const stocks = new Map(t.Fact_Stocks.map((s) => [s.StockID, s]));
    const movement = (s, d, type, qty, reserve, ref) => N.applyMovement(state, s, d, type, qty, reserve, ref);
    const demand = [];
    const days = Math.round((end - start) / DAY) + 1;
    const weights = Array.from({ length: days }, (_, i) => {
      const d = new Date(start + i * DAY);
      return (d.getUTCMonth() === 10 ? 1.9 : d.getUTCMonth() === 11 ? 1.45 : 1) * ([0, 6].includes(d.getUTCDay()) ? 0.81 : 1);
    });
    const total = weights.reduce((a, w) => { a.push((a.at(-1) || 0) + w); return a; }, []);
    for (let i = 0; i < cfg.commandes; i++) {
      const target = r() * total.at(-1);
      let lo = 0, hi = days - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (total[m] > target) hi = m; else lo = m + 1; }
      demand.push(start + lo * DAY + (8 + r() * 11) * HOUR);
    }
    demand.sort((a, b) => a - b);
    let orderIndex = 0;
    const pending = [];
    for (let day = 0; day < days; day++) {
      const d = start + day * DAY;
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].d < d) { const f = pending.splice(i, 1)[0]; f.run(); }
      }
      if (day % 23 === 0) for (const s of stocks.values()) {
        const demandScale = (cfg.commandes / 5000) * (150 / cfg.produits) * Math.max(0.5, 730 / days);
        const rank = Number(s.ProduitID.slice(4)) / cfg.produits;
        const target = Math.max(1, Math.round((1.5 + 8 * (1 - rank)) * demandScale * 0.62 * (s.EntrepotID === 'WH-CAS' ? 1.3 : 0.95) * (0.5 + r() * 0.95)));
        const qty = Math.max(0, target - (s.Physique - s.Reserve));
        if (!qty) continue;
        const p = t.Dim_Produit[Number(s.ProduitID.slice(4)) - 1];
        const id = `REC-${str(t.Fact_Receptions.length + 1, 6)}`;
        t.Fact_Receptions.push({ ReceptionID: id, DateID: dateKey(d), ProduitID: p.ProduitID, EntrepotID: s.EntrepotID, FournisseurID: p.FournisseurID, Quantite: qty });
        movement(s, d + 6 * HOUR, 'Réception', qty, 0, id);
      }
      while (orderIndex < demand.length && demand[orderIndex] < d + DAY) {
        const at = demand[orderIndex++];
        const id = `CMD-${str(orderIndex, 6)}`;
        const client = t.Dim_Client[Math.floor(r() * t.Dim_Client.length)];
        const w = warehouses[[0, 1, 2, 0, 1, 2][cities.indexOf(client.Ville)]];
        const lineCount = 1 + (r() < 0.28 && cfg.produits > 1 ? 1 : 0);
        const selected = new Set();
        const lines = [];
        for (let l = 0; l < lineCount; l++) {
          let p;
          do { p = t.Dim_Produit[Math.floor(r() ** 1.9 * cfg.produits)]; } while (selected.has(p.ProduitID));
          selected.add(p.ProduitID);
          const qty = 1 + Math.floor(r() ** 3 * 4);
          const s = stocks.get(stockKey(w.EntrepotID, p.ProduitID));
          const service = Math.min(qty, s.Physique - s.Reserve);
          lines.push({ LineID: `${id}-${l + 1}`, CommandeID: id, DateID: dateKey(at), ClientID: client.ClientID, EntrepotID: w.EntrepotID, ProduitID: p.ProduitID, Quantite: qty, Servie: service, Rupture: Number(service < qty), PrixMAD: p.PrixMAD });
          if (service) movement(s, at, 'Réservation', 0, service, id);
        }
        const quantity = lines.reduce((a, x) => a + x.Servie, 0);
        const full = lines.every((x) => !x.Rupture);
        const c = carriers[Math.floor(r() * carriers.length)];
        const hours = round(0.2 + quantity * 0.14 + r() * 0.55);
        const prep = at + (4 + r() * 18) * HOUR;
        const ship = prep + (hours + 4 + r() * 13) * HOUR;
        const promise = at + (72 + (w.EntrepotID === 'WH-CAS' ? 0 : 12)) * HOUR;
        const late = r() > c.Fiabilite || r() < 0.025;
        const delivery = late ? promise + (2 + r() * 41) * HOUR : ship + Math.min((promise - ship) / HOUR, 23 + r() * 38) * HOUR;
        t.Fact_Commandes.push({ CommandeID: id, DateID: dateKey(at), CreeLe: iso(at), ClientID: client.ClientID, EntrepotID: w.EntrepotID, Statut: quantity ? 'Livrée' : 'Annulée', PromisLe: iso(promise), PreparationLe: quantity ? iso(prep) : '', PrepHeures: quantity ? hours : 0, MontantMAD: lines.reduce((a, x) => a + x.Servie * x.PrixMAD, 0) });
        t.Fact_LignesCommandes.push(...lines);
        if (!quantity) continue;
        t.Fact_Livraisons.push({ LivraisonID: `LIV-${id}`, CommandeID: id, DateID: dateKey(at), DateLivraisonID: dateKey(delivery), EntrepotID: w.EntrepotID, ClientID: client.ClientID, TransporteurID: c.TransporteurID, Suivi: `NX-${str(orderIndex, 8)}`, ExpedieLe: iso(ship), LivreLe: iso(delivery), PromisLe: iso(promise), CoutMAD: round(c.TarifBase + 7 + quantity * 1.5 + r() * 11), DelaiHeures: round((delivery - at) / HOUR), ATemps: Number(delivery <= promise), Complet: Number(full), Statut: 'Livrée' });
        pending.push({ d: ship, run: () => {
          for (const l of lines) if (l.Servie) movement(stocks.get(stockKey(w.EntrepotID, l.ProduitID)), ship, 'Expédition', -l.Servie, -l.Servie, id);
        } });
        const served = lines.find((l) => l.Servie);
        if (r() < 0.038) {
          const ret = delivery + (24 + r() * 60) * HOUR;
          const resell = r() < 0.74;
          const ref = `RET-${id}`;
          t.Fact_Retours.push({ RetourID: ref, CommandeID: id, DateID: dateKey(ret), ProduitID: served.ProduitID, EntrepotID: w.EntrepotID, Quantite: 1, Motif: resell ? 'Rétractation' : 'Endommagé', Statut: resell ? 'Réintégré' : 'Non revendable' });
          if (resell) pending.push({ d: ret, run: () => movement(stocks.get(stockKey(w.EntrepotID, served.ProduitID)), ret, 'Retour revendable', 1, 0, ref) });
        }
      }
      if (day % 10 === 7 || day === days - 1) for (const w of warehouses) for (let j = 0; j < Math.min(cfg.produits, 12); j++) {
        const p = t.Dim_Produit[(j * 13 + day) % cfg.produits];
        const s = stocks.get(stockKey(w.EntrepotID, p.ProduitID));
        const rare = r() < 0.019;
        const discrepancy = rare ? 10 + Math.floor(r() * 14) : r() < 0.13 ? (r() < 0.55 ? 1 : -1) : 0;
        const physical = Math.max(s.Reserve, s.Physique + discrepancy);
        t.Fact_Inventaires.push({ InventaireID: `INV-${str(t.Fact_Inventaires.length + 1, 6)}`, DateID: dateKey(d), EntrepotID: w.EntrepotID, ProduitID: p.ProduitID, Theorique: s.Physique, Compte: physical, Ecart: physical - s.Physique, Etiquette: Number(rare) });
      }
    }
    pending.sort((a, b) => a.d - b.d).forEach((f) => f.run());
    t.Fact_MouvementsStocks.sort((a, b) => a.Horodatage.localeCompare(b.Horodatage) || a.MouvementID.localeCompare(b.MouvementID));
    for (const s of stocks.values()) s.DateID = dateKey(state.horloge);
    calendar(t, start, end + 120 * DAY);
    N.refreshForecast(state);
    return state;
  }
  Object.assign(N, { DAY, HOUR, bounds, dateKey, iso, stamp, round, monthOf, stockKey, calendar, generate });
})(globalThis.Nexa ||= {});
