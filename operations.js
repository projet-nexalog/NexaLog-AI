(function (N) {
  'use strict';
  const fail = (message) => { throw new Error(message); };
  const id = (state, prefix) => `${prefix}-D${String(++state.sequence).padStart(6, '0')}`;
  const at = (state, advance = 1) => { state.horloge = N.iso(N.stamp(state.horloge) + advance * N.HOUR); return N.stamp(state.horloge); };
  const lookup = (state, table, key, value) => state.tables[table].find((x) => x[key] === value);
  const stock = (state, w, p) => lookup(state, 'Fact_Stocks', 'StockID', N.stockKey(w, p));
  const orderLines = (state, o) => state.tables.Fact_LignesCommandes.filter((l) => l.CommandeID === o.CommandeID);
  const available = (s) => s ? s.Physique - s.Reserve : 0;
  const positive = (q) => Number.isSafeInteger(q) && q > 0 && q <= 1000000;
  function applyMovement(state, s, date, type, delta, reserve, ref) {
    if (!s || s.Physique + delta < s.Reserve + reserve || s.Reserve + reserve < 0) fail('Mouvement refusé. Quantités ou réservations insuffisantes.');
    s.Physique += delta;
    s.Reserve += reserve;
    s.DateID = N.dateKey(date);
    state.tables.Fact_MouvementsStocks.push({ MouvementID: `MVT-${String(state.tables.Fact_MouvementsStocks.length + 1).padStart(7, '0')}`, DateID: s.DateID, Horodatage: N.iso(date), EntrepotID: s.EntrepotID, ProduitID: s.ProduitID, Type: type, Variation: delta, VariationReserve: reserve, Reference: ref });
  }
  function trail(state, action, ref, role = 'Opérations') {
    state.audit.push({ horodatage: new Date().toISOString(), simulation: state.horloge, action, reference: ref, role });
  }
  const routeKm = {
    'WH-CAS': [18, 342, 243, 91, 295, 465],
    'WH-TNG': [342, 16, 578, 250, 315, 806],
    'WH-MRK': [243, 578, 14, 325, 530, 252],
  };
  const cityOrder = ['Casablanca', 'Tanger', 'Marrakech', 'Rabat', 'Fès', 'Agadir'];
  const standard = [35, 30, 20, 15];
  function routes(state, lines, city, promise = 72, weights = standard) {
    if (!Number.isFinite(promise) || promise < 1 || promise > 168) fail('Délai promis attendu entre 1 et 168 heures.');
    if (weights.length !== 4 || weights.some((w) => !Number.isFinite(w) || w < 0) || Math.abs(weights.reduce((a, b) => a + b, 0) - 100) > 1e-6) fail('La somme des pondérations doit être égale à 100 %.');
    if (!cityOrder.includes(city) || !lines.length) fail('Précisez une destination et au moins un produit.');
    const t = state.tables;
    const open = t.Fact_Commandes.filter((o) => ['Confirmée', 'En préparation'].includes(o.Statut));
    const stockIndex = new Map(t.Fact_Stocks.map((s) => [s.StockID, s]));
    const all = t.Dim_Entrepot.map((w) => {
      const key = w.EntrepotID;
      const km = routeKm[key][cityOrder.indexOf(city)];
      const load = Math.min(1.5, (open.filter((o) => o.EntrepotID === key).length + ({ 'WH-CAS': 76, 'WH-TNG': 15, 'WH-MRK': 27 })[key]) / w.Capacite);
      const cost = N.round(24 + (key === 'WH-CAS' ? 9 : 0) + km * (key === 'WH-TNG' ? 0.045 : 0.067) + lines.reduce((a, l) => a + l.Quantite, 0) * 1.5);
      const delay = N.round(10 + km / 20 + load * 24);
      const deficits = lines.filter((l) => available(stockIndex.get(N.stockKey(key, l.ProduitID))) < l.Quantite).map((l) => l.ProduitID);
      const reason = deficits.length ? `Stock insuffisant · ${deficits.join(', ')}` : delay > promise ? 'Délai supérieur à la promesse' : '';
      return { key, name: w.Entrepot, km, load, cost, delay, reason, score: null };
    });
    const valid = all.filter((w) => !w.reason);
    const metrics = ['delay', 'cost', 'km', 'load'];
    const extents = metrics.map((m) => [Math.min(...valid.map((x) => x[m])), Math.max(...valid.map((x) => x[m]))]);
    for (const w of valid) {
      w.components = metrics.map((m, i) => { const [lo, hi] = extents[i]; return hi === lo ? 0 : (w[m] - lo) / (hi - lo); });
      w.score = w.components.reduce((sum, component, i) => sum + component * weights[i] / 100, 0);
    }
    const best = [...valid].sort((a, b) => a.score - b.score || a.delay - b.delay || a.key.localeCompare(b.key))[0];
    const base = [...valid].sort((a, b) => a.km - b.km || a.key.localeCompare(b.key))[0];
    return { all, best, base };
  }
  function normalizeLines(state, lines) {
    const counts = new Map();
    for (const l of lines) {
      if (!positive(l.Quantite) || !lookup(state, 'Dim_Produit', 'ProduitID', l.ProduitID)) fail('Produit ou quantité invalide.');
      counts.set(l.ProduitID, (counts.get(l.ProduitID) || 0) + l.Quantite);
      if (!positive(counts.get(l.ProduitID))) fail('Quantité totale excessive.');
    }
    if (!counts.size) fail('Ajoutez au moins une ligne.');
    return [...counts].map(([ProduitID, Quantite]) => ({ ProduitID, Quantite }));
  }
  function saveOrder(state, data) {
    const { clientID, lines, existing, confirm, warehouse, promise = 72, weights, role } = data;
    const client = lookup(state, 'Dim_Client', 'ClientID', clientID);
    if (!client) fail('Client inconnu.');
    if (existing && existing.Statut !== 'Brouillon') fail('Seul un brouillon est modifiable.');
    const items = normalizeLines(state, lines);
    const rec = confirm ? routes(state, items, client.Ville, promise, weights) : null;
    const chosen = confirm ? (warehouse ? rec.all.find((w) => w.key === warehouse && !w.reason) : rec.best) : null;
    if (confirm && !chosen) fail('Confirmation refusée. Aucun entrepôt choisi ne satisfait le stock et le délai promis.');
    const date = at(state);
    const key = N.dateKey(date);
    const order = existing || { CommandeID: id(state, 'CMD'), CreeLe: N.iso(date), DateID: key };
    Object.assign(order, { ClientID: clientID, EntrepotID: chosen?.key || '', Statut: confirm ? 'Confirmée' : 'Brouillon', PromisLe: chosen ? N.iso(date + Math.min(promise, Math.ceil(chosen.delay + 4)) * N.HOUR) : '', PreparationLe: '', PrepHeures: 0, MontantMAD: 0 });
    if (!existing) state.tables.Fact_Commandes.push(order);
    else state.tables.Fact_LignesCommandes = state.tables.Fact_LignesCommandes.filter((l) => l.CommandeID !== order.CommandeID);
    items.forEach((l, i) => {
      const p = lookup(state, 'Dim_Produit', 'ProduitID', l.ProduitID);
      state.tables.Fact_LignesCommandes.push({ LineID: `${order.CommandeID}-${i + 1}`, CommandeID: order.CommandeID, DateID: order.DateID, ClientID: clientID, EntrepotID: order.EntrepotID, ...l, Servie: 0, Rupture: 0, PrixMAD: p.PrixMAD });
      order.MontantMAD += p.PrixMAD * l.Quantite;
      if (chosen) applyMovement(state, stock(state, chosen.key, l.ProduitID), date, 'Réservation', 0, l.Quantite, order.CommandeID);
    });
    if (chosen) state.decisions.push({ reference: order.CommandeID, recommande: rec.best.key, choisi: chosen.key, date: state.horloge });
    trail(state, order.Statut, order.CommandeID, role);
    return order;
  }
  function transition(state, order, action, options = {}) {
    const allowed = { préparer: ['Confirmée'], annuler: ['Brouillon', 'Confirmée', 'En préparation'], expédier: ['En préparation'], livrer: ['Expédiée'] };
    if (!order || !allowed[action]?.includes(order.Statut)) fail('Transition de commande non autorisée.');
    const lines = orderLines(state, order);
    const c = lookup(state, 'Dim_Transporteur', 'TransporteurID', options.carrier);
    const l = lookup(state, 'Fact_Livraisons', 'CommandeID', order.CommandeID);
    if (action === 'expédier' && !c) fail('Choisissez un transporteur.');
    if (action === 'livrer' && (!l || !Number.isFinite(options.heures) || options.heures < 1 || options.heures > 240)) fail('Saisissez un délai de simulation compris entre 1 et 240 h.');
    const date = at(state, action === 'livrer' ? options.heures : 1);
    const key = N.dateKey(date);
    if (action === 'préparer') {
      order.PreparationLe = N.iso(date);
      order.Statut = 'En préparation';
    }
    if (action === 'annuler') {
      if (order.EntrepotID) for (const i of lines) applyMovement(state, stock(state, order.EntrepotID, i.ProduitID), date, 'Libération', 0, -i.Quantite, order.CommandeID);
      order.Statut = 'Annulée';
    }
    if (action === 'expédier') {
      const shipment = transportEstimate(state, order, c);
      for (const i of lines) {
        applyMovement(state, stock(state, order.EntrepotID, i.ProduitID), date, 'Expédition', -i.Quantite, -i.Quantite, order.CommandeID);
        i.Servie = i.Quantite;
      }
      order.Statut = 'Expédiée';
      order.PrepHeures = N.round(Math.max(0.1, (date - N.stamp(order.PreparationLe)) / N.HOUR));
      state.tables.Fact_Livraisons.push({ LivraisonID: `LIV-${order.CommandeID}`, CommandeID: order.CommandeID, DateID: order.DateID, DateLivraisonID: null, EntrepotID: order.EntrepotID, ClientID: order.ClientID, TransporteurID: c.TransporteurID, Suivi: `NX-${order.CommandeID}`, ExpedieLe: N.iso(date), LivreLe: '', PromisLe: order.PromisLe, CoutMAD: shipment.cout, DelaiHeures: null, ATemps: null, Complet: 1, Statut: 'En transit' });
    }
    if (action === 'livrer') {
      Object.assign(l, { DateLivraisonID: key, LivreLe: N.iso(date), DelaiHeures: N.round((date - N.stamp(order.CreeLe)) / N.HOUR), ATemps: Number(date <= N.stamp(l.PromisLe)), Statut: 'Livrée' });
      order.Statut = 'Livrée';
    }
    trail(state, action, order.CommandeID, options.role);
  }
  function transportEstimate(state, order, carrier) {
    const client = lookup(state, 'Dim_Client', 'ClientID', order.ClientID);
    const km = routeKm[order.EntrepotID][cityOrder.indexOf(client.Ville)];
    const qty = orderLines(state, order).reduce((a, l) => a + l.Quantite, 0);
    return { cout: N.round(carrier.TarifBase + 0.055 * km + 1.5 * qty), delai: Math.ceil(10 + km / 25 + (1 - carrier.Fiabilite) * 18), km };
  }
  function stockOperation(state, { w, p, type, q, destination, role }) {
    const s = stock(state, w, p);
    if (!s || (type === 'Ajustement' ? !Number.isSafeInteger(q) || q < 0 || q > 1000000 : !positive(q))) fail('Produit, site ou quantité invalide.');
    const target = destination ? stock(state, destination, p) : null;
    if (!['Réception', 'Ajustement', 'Transfert', 'Sortie', 'Réservation', 'Libération'].includes(type)) fail('Opération WMS inconnue.');
    if (type === 'Transfert' && (!target || target === s)) fail('Choisissez un autre entrepôt de destination.');
    if (['Transfert', 'Sortie', 'Réservation'].includes(type) && q > available(s)) fail('Stock disponible insuffisant.');
    if (type === 'Ajustement' && q < s.Reserve) fail('Le comptage est inférieur aux réservations.');
    if (type === 'Libération') {
      const manual = state.tables.Fact_MouvementsStocks.filter((m) => m.ProduitID === p && m.EntrepotID === w && m.Reference.startsWith('WMS-')).reduce((a, m) => a + m.VariationReserve, 0);
      if (q > manual) fail('Seules les réservations WMS manuelles peuvent être libérées ici.');
    }
    const date = at(state);
    const ref = id(state, type === 'Réception' ? 'REC' : type === 'Ajustement' ? 'INV' : 'WMS');
    if (type === 'Réception') state.tables.Fact_Receptions.push({ ReceptionID: ref, DateID: N.dateKey(date), ProduitID: p, EntrepotID: w, FournisseurID: lookup(state, 'Dim_Produit', 'ProduitID', p).FournisseurID, Quantite: q });
    if (type === 'Ajustement') state.tables.Fact_Inventaires.push({ InventaireID: ref, DateID: N.dateKey(date), EntrepotID: w, ProduitID: p, Theorique: s.Physique, Compte: q, Ecart: q - s.Physique, Etiquette: null });
    const deltas = { Réception: q, Ajustement: q - s.Physique, Transfert: -q, Sortie: -q };
    applyMovement(state, s, date, type, deltas[type] ?? 0, type === 'Réservation' ? q : type === 'Libération' ? -q : 0, ref);
    if (type === 'Transfert') applyMovement(state, target, date, 'Transfert entrant', q, 0, ref);
    trail(state, type, ref, role);
    return ref;
  }
  function recordReturn(state, { order, p, q, reason, role }) {
    const item = order && orderLines(state, order).find((l) => l.ProduitID === p);
    const already = order ? state.tables.Fact_Retours.filter((r) => r.CommandeID === order.CommandeID && r.ProduitID === p).reduce((a, r) => a + r.Quantite, 0) : 0;
    if (order?.Statut !== 'Livrée' || !positive(q) || !item || q + already > item.Servie || !String(reason).trim()) fail('Retour impossible. Vérifiez la livraison, le motif et la quantité restante.');
    const r = { RetourID: id(state, 'RET'), CommandeID: order.CommandeID, DateID: N.dateKey(at(state)), ProduitID: p, EntrepotID: order.EntrepotID, Quantite: q, Motif: String(reason).trim().slice(0, 120), Statut: 'À contrôler' };
    state.tables.Fact_Retours.push(r);
    trail(state, 'Retour enregistré', r.RetourID, role);
    return r;
  }
  function inspectReturn(state, entry, resell, role) {
    if (entry?.Statut !== 'À contrôler') fail('Ce retour a déjà été contrôlé.');
    entry.Statut = resell ? 'Réintégré' : 'Non revendable';
    const date = at(state);
    if (resell) applyMovement(state, stock(state, entry.EntrepotID, entry.ProduitID), date, 'Retour revendable', entry.Quantite, 0, entry.RetourID);
    trail(state, entry.Statut, entry.RetourID, role);
  }
  Object.assign(N, { id, lookup, stock, orderLines, available, applyMovement, trail, routes, standard, normalizeLines, saveOrder, transition, transportEstimate, stockOperation, recordReturn, inspectReturn, routeKm, cityOrder });
})(globalThis.Nexa ||= {});
