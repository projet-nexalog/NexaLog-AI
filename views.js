(function (N) {
  'use strict';

  const paths = {
    home: '<path d="M3 10l9-7 9 7v10H3zM9 20v-7h6v7"/>',
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    cart: '<path d="M3 3h2l2 12h12l2-8H6M8 20h.01M18 20h.01"/>',
    box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10m-4-16 8 4"/>',
    truck: '<path d="M2 6h12v11H2zm12 4h4l4 4v3h-8M6 19h.01M18 19h.01"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    return: '<path d="M9 10l-5-5 5-5" transform="translate(0 6)"/><path d="M4 11h11a5 5 0 0 1 0 10h-3"/>',
    spark: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5zM5 3v4m-2-2h4"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    kanban: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v7m4-7v9m4-9v4"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    code: '<path d="m8 6-5 6 5 6m8-12 5 6-5 6m-2-14-4 16"/>',
    network: '<path d="M12 7v5M5 17v-5h14v5"/><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/>',
    play: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
    chart: '<path d="M3 3v18h18M7 16v-5m5 5V7m5 9v-7"/>',
    clipboard: '<path d="M8 5H5v16h14V5h-3M9 12h6m-6 4h6"/><rect x="8" y="3" width="8" height="4" rx="1"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    moon: '<path d="M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>',
    bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 6-3 8h18c0-2-3-1-3-8m-8 11a2 2 0 0 0 4 0"/>',
    plus: '<path d="M12 5v14m-7-7h14"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="m12 3 10 17H2zm0 5v5m0 3h.01"/>',
    check: '<path d="m4 13 5 5L20 7"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',
    scan: '<path d="M3 7V3h4m10 0h4v4M3 17v4h4m14-4v4h-4M6 12h12"/>',
    money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
    upload: '<path d="M12 17V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',
    edit: '<path d="m14 6 4 4M5 15 17 3l4 4L9 19l-5 1z"/>',
    sort: '<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',
    filter: '<path d="M4 7h16m-13 5h10m-7 5h4"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  };

  const icon = (name, size = '') => `<svg class="icon ${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.box}</svg>`;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const f2 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const num = (v) => v == null ? '—' : nf.format(v);
  const dec = (v) => v == null ? '—' : f2.format(v);
  const pct = (v) => v == null ? '—' : `${num(v * 100)}\u00a0%`;
  const amount = (v) => v == null ? '—' : `${dec(v)}\u00a0MAD`;
  const humanDate = (v, time = false) => v ? new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(new Date(v)) : '—';
  const fromKey = (v) => { const k = String(v); return `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`; };
  const monthLabel = (v) => new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${v}-01`));
  const button = (text, id, type = '', symbol = '') => `<button type="button" id="${id}" class="btn ${type}">${symbol ? icon(symbol, 'sm') : ''}${esc(text)}</button>`;
  const link = (text, href, type = '', symbol = '') => `<a class="btn ${type}" href="${esc(href)}">${symbol ? icon(symbol, 'sm') : ''}${esc(text)}</a>`;
  const pill = (text, type = '') => `<span class="pill ${type}">${esc(text)}</span>`;

  function badge(status) {
    const valid = ['Livrée', 'Réintégré', 'Confirmée', 'Terminé', 'Validée', 'Admissible', 'Stable'];
    const warn = ['En préparation', 'À contrôler', 'En transit', 'En cours', 'Sous seuil', 'Surstock', 'À vérifier'];
    const bad = ['Annulée', 'Rupture', 'Non revendable', 'Critique', 'En retard'];
    return pill(status, valid.includes(status) ? 'green' : warn.includes(status) ? 'amber' : bad.includes(status) ? 'red' : status === 'Expédiée' ? 'blue' : '');
  }

  const option = (value, label, selected = false) => `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
  const field = (label, inputEl) => `<label class="field">${esc(label)}${inputEl}</label>`;
  const input = (name, type, value = '', attrs = '') => `<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
  const select = (name, options, attrs = '') => `<select name="${name}" ${attrs}>${options}</select>`;
  const cardHead = (title, desc = '', extra = '') => `<div class="panel-head"><div><h2>${esc(title)}</h2>${desc ? `<p>${esc(desc)}</p>` : ''}</div>${extra}</div>`;
  const heading = (title, desc = '', extra = '', area = '') => `<div class="heading"><div>${area ? `<p class="heading-kicker">${esc(area)}</p>` : ''}<h1>${esc(title)}</h1>${desc ? `<p class="sub">${esc(desc)}</p>` : ''}</div>${extra ? `<div class="actions">${extra}</div>` : ''}</div>`;
  const chartPanel = (id, title, subtitle, extra = '', type = '') => `<section class="panel">${cardHead(title, subtitle, extra)}<div class="chart-wrap ${type}"><canvas id="${id}" aria-label="${esc(title)}" role="img"></canvas></div></section>`;

  const ruledStrip = (items, label = 'Indicateurs clés') => `<section class="panel ruled-strip" aria-label="${esc(label)}">${items.map((it) => {
    const inner = `<span class="ruled-label">${esc(it.label)}</span><span class="ruled-val num" ${it.id ? `id="${esc(it.id)}"` : ''}>${esc(it.value)}</span><span class="ruled-note">${it.badge || ''}${esc(it.note || '')}</span>`;
    return it.jump ? `<button type="button" class="ruled-item" data-jump="${esc(it.jump)}">${inner}</button>` : `<div class="ruled-item">${inner}</div>`;
  }).join('')}</section>`;

  const html = (value, wrap = false, isNum = false) => ({ html: value, wrap, isNum });

  function cellTable(headers, rows, numericCols = []) {
    const numSet = new Set(numericCols);
    return `<div class="tablewrap" tabindex="0" role="region" aria-label="Tableau défilable"><table class="data-table"><thead><tr>${headers.map((h, idx) => `<th scope="col"${numSet.has(idx) ? ' class="is-num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((c, idx) => {
      const obj = c && typeof c === 'object' ? c : null;
      const cls = [obj?.wrap ? 'wrap' : '', (numSet.has(idx) || obj?.isNum) ? 'is-num num' : ''].filter(Boolean).join(' ');
      return `<td${cls ? ` class="${cls}"` : ''}>${obj ? (obj.html || '—') : esc(c ?? '—')}</td>`;
    }).join('')}</tr>`).join('') : `<tr><td class="empty" colspan="${headers.length}">Aucune donnée dans ce périmètre.</td></tr>`}</tbody></table></div>`;
  }

  const rowButton = (value, label = value) => `<button type="button" class="link-button" data-row="${esc(value)}">${esc(label)}</button>`;
  const copyId = (value, label = value) => `<span class="copy-id">${rowButton(value, label)}<button type="button" class="copy-btn" data-copy="${esc(value)}" aria-label="Copier ${esc(value)}">Copier</button></span>`;

  function interactiveTable(host, opts) {
    if (!host) return null;
    let currentRows = opts.rows || [];
    const cols = opts.cols || [];
    const filters = opts.filters || [];
    const action = opts.action;
    const limit = opts.limit || 12;
    const hasSearch = opts.search !== false;
    const rowKeyFn = opts.rowKey || ((r) => r[cols[0]?.key]);

    let page = 0;
    let sorted = { key: '', order: 1 };
    let compact = Boolean(opts.compact);
    let freshKey = opts.freshKey || '';
    let highlightKeys = new Set(opts.highlightKeys || []);

    if (opts.mobileCards) host.classList.add('mobile-card-list');

    const controlsHtml = filters.map((f) => select(f.key, option('', f.label) + f.values.map((v) => option(v, v)).join(''), `aria-label="${esc(f.label)}"`)).join('');
    const densityBtn = opts.compactToggle ? `<button type="button" class="btn small" data-density aria-pressed="${compact}">${compact ? 'Vue standard' : 'Vue compacte'}</button>` : '';
    const toolsBar = (hasSearch || filters.length || opts.compactToggle)
      ? `<div class="tabletools"><div class="tabletools-filters">${hasSearch ? '<input type="search" aria-label="Rechercher dans le tableau" placeholder="Rechercher…">' : ''}${controlsHtml}</div>${densityBtn}</div>`
      : '';

    host.innerHTML = `${toolsBar}<div class="tablewrap" tabindex="0" role="region" aria-label="Tableau défilable"><table class="data-table${compact ? ' is-compact' : ''}"><thead><tr>${cols.map((c) => `<th scope="col"${c.isNum ? ' class="is-num"' : ''}><button type="button" data-sort="${esc(c.key)}">${esc(c.title)} ${icon('sort', 'sm')}</button></th>`).join('')}</tr></thead><tbody></tbody></table></div><div class="pager"><span data-summary></span><div class="pager-controls"><button type="button" class="icon-btn" data-page="-1" aria-label="Page précédente">${icon('left', 'sm')}</button><span data-count></span><button type="button" class="icon-btn" data-page="1" aria-label="Page suivante">${icon('chevron', 'sm')}</button></div></div>`;

    const tableEl = host.querySelector('.data-table');
    const tbody = host.querySelector('tbody');
    const inputEl = host.querySelector('input[type="search"]');
    const filterEls = [...host.querySelectorAll('select')];
    const normalize = (x) => String(x ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    let searchable = currentRows.map((r) => [r, normalize(cols.map((c) => r[c.key]).join(' '))]);

    function renderBody(animateFlip = false) {
      const needle = normalize(inputEl?.value.trim() || '');
      const selected = searchable
        .filter(([r, s]) => (!needle || s.includes(needle)) && filterEls.every((sel) => !sel.value || String(r[sel.name]) === sel.value))
        .map(([r]) => r);

      if (sorted.key) {
        selected.sort((a, b) => sorted.order * (
          typeof a[sorted.key] === 'number' && typeof b[sorted.key] === 'number'
            ? a[sorted.key] - b[sorted.key]
            : String(a[sorted.key] ?? '').localeCompare(String(b[sorted.key] ?? ''), 'fr', { numeric: true })
        ));
      }

      const pages = Math.max(1, Math.ceil(selected.length / limit));
      page = Math.min(page, pages - 1);
      const items = selected.slice(page * limit, (page + 1) * limit);

      const paint = () => {
        tbody.innerHTML = items.length ? items.map((r) => {
          const key = String(rowKeyFn(r) ?? '');
          const cls = [
            key && key === freshKey ? 'is-fresh' : '',
            key && highlightKeys.has(key) ? 'is-kpi-flash' : '',
          ].filter(Boolean).join(' ');
          return `<tr data-key="${esc(key)}"${cls ? ` class="${cls}"` : ''}>${cols.map((c) => {
            const tdCls = [c.wrap ? 'wrap' : '', c.isNum ? 'is-num num' : ''].filter(Boolean).join(' ');
            const roleAttr = c.role ? ` data-col-role="${esc(c.role)}"` : '';
            return `<td${tdCls ? ` class="${tdCls}"` : ''}${roleAttr}>${c.format ? c.format(r) : esc(r[c.key] ?? '—')}</td>`;
          }).join('')}</tr>`;
        }).join('') : `<tr><td class="empty" colspan="${cols.length}">Aucun résultat.</td></tr>`;
      };

      if (animateFlip && N.motion?.flipRows) N.motion.flipRows(tbody, paint);
      else paint();

      host.querySelector('[data-summary]').textContent = `${num(selected.length)}\u00a0résultat${selected.length === 1 ? '' : 's'}`;
      host.querySelector('[data-count]').textContent = `${page + 1} / ${pages}`;
      host.querySelector('[data-page="-1"]').disabled = page === 0;
      host.querySelector('[data-page="1"]').disabled = page >= pages - 1;
      for (const b of host.querySelectorAll('[data-sort]')) {
        b.closest('th').setAttribute('aria-sort', b.dataset.sort === sorted.key ? (sorted.order === 1 ? 'ascending' : 'descending') : 'none');
      }
      N.motion?.observeTables(host);
    }

    host.addEventListener('input', (e) => {
      if (e.target === inputEl || filterEls.includes(e.target)) {
        page = 0;
        renderBody(false);
      }
    });

    host.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) {
        const val = copyBtn.dataset.copy;
        navigator.clipboard?.writeText(val).catch(() => {});
        copyBtn.textContent = 'Copié';
        copyBtn.classList.add('is-copied');
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.textContent = 'Copier';
            copyBtn.classList.remove('is-copied');
          }
        }, 1000);
        return;
      }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.density !== undefined) {
        compact = !compact;
        tableEl.classList.toggle('is-compact', compact);
        b.setAttribute('aria-pressed', String(compact));
        b.textContent = compact ? 'Vue standard' : 'Vue compacte';
        return;
      }
      if (b.dataset.sort) {
        const key = b.dataset.sort;
        sorted = { key, order: sorted.key === key ? -sorted.order : 1 };
        page = 0;
        renderBody(true);
      }
      if (b.dataset.page) {
        page += Number(b.dataset.page);
        renderBody(false);
      }
      if (b.dataset.row && action) {
        action(b.dataset.row, b);
      }
    });

    renderBody(false);

    return {
      updateRows(nextRows, extra = {}) {
        currentRows = nextRows || [];
        searchable = currentRows.map((r) => [r, normalize(cols.map((c) => r[c.key]).join(' '))]);
        if (extra.freshKey !== undefined) freshKey = extra.freshKey;
        if (extra.highlightKeys !== undefined) highlightKeys = new Set(extra.highlightKeys);
        renderBody(false);
        if (freshKey) setTimeout(() => { freshKey = ''; }, 1300);
        if (highlightKeys.size) setTimeout(() => { highlightKeys.clear(); }, 1100);
      },
      setFilter(name, val) {
        const sel = filterEls.find((s) => s.name === name);
        if (sel) { sel.value = val; page = 0; renderBody(false); }
      },
      setSearch(val) {
        if (inputEl) { inputEl.value = val; page = 0; renderBody(false); }
      },
    };
  }

  function themeColors() {
    const style = getComputedStyle(document.documentElement);
    const v = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    const dark = document.documentElement.dataset.theme === 'dark';
    return {
      dark,
      coral: v('--accent-coral', '#b74619'),
      bg: v('--bg', dark ? '#060F20' : '#EBF0F3'),
      s1: v('--s1', dark ? '#0B1A33' : '#FBFCFD'),
      s2: v('--s2', dark ? '#112548' : '#FFFFFF'),
      ink: v('--ink', dark ? '#EAF1FB' : '#0A1B3D'),
      ink2: v('--ink-2', dark ? '#A9B8D0' : '#44546F'),
      ink3: v('--ink-3', dark ? '#8C9EBA' : '#4D5C75'),
      line: v('--line', dark ? 'rgba(160,190,235,0.14)' : '#D5DDE5'),
      cobalt: v('--cobalt', dark ? '#68A8FF' : '#0B5FD1'),
      marine: v('--marine', dark ? '#123468' : '#0C2A5C'),
      marineInk: v('--marine-ink', '#EAF1FB'),
      emerald: v('--emerald', dark ? '#2FD3A7' : '#07785E'),
      amber: v('--amber-ui', dark ? '#F0B13A' : '#AD6600'),
      signal: v('--signal', dark ? '#FF8C86' : '#BC2722'),
    };
  }

  const endLabelsPlugin = {
    id: 'nexaEndLabels',
    afterDatasetsDraw(chart) {
      if (chart.config.type === 'bar') return;
      const { ctx, data, chartArea } = chart;
      if (!chartArea) return;
      ctx.save();
      ctx.font = '600 12px "Public Sans", sans-serif';
      ctx.textBaseline = 'middle';
      const placed = [];
      for (let i = 0; i < data.datasets.length; i++) {
        const ds = data.datasets[i];
        if (ds.hideEndLabel) continue;
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) continue;
        let pt;
        for (let j = meta.data.length - 1; j >= 0; j--) {
          if (ds.data[j] != null && meta.data[j]) { pt = meta.data[j]; break; }
        }
        if (!pt) continue;
        let y = Math.max(chartArea.top + 8, Math.min(chartArea.bottom - 8, pt.y));
        for (const py of placed) {
          if (Math.abs(y - py) < 15) y = py + 15;
        }
        y = Math.min(chartArea.bottom - 8, y);
        placed.push(y);
        ctx.fillStyle = ds.borderColor;
        ctx.fillText(ds.label, chartArea.right + 8, y);
      }
      ctx.restore();
    },
  };

  const crosshairPlugin = {
    id: 'nexaCrosshair',
    afterDatasetsDraw(chart) {
      const active = chart.tooltip?.getActiveElements?.();
      if (!active?.length) return;
      const x = active[0].element.x;
      const { ctx, chartArea } = chart;
      ctx.save();
      ctx.strokeStyle = themeColors().ink3;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    },
  };

  let charts = [];
  const chartRegistry = new Map();

  function clearCharts() {
    for (const entry of chartRegistry.values()) {
      entry.observer?.disconnect();
      entry.chart?.destroy();
    }
    chartRegistry.clear();
    charts = [];
  }

  function resolveSeriesColor(colorToken, tc) {
    if (!colorToken || colorToken === 'cobalt') return tc.cobalt;
    if (colorToken === 'coral') return tc.coral;
    if (colorToken === 'ink2') return tc.ink2;
    if (colorToken === 'emerald') return tc.emerald;
    if (colorToken === 'amber') return tc.amber;
    if (colorToken === 'signal') return tc.signal;
    return colorToken;
  }

  function buildDatasets(datasets, tc) {
    return datasets.map((ds) => {
      const color = resolveSeriesColor(ds.colorKey || ds.borderColor, tc);
      return { ...ds, borderColor: color, backgroundColor: color, pointBackgroundColor: color, fill: ds.fill === '-1' ? '-1' : false };
    });
  }

  function buildChartOptions(settings, tc, animDuration) {
    const reduce = !N.motion?.enabled();
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: reduce || !animDuration ? false : { duration: animDuration, easing: 'easeOutCubic' },
      layout: { padding: { right: settings.rightPad ?? (settings.type === 'bar' ? 12 : 92), top: 6, bottom: 0, left: 0 } },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tc.marine,
          titleColor: tc.marineInk,
          bodyColor: tc.marineInk,
          borderColor: tc.cobalt,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 6,
          titleFont: { family: 'Public Sans', size: 12, weight: '600' },
          bodyFont: { family: 'Public Sans', size: 12 },
          callbacks: settings.format ? { label: (ctx) => `${ctx.dataset.label} : ${settings.format(ctx.parsed.y)}` } : {},
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: tc.line }, ticks: { color: tc.ink3, maxTicksLimit: settings.ticks || 9, font: { size: 12 }, maxRotation: 0 } },
        y: { min: settings.min, max: settings.max, beginAtZero: settings.zero, border: { display: false }, ticks: { color: tc.ink3, maxTicksLimit: 5, callback: settings.format || ((v) => num(v)), font: { size: 12 } }, grid: { color: tc.line } },
      },
    };
  }

  function plot(id, labels, datasets, settings = {}) {
    const canvas = document.getElementById(id);
    if (!canvas) return null;
    if (!globalThis.Chart) { canvas.replaceWith(document.createTextNode('Bibliothèque graphique indisponible.')); return null; }

    const describe = settings.format || num;
    canvas.setAttribute('aria-description', labels.map((label,i) =>
      label + ' — ' + datasets.map(ds => ds.label + ' ' + (ds.data[i] == null ? '—' : describe(ds.data[i]))).join(', ')
    ).join('. '));
    const existing = chartRegistry.get(id);
    if (existing && existing.canvas === canvas) {
      const tc = themeColors();
      existing.settings = settings;
      existing.rawDatasets = datasets;
      existing.chart.data.labels = labels;
      existing.chart.data.datasets = buildDatasets(datasets, tc);
      existing.chart.options = buildChartOptions(settings, tc, settings.animate ? 300 : 0);
      existing.chart.update(N.motion?.enabled() && settings.animate ? undefined : 'none');
      return existing.chart;
    }

    if (existing) {
      existing.observer?.disconnect();
      existing.chart?.destroy();
      chartRegistry.delete(id);
    }

    const tc = themeColors();
    const shouldAnimateEntry = N.motion?.enabled();
    const chart = new Chart(canvas, {
      type: settings.type || 'line',
      data: { labels, datasets: buildDatasets(datasets, tc) },
      options: buildChartOptions(settings, tc, shouldAnimateEntry ? (settings.type === 'bar' ? 360 : 700) : 0),
      plugins: [endLabelsPlugin, crosshairPlugin],
    });

    let observer;
    if (shouldAnimateEntry && globalThis.IntersectionObserver && canvas.getBoundingClientRect().top > window.innerHeight) {
      // Animate on first scroll entry
      chart.options.animation = false;
      chart.update('none');
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (N.motion?.enabled()) {
          chart.options.animation = { duration: settings.type === 'bar' ? 360 : 700, easing: 'easeOutCubic' };
          chart.reset();
          chart.update();
        }
      }, { threshold: 0.2 });
      observer.observe(canvas);
    }

    chartRegistry.set(id, { canvas, chart, settings, rawDatasets: datasets, observer });
    charts = [...chartRegistry.values()].map((e) => e.chart);
    return chart;
  }

  function rethemeCharts() {
    const tc = themeColors();
    for (const entry of chartRegistry.values()) {
      entry.chart.data.datasets = buildDatasets(entry.rawDatasets, tc);
      entry.chart.options = buildChartOptions(entry.settings, tc, 0);
      entry.chart.update('none');
    }
  }

  const line = (label, data, colorKey = 'cobalt', extra = {}) => ({
    label,
    data,
    colorKey,
    borderColor: resolveSeriesColor(colorKey, themeColors()),
    tension: 0.28,
    borderWidth: 1.5,
    pointRadius: data.length === 1 ? 3 : 0,
    pointHoverRadius: 4,
    spanGaps: false,
    fill: false,
    ...extra,
  });

  const warehouseOptions = (s, selected, all = '') => (all ? option('', all, !selected) : '') + s.tables.Dim_Entrepot.map((w) => option(w.EntrepotID, w.Entrepot, selected === w.EntrepotID)).join('');
  const productOptions = (s, selected, all = '') => (all ? option('', all, !selected) : '') + s.tables.Dim_Produit.map((p) => option(p.ProduitID, `${p.ProduitID} — ${p.Produit}`, selected === p.ProduitID)).join('');
  const citiesOptions = () => N.cityOrder.map((c) => option(c, c)).join('');

  Object.assign(N, {
    icon, esc, num, dec, pct, amount, humanDate, fromKey, monthLabel,
    button, link, pill, badge, option, field, input, select, cardHead, heading, chartPanel, ruledStrip,
    cellTable, html, interactiveTable, rowButton, copyId, themeColors, clearCharts, plot, rethemeCharts, line,
    warehouseOptions, productOptions, citiesOptions,
  });
})(globalThis.Nexa ||= {});
