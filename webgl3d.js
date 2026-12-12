(function (N) {
  'use strict';

  const motionOn = () => N.motion?.enabled?.() ?? true;
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) || ((fn) => setTimeout(fn, 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) || clearTimeout;

  const M4 = {
    create() { return new Float32Array(16); },
    identity(out) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy * 0.5);
      const nf = 1.0 / (near - far);
      out.fill(0);
      out[0] = f / Math.max(0.1, aspect);
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt(out, eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    mul(out, a, b) {
      const r = out === a || out === b ? new Float32Array(16) : out;
      for (let col = 0; col < 4; col++) {
        const c = col * 4;
        const b0 = b[c], b1 = b[c + 1], b2 = b[c + 2], b3 = b[c + 3];
        r[c] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        r[c + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        r[c + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        r[c + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      if (r !== out) out.set(r);
      return out;
    },
    trs(out, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
      const cx = Math.cos(rx), sxR = Math.sin(rx);
      const cy = Math.cos(ry), syR = Math.sin(ry);
      const cz = Math.cos(rz), szR = Math.sin(rz);
      const r00 = cy * cz + syR * sxR * szR, r01 = cz * syR * sxR - cy * szR, r02 = syR * cx;
      const r10 = cx * szR, r11 = cx * cz, r12 = -sxR;
      const r20 = cy * sxR * szR - syR * cz, r21 = syR * szR + cy * sxR * cz, r22 = cy * cx;
      out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
      out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
      out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },
    projectPt(vp, x, y, z, w, h) {
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.001) return null;
      return { x: (cx / cw * 0.5 + 0.5) * w, y: (0.5 - cy / cw * 0.5) * h, z: cz / cw };
    },
  };

  function createGL(canvas, opts = {}) {
    const attr = { antialias: true, alpha: opts.alpha !== false, premultipliedAlpha: false, depth: true };
    return canvas.getContext('webgl2', attr) || canvas.getContext('webgl', attr) || canvas.getContext('experimental-webgl', attr);
  }

  function compileProgram(gl, vsSrc, fsSrc) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(`Shader error: ${msg}`);
      }
      return sh;
    };
    const p = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  function makeMesh(gl, pos, norm, uv, idx) {
    const vboPos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const vboNorm = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboNorm);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
    const vboUv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboUv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vboPos, vboNorm, vboUv, ibo, count: idx.length };
  }

  function bindMesh(gl, mesh, aPos, aNorm, aUv) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboPos);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    if (aNorm >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboNorm);
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
    }
    if (aUv >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboUv);
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
  }

  function createSphereMesh(gl, latBands = 44, lonBands = 64) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands - Math.PI * 0.5;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon / lonBands) * Math.PI * 2 - Math.PI;
        const x = cosT * Math.sin(phi), y = sinT, z = cosT * Math.cos(phi);
        pos.push(x, y, z);
        norm.push(x, y, z);
        uv.push(lon / lonBands, 1 - lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return makeMesh(gl, pos, norm, uv, idx);
  }

  const EARTH_VS = `
    precision highp float;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uModel;
    uniform mat4 uVP;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
      vUv = aUv;
      gl_Position = uVP * wp;
    }
  `;

  const EARTH_FS = `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec3 uEye;
    uniform vec3 uSunDir;
    uniform float uZoomNorm;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uEye - vWorldPos);
      vec3 L = normalize(uSunDir);
      vec4 tex = texture2D(uTex, vUv);
      float ndotl = dot(N, L);
      float diff = max(ndotl, 0.0);
      float nz = max(dot(N, V), 0.0);
      float limbDark = mix(0.28 + 0.72 * sqrt(nz), 0.70 + 0.30 * sqrt(nz), uZoomNorm);
      float light = (0.16 + pow(diff, 0.76) * 1.06) * limbDark;
      float isOcean = step(tex.r + 0.08, tex.b);
      vec3 H = normalize(L + V);
      float glint = isOcean * pow(max(dot(N, H), 0.0), 38.0) * smoothstep(0.0, 0.25, diff) * 0.36;
      vec3 surface = tex.rgb * light + vec3(0.88, 0.94, 1.0) * glint;
      float cloudLight = (0.35 + 0.70 * diff) * limbDark;
      surface = mix(surface, vec3(0.96, 0.98, 1.0) * cloudLight, tex.a * 0.38);
      float rim = pow(1.0 - nz, 5.4);
      surface += vec3(0.57, 0.36, 0.98) * rim * (0.45 + 0.55 * smoothstep(-0.2, 0.5, ndotl));
      gl_FragColor = vec4(surface, 1.0);
    }
  `;

  const SKY_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uVP;
    varying vec3 vDir;
    void main() { vDir = aPos; gl_Position = uVP * vec4(aPos * 45.0, 1.0); }
  `;

  const SKY_FS = `
    precision highp float;
    varying vec3 vDir;
    uniform vec3 uBgTop;
    uniform vec3 uBgBot;
    void main() {
      vec3 d = normalize(vDir);
      vec3 col = mix(uBgBot, uBgTop, clamp(d.y * 0.5 + 0.5, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const LINE_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uVP;
    void main() { gl_Position = uVP * vec4(aPos, 1.0); }
  `;
  const LINE_FS = `
    precision highp float;
    uniform vec4 uColor;
    void main() { gl_FragColor = uColor; }
  `;

  function buildEarthCanvasTexture() {
    if (N._glEarthTex) return N._glEarthTex;
    const W = 1440, H = 720;
    const geo = N.GEO || { land: [], morocco: [], neighbors: [] };
    const hash = (ix, iy) => {
      let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const fbm = (x, y) => 0.52 * vnoise(x, y) + 0.27 * vnoise(x * 2.13 + 7.1, y * 2.13 - 3.4) + 0.14 * vnoise(x * 4.31 - 2.3, y * 4.31 + 5.7) + 0.07 * vnoise(x * 8.63 + 1.9, y * 8.63 - 6.2);

    const maskCan = document.createElement('canvas');
    maskCan.width = W; maskCan.height = H;
    const mctx = maskCan.getContext('2d');
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, W, H);
    const drawPolys = (polys, fill, stroke, lw = 1) => {
      mctx.fillStyle = fill;
      if (stroke) { mctx.strokeStyle = stroke; mctx.lineWidth = lw; mctx.lineJoin = 'round'; }
      for (const flat of polys) {
        if (flat.length < 6) continue;
        mctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const px = ((flat[i] + 180) / 360) * W, py = ((90 - flat[i + 1]) / 180) * H;
          if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py);
        }
        mctx.closePath();
        if (stroke) mctx.stroke();
        if (fill) mctx.fill();
      }
    };
    drawPolys(geo.land, null, 'rgba(0, 120, 255, 0.38)', 8);
    drawPolys(geo.land, '#ffffff', null);
    if (geo.morocco?.length) drawPolys([geo.morocco], '#ffffff', null);
    const mask = mctx.getImageData(0, 0, W, H).data;

    const outCan = document.createElement('canvas');
    outCan.width = W; outCan.height = H;
    const octx = outCan.getContext('2d');
    const img = octx.createImageData(W, H);
    const tex = img.data;
    const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
    const mix = (a, b, t) => a + (b - a) * t;
    const rad = Math.PI / 180;

    for (let y = 0; y < H; y++) {
      const lat = 90 - ((y + 0.5) / H) * 180;
      const absLat = Math.abs(lat);
      const ny = (lat + 90) * 0.085;
      for (let x = 0; x < W; x++) {
        const lon = ((x + 0.5) / W) * 360 - 180;
        const idx = (y * W + x) * 4;
        const isLand = mask[idx] > 140;
        const shelf = !isLand && mask[idx + 2] > 20 ? mask[idx + 2] / 255 : 0;
        const nx = Math.cos(lon * rad) * 6.5 + 14;
        const nz = Math.sin(lon * rad) * 6.5 + 14;
        const n = fbm(nx + ny * 0.35, nz + ny);
        const detail = fbm(nx * 3.1 + 19, nz * 3.1 + ny * 2.5);
        let r, g, b;
        if (!isLand) {
          r = 6 + shelf * 24;
          g = 28 + shelf * 68;
          b = 76 + shelf * 84;
          if (absLat > 74 + (n - 0.5) * 9) {
            const ice = Math.min(0.84, (absLat - 74) / 10);
            r = mix(r, 218, ice); g = mix(g, 230, ice); b = mix(b, 246, ice);
          }
        } else {
          let br = 44, bg = 88, bb = 38;
          const desert = Math.min(1, Math.max(
            Math.max(0, 1 - Math.hypot((lat - 23.5) / 13.0, (lon - 12) / 35)) * 1.25,
            Math.max(0, 1 - Math.hypot((lat - 26.5) / 8.5, (lon + 9.5) / 9.5)) * 1.15
          ));
          if (desert > 0.04) {
            br = mix(br, 210 + (detail - 0.5) * 24, desert);
            bg = mix(bg, 160 + (detail - 0.5) * 20, desert);
            bb = mix(bb, 100 + (detail - 0.5) * 16, desert);
          }
          const shade = 0.82 + n * 0.25;
          r = br * shade; g = bg * shade; b = bb * shade;
        }
        const swirl = fbm(nx * 1.45 + 31.2, nz * 1.45 + ny * 1.9);
        const cloudDensity = Math.max(0, swirl - 0.60) * 2.8;
        tex[idx] = clamp(r); tex[idx + 1] = clamp(g); tex[idx + 2] = clamp(b); tex[idx + 3] = clamp(cloudDensity * 255);
      }
    }
    N._glEarthTex = { W, H, data: new Uint8Array(tex.buffer) };
    return N._glEarthTex;
  }

  function mountGlobeWebGL(canvas, options = {}, registerStop) {
    const gl = createGL(canvas, { alpha: false });
    if (!gl) return null;

    const parent = canvas.parentElement;
    let hudCanvas = parent?.querySelector('.vip-globe-hud-canvas');
    if (parent && !hudCanvas) {
      hudCanvas = document.createElement('canvas');
      hudCanvas.className = 'vip-globe-hud-canvas';
      hudCanvas.setAttribute('aria-hidden', 'true');
      canvas.after(hudCanvas);
    }

    const progEarth = compileProgram(gl, EARTH_VS, EARTH_FS);
    const progSky = compileProgram(gl, SKY_VS, SKY_FS);
    const progLine = compileProgram(gl, LINE_VS, LINE_FS);
    const sphere = createSphereMesh(gl, 44, 64);
    const skySphere = createSphereMesh(gl, 20, 28);

    const earthTex = buildEarthCanvasTexture();
    const glTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, earthTex.W, earthTex.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, earthTex.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);

    const geo = N.GEO || { morocco: [], neighbors: [] };
    const toVec3 = (lat, lon, r = 1.0) => {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
      const cl = Math.cos(la);
      return [cl * Math.sin(lo) * r, Math.sin(la) * r, cl * Math.cos(lo) * r];
    };
    const makePolyStrip = (flat, r = 1.005) => {
      const arr = [];
      for (let i = 0; i < flat.length; i += 2) arr.push(...toVec3(flat[i + 1], flat[i], r));
      if (flat.length >= 4) arr.push(...toVec3(flat[1], flat[0], r));
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return { vbo, count: arr.length / 3 };
    };
    const moroccoBuf = geo.morocco?.length ? makePolyStrip(geo.morocco, 1.005) : null;
    const neighborBufs = (geo.neighbors || []).map((n) => makePolyStrip(n, 1.003));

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
        return { ...b, otd: found?.otd ?? null, pos: toVec3(b.lat, b.lon, 1.012) };
      });
    };
    syncHubs(options.hubs);

    const slerpArcPts = (a, b, steps = 28, lift = 0.16) => {
      const va = toVec3(a.lat, a.lon, 1), vb = toVec3(b.lat, b.lon, 1);
      const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
      const omega = Math.acos(dot);
      const pts = [], flat = [];
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        let x, y, z;
        if (omega < 0.001) { [x, y, z] = va; }
        else {
          const s0 = Math.sin((1 - f) * omega) / Math.sin(omega);
          const s1 = Math.sin(f * omega) / Math.sin(omega);
          x = s0 * va[0] + s1 * vb[0]; y = s0 * va[1] + s1 * vb[1]; z = s0 * va[2] + s1 * vb[2];
        }
        const arch = 1.005 + Math.sin(Math.PI * f) * (omega * lift + 0.025);
        const p = [x * arch, y * arch, z * arch];
        pts.push(p); flat.push(...p);
      }
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW);
      return { pts, vbo, count: steps + 1 };
    };

    const domesticArcs = [
      { ...slerpArcPts(baseHubs[0], baseHubs[1], 18, 0.28), rgba: [1.0, 0.55, 0.23, 0.92], hex: '#ff8c3b', phase: 0.15 },
      { ...slerpArcPts(baseHubs[0], baseHubs[2], 18, 0.28), rgba: [0.67, 0.52, 1.0, 0.92], hex: '#ab85ff', phase: 0.55 },
      { ...slerpArcPts(baseHubs[1], baseHubs[2], 20, 0.28), rgba: [0.67, 0.52, 1.0, 0.88], hex: '#ab85ff', phase: 0.82 },
    ];

    let viewMode = 'earth';
    let yaw = -0.14, pitch = 0.38, camDist = 3.05;
    let targetYaw = yaw, targetPitch = pitch, targetDist = camDist;
    let dragging = false, movedDuringDrag = false, lastX = 0, lastY = 0;
    let hoverHub = null, hitBoxes = [], t = 0.65, frameId = 0, stopped = false;

    const projMat = M4.create(), viewMat = M4.create(), vpMat = M4.create(), skyVp = M4.create(), modelMat = M4.create();

    const rrect = (ctx, x, y, w, h, r) => {
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    };

    function drawFrame() {
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 380));
      const h = Math.max(180, Math.round(rect.height || canvas.clientHeight || 256));
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }

      const dark = document.documentElement.dataset.theme === 'dark';
      const tc = N.themeColors?.() || { cobalt: '#0B5FD1', emerald: '#07785E', marine: '#0C2A5C', marineInk: '#EAF1FB' };

      gl.viewport(0, 0, pw, ph);
      gl.clearColor(dark ? 0.08 : 0.16, dark ? 0.055 : 0.12, dark ? 0.15 : 0.28, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const eyeX = camDist * Math.cos(pitch) * Math.sin(yaw);
      const eyeY = camDist * Math.sin(pitch);
      const eyeZ = camDist * Math.cos(pitch) * Math.cos(yaw);
      const eye = [eyeX, eyeY, eyeZ];
      const sunDir = [eyeX * 0.5 - 1.1, eyeY * 0.4 + 1.2, eyeZ * 0.5 + 1.4];

      M4.perspective(projMat, (42 * Math.PI) / 180, w / h, 0.1, 100);
      M4.lookAt(viewMat, eye, [0, 0, 0], [0, 1, 0]);
      M4.mul(vpMat, projMat, viewMat);

      const skyView = new Float32Array(viewMat);
      skyView[12] = skyView[13] = skyView[14] = 0;
      M4.mul(skyVp, projMat, skyView);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(progSky);
      gl.uniformMatrix4fv(gl.getUniformLocation(progSky, 'uVP'), false, skyVp);
      gl.uniform3fv(gl.getUniformLocation(progSky, 'uBgTop'), dark ? [0.043, 0.027, 0.086] : [0.047, 0.165, 0.361]);
      gl.uniform3fv(gl.getUniformLocation(progSky, 'uBgBot'), dark ? [0.12, 0.085, 0.22] : [0.071, 0.204, 0.408]);
      bindMesh(gl, skySphere, gl.getAttribLocation(progSky, 'aPos'), -1, -1);
      gl.drawElements(gl.TRIANGLES, skySphere.count, gl.UNSIGNED_SHORT, 0);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(progEarth);
      M4.identity(modelMat);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.uniform1i(gl.getUniformLocation(progEarth, 'uTex'), 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(progEarth, 'uModel'), false, modelMat);
      gl.uniformMatrix4fv(gl.getUniformLocation(progEarth, 'uVP'), false, vpMat);
      gl.uniform3fv(gl.getUniformLocation(progEarth, 'uEye'), eye);
      gl.uniform3fv(gl.getUniformLocation(progEarth, 'uSunDir'), sunDir);
      gl.uniform1f(gl.getUniformLocation(progEarth, 'uZoomNorm'), Math.max(0, Math.min(1, (3.05 - camDist) / 1.5)));
      bindMesh(gl, sphere, gl.getAttribLocation(progEarth, 'aPos'), gl.getAttribLocation(progEarth, 'aNorm'), gl.getAttribLocation(progEarth, 'aUv'));
      gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(progLine);
      gl.uniformMatrix4fv(gl.getUniformLocation(progLine, 'uVP'), false, vpMat);
      const aLinePos = gl.getAttribLocation(progLine, 'aPos');
      gl.enableVertexAttribArray(aLinePos);

      const isZoomedMa = camDist < 2.25;
      if (isZoomedMa) {
        gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), 0.86, 0.94, 1.0, 0.24);
        for (const nb of neighborBufs) {
          gl.bindBuffer(gl.ARRAY_BUFFER, nb.vbo);
          gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINE_STRIP, 0, nb.count);
        }
      }
      if (moroccoBuf) {
        gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), 1.0, 0.55, 0.23, 0.95);
        gl.bindBuffer(gl.ARRAY_BUFFER, moroccoBuf.vbo);
        gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINE_STRIP, 0, moroccoBuf.count);
      }
      for (const arc of domesticArcs) {
        gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), ...arc.rgba);
        gl.bindBuffer(gl.ARRAY_BUFFER, arc.vbo);
        gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINE_STRIP, 0, arc.count);
      }
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);

      if (!hudCanvas) return;
      if (hudCanvas.width !== pw || hudCanvas.height !== ph) { hudCanvas.width = pw; hudCanvas.height = ph; }
      const ctx = hudCanvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const eyeNormLen = Math.hypot(...eye);
      const isFront = (px, py, pz) => (px * eye[0] + py * eye[1] + pz * eye[2]) / eyeNormLen > 0.08;

      if (motionOn()) {
        for (const arc of domesticArcs) {
          const prog = (t * 0.34 + arc.phase) % 1;
          const idx = Math.min(arc.pts.length - 1, Math.floor(prog * (arc.pts.length - 1)));
          const p3 = arc.pts[idx];
          if (!isFront(p3[0], p3[1], p3[2])) continue;
          const s = M4.projectPt(vpMat, p3[0], p3[1], p3[2], w, h);
          if (!s || s.x < 4 || s.x > w - 4 || s.y < 4 || s.y > h - 4) continue;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      hitBoxes = [];
      for (const hub of hubs) {
        const [px, py, pz] = hub.pos;
        if (!isFront(px, py, pz)) continue;
        const sc = M4.projectPt(vpMat, px, py, pz, w, h);
        if (!sc) continue;
        const sx = sc.x, sy = sc.y;
        const isActive = currentSelected === hub.id || hoverHub === hub.id;
        const br = hub.main ? 5 : 4;

        ctx.fillStyle = hub.main ? '#ff8c3b' : tc.cobalt;
        ctx.beginPath(); ctx.arc(sx, sy, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fill();

        const otdTxt = hub.otd != null ? ` ${(hub.otd * 100).toFixed(1).replace('.', ',')}\u00a0%` : '';
        const text = `${hub.label}${otdTxt}`;
        ctx.font = '600 12px "Public Sans", "Segoe UI", sans-serif';
        const tw = ctx.measureText(text).width;
        const bw = tw + 14, bh = 22;
        const scaleOff = isZoomedMa ? 0.65 : 1;
        const rawLx = hub.leftAlign ? sx - bw - 16 * scaleOff : sx + hub.dx * scaleOff;
        const rawLy = sy + hub.dy * scaleOff - bh * 0.5;
        const lx = Math.max(8, Math.min(w - bw - 8, rawLx));
        const ly = Math.max(36, Math.min(h - bh - 28, rawLy));

        ctx.fillStyle = isActive ? tc.cobalt : tc.marine;
        ctx.strokeStyle = isActive ? '#EAF1FB' : 'rgba(234, 241, 251, 0.35)';
        ctx.lineWidth = 1;
        rrect(ctx, lx, ly, bw, bh, 4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isActive ? (dark ? '#060F20' : '#FFFFFF') : tc.marineInk;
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
      if (mode === 'morocco') { targetYaw = -0.14; targetPitch = 0.50; targetDist = 1.62; }
      else { targetYaw = -0.14; targetPitch = 0.38; targetDist = 3.05; }
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; camDist = targetDist; }
      drawFrame();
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
      camDist += (targetDist - camDist) * 0.12;
      drawFrame();
      startLoop();
    }

    drawFrame();
    startLoop();

    const resize = new ResizeObserver(() => drawFrame());
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => drawFrame());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const evtTarget = hudCanvas || canvas;
    evtTarget.style.cursor = 'grab';
    evtTarget.addEventListener('pointerdown', (e) => {
      dragging = true; movedDuringDrag = false; lastX = e.clientX; lastY = e.clientY;
      evtTarget.style.cursor = 'grabbing';
      evtTarget.setPointerCapture?.(e.pointerId);
    });
    evtTarget.addEventListener('pointermove', (e) => {
      const r = evtTarget.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 3) movedDuringDrag = true;
        targetYaw -= dx * (0.008 * (camDist / 3.05));
        targetPitch = Math.max(-1.25, Math.min(1.25, targetPitch + dy * (0.006 * (camDist / 3.05))));
        lastX = e.clientX; lastY = e.clientY;
        if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; drawFrame(); }
        return;
      }
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      hoverHub = hit ? hit.hub.id : null;
      evtTarget.style.cursor = hit ? 'pointer' : 'grab';
    });
    const endDrag = () => { dragging = false; evtTarget.style.cursor = hoverHub ? 'pointer' : 'grab'; };
    evtTarget.addEventListener('pointerup', endDrag);
    evtTarget.addEventListener('pointercancel', endDrag);
    evtTarget.addEventListener('wheel', (e) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY || e.deltaX;
      targetDist = Math.max(1.38, Math.min(3.8, targetDist * (delta > 0 ? 1.10 : 0.90)));
      viewMode = targetDist < 2.25 ? 'morocco' : 'earth';
      if (!motionOn()) { camDist = targetDist; drawFrame(); }
    }, { passive: false });
    evtTarget.addEventListener('click', (e) => {
      if (movedDuringDrag) return;
      const r = evtTarget.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      if (hit && options.onSelect) options.onSelect(hit.hub.id);
    });

    registerStop?.(canvas, () => {
      stopped = true;
      stopLoop();
      visibility.stop();
      resize.disconnect();
      themeObs.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });

    return {
      setView,
      update(next = {}) {
        if ('selected' in next) currentSelected = next.selected || '';
        if (next.hubs) syncHubs(next.hubs);
        drawFrame();
      },
    };
  }

  let webglAvailable;
  function supported() {
    if (webglAvailable !== undefined) return webglAvailable;
    try {
      const context = createGL(document.createElement('canvas'));
      webglAvailable = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglAvailable = false;
    }
    return webglAvailable;
  }

  N.GL = { supported, mountGlobeWebGL };
})(globalThis.Nexa ||= {});
