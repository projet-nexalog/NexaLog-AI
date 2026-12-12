(function (N) {
  'use strict';
  // Each definition lists the key first. A trailing question mark marks optional fields.
  const schema = {
    Dim_Date: ['Une date civile UTC', 'SI décisionnel', 'DateID:i Date:d Annee:i Mois:s Jour:i'],
    Dim_Produit: ['Une référence de catalogue', 'Approvisionnement', 'ProduitID:s Produit:s Categorie:s PrixMAD:n FournisseurID:s CodeDemo:s'],
    Dim_Client: ['Un code client fictif', 'Gestion des commandes', 'ClientID:s Ville:s Segment:s'],
    Dim_Entrepot: ['Un site logistique', 'Responsable logistique', 'EntrepotID:s Entrepot:s Zone:s Capacite:i'],
    Dim_Transporteur: ['Un transporteur fictif', 'Responsable transport', 'TransporteurID:s Transporteur:s TarifBase:n Fiabilite:n'],
    Dim_Fournisseur: ['Un fournisseur fictif', 'Approvisionnement', 'FournisseurID:s Fournisseur:s'],
    Fact_Commandes: ['Une commande', 'ERP', 'CommandeID:s DateID:i CreeLe:t ClientID:s EntrepotID:s? Statut:s PromisLe:t? PreparationLe:t? PrepHeures:n MontantMAD:n'],
    Fact_LignesCommandes: ['Un produit agrégé par commande', 'ERP', 'LineID:s CommandeID:s DateID:i ClientID:s EntrepotID:s? ProduitID:s Quantite:i Servie:i Rupture:i PrixMAD:n'],
    Fact_Livraisons: ['Une expédition par commande', 'TMS', 'LivraisonID:s CommandeID:s DateID:i DateLivraisonID:i? EntrepotID:s ClientID:s TransporteurID:s Suivi:s ExpedieLe:t LivreLe:t? PromisLe:t CoutMAD:n DelaiHeures:n? ATemps:i? Complet:i Statut:s'],
    Fact_Stocks: ['Le stock courant d’un produit sur un site', 'WMS', 'StockID:s EntrepotID:s ProduitID:s Physique:i Reserve:i Securite:i Seuil:i DateID:i'],
    Fact_MouvementsStocks: ['Une écriture de stock et/ou de réservation', 'WMS', 'MouvementID:s DateID:i Horodatage:t EntrepotID:s ProduitID:s Type:s Variation:i VariationReserve:i Reference:s'],
    Fact_Receptions: ['Une réception de produit sur un site', 'WMS', 'ReceptionID:s DateID:i ProduitID:s EntrepotID:s FournisseurID:s Quantite:i'],
    Fact_Inventaires: ['Une observation d’inventaire', 'Qualité des stocks', 'InventaireID:s DateID:i EntrepotID:s ProduitID:s Theorique:i Compte:i Ecart:i Etiquette:i?'],
    Fact_Retours: ['Un retour d’un produit de commande', 'Service retours', 'RetourID:s CommandeID:s DateID:i ProduitID:s EntrepotID:s Quantite:i Motif:s Statut:s'],
    Fact_Prevision: ['Une prévision mensuelle par produit et par site', 'Planification', 'PrevisionID:s DateID:i ProduitID:s EntrepotID:s DemandePrevue:n BorneBasse:n? BorneHaute:n?'],
  };
  const labels = {
    DateID: 'Date de référence du fait, au format AAAAMMJJ', Date: 'Date civile UTC', Annee: 'Année civile', Mois: 'Année et mois AAAA-MM', Jour: 'Jour du mois', PrixMAD: 'Prix de vente unitaire en dirhams', CodeDemo: 'Code fictif de scan', Categorie: 'Famille catalogue', Ville: 'Ville de destination', Segment: 'Segment commercial fictif', Zone: 'Région desservie', Capacite: 'Capacité journalière hypothétique de préparation', TarifBase: 'Tarif de base en MAD', Fiabilite: 'Probabilité utilisée par la simulation historique', CreeLe: 'Horodatage de saisie UTC', PromisLe: 'Échéance contractuelle simulée UTC', PreparationLe: 'Début de préparation UTC', PrepHeures: 'Heures de travail de préparation', MontantMAD: 'Montant de commande en MAD', Quantite: 'Nombre d’unités', Servie: 'Unités prises en charge et expédiées', Rupture: '1 si demande historique non satisfaite faute de stock', DateLivraisonID: 'Date réelle de livraison au format AAAAMMJJ', Suivi: 'Identifiant fictif de suivi colis', ExpedieLe: 'Horodatage d’expédition UTC', LivreLe: 'Horodatage réel de livraison UTC', CoutMAD: 'Coût de transport par expédition en MAD', DelaiHeures: 'Heures de la commande à la livraison', ATemps: '1 si livraison au plus tard à l’échéance', Complet: '1 si toutes les quantités demandées sont servies', Physique: 'Unités présentes selon le registre WMS', Reserve: 'Sous-ensemble des unités physiques engagées', Securite: 'Quantité de sécurité', Seuil: 'Seuil de réapprovisionnement en unités', Horodatage: 'Date et heure du mouvement UTC', Type: 'Nature du mouvement', Variation: 'Variation signée du physique', VariationReserve: 'Variation signée du réservé', Reference: 'Événement déclencheur', Theorique: 'Unités issues du registre avant comptage', Compte: 'Unités observées au comptage', Ecart: 'Compté moins théorique', Etiquette: '1 si écart injecté, 0 sinon, vide lors d’un ajustement manuel', Motif: 'Raison déclarée de retour', Statut: 'État métier du fait', DemandePrevue: 'Demande mensuelle prévue en unités', BorneBasse: 'Borne indicative basse tronquée à zéro', BorneHaute: 'Borne indicative haute',
  };
  const keys = { DateID: 'Dim_Date', DateLivraisonID: 'Dim_Date', ProduitID: 'Dim_Produit', ClientID: 'Dim_Client', EntrepotID: 'Dim_Entrepot', TransporteurID: 'Dim_Transporteur', FournisseurID: 'Dim_Fournisseur', CommandeID: 'Fact_Commandes' };
  const types = { s: 'Texte', i: 'Entier', n: 'Décimal', d: 'Date ISO', t: 'Date et heure ISO UTC' };
  const fields = (table) => schema[table][2].split(' ').map((spec, i) => {
    const [field, code] = spec.split(':');
    return { field, code: code[0], optional: code.endsWith('?'), primary: i === 0, target: i === 0 ? undefined : keys[field] };
  });
  function dictionary(tables) {
    return Object.keys(schema).flatMap((name) => fields(name).map((f) => ({ Table: name, Granularite: schema[name][0], Proprietaire: schema[name][1], Champ: f.field, Type: types[f.code], Description: labels[f.field] || (f.field.endsWith('ID') ? `Identifiant ${f.target || name}` : `Libellé ${f.field.toLowerCase()}`), Regle: f.primary ? 'Clé primaire, obligatoire et unique' : f.target ? `Clé étrangère → ${f.target}${f.optional ? ', vide si non applicable' : ', obligatoire'}` : f.optional ? 'Vide si non applicable' : 'Obligatoire et conforme au type', Exemple: tables[name].find((r) => r[f.field] !== '' && r[f.field] != null)?.[f.field] ?? '' })));
  }
  function checkTables(tables) {
    if (!tables || Object.keys(schema).some((k) => !Array.isArray(tables[k]))) throw new Error('Tables absentes ou format invalide.');
    const seen = Object.fromEntries(Object.keys(schema).map((name) => {
      const [{ field }] = fields(name);
      return [name, new Set(tables[name].map((r) => r?.[field]))];
    }));
    const q = { rows: 0, duplicates: 0, missing: 0, invalid: 0, fk: 0, required: 0, checkedFK: 0 };
    for (const n of Object.keys(schema)) {
      const fs = fields(n);
      q.rows += tables[n].length;
      q.duplicates += tables[n].length - seen[n].size;
      for (const row of tables[n]) for (const f of fs) {
        const v = row?.[f.field];
        q.required += Number(!f.optional);
        if (v == null || v === '') { if (!f.optional) q.missing++; continue; }
        const valid = (f.code === 'i' ? Number.isSafeInteger(v) : f.code === 'n' ? typeof v === 'number' && Number.isFinite(v) : typeof v === 'string' && v.trim() === v && (f.code === 's' || Number.isFinite(N.stamp(v))));
        if (!valid || f.target && f.code === 's' && v !== v.toUpperCase()) q.invalid++;
        if (f.target) {
          q.checkedFK++;
          if (!seen[f.target].has(v)) q.fk++;
        }
      }
    }
    return q;
  }
  function dirty(tables) {
    const copy = structuredClone(tables);
    const rows = copy.Fact_Commandes;
    const journal = [];
    for (const [type, offset, field, transform] of [
      ['Doublon exact', 0, '', (r) => rows.push({ ...r })],
      ['Valeur manquante', 10, 'ClientID', (r) => { r.ClientID = ''; }],
      ['Casse / espaces', 20, 'EntrepotID', (r) => { r.EntrepotID = ` ${r.EntrepotID.toLowerCase()} `; }],
    ]) {
      const chosen = tables.Fact_Commandes.filter((r) => r.EntrepotID).slice(offset, offset + 10);
      for (const r of chosen) {
        const row = rows.find((current) => current.CommandeID === r.CommandeID);
        transform(row);
        journal.push({ Type: type, Table: 'Fact_Commandes', Cle: r.CommandeID, Champ: field || 'Ligne entière', ReferencePropre: field ? r[field] : r.CommandeID });
      }
    }
    return { tables: copy, journal };
  }
  function repairCommands(rows, lines) {
    const clients = new Map();
    for (const row of lines) {
      if (clients.has(row.CommandeID) && clients.get(row.CommandeID) !== row.ClientID) throw new Error(`Clients contradictoires pour ${row.CommandeID}.`);
      clients.set(row.CommandeID, row.ClientID);
    }
    const exact = new Set();
    const ids = new Set();
    const commands = [];
    for (const row of rows) {
      const original = JSON.stringify(row);
      if (exact.has(original)) continue;
      exact.add(original);
      if (ids.has(row.CommandeID)) throw new Error(`Doublon non identique pour ${row.CommandeID}.`);
      ids.add(row.CommandeID);
      commands.push({ ...row, ClientID: row.ClientID.trim().toUpperCase() || clients.get(row.CommandeID) || '', EntrepotID: row.EntrepotID.trim().toUpperCase() });
    }
    return commands;
  }
  function quality(state, defect = state.cfg.defauts) {
    const clean = state.tables;
    const copy = defect ? dirty(clean) : { tables: clean, journal: [] };
    const after = { ...copy.tables, Fact_Commandes: repairCommands(copy.tables.Fact_Commandes, copy.tables.Fact_LignesCommandes) };
    const same = (a) => {
      const map = new Map(clean.Fact_Commandes.map((row) => [row.CommandeID, JSON.stringify(row)]));
      return N.ratio(a.Fact_Commandes.filter((row) => JSON.stringify(row) === map.get(row.CommandeID)).length, a.Fact_Commandes.length);
    };
    const qBefore = checkTables(copy.tables), qAfter = checkTables(after);
    const latest = Math.max(...clean.Fact_Commandes.map((o) => N.stamp(o.CreeLe)));
    const latency = Math.max(0, (N.stamp(state.cfg.fin) + N.DAY - latest) / N.DAY);
    return { qBefore, qAfter, accuracyBefore: same(copy.tables), accuracyAfter: same(after), latency, journal: copy.journal };
  }
  function validateState(state) {
    if (state?.version !== 1 || !state.cfg || !Number.isFinite(N.stamp(state.horloge)) || !Number.isSafeInteger(state.sequence) || !Array.isArray(state.audit) || !Array.isArray(state.agile?.journal) || !state.agile.debut || !state.alertes || !Array.isArray(state.decisions)) throw new Error('Sauvegarde NexaLog version 1 attendue.');
    const q = checkTables(state.tables);
    const t = state.tables;
    if (q.duplicates || q.missing || q.invalid || q.fk || !t.Dim_Produit.length || t.Dim_Entrepot.length !== 3 || t.Fact_Stocks.some((s) => s.Physique < s.Reserve || s.Reserve < 0)) throw new Error('Sauvegarde rejetée. Vérifiez les clés, les types et les quantités.');
    const totalMoves = new Map();
    for (const m of t.Fact_MouvementsStocks) {
      const key = N.stockKey(m.EntrepotID, m.ProduitID);
      const [qty, reserved] = totalMoves.get(key) || [0, 0];
      totalMoves.set(key, [qty + m.Variation, reserved + m.VariationReserve]);
    }
    for (const s of t.Fact_Stocks) {
      const [qty, reserved] = totalMoves.get(s.StockID) || [0, 0];
      if (qty !== s.Physique || reserved !== s.Reserve) throw new Error(`Registre des mouvements incohérent pour ${s.StockID}.`);
    }
    return state;
  }
  const syncCalendar = (state) => N.calendar(state.tables, N.stamp(state.cfg.debut), N.stamp(state.horloge));
  let db;
  function openDatabase() {
    if (db) return db;
    db = new Promise((resolve, reject) => {
      const request = indexedDB.open('nexalog-ai-1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('app');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return db;
  }
  async function storage(mode, value) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const write = mode === 'save';
      const tx = database.transaction('app', write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('app');
      const request = write ? store.put(value, 'state') : store.get('state');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error || request.error);
    });
  }
  function workbook(state, defects = state.cfg.defauts) {
    const book = XLSX.utils.book_new();
    const generated = defects ? dirty(state.tables) : { tables: state.tables, journal: [] };
    function append(name, rows, headers) {
      const sheet = XLSX.utils.json_to_sheet(rows, { header: headers });
      const keys = headers || Object.keys(rows[0] || {});
      sheet['!cols'] = keys.map((key) => ({ wch: Math.min(72, Math.max(key.length + 3, ...rows.slice(0, 100).map((r) => String(r[key] ?? '').length + 2))) }));
      if (keys.length && rows.length) sheet['!autofilter'] = { ref: sheet['!ref'] };
      XLSX.utils.book_append_sheet(book, sheet, name);
    }
    for (const n of Object.keys(schema)) append(n, generated.tables[n], fields(n).map((f) => f.field));
    append('Dictionnaire', dictionary(state.tables));
    append('Notice', Object.entries({ ...state.cfg, defauts: defects, source: 'Générateur NexaLog AI · données fictives', horloge: state.horloge }).map(([Parametre, Valeur]) => ({ Parametre, Valeur })));
    append('Defauts_Injectes', generated.journal, ['Type', 'Table', 'Cle', 'Champ', 'ReferencePropre']);
    return book;
  }
  function download(name, value, type) {
    const url = URL.createObjectURL(new Blob([value], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function csv(rows, headers) {
    const safe = (v) => {
      const text = String(v ?? '');
      return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`;
    };
    return [headers.map(safe).join(';'), ...rows.map((r) => headers.map((k) => safe(r[k])).join(';'))].join('\r\n');
  }
  Object.assign(N, { schema, fields, dictionary, checkTables, dirty, repairCommands, quality, validateState, syncCalendar, storage, workbook, download, csv });
})(globalThis.Nexa ||= {});
