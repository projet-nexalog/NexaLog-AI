(function (N) {
  'use strict';

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const toolbar = document.getElementById('toolbar');
  const topButton = document.getElementById('back-to-top');
  const stickyBand = document.getElementById('sticky-kpi-band');

  const scrollPositions = new Map();
  let pageTargets = [];
  let sectionBar;
  let sideToc;
  let activeSection;
  let scrollFrame;
  let spyObserver;
  let revealObserver;
  let sentinelObserver;
  let currentRoutePage = 'dashboard';

  function getReducedPref() {
    try { return localStorage.getItem('nexalog-reduce-motion') === 'true'; } catch { return false; }
  }

  function enabled() {
    return !(preference.matches || getReducedPref() || Boolean(navigator.webdriver));
  }

  function syncReduceMotionAttr() {
    const reduced = !enabled();
    if (reduced) root.dataset.reduceMotion = 'true';
    else delete root.dataset.reduceMotion;
    window.dispatchEvent(new Event('motionchange'));
  }

  function setReducedPref(value) {
    try { localStorage.setItem('nexalog-reduce-motion', value ? 'true' : 'false'); } catch {}
    syncReduceMotionAttr();
    if (!enabled()) cancelRunningAnimations();
  }

  function cancelRunningAnimations() {
    const main = document.getElementById('main');
    if (main) {
      for (const a of main.getAnimations({ subtree: true })) a.cancel();
    }
  }

  function slug(text) {
    return String(text || '')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function saveScroll(page = currentRoutePage) {
    const y = Math.max(0, Math.round(window.scrollY));
    scrollPositions.set(page, y);
    try { sessionStorage.setItem(`nexalog-scroll:${page}`, String(y)); } catch {}
  }

  function getSavedScroll(page) {
    if (scrollPositions.has(page)) return scrollPositions.get(page);
    try {
      const raw = sessionStorage.getItem(`nexalog-scroll:${page}`);
      return raw ? Number(raw) : 0;
    } catch {
      return 0;
    }
  }

  function consumeSessionIntro() {
    if (!enabled()) return false;
    try {
      if (sessionStorage.getItem('nexalog-intro-played') === '1') return false;
      sessionStorage.setItem('nexalog-intro-played', '1');
      return true;
    } catch {
      return false;
    }
  }

  function readScroll() {
    scrollFrame = undefined;
    const limit = Math.max(1, root.scrollHeight - root.clientHeight);
    const position = Math.max(0, window.scrollY);
    const progress = Math.min(1, position / limit);
    if (toolbar) toolbar.classList.toggle('is-scrolled', position > 24);
    if (topButton) {
      topButton.style.setProperty('--scroll-progress', progress.toFixed(4));
      const showTop = position > Math.min(360, window.innerHeight * .55);
      topButton.classList.toggle('is-visible', showTop);
      topButton.inert = !showTop;
    }
    saveScroll(currentRoutePage);
  }

  function scheduleScroll() {
    if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(readScroll);
  }

  function setActiveTarget(target) {
    if (!target || target === activeSection) return;
    if (activeSection) {
      activeSection.link?.removeAttribute('aria-current');
      activeSection.sideLink?.removeAttribute('aria-current');
    }
    activeSection = target;
    target.link?.setAttribute('aria-current', 'location');
    target.sideLink?.setAttribute('aria-current', 'location');

    if (sectionBar && target.link) {
      const rail = sectionBar.querySelector('.section-toc-rail');
      const marker = sectionBar.querySelector('.section-toc-marker');
      if (rail && marker) {
        marker.style.setProperty('--toc-x', `${target.link.offsetLeft}px`);
        marker.style.setProperty('--toc-w', `${target.link.offsetWidth}`);
        const bounds = rail.getBoundingClientRect();
        const item = target.link.getBoundingClientRect();
        const offset = item.left < bounds.left ? item.left - bounds.left - 8
          : item.right > bounds.right ? item.right - bounds.right + 8 : 0;
        if (offset) rail.scrollBy({ left: offset, behavior: enabled() ? 'smooth' : 'instant' });
      }
    }
  }

  function goTo(id, instant = false) {
    const target = pageTargets.find((item) => item.id === id);
    if (!target) return false;
    setActiveTarget(target);
    const focus = target.element.querySelector('h1, h2') || target.element;
    focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
    target.element.scrollIntoView({ block: 'start', behavior: instant || !enabled() ? 'instant' : 'smooth' });
    return true;
  }

  function collectSections(host, page) {
    if (page === 'dashboard') {
      const items = [
        ['Tableau d’affichage', '.departure-board'],
        ['Activité et entrepôts', '.grid.asymmetric'],
        ['Indicateurs complémentaires', '.ruled-strip'],
        ['Commandes récentes', '.panel:has(#dash-table)'],
      ];
      return items.map(([label, selector]) => ({ label, element: host.querySelector(selector) }))
        .filter(({ element }) => element);
    }
    return [...host.querySelectorAll('.doc-column > .panel, :scope > .stack.doc > .panel')]
      .map((element) => ({ element, label: element.querySelector('h2')?.textContent.trim() }))
      .filter(({ label }) => label);
  }

  function updateScrollEdges(wrap) {
    const left = wrap.scrollLeft > 4;
    const right = wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 4;
    wrap.dataset.scrollLeft = String(left);
    wrap.dataset.scrollRight = String(right);
    wrap.classList.toggle('is-stuck-top', wrap.scrollTop > 2);
  }

  const tableResize = globalThis.ResizeObserver && new ResizeObserver(entries => {
    for (const entry of entries) updateScrollEdges(entry.target);
  });

  function observeTables(rootEl = document) {
    for (const wrap of rootEl.querySelectorAll('.tablewrap')) {
      tableResize?.observe(wrap);
      if (wrap.dataset.edgeBound) {
        updateScrollEdges(wrap);
        continue;
      }
      wrap.dataset.edgeBound = '1';
      wrap.addEventListener('scroll', () => updateScrollEdges(wrap), { passive: true });
      updateScrollEdges(wrap);
    }
  }

  function syncSwitchThumb(sw) {
    if (!sw) return;
    const active = sw.querySelector('button.active') || sw.querySelector('button[aria-pressed="true"]');
    let thumb = sw.querySelector('.switch-thumb');
    if (!active) return;
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'switch-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      sw.prepend(thumb);
    }
    const trackW = Math.max(1, sw.clientWidth - 6);
    const left = Math.max(0, active.offsetLeft - 3);
    const right = Math.max(0, trackW - (left + active.offsetWidth));
    thumb.style.setProperty('--thumb-l', `${left}px`);
    thumb.style.setProperty('--thumb-r', `${right}px`);
  }

  function syncAllSwitches(rootEl = document) {
    requestAnimationFrame(() => {
      for (const sw of rootEl.querySelectorAll('.switch')) syncSwitchThumb(sw);
    });
  }

  function syncNavBar(sidebar) {
    if (!sidebar) return;
    const nav = sidebar.querySelector('nav');
    const active = sidebar.querySelector('.nav-link.active');
    let bar = nav?.querySelector('.nav-active-bar');
    if (!nav || !active) return;
    if (!bar) {
      bar = document.createElement('span');
      bar.className = 'nav-active-bar';
      bar.setAttribute('aria-hidden', 'true');
      nav.prepend(bar);
    }
    const y = active.offsetTop + 7;
    const s = Math.max(0.6, (active.offsetHeight - 14) / 24);
    bar.style.setProperty('--nav-bar-y', `${y}px`);
    bar.style.setProperty('--nav-bar-s', s.toFixed(3));
    bar.classList.add('is-ready');
  }

  function bindStickyKpi(host) {
    sentinelObserver?.disconnect();
    if (!stickyBand) return;
    const sentinel = host.querySelector('.board-sentinel');
    if (!sentinel || !globalThis.IntersectionObserver) {
      stickyBand.hidden = true;
      stickyBand.classList.remove('is-visible');
      return;
    }
    stickyBand.hidden = false;
    stickyBand.inert = true;
    sentinelObserver = new IntersectionObserver(([entry]) => {
      const passed = !entry.isIntersecting && entry.boundingClientRect.top < 110;
      stickyBand.classList.toggle('is-visible', passed);
      stickyBand.inert = !passed;
    }, { threshold: 0 });
    sentinelObserver.observe(sentinel);
  }

  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  let disposeTilt = () => {};
  function initNebula3DExperience(host) {
    disposeTilt();
    const cards = host.querySelectorAll('.board-slot');
    if (!cards.length) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let card, box, frame, x, y;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      card?.classList.remove('tilting');
      card = null;
    }
    function paint() {
      frame = 0;
      const clamp = v => Math.max(-.5, Math.min(.5, v - .5));
      const px = clamp((x - box.left) / box.width);
      const py = clamp((y - box.top) / box.height);
      card.style.setProperty('--mx', (50 + 100 * px) + '%');
      card.style.setProperty('--my', (50 + 100 * py) + '%');
      card.style.setProperty('--rx', -7 * py + 'deg');
      card.style.setProperty('--ry', 7 * px + 'deg');
      card.classList.add('tilting');
    }
    for (const item of cards) {
      item.addEventListener('pointermove', e => {
        if (root.dataset.reduceMotion || !fine.matches || e.pointerType !== 'mouse' || e.buttons) return reset();
        if (item !== card) {
          reset();
          card = item;
          box = item.getBoundingClientRect();
        }
        x = e.clientX;
        y = e.clientY;
        if (!frame) frame = requestAnimationFrame(paint);
      }, options);
      for (const event of ['pointerleave','pointercancel','pointerdown']) item.addEventListener(event, reset, options);
    }
    for (const event of ['blur','scroll','resize','motionchange']) window.addEventListener(event, reset, options);
    document.addEventListener('visibilitychange', reset, options);
    fine.addEventListener('change', reset, options);
    disposeTilt = () => { reset(); controller.abort(); };
  }

  document.addEventListener('visibilitychange', () => root.classList.toggle('paused', document.hidden));

  function bindReveals(host, entering) {
    revealObserver?.disconnect();
    const targets = host.querySelectorAll(entering
      ? '.steps-svg, .geo-corridor-svg, .board-slot, .stack > .panel, .stack > .grid > .panel, .doc h2'
      : '.steps-svg, .geo-corridor-svg');
    if (!targets.length) return;
    if (!enabled() || !globalThis.IntersectionObserver) {
      for (const svg of targets) {
        svg.classList.add('is-drawing');
        svg.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
      }
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealObserver.unobserve(entry.target);
        if (!enabled()) continue;
        if (entry.target.matches('.board-slot')) {
          const idx = [...entry.target.parentElement.children].indexOf(entry.target);
          entry.target.style.setProperty('--stagger', (idx * 45) + 'ms');
          entry.target.classList.add('card-enter');
        } else if (!entry.target.matches('svg')) {
          entry.target.classList.add('section-enter');
        }
        entry.target.classList.add('is-drawing');
        entry.target.querySelectorAll('.corridor-line').forEach((l) => l.classList.add('is-drawing'));
      }
    }, { threshold: 0.15 });
    for (const svg of targets) revealObserver.observe(svg);
  }

  function prepare(host, page, entering, options = {}) {
    tableResize?.disconnect();
    currentRoutePage = page;
    spyObserver?.disconnect();
    pageTargets = collectSections(host, page);
    sectionBar = undefined;
    sideToc = host.querySelector('.doc-side-toc-links');
    activeSection = undefined;

    host.querySelectorAll('.section-toc').forEach((n) => n.remove());

    if (pageTargets.length > 1) {
      if (sideToc) {
        sideToc.replaceChildren();
        for (const target of pageTargets) {
          target.id = slug(target.label);
          target.element.id ||= target.id;
          target.element.classList.add('section-target');
          target.sideLink = document.createElement('a');
          target.sideLink.textContent = target.label;
          target.sideLink.href = `#${target.id}`;
          target.sideLink.addEventListener('click', (event) => {
            event.preventDefault();
            goTo(target.id);
          });
          sideToc.append(target.sideLink);
        }
      } else {
        sectionBar = document.createElement('nav');
        sectionBar.className = 'section-toc';
        sectionBar.setAttribute('aria-label', 'Sur cette page');
        const caption = document.createElement('span');
        caption.className = 'section-toc-label';
        caption.textContent = 'Sur cette page';
        const rail = document.createElement('div');
        rail.className = 'section-toc-rail';
        const marker = document.createElement('span');
        marker.className = 'section-toc-marker';
        marker.setAttribute('aria-hidden', 'true');
        rail.append(marker);
        sectionBar.append(caption, rail);

        for (const target of pageTargets) {
          target.id = slug(target.label);
          target.element.id ||= target.id;
          target.element.classList.add('section-target');
          target.link = document.createElement('a');
          target.link.textContent = target.label;
          target.link.href = `#${target.id}`;
          target.link.addEventListener('click', (event) => {
            event.preventDefault();
            goTo(target.id);
          });
          rail.append(target.link);
        }

        const after = page === 'dashboard'
          ? host.querySelector('.dash-filters-bar') || host.querySelector('.heading')
          : host.querySelector('.heading');
        after?.after(sectionBar);
      }

      if (globalThis.IntersectionObserver) {
        spyObserver = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const found = pageTargets.find((t) => t.element === entry.target);
              if (found) setActiveTarget(found);
            }
          }
        }, { rootMargin: '-88px 0px -60% 0px', threshold: 0 });
        for (const t of pageTargets) spyObserver.observe(t.element);
      }
      requestAnimationFrame(() => {
        if (!activeSection && pageTargets.length) setActiveTarget(pageTargets[0]);
      });
    }

    if (page === 'dashboard' && entering && options.sessionIntro) {
      host.classList.add('session-intro');
      setTimeout(() => host.classList.remove('session-intro'), 900);
    } else {
      host.classList.remove('session-intro');
    }

    observeTables(host);
    syncAllSwitches(host);
    bindStickyKpi(host);
    initNebula3DExperience(host);
    bindReveals(host, entering);
    scheduleScroll();
  }

  function toTop(instant = false) {
    window.scrollTo({ top: 0, behavior: instant || !enabled() ? 'instant' : 'smooth' });
    scheduleScroll();
  }

  function observeScene(element, onChange) {
    let visible = element ? element.getBoundingClientRect().top < window.innerHeight + 80 : true;
    const isActive = () => visible && !document.hidden;
    if (!element || !globalThis.IntersectionObserver) {
      return { visible: isActive, stop() {} };
    }
    const scene = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      onChange?.(isActive());
    }, { rootMargin: '60px 0px' });
    scene.observe(element);
    const onVis = () => onChange?.(isActive());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('motionchange', onVis);
    return {
      visible: isActive,
      stop() {
        scene.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('motionchange', onVis);
      },
    };
  }

  function animateNumber(el, fromVal, toVal, formatter, duration = 400) {
    if (!el) return;
    cancelAnimationFrame(el.numberFrame);
    if (!enabled() || fromVal === toVal || !Number.isFinite(fromVal) || !Number.isFinite(toVal)) {
      el.textContent = formatter(toVal);
      return;
    }
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      el.textContent = formatter(fromVal + (toVal - fromVal) * ease);
      if (t < 1 && enabled()) el.numberFrame = requestAnimationFrame(step);
      else el.textContent = formatter(toVal);
    }
    el.numberFrame = requestAnimationFrame(step);
  }

  function flipRows(tbody, updateFn) {
    if (!tbody || !enabled()) { updateFn(); return; }
    const rows = [...tbody.querySelectorAll('tr[data-key]')].slice(0, 25);
    const before = new Map(rows.map((r) => [r.dataset.key, r.getBoundingClientRect().top]));
    updateFn();
    const nextRows = [...tbody.querySelectorAll('tr[data-key]')].slice(0, 25);
    for (const row of nextRows) {
      const oldTop = before.get(row.dataset.key);
      if (oldTop === undefined) continue;
      const dy = oldTop - row.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) continue;
      row.style.willChange = 'transform';
      const anim = row.animate(
        [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      anim.onfinish = anim.oncancel = () => { row.style.willChange = ''; };
    }
  }

  addEventListener('scroll', scheduleScroll, { passive: true });
  addEventListener('resize', () => {
    scheduleScroll();
    observeTables(document);
    syncAllSwitches(document);
  }, { passive: true });
  preference.addEventListener('change', () => {
    syncReduceMotionAttr();
    if (!enabled()) cancelRunningAnimations();
  });

  if (topButton) {
    topButton.innerHTML = `<svg class="back-to-top-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>`;
    topButton.hidden = false;
    topButton.inert = true;
    topButton.addEventListener('click', () => {
      document.getElementById('main')?.focus({ preventScroll: true });
      toTop();
    });
  }

  syncReduceMotionAttr();

  N.motion = {
    enabled,
    getReducedPref,
    setReducedPref,
    consumeSessionIntro,
    saveScroll,
    getSavedScroll,
    prepare,
    goTo,
    toTop,
    observeScene,
    observeTables,
    syncSwitchThumb,
    syncAllSwitches,
    syncNavBar,
    animateNumber,
    flipRows,
    slug,
  };
})(globalThis.Nexa ||= {});
