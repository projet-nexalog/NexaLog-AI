(function (N) {
  'use strict';

  const motionOn = () => N.motion?.enabled?.() ?? true;
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) || ((fn) => setTimeout(fn, 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) || clearTimeout;

  const activeLoops = new Set();
  function clear3D() {
    for (const stop of activeLoops) stop();
    activeLoops.clear();
  }

  function bindStop(canvas, stopFn) {
    canvas._vipStop?.();
    const wrap = () => { stopFn(); activeLoops.delete(wrap); };
    canvas._vipStop = wrap;
    activeLoops.add(wrap);
  }

  function setupCanvas(canvas) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 380));
    const h = Math.max(180, Math.round(rect.height || canvas.clientHeight || 256));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function rrect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function getEarthTexture() {
    if (N._earthTex) return N._earthTex;
    const W = 1024, H = 512;
    const geo = N.GEO || { land: [], morocco: [] };
    const maskCan = document.createElement('canvas');
    maskCan.width = W; maskCan.height = H;
    const mctx = maskCan.getContext('2d');
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, W, H);
    const drawPolys = (polys, fill) => {
      mctx.fillStyle = fill;
      for (const flat of polys) {
        if (flat.length < 6) continue;
        mctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const px = ((flat[i] + 180) / 360) * W, py = ((90 - flat[i + 1]) / 180) * H;
          if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py);
        }
        mctx.closePath();
        mctx.fill();
      }
    };
    drawPolys(geo.land, '#ffffff');
    if (geo.morocco?.length) drawPolys([geo.morocco], '#ffffff');
    const mask = mctx.getImageData(0, 0, W, H).data;
    const tex = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const land = mask[i * 4] > 140;
      const o = i * 4;
      tex[o] = land ? 62 : 12;
      tex[o + 1] = land ? 98 : 42;
      tex[o + 2] = land ? 58 : 96;
      tex[o + 3] = 255;
    }
    N._earthTex = { W, H, data: tex };
    return N._earthTex;
  }

  function mountGlobe(canvas, options = {}) {
    if (!canvas) return null;
    const stage = canvas.parentElement;
    let ctrl, mode = 'earth';
    const state = { ...options };
    function fallback() {
      canvas._vipStop?.();
      stage.querySelector('.vip-globe-hud-canvas')?.remove();
      // Un canvas ayant déjà reçu un contexte WebGL ne peut pas passer en 2D.
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      const status = document.createElement('p');
      status.className = 'scene-status';
      status.setAttribute('role', 'status');
      status.textContent = 'WebGL indisponible · Rendu de secours 2D. Indicateurs par site dans le tableau.';
      stage.after(status);
      ctrl = mountCanvasGlobe(replacement, state);
      if (mode !== 'earth') ctrl.setView(mode);
    }
    if (N.GL?.supported()) {
      try {
        ctrl = N.GL.mountGlobeWebGL(canvas, state, (target, stop) => {
          target.addEventListener('webglcontextlost', fallback, {once:true});
          bindStop(target, () => {
            target.removeEventListener('webglcontextlost', fallback);
            stop();
          });
        });
      } catch (e) { console.warn('Globe 2D', e); }
    }
    if (!ctrl) fallback();
    return {
      setView(next) { mode = next; ctrl.setView(mode); },
      update(next) { Object.assign(state, next); ctrl.update(next); },
    };
  }

  function mountCanvasGlobe(canvas, options) {

    const geo = N.GEO || { morocco: [], neighbors: [] };
    const earthTex = getEarthTexture();
    const baseHubs = [
      { id: 'WH-CAS', label: 'Casablanca', lat: 33.57, lon: -7.59, main: true, dx: 20, dy: -2 },
      { id: 'WH-TNG', label: 'Tanger', lat: 35.76, lon: -5.83, main: false, dx: 18, dy: -28 },
      { id: 'WH-MRK', label: 'Marrakech', lat: 31.63, lon: -7.98, main: false, dx: -1, dy: 22, leftAlign: true },
    ];
    let currentSelected = options.selected || '';
    let hubs = [];
    const syncHubs = (list) => {
      hubs = baseHubs.map((b) => {
        const found = (list || []).find((h) => h.id === b.id);
        return { ...b, otd: found?.otd ?? null };
      });
    };
    syncHubs(options.hubs);

    const toVec = (lat, lon) => {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180, cl = Math.cos(la);
      return { x: cl * Math.sin(lo), y: -Math.sin(la), z: cl * Math.cos(lo) };
    };
    const parseRing = (flat) => {
      const out = [];
      for (let i = 0; i < flat.length; i += 2) out.push(toVec(flat[i + 1], flat[i]));
      return out;
    };
    const moroccoPoly = geo.morocco?.length ? parseRing(geo.morocco) : [];
    const rot = (v, cy, sy, cp, sp) => {
      const x1 = v.x * cy - v.z * sy, z1 = v.x * sy + v.z * cy;
      return { x: x1, y: v.y * cp - z1 * sp, z: v.y * sp + z1 * cp };
    };

    let viewMode = 'earth';
    let yaw = -0.14, pitch = -0.38, zoom = 1.0;
    let targetYaw = yaw, targetPitch = pitch, targetZoom = zoom;
    let dragging = false, movedDuringDrag = false, lastX = 0, lastY = 0;
    let hoverHub = null, hitBoxes = [], t = 0.5, frameId = 0, stopped = false;

    const sphereCan = document.createElement('canvas');
    let sphereImg = null, lastSize = 0;

    function renderSphereBuffer(dia, cosY, sinY, cosP, sinP) {
      if (lastSize !== dia) {
        sphereCan.width = dia; sphereCan.height = dia;
        sphereImg = sphereCan.getContext('2d').createImageData(dia, dia);
        lastSize = dia;
      }
      const out = sphereImg.data;
      const { W, H, data: tex } = earthTex;
      const rad = dia * 0.5, invR = 1 / rad, invPi = 1 / Math.PI, inv2Pi = 0.5 / Math.PI;
      for (let py = 0; py < dia; py++) {
        const sy = (py + 0.5 - rad) * invR;
        const sy2 = sy * sy;
        for (let px = 0; px < dia; px++) {
          const sx = (px + 0.5 - rad) * invR;
          const r2 = sx * sx + sy2;
          const oidx = (py * dia + px) * 4;
          if (r2 >= 1) { out[oidx + 3] = 0; continue; }
          const vx = sx / zoom, vy = sy / zoom;
          const v2 = Math.min(0.999, vx * vx + vy * vy);
          const vz = Math.sqrt(1 - v2);
          const ey = vy * cosP + vz * sinP, ez1 = -vy * sinP + vz * cosP;
          const ex = vx * cosY + ez1 * sinY, ez = -vx * sinY + ez1 * cosY;
          const lon = Math.atan2(ex, ez), lat = Math.asin(-Math.max(-1, Math.min(1, ey)));
          const tx = Math.max(0, Math.min(W - 1, (((lon * inv2Pi) + 0.5) * (W - 1)) | 0));
          const ty = Math.max(0, Math.min(H - 1, ((0.5 - lat * invPi) * (H - 1)) | 0));
          const ti = (ty * W + tx) * 4;
          const light = 0.35 + 0.65 * Math.sqrt(1 - r2);
          out[oidx] = (tex[ti] * light) | 0;
          out[oidx + 1] = (tex[ti + 1] * light) | 0;
          out[oidx + 2] = (tex[ti + 2] * light) | 0;
          out[oidx + 3] = 255;
        }
      }
      sphereCan.getContext('2d').putImageData(sphereImg, 0, 0);
    }

    function draw() {
      const { ctx, w, h } = setupCanvas(canvas);
      const tc = N.themeColors?.() || { bg: '#EBF0F3', marine: '#0C2A5C', marineInk: '#EAF1FB', cobalt: '#0B5FD1' };
      ctx.fillStyle = tc.marine;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5, cy = h * 0.5;
      const baseR = Math.min(w * 0.35, h * 0.405);
      const visualR = baseR * (zoom > 1 ? 1 + (zoom - 1) * 0.13 : 1);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw), cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      renderSphereBuffer(Math.max(160, Math.min(280, Math.round(visualR * 2))), cosY, sinY, cosP, sinP);
      ctx.drawImage(sphereCan, cx - visualR, cy - visualR, visualR * 2, visualR * 2);

      const Rproj = visualR * zoom;
      if (moroccoPoly.length) {
        const pts = moroccoPoly.map((v) => rot(v, cosY, sinY, cosP, sinP));
        if (pts.some((p) => p.z > 0.05)) {
          ctx.beginPath();
          let started = false;
          for (const p of pts) {
            if (p.z > -0.05) {
              const sx = cx + p.x * Rproj, sy = cy + p.y * Rproj;
              if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
            }
          }
          ctx.closePath();
          ctx.strokeStyle = '#ff9259';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      hitBoxes = [];
      for (const hub of hubs) {
        const p = rot(toVec(hub.lat, hub.lon), cosY, sinY, cosP, sinP);
        if (p.z < 0.02) continue;
        const sx = cx + p.x * Rproj, sy = cy + p.y * Rproj;
        const isActive = currentSelected === hub.id || hoverHub === hub.id;
        ctx.fillStyle = hub.main ? '#ff9259' : tc.cobalt;
        ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
        const otdTxt = hub.otd != null ? ` ${(hub.otd * 100).toFixed(1).replace('.', ',')}\u00a0%` : '';
        const text = `${hub.label}${otdTxt}`;
        ctx.font = '600 12px "Public Sans", "Segoe UI", sans-serif';
        const bw = ctx.measureText(text).width + 14, bh = 22;
        const lx = Math.max(8, Math.min(w - bw - 8, hub.leftAlign ? sx - bw - 14 : sx + hub.dx));
        const ly = Math.max(36, Math.min(h - bh - 28, sy + hub.dy - bh * 0.5));
        ctx.fillStyle = isActive ? tc.cobalt : tc.marine;
        ctx.strokeStyle = 'rgba(234,241,251,0.4)';
        rrect(ctx, lx, ly, bw, bh, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = isActive && tc.dark ? tc.bg : tc.marineInk;
        ctx.fillText(text, lx + 7, ly + 15);
        hitBoxes.push({ hub, x: sx, y: sy, r: 18, lx, ly, bw, bh });
      }
    }

    function startLoop() {
      if (stopped || frameId || !motionOn() || !visibility.visible()) return;
      frameId = raf(tick);
    }

    function stopLoop() {
      if (frameId) { caf(frameId); frameId = 0; }
    }

    function setView(mode) {
      viewMode = mode;
      if (mode === 'morocco') { targetYaw = -0.14; targetPitch = -0.50; targetDistView(3.5); }
      else { targetYaw = -0.14; targetPitch = -0.38; targetDistView(1.0); }
      function targetDistView(z) { targetZoom = z; }
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; zoom = targetZoom; }
      draw();
    }

    const visibility = N.motion.observeScene(canvas, (isVis) => {
      if (isVis && motionOn()) startLoop();
      else stopLoop();
    });

    function tick() {
      frameId = 0;
      if (stopped || !visibility.visible() || !motionOn()) return;
      t += 0.016;
      if (!dragging && viewMode === 'earth') {
        const autoYaw = -0.14 + Math.sin(t * 0.22) * 0.18;
        targetYaw += (autoYaw - targetYaw) * 0.01;
      }
      yaw += (targetYaw - yaw) * 0.12;
      pitch += (targetPitch - pitch) * 0.12;
      zoom += (targetZoom - zoom) * 0.12;
      draw();
      startLoop();
    }

    draw();
    startLoop();

    const resize = new ResizeObserver(() => draw());
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => draw());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true; movedDuringDrag = false; lastX = e.clientX; lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 3) movedDuringDrag = true;
        targetYaw -= dx * 0.006;
        targetPitch = Math.max(-1.2, Math.min(1.2, targetPitch - dy * 0.005));
        lastX = e.clientX; lastY = e.clientY;
        if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; draw(); }
        return;
      }
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      hoverHub = hit ? hit.hub.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    });
    const endDrag = () => { dragging = false; canvas.style.cursor = hoverHub ? 'pointer' : 'grab'; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (e) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      targetZoom = Math.max(0.85, Math.min(4.8, targetZoom * ((e.deltaY || e.deltaX) < 0 ? 1.12 : 0.89)));
      viewMode = targetZoom > 2 ? 'morocco' : 'earth';
      if (!motionOn()) { zoom = targetZoom; draw(); }
    }, { passive: false });
    canvas.addEventListener('click', (e) => {
      if (movedDuringDrag) return;
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      if (hit && options.onSelect) options.onSelect(hit.hub.id);
    });

    bindStop(canvas, () => { stopped = true; stopLoop(); visibility.stop(); resize.disconnect(); themeObs.disconnect(); });
    return {
      setView,
      update(next = {}) {
        if ('selected' in next) currentSelected = next.selected || '';
        if (next.hubs) syncHubs(next.hubs);
        draw();
      },
    };
  }

  function mountRoutes3D(canvas, targetCity = 'Casablanca') {
    if (!canvas) return;
    const geo = N.GEO || { morocco: [], neighbors: [] };
    const cities = {
      Tanger: { lat: 35.76, lon: -5.83, hub: 'WH-TNG' },
      Rabat: { lat: 34.02, lon: -6.84, hub: null },
      'Fès': { lat: 34.03, lon: -5.00, hub: null },
      Casablanca: { lat: 33.57, lon: -7.59, hub: 'WH-CAS' },
      Marrakech: { lat: 31.63, lon: -7.98, hub: 'WH-MRK' },
      Agadir: { lat: 30.42, lon: -9.60, hub: null },
    };
    const hubs = ['Casablanca', 'Tanger', 'Marrakech'];
    let stopped = false, frameId = 0, t = 0.45;

    const inTransit = (N.app?.state?.tables?.Fact_Livraisons || [])
      .filter((l) => l.Statut === 'En transit')
      .slice(0, 24);

    function draw() {
      const tc = N.themeColors?.() || { dark: false, bg: '#EBF0F3', s1: '#FBFCFD', ink: '#0A1B3D', ink2: '#44546F', line: '#D5DDE5', cobalt: '#0B5FD1', emerald: '#07785E', amber: '#AD6600', marine: '#0C2A5C', marineInk: '#EAF1FB' };
      const { ctx, w, h } = setupCanvas(canvas);
      ctx.clearRect(0, 0, w, h);

      const minLon = -17.8, maxLon = -0.5, minLat = 20.2, maxLat = 36.8;
      const cosMid = Math.cos((29 * Math.PI) / 180);
      const geoW = (maxLon - minLon) * cosMid, geoH = maxLat - minLat;
      const scale = Math.min((w - 28) / geoW, (h - 24) / geoH);
      const ox = (w - geoW * scale) * 0.5, oy = (h - geoH * scale) * 0.5;
      const proj = (lon, lat) => [ox + (lon - minLon) * cosMid * scale, oy + (maxLat - lat) * scale];

      ctx.fillStyle = tc.dark ? '#140e26' : '#e8e4f4';
      ctx.fillRect(0, 0, w, h);

      const drawFlatPoly = (flat, fill, stroke, lw = 1) => {
        if (!flat.length) return;
        ctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const [px, py] = proj(flat[i], flat[i + 1]);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      };

      for (const nb of geo.neighbors || []) {
        drawFlatPoly(nb, tc.dark ? '#241d38' : '#EBF0F3', tc.line, 0.8);
      }
      drawFlatPoly(geo.morocco || [], tc.dark ? '#37285c' : '#FFFFFF', tc.cobalt, 1.6);

      const dest = cities[targetCity] || cities.Casablanca;
      const [dx, dy] = proj(dest.lon, dest.lat);

      hubs.forEach((hubName, idx) => {
        const src = cities[hubName];
        const [sx, sy] = proj(src.lon, src.lat);
        const cpx = (sx + dx) * 0.5 - (idx - 1) * 14;
        const cpy = Math.min(sy, dy) - 18 - idx * 6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cpx, cpy, dx, dy);
        ctx.strokeStyle = idx === 0 ? tc.emerald : tc.cobalt;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // In-transit shipments (max 24 dots, static when reduced motion)
        const matching = inTransit.filter((_, mIdx) => mIdx % 3 === idx);
        const nowMs = N.stamp?.(N.app?.state?.horloge) || 0;
        matching.forEach((liv, lIdx) => {
          const expMs = N.stamp?.(liv.ExpedieLe) || nowMs;
          const promMs = N.stamp?.(liv.PromisLe) || (expMs + 86400000);
          const clockBase = Math.max(0.08, Math.min(0.92, (nowMs - expMs) / Math.max(1, promMs - expMs)));
          const prog = motionOn() ? (clockBase + t * 0.18 + lIdx * 0.11) % 1 : clockBase;
          const u = 1 - prog;
          const px = u * u * sx + 2 * u * prog * cpx + prog * prog * dx;
          const py = u * u * sy + 2 * u * prog * cpy + prog * prog * dy;
          ctx.fillStyle = idx === 0 ? tc.emerald : tc.cobalt;
          ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
        });
      });

      for (const [name, info] of Object.entries(cities)) {
        const [px, py] = proj(info.lon, info.lat);
        const isDest = name === targetCity;
        const isHub = Boolean(info.hub);
        ctx.fillStyle = isDest ? tc.amber : isHub ? tc.emerald : tc.cobalt;
        ctx.beginPath(); ctx.arc(px, py, isDest ? 5 : isHub ? 4 : 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = tc.ink;
        ctx.font = `${isDest || isHub ? '700' : '500'} 12px "Public Sans", "Segoe UI", sans-serif`;
        const labelX = name === 'Casablanca' ? px - 74 : name === 'Rabat' ? px - 38 : name === 'Agadir' ? px - 44 : px + 8;
        const labelY = name === 'Rabat' ? py - 4 : py + 4;
        ctx.fillText(name, labelX, labelY);
      }
    }

    function startLoop() {
      if (stopped || frameId || !motionOn() || !visibility.visible()) return;
      frameId = raf(tick);
    }

    function stopLoop() {
      if (frameId) { caf(frameId); frameId = 0; }
    }

    const visibility = N.motion.observeScene(canvas, (isVis) => {
      if (isVis && motionOn()) startLoop();
      else stopLoop();
    });

    function tick() {
      frameId = 0;
      if (stopped || !visibility.visible() || !motionOn()) return;
      t += 0.016;
      draw();
      startLoop();
    }

    draw();
    startLoop();
    const resize = new ResizeObserver(() => draw());
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => draw());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    bindStop(canvas, () => { stopped = true; stopLoop(); visibility.stop(); resize.disconnect(); themeObs.disconnect(); });
  }

  N.VIP = { clear3D, mountGlobe, mountRoutes3D, bindStop };
})(globalThis.Nexa ||= {});
