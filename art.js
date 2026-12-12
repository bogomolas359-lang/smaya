/* Пиксельная графика: всё рисуется кодом, без внешних картинок. */
window.PixelArt = (() => {
  'use strict';

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const hx = h => {
    h = (h || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a == null ? 1 : a})`;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const shade = (hex, k) => {
    const c = hx(hex).map(v => Math.max(0, Math.min(255, Math.round(v * k))));
    return rgba(c);
  };
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = seed => {
    seed = seed | 0 || 1;
    return () => {
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  const cv = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };
  const ctxOf = c => {
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return g;
  };

  /* ---------- примитивы ---------- */
  function px(g, x, y, c, w = 1, h = 1) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function circle(g, cx, cy, r, c, skip) {
    g.fillStyle = c;
    for (let y = -r; y <= r; y++) {
      const span = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      for (let x = -span; x <= span; x++) {
        if (skip && ((x + y) & 1)) continue;
        g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }
  function ring(g, cx, cy, r, c) {
    g.fillStyle = c;
    for (let a = 0; a < 360; a += 4) {
      const rad = a * Math.PI / 180;
      g.fillRect(Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r), 1, 1);
    }
  }
  function line(g, x1, y1, x2, y2, c, thick = 1) {
    x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2);
    const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;
    g.fillStyle = c;
    for (;;) {
      g.fillRect(x1, y1, thick, thick);
      if (x1 === x2 && y1 === y2) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x1 += sx; }
      if (e2 < dx) { err += dx; y1 += sy; }
    }
  }
  function grad(g, w, h, stops, y0 = 0, y1 = h) {
    const p = stops.map(hx);
    for (let y = y0; y < y1; y++) {
      const t = clamp((y - y0) / Math.max(1, y1 - y0 - 1), 0, .99999) * (p.length - 1);
      const i = Math.floor(t), k = t - i;
      const a = p[i], b = p[Math.min(i + 1, p.length - 1)];
      for (let x = 0; x < w; x++) {
        const c = k > bayer(x, y) ? b : a;
        g.fillStyle = rgba(c);
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  function starField(g, w, h, n, seed, maxY = h) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(r() * w), y = Math.floor(r() * maxY);
      const size = r() > .93 ? 2 : 1;
      g.fillStyle = r() > .7 ? '#fff7d6' : (r() > .4 ? '#cfd3ff' : '#8f8fc9');
      g.fillRect(x, y, size, 1);
      if (r() > .96) {
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
      }
    }
  }
  function moon(g, cx, cy, r, c = '#ffe8a3', dark = '#d6ae63') {
    circle(g, cx, cy, r, c);
    circle(g, cx - r * .32, cy - r * .22, Math.max(1, r * .23), dark);
    circle(g, cx + r * .28, cy + r * .3, Math.max(1, r * .16), dark);
    circle(g, cx + r * .3, cy - r * .3, Math.max(1, r * .1), dark);
  }
  function mountains(g, w, baseY, height, color, seed, snow) {
    const r = rng(seed);
    let y = baseY;
    g.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const step = Math.floor((r() - .5) * 2.4);
      y = clamp(y + step, baseY - height, baseY - height * .25);
      g.fillRect(x, Math.round(y), 1, Math.round(baseY - y));
      if (snow && y < baseY - height * .68) {
        g.fillStyle = '#dfe6ff';
        g.fillRect(x, Math.round(y), 1, 2);
        g.fillStyle = color;
      }
    }
  }
  function hills(g, w, baseY, amp, color, seed) {
    const r = rng(seed);
    const ph = r() * 6;
    for (let x = 0; x < w; x++) {
      const y = baseY - Math.sin(x / w * Math.PI * (1.2 + r() * .001) + ph) * amp - Math.sin(x / 13 + ph) * 1.5;
      g.fillStyle = color;
      g.fillRect(x, Math.round(y), 1, Math.round(120 - y));
    }
  }
  function pine(g, x, base, h, c = '#17372b', light = '#28543b') {
    px(g, x - 1, base - 3, '#4a3024', 3, 4);
    for (let i = 0; i < h; i++) {
      const half = Math.max(1, Math.round(i * .33));
      if (i < 3) continue;
      px(g, x - half, base - i, i % 3 === 0 ? light : c, half * 2 + 1, 1);
    }
  }
  function person(g, x, y, o = {}) {
    const c = o.silhouette || o.coat || '#3a2b46';
    const skin = o.silhouette || o.skin || '#e8b48f';
    const hair = o.silhouette || o.hair || '#38232d';
    const acc = o.accent || '#ffd25a';
    const h = o.h || 10;
    const seated = o.sit;
    if (seated) {
      px(g, x + 1, y - h + 2, hair, 3, 2);
      px(g, x + 1, y - h + 4, skin, 3, 2);
      px(g, x, y - h + 6, c, 5, 4);
      px(g, x + 5, y - 2, c, 2, 1);
      px(g, x, y - 1, '#241a2e', 5, 1);
    } else {
      px(g, x + 1, y - h, hair, 3, 2);
      px(g, x + 1, y - h + 2, skin, 3, 2);
      px(g, x, y - h + 4, c, 5, h - 6);
      px(g, x + 1, y - h + 5, acc, 1, h - 7);
      px(g, x, y - 2, c, 2, 2);
      px(g, x + 3, y - 2, c, 2, 2);
      if (o.wave) px(g, x + 5, y - h + 5, skin, 1, 2);
    }
  }
  function pair(g, x, y, o = {}) {
    const gap = o.gap || 6;
    person(g, x, y, Object.assign({}, o.a, { silhouette: o.silhouette, h: o.h, sit: o.sit }));
    person(g, x + gap, y, Object.assign({}, o.b, { silhouette: o.silhouette, h: o.h, sit: o.sit }));
    if (o.hand) line(g, x + 4, y - 4, x + gap + 1, y - 4, o.silhouette || '#3a2b46', 1);
  }
  function flowers(g, w, y0, n, seed) {
    const r = rng(seed);
    const cols = ['#fff3d6', '#f39bbd', '#ffd25a', '#c9a7ff', '#ff8a8a'];
    for (let i = 0; i < n; i++) {
      const x = Math.floor(r() * w);
      const y = y0 + Math.floor(r() * 14);
      const c = cols[Math.floor(r() * cols.length)];
      px(g, x, y, '#3f6f3e', 1, 3);
      px(g, x, y, c, 1, 1);
      if (r() > .6) px(g, x - 1, y + 1, c, 3, 1);
    }
  }
  function snowflakes(g, w, h, n, seed, t = 0) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const bx = Math.floor(r() * w), sp = .3 + r() * .6, ph = r() * 100;
      const x = (bx + Math.sin(t * .6 + ph) * 2 + w) % w;
      const y = (r() * h + t * sp * 8) % (h + 8) - 4;
      px(g, x, y, r() > .6 ? '#ffffff' : '#cfdcff', 1, 1);
    }
  }
  function grain(g, w, h, seed) {
    const r = rng(seed);
    for (let i = 0; i < w * h * .025; i++) {
      g.fillStyle = r() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)';
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
    }
  }
  function vignette(g, w, h) {
    const edge = Math.max(3, Math.round(Math.min(w, h) * .045));
    for (let i = 0; i < edge; i++) {
      const a = (1 - i / edge) * .1;
      g.fillStyle = `rgba(0,0,0,${a})`;
      g.fillRect(i, i, w - i * 2, 1);
      g.fillRect(i, h - i - 1, w - i * 2, 1);
      g.fillRect(i, i, 1, h - i * 2);
      g.fillRect(w - i - 1, i, 1, h - i * 2);
    }
  }

  /* ---------- фон: обложка ---------- */
  function homeBase(w, h) {
    const c = cv(w, h), g = ctxOf(c);
    grad(g, w, h, ['#080716', '#15112f', '#2a2050', '#48346f', '#6a4b7d'], 0, h * .72);
    starField(g, w, h, Math.round(w * h / 850), 21, h * .66);
    const moonX = w * .2, moonY = h * .22, moonR = Math.max(5, Math.round(Math.min(w, h) * .085));
    circle(g, moonX, moonY, moonR + 3, 'rgba(255,226,163,.08)');
    circle(g, moonX, moonY, moonR + 1, 'rgba(255,226,163,.12)');
    moon(g, moonX, moonY, moonR);
    mountains(g, w, h * .68, h * .24, '#1a1638', 7);
    mountains(g, w, h * .72, h * .18, '#231c45', 12, true);
    hills(g, w, h * .77, h * .035, '#1b2436', 4);
    hills(g, w, h * .84, h * .03, '#16212b', 9);
    // дорожка к дереву
    for (let i = 0; i < 22; i++) {
      const y = h * .84 + i * (h * .006);
      const x = w * .53 + Math.sin(i * .5) * w * .04 + i * w * .008;
      px(g, x, y, i % 2 ? '#8a7350' : '#a88d60', 2, 1);
    }
    // большое дерево справа
    const tx = w * .84, tb = h * .9;
    const trunkCol = '#3f2c32', trunkLight = '#5b3b3b';
    for (let i = 0; i < h * .3; i++) {
      const wob = Math.sin(i * .12) * 2;
      const tw = Math.max(1, Math.round((h * .3 - i) * .045));
      px(g, tx - tw / 2 + wob, tb - i, i % 5 ? trunkCol : trunkLight, tw, 1);
      if (i > h * .08 && i < h * .24) {
        px(g, tx - 2 + wob - i * .18, tb - i, trunkCol, 1, 1);
        px(g, tx + 2 + wob + i * .12, tb - i, trunkCol, 1, 1);
      }
    }
    const clusters = [
      [tx - w * .02, h * .55, Math.min(w, h) * .09],
      [tx + w * .06, h * .47, Math.min(w, h) * .075],
      [tx - w * .09, h * .44, Math.min(w, h) * .07],
      [tx + w * .02, h * .36, Math.min(w, h) * .065],
      [tx - w * .005, h * .64, Math.min(w, h) * .07],
      [tx + w * .1, h * .57, Math.min(w, h) * .055],
    ];
    clusters.forEach(([x, y, r], i) => {
      circle(g, x, y, r, i % 2 ? '#c96b9e' : '#e48cb7');
      circle(g, x - r * .3, y - r * .3, r * .62, '#ffc7dc');
      circle(g, x + r * .3, y + r * .2, r * .4, '#f7a8c8');
      for (let k = 0; k < 10; k++) {
        const rr = rng(i * 30 + k);
        px(g, x + (rr() - .5) * r * 1.7, y + (rr() - .5) * r * 1.5, rr() > .5 ? '#ffe9f1' : '#b95b8a', 1, 1);
      }
    });
    // трава и цветы
    flowers(g, w, h * .86, Math.round(w * .12), 33);
    for (let i = 0; i < w * .2; i++) {
      const x = rng(71 + Math.floor(i / 9))() * w;
      const y = h * .88 + rng(i + 50)() * h * .09;
      px(g, x, y, i % 3 ? '#293d30' : '#36523b', 1, 2);
    }
    // фонарь
    const lx = w * .1, ly = h * .63;
    line(g, lx, ly, lx, h * .87, '#201a2f', 2);
    line(g, lx - 5, ly - 2, lx, ly - 4, '#201a2f', 2);
    px(g, lx - 7, ly - 2, '#30233a', 5, 5);
    px(g, lx - 6, ly - 1, '#ffd25a', 3, 3);
    circle(g, lx - 4, ly + 1, 5, 'rgba(255,210,90,.08)');
    grain(g, w, h, 8);
    return c;
  }

  /* ---------- фон: карта ---------- */
  function mapBase(w, h, layout, mode) {
    const c = cv(w, h), g = ctxOf(c);
    grad(g, w, h, ['#080716', '#110e2a', '#241b48', '#3a2a5c'], 0, h * .7);
    starField(g, w, h, Math.round(w * h / 1000), 11, h * .65);
    moon(g, w * .13, h * .15, Math.max(4, Math.round(Math.min(w, h) * .055)));
    mountains(g, w, h * .68, h * .25, '#171333', 3);
    mountains(g, w, h * .72, h * .17, '#211a42', 15, true);
    hills(g, w, h * .76, h * .035, '#192533', 5);
    hills(g, w, h * .82, h * .025, '#15202b', 13);
    // лес по краям
    const trees = [[.04, .72, 18], [.09, .78, 13], [.95, .73, 20], [.89, .79, 14], [.15, .86, 10], [.85, .87, 11]];
    trees.forEach(([x, y, s], i) => pine(g, w * x, h * y, Math.max(5, s * h / 720), i % 2 ? '#153126' : '#17382a', '#24503a'));
    // тропа-эллипс
    const cx = layout.cx * w, cy = layout.cy * h, rx = layout.rx * w, ry = layout.ry * h;
    for (let a = 0; a < 360; a += .35) {
      const rad = a * Math.PI / 180;
      const x = cx + Math.sin(rad) * rx, y = cy - Math.cos(rad) * ry;
      if (a % 7 < 1.7) px(g, x, y, '#b8a06a', 1, 1);
      else if (a % 7 < 2.4) px(g, x, y, '#7e6b4d', 1, 1);
      if (a % 22 < 1) px(g, x + 1, y + 1, '#d7c18b', 2, 1);
    }
    // цветы по поляне
    flowers(g, w, h * .78, Math.round(w * .045), 44);
    // домики
    const house = (x, y, s) => {
      px(g, x, y, '#2a2338', s * 7, s * 5);
      px(g, x + s, y - s * 3, '#3a2b3e', s * 5, s * 3);
      px(g, x + s * 2, y + s, '#ffd25a', s, s);
      px(g, x + s * 4, y + s, '#7b5cff', s, s);
      px(g, x + s * 2, y + s * 3, '#ffd25a', s, s);
    };
    house(w * .2, h * .71, Math.max(1, w / 320));
    house(w * .72, h * .69, Math.max(1, w / 340));
    // центральный костёр
    const fx = cx, fy = cy + ry * .08;
    const fire = (x, y, sc) => {
      circle(g, x, y, sc * 8, 'rgba(255,170,70,.05)');
      px(g, x - sc * 3, y, '#4b3226', sc * 7, sc);
      px(g, x - sc * 2, y - sc, '#6b432a', sc * 4, sc);
      px(g, x - sc, y - sc * 3, '#ff8a3d', sc * 2, sc * 3);
      px(g, x, y - sc * 4, '#ffd25a', sc, sc * 2);
      px(g, x, y - sc * 5, '#fff1b0', sc, sc);
      for (let i = 0; i < 5; i++) px(g, x + (i - 2) * sc, y - sc * (5 + i), i % 2 ? '#ffd25a' : '#ff8a3d', 1, 1);
    };
    if (mode !== 'wide') fire(fx, fy, Math.max(1, Math.round(w / 140)));
    else circle(g, fx, cy, Math.min(w, h) * .14, 'rgba(255,170,70,.035)');
    // пара у костра
    if (mode !== 'wide') {
      const ps = Math.max(1, Math.round(w / 240));
      pair(g, fx - ps * 16, fy + ps * 5, { sit: true, h: 7 * ps, gap: 7 * ps, a: { coat: '#3a2b46', accent: '#f39bbd' }, b: { coat: '#4a3350', accent: '#ffd25a' } });
    }
    grain(g, w, h, 3);
    return c;
  }

  /* ---------- фон: финал ---------- */
  function finaleBase(w, h) {
    const c = cv(w, h), g = ctxOf(c);
    grad(g, w, h, ['#05040f', '#0b0a22', '#181332', '#251b42'], 0, h);
    // млечный путь
    for (let i = 0; i < w * h * .02; i++) {
      const r = rng(100 + i)();
      const t = rng(200 + i)();
      const x = t * w, y = h * .12 + t * h * .7 + Math.sin(t * 7) * h * .05;
      px(g, x, y, r > .6 ? 'rgba(255,240,200,.28)' : 'rgba(180,170,255,.16)', 1, 1);
    }
    starField(g, w, h, Math.round(w * h / 600), 31, h * .8);
    // созвездие-сердце
    const hx0 = w * .5, hy0 = h * .2, s = Math.min(w, h) * .075;
    const pts = [[-1, -.4], [-1.6, .2], [-1.1, 1], [0, 1.8], [1.1, 1], [1.6, .2], [1, -.4], [0, .4], [-1, -.4]];
    for (let i = 0; i < pts.length - 1; i++) {
      line(g, hx0 + pts[i][0] * s, hy0 + pts[i][1] * s, hx0 + pts[i + 1][0] * s, hy0 + pts[i + 1][1] * s, 'rgba(255,210,90,.22)', 1);
    }
    pts.forEach(([x, y], i) => {
      const px0 = hx0 + x * s, py0 = hy0 + y * s;
      px(g, px0, py0, i === 7 ? '#fff1b0' : '#ffd25a', 1, 1);
      if (i % 2 === 0) { px(g, px0 - 1, py0, 'rgba(255,210,90,.45)', 3, 1); px(g, px0, py0 - 1, 'rgba(255,210,90,.45)', 1, 3); }
    });
    mountains(g, w, h * .79, h * .18, '#0e0b1e', 4);
    hills(g, w, h * .86, h * .025, '#0a0918', 8);
    hills(g, w, h * .92, h * .018, '#070612', 12);
    // двое на холме
    const bs = Math.max(1, Math.round(w / 360));
    pair(g, w * .47, h * .89, { sit: true, silhouette: '#05040c', h: 8 * bs, gap: 6 * bs });
    grain(g, w, h, 5);
    return c;
  }

  /* ---------- анимации фонов ---------- */
  const frameCache = new WeakMap();
  function prepare(canvas) {
    const r = canvas.getBoundingClientRect();
    const cw = Math.max(1, r.width || (canvas.clientWidth || window.innerWidth));
    const ch = Math.max(1, r.height || (canvas.clientHeight || window.innerHeight));
    const scale = cw < 700 ? 3 : Math.max(3, Math.ceil(cw / 440));
    const w = Math.max(80, Math.ceil(cw / scale)), h = Math.max(60, Math.ceil(ch / scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { g, w, h };
  }
  function getBase(canvas, key, w, h, build) {
    let item = frameCache.get(canvas);
    if (!item || item.key !== key || item.w !== w || item.h !== h) {
      item = { key, w, h, base: build() };
      frameCache.set(canvas, item);
    }
    return item.base;
  }
  function starsTwinkle(g, w, h, t, seed, n, maxY) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = Math.round(r() * w), y = Math.round(r() * maxY);
      const a = .35 + .65 * Math.abs(Math.sin(t * (0.7 + i * .03) + i));
      g.fillStyle = `rgba(255,244,200,${a})`;
      g.fillRect(x, y, 1, 1);
      if (i % 4 === 0) {
        g.fillStyle = `rgba(255,244,200,${a * .35})`;
        g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
      }
    }
  }
  function petals(g, w, h, t, n, color) {
    for (let i = 0; i < n; i++) {
      const r = rng(i * 77 + 5);
      const speed = .8 + r() * 1.6;
      const x = ((r() * w + t * 3 * speed + Math.sin(t * .9 + i) * 6) % (w + 16) + w + 16) % (w + 16) - 8;
      const y = (r() * h + t * 5 * speed) % (h + 12) - 6;
      const c = r() > .5 ? color : 'rgba(255,214,230,.7)';
      g.fillStyle = c;
      g.fillRect(Math.round(x), Math.round(y), r() > .7 ? 2 : 1, 1);
      if (r() > .93) g.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1);
    }
  }
  function fireflies(g, w, h, t, n, maxY) {
    for (let i = 0; i < n; i++) {
      const r = rng(i * 91 + 3);
      const x = (r() * w + Math.sin(t * .45 + i * 2) * w * .03 + w) % w;
      const y = (maxY - r() * h * .22 + Math.cos(t * .4 + i) * h * .015 + h) % h;
      const a = .3 + .7 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
      g.fillStyle = `rgba(255,226,120,${a})`;
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
      if (i % 3 === 0) {
        g.fillStyle = `rgba(255,226,120,${a * .18})`;
        g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      }
    }
  }
  function shootingStar(g, w, h, t, seed) {
    const cycle = 9 + (seed % 4);
    const local = t % cycle;
    if (local > .28) return;
    const r = rng(seed + Math.floor(t / cycle));
    const x = r() * w * .7 + w * .2, y = r() * h * .2 + h * .06;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `rgba(255,250,220,${(1 - i / 8) * .8})`;
      g.fillRect(Math.round(x - i * 1.3), Math.round(y + i * .7), 1, 1);
    }
  }

  function frameHome(canvas, t) {
    const { g, w, h } = prepare(canvas);
    const base = getBase(canvas, 'home', w, h, () => homeBase(w, h));
    g.clearRect(0, 0, w, h);
    g.drawImage(base, 0, 0);
    starsTwinkle(g, w, h, t, 44, 18, h * .6);
    petals(g, w, h, t, Math.round(w * .11), 'rgba(255,199,220,.85)');
    fireflies(g, w, h * .9, t, Math.round(w * .025), h);
    shootingStar(g, w, h, t, 5);
  }

  function frameMap(canvas, t, layout) {
    const { g, w, h } = prepare(canvas);
    const mode = layout.mode || 'wide';
    const key = `map-${mode}-${layout.cx.toFixed(2)}-${layout.cy.toFixed(2)}-${layout.rx.toFixed(2)}-${layout.ry.toFixed(2)}`;
    const base = getBase(canvas, key, w, h, () => mapBase(w, h, layout, mode));
    g.clearRect(0, 0, w, h);
    g.drawImage(base, 0, 0);
    starsTwinkle(g, w, h, t, 71, Math.round(w * .04), h * .55);
    fireflies(g, w, h * .96, t, Math.round(w * .04), h * .88);
    // мерцание костра
    const fx = layout.cx * w, fy = layout.cy * h + layout.ry * h * .08;
    const flicker = (Math.sin(t * 9) + Math.sin(t * 13.7)) * .5;
    g.fillStyle = `rgba(255,150,60,${.05 + Math.abs(flicker) * .03})`;
    g.fillRect(Math.round(fx - 10), Math.round(fy - 10), 20, 20);
    shootingStar(g, w, h, t + 2, 9);
  }

  function frameFinale(canvas, t) {
    const { g, w, h } = prepare(canvas);
    const base = getBase(canvas, 'finale', w, h, () => finaleBase(w, h));
    g.clearRect(0, 0, w, h);
    g.drawImage(base, 0, 0);
    starsTwinkle(g, w, h, t, 91, 26, h * .75);
    petals(g, w, h, t * .7, Math.round(w * .06), 'rgba(255,210,90,.6)');
    shootingStar(g, w, h, t + 4, 3);
    shootingStar(g, w, h, t + 8, 17);
  }

  /* ---------- сундук ---------- */
  function drawChest(canvas, state, accent = '#ffd25a') {
    const w = 32, h = 28;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = ctxOf(canvas);
    g.clearRect(0, 0, w, h);
    const a = hx(accent), ac = rgba(a), acd = rgba(mix(a, [20, 15, 30], .45));
    // тень
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(5, 24, 22, 2); g.fillRect(7, 26, 18, 1);
    // основание
    px(g, 5, 13, '#6b4329', 22, 10);
    px(g, 5, 13, '#8b5a32', 22, 2);
    px(g, 5, 20, '#4e3020', 22, 3);
    px(g, 5, 13, '#3a2418', 1, 10);
    px(g, 26, 13, '#3a2418', 1, 10);
    px(g, 7, 16, '#9a6638', 3, 5);
    // крышка
    if (state < 2) {
      px(g, 4, 8, '#7a4b2d', 24, 6);
      px(g, 5, 7, '#8b5a32', 22, 1);
      px(g, 4, 11, '#3a2418', 24, 1);
      px(g, 4, 13, '#3a2418', 24, 1);
      if (state === 1) {
        px(g, 5, 6, '#c9922f', 22, 2);
        px(g, 9, 5, '#ffd25a', 14, 1);
      }
    } else {
      // открытая крышка
      px(g, 4, 3, '#6b4329', 24, 3);
      px(g, 6, 2, '#8b5a32', 20, 1);
      px(g, 4, 6, '#3a2418', 24, 1);
      px(g, 8, 7, 'rgba(255,220,120,.35)', 16, 2);
      // свет
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(255,215,90,${.32 - i * .03})`;
        g.fillRect(10 + i, 6 + i, 12 - i * 2, 1);
      }
      circle(g, 16, 12, 5, 'rgba(255,230,140,.25)');
      px(g, 15, 10, '#fff1b0', 2, 3);
      px(g, 13, 11, '#ffd25a', 6, 1);
      // звёздочки
      px(g, 9, 5, '#fff7d6', 1, 1); px(g, 23, 7, '#ffd25a', 1, 1); px(g, 24, 3, '#fff7d6', 1, 1);
    }
    // полосы и замок
    px(g, 9, 8, '#3a2418', 3, 15);
    px(g, 20, 8, '#3a2418', 3, 15);
    px(g, 9, 8, ac, 1, 15);
    px(g, 21, 8, ac, 1, 15);
    px(g, 14, 15, '#3a2418', 4, 5);
    px(g, 15, 15, ac, 2, 3);
    px(g, 15, 18, '#3a2418', 2, 1);
    px(g, 14, 12, acd, 4, 1);
    // блик
    px(g, 7, 9, 'rgba(255,255,255,.35)', 1, 4);
    px(g, 15, 8, '#ffd25a', 2, 1);
    px(g, 15, 9, '#c9922f', 2, 1);
    if (state === 2) {
      px(g, 15, 0, '#ffd25a', 2, 1);
      px(g, 14, 1, '#ffd25a', 4, 1);
      px(g, 15, 2, '#fff1b0', 2, 1);
    }
  }

  /* ---------- фигурки-путники ---------- */
  function drawWalker(canvas) {
    const w = 30, h = 22;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = ctxOf(canvas);
    g.clearRect(0, 0, w, h);
    // рюкзак и две крошечные фигурки
    person(g, 7, 19, { coat: '#3c2d55', hair: '#2b2028', accent: '#f39bbd', skin: '#e8b48f', h: 12 });
    person(g, 16, 19, { coat: '#4d3b63', hair: '#6b432a', accent: '#ffd25a', skin: '#f2c9a0', h: 12 });
    line(g, 12, 11, 16, 11, '#2b2038', 1);
    // фонарик
    px(g, 5, 12, '#ffd25a', 2, 2);
    px(g, 4, 11, '#3a2418', 4, 1);
    g.fillStyle = 'rgba(255,210,90,.2)';
    g.fillRect(2, 9, 8, 8);
    // тень
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(8, 20, 16, 1);
  }

  /* ---------- конверт ---------- */
  function drawEnvelope(canvas) {
    const g = ctxOf(canvas);
    g.clearRect(0, 0, 54, 40);
    // тень
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(8, 35, 39, 3);
    g.fillRect(11, 38, 33, 1);
    // бумага
    px(g, 5, 7, '#241a2e', 44, 28);
    px(g, 6, 8, '#e8d3a8', 42, 26);
    px(g, 7, 9, '#f5e6c6', 40, 23);
    // клапан
    for (let i = 0; i < 20; i++) {
      const half = 18 - i;
      px(g, 27 - half, 9 + i, '#dcbf8c', half * 2, 1);
      px(g, 27 - half, 10 + i, '#efd9af', half * 2, 1);
    }
    line(g, 7, 32, 25, 19, 'rgba(110,75,45,.28)', 1);
    line(g, 47, 32, 29, 19, 'rgba(110,75,45,.28)', 1);
    // сердце-печать
    const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'];
    const ox = 21, oy = 20;
    g.fillStyle = '#3a1e22';
    heart.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.fillRect(ox + x - 1, oy + y - 1, 1, 1); }));
    g.fillStyle = '#d9434f';
    heart.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') g.fillRect(ox + x, oy + y, 1, 1); }));
    px(g, ox + 1, oy + 1, '#ff8a8a', 2, 1);
    // веточка
    line(g, 10, 26, 17, 22, '#4f6b3a', 1);
    line(g, 13, 25, 16, 26, '#4f6b3a', 1);
    ['#f39bbd', '#ffd6e6', '#f39bbd'].forEach((c, i) => px(g, 12 + i * 3, 22 - (i === 1 ? 1 : 0), c, 2, 2));
    // блёстки
    px(g, 45, 13, '#fff7d6', 1, 1); px(g, 48, 16, '#ffd25a', 1, 1); px(g, 11, 12, '#fff7d6', 1, 1);
  }

  const artCache = new Map();
  const ART = {};
  function artURL(kind, seed) {
    kind = ART[kind] ? kind : 'meadow';
    const key = kind + '-' + (seed || 0);
    if (artCache.has(key)) return artCache.get(key);
    const c = cv(160, 120), g = ctxOf(c);
    ART[kind](g, 160, 120, rng(seed || 1));
    vignette(g, 160, 120);
    grain(g, 160, 120, (seed || 1) + 9);
    const url = c.toDataURL('image/png');
    artCache.set(key, url);
    return url;
  }

  /* scenes подключаются ниже */
  window.__PA_ADD_ART = obj => Object.assign(ART, obj);

  return {
    artURL, drawChest, drawWalker, drawEnvelope,
    frameHome, frameMap, frameFinale,
    _hx: hx, _rgba: rgba, _mix: mix, _shade: shade,
    _cv: cv, _ctx: ctxOf, _px: px, _circle: circle, _ring: ring, _line: line,
    _grad: grad, _stars: starField, _moon: moon, _mountains: mountains, _hills: hills,
    _pine: pine, _person: person, _pair: pair, _flowers: flowers, _flakes: snowflakes,
    _grain: grain, _vignette: vignette, _rng: rng, _bayer: bayer, _clamp: clamp
  };
})();

/* ============================================================
   СЦЕНЫ ДЛЯ ВОСПОМИНАНИЙ (160×120, пиксель-арт)
   ============================================================ */
(() => {
  const A = window.PixelArt;
  const { _px: px, _circle: circle, _line: line, _grad: grad, _stars: stars,
    _moon: moon, _mountains: mountains, _hills: hills, _pine: pine, _person: person,
    _pair: pair, _flowers: flowers, _flakes: flakes, _rng: rng, _clamp: clamp,
    _shade: shade } = A;

  const W = 160, H = 120;
  const sky = (g, stops, end = 120) => grad(g, W, H, stops, 0, end);
  const bird = (g, x, y, c) => {
    px(g, x, y, c, 1, 1); px(g, x + 1, y - 1, c, 1, 1); px(g, x + 2, y, c, 1, 1);
    px(g, x + 3, y - 1, c, 1, 1); px(g, x + 4, y, c, 1, 1);
  };
  const cloud = (g, x, y, s, c, c2) => {
    px(g, x + s, y, c, s * 3, s * 2);
    px(g, x, y + s, c, s * 5, s * 2);
    px(g, x + s, y + s * 2, c2, s * 4, s);
    px(g, x + s * 2, y - s, c, s * 2, s);
  };
  const heart = (g, x, y, c) => {
    px(g, x, y, c, 2, 1); px(g, x + 3, y, c, 2, 1);
    px(g, x - 1, y + 1, c, 7, 2);
    px(g, x, y + 3, c, 5, 1);
    px(g, x + 1, y + 4, c, 3, 1);
    px(g, x + 2, y + 5, c, 1, 1);
  };
  const glow = (g, x, y, r, c, a) => {
    circle(g, x, y, r, `rgba(${c},${a})`);
  };
  const bench = (g, x, y, c) => {
    px(g, x, y, c, 16, 2); px(g, x, y + 3, c, 16, 2);
    px(g, x + 1, y + 5, c, 2, 4); px(g, x + 13, y + 5, c, 2, 4);
  };
  const umbrella = (g, x, y, c, c2) => {
    for (let i = 0; i < 5; i++) px(g, x - 8 + i * 2, y - 4 + i, c, 18 - i * 4, 1);
    px(g, x, y + 1, c2, 1, 11);
  };

  const ART = {
    /* ---------- май: цветущая ветка ---------- */
    blossom(g) {
      sky(g, ['#ffe7e3', '#f6c5da', '#c7a7e6', '#8c7ac8'], 92);
      circle(g, 126, 27, 13, 'rgba(255,244,190,.16)');
      circle(g, 126, 27, 9, '#fff1b0');
      circle(g, 125, 26, 6, '#fff7d6');
      mountains(g, W, 86, 20, '#8c78b3', 4);
      hills(g, W, 98, 3, '#6f7d66', 8);
      px(g, 0, 101, '#5f7356', W, 19);
      px(g, 0, 101, '#7f9866', W, 2);
      // ветка
      line(g, 159, 12, 128, 19, '#4c3335', 3);
      line(g, 128, 19, 102, 17, '#4c3335', 2);
      line(g, 102, 17, 80, 31, '#4c3335', 2);
      line(g, 80, 31, 57, 29, '#4c3335', 2);
      line(g, 113, 18, 102, 4, '#5b3d3d', 2);
      line(g, 89, 25, 72, 12, '#5b3d3d', 2);
      line(g, 122, 19, 133, 39, '#5b3d3d', 2);
      line(g, 70, 30, 54, 41, '#5b3d3d', 2);
      // цветы
      const spots = [[157, 13], [145, 17], [129, 15], [116, 8], [110, 18], [99, 4], [94, 17],
        [85, 28], [74, 16], [65, 27], [54, 28], [131, 39], [137, 47], [56, 43], [77, 35]];
      spots.forEach(([x, y], i) => {
        const r = 3 + (i % 3);
        circle(g, x, y, r, i % 2 ? '#e88ab3' : '#f6a8c5');
        circle(g, x - 1, y - 1, Math.max(1, r - 2), '#ffd7e4');
        px(g, x + 1, y - r, '#fff1b0', 1, 1);
        if (i % 3 === 0) { px(g, x + r, y + 1, '#fff', 1, 1); px(g, x - r, y + 2, '#fff', 1, 1); }
      });
      // лепестки
      const r = rng(8);
      for (let i = 0; i < 26; i++) {
        px(g, r() * W, 20 + r() * 85, r() > .4 ? '#ffd6e6' : '#f39bbd', 1, 1);
      }
      // фигурки у скамейки
      bench(g, 99, 98, '#3f3038');
      pair(g, 66, 112, { gap: 5, h: 11, hand: true, a: { coat: '#3d2c52', accent: '#f39bbd' }, b: { coat: '#5a3c55', accent: '#ffd25a' } });
      flowers(g, W, 103, 34, 15);
    },

    /* ---------- июнь: луг и воздушный змей ---------- */
    meadow(g) {
      sky(g, ['#bfe4ff', '#d8eeff', '#f8ecc5', '#ffe2b0'], 88);
      circle(g, 132, 20, 8, '#fff1b0');
      circle(g, 132, 20, 12, 'rgba(255,241,176,.14)');
      cloud(g, 18, 19, 3, '#ffffff', '#dbe8f5');
      cloud(g, 82, 31, 2, '#f8fbff', '#d6e4f2');
      cloud(g, 117, 47, 2, '#ffffff', '#e2edf7');
      mountains(g, W, 74, 12, '#9db9b2', 9);
      hills(g, W, 84, 4, '#7fa878', 4);
      hills(g, W, 93, 3, '#5e945c', 12);
      px(g, 0, 94, '#4f834f', W, 26);
      // тропинка
      for (let y = 94; y < 120; y++) {
        const t = (y - 94) / 26;
        const x = 94 + Math.sin(t * 3) * 12;
        px(g, x - 2 - t * 4, y, '#c9b482', 6 + t * 16, 1);
      }
      flowers(g, W, 98, 46, 21);
      // змей
      line(g, 63, 89, 108, 36, 'rgba(60,40,70,.5)', 1);
      px(g, 105, 30, '#d9434f', 8, 3);
      px(g, 107, 27, '#d9434f', 4, 3);
      px(g, 108, 33, '#ffd25a', 3, 2);
      px(g, 109, 29, '#fff', 2, 1);
      line(g, 112, 34, 117, 38, '#d9434f', 1);
      px(g, 120, 41, '#ffd25a', 2, 1);
      pair(g, 67, 105, { gap: 6, h: 11, hand: true, a: { coat: '#3a3558', accent: '#f39bbd' }, b: { coat: '#64445a', accent: '#ffd25a' } });
      const r = rng(4);
      for (let i = 0; i < 12; i++) {
        px(g, 30 + r() * 100, 68 + r() * 30, '#fff', 1, 1);
      }
    },

    /* ---------- море на закате ---------- */
    sea(g) {
      sky(g, ['#3b2a68', '#7d4c7e', '#d96f7c', '#ffb36b', '#ffe0a3'], 70);
      const r = rng(17);
      for (let i = 0; i < 8; i++) {
        const y = 14 + i * 5;
        px(g, r() * 130, y, 'rgba(255,220,200,.25)', 12 + r() * 22, 1);
      }
      circle(g, 96, 70, 16, 'rgba(255,190,110,.16)');
      circle(g, 96, 70, 11, '#ffd25a');
      circle(g, 96, 68, 9, '#fff1b0');
      px(g, 0, 70, '#3d345e', W, 50);
      // волны
      for (let y = 72; y < 120; y += 4) {
        const k = (y - 70) / 50;
        for (let i = 0; i < 5; i++) {
          const x = (r() * W + i * 32) % W;
          px(g, x, y, 'rgba(150,152,205,.6)', 4 + k * 9, 1);
        }
      }
      // блик
      for (let i = 0; i < 22; i++) {
        const y = 72 + i * 2;
        const len = 2 + (i % 6) * 1.5;
        px(g, 96 - len + (r() - .5) * 8, y, i % 2 ? '#ffe0a3' : '#ffd25a', len * 2, 1);
      }
      // лодка
      px(g, 42, 86, '#211b2f', 18, 2);
      px(g, 45, 88, '#2c2438', 13, 2);
      line(g, 57, 86, 70, 88, '#211b2f', 1);
      px(g, 58, 83, '#211b2f', 1, 5);
      person(g, 47, 87, { silhouette: '#1c1628', h: 6, sit: true });
      person(g, 53, 87, { silhouette: '#1c1628', h: 6, sit: true });
      bird(g, 28, 34, '#3a2a4a'); bird(g, 38, 29, '#4a3357'); bird(g, 120, 26, '#3a2a4a');
    },

    /* ---------- ночной город ---------- */
    city(g) {
      sky(g, ['#0a0920', '#171233', '#2d1d49', '#5b3055'], 78);
      stars(g, W, H, 40, 6, 66);
      moon(g, 30, 20, 7, '#ffe8a3', '#c9a35e');
      // дальний ряд
      const r = rng(31);
      let x = 0;
      g.fillStyle = '#17132c';
      while (x < W) {
        const bw = 8 + Math.floor(r() * 12), bh = 18 + Math.floor(r() * 30);
        g.fillRect(x, 78 - bh, bw, bh);
        x += bw + 1;
      }
      // ближний ряд
      x = -2;
      while (x < W) {
        const bw = 12 + Math.floor(r() * 16), bh = 20 + Math.floor(r() * 38);
        const y = 82 - bh;
        px(g, x, y, '#0e0b22', bw, bh + 5);
        px(g, x, y, '#1b1538', bw, 2);
        for (let wy = y + 4; wy < 78; wy += 4) {
          for (let wx = x + 2; wx < x + bw - 2; wx += 4) {
            if (r() > .46) px(g, wx, wy, r() > .75 ? '#fff1b0' : '#ffd25a', 1, 1);
            else if (r() > .85) px(g, wx, wy, '#8ed0f0', 1, 1);
          }
        }
        x += bw + 2;
      }
      px(g, 0, 82, '#141126', W, 38);
      // мокрая улица
      for (let y = 86; y < 120; y += 3) {
        for (let i = 0; i < 4; i++) {
          px(g, r() * W, y, 'rgba(255,210,90,.18)', 2 + r() * 5, 1);
          px(g, r() * W, y + 1, 'rgba(120,140,240,.16)', 3 + r() * 6, 1);
        }
      }
      // фонарь и пара
      line(g, 126, 82, 126, 112, '#090815', 2);
      line(g, 126, 84, 133, 84, '#090815', 2);
      px(g, 131, 84, '#ffd25a', 2, 3);
      glow(g, 132, 85, 7, '255,210,90,.10');
      umbrella(g, 72, 104, '#d9434f', '#2a2038');
      pair(g, 68, 116, { gap: 5, h: 9, a: { coat: '#2b2238', accent: '#8ed0f0' }, b: { coat: '#43304d', accent: '#f39bbd' } });
    },

    /* ---------- дождь в окне ---------- */
    rain(g) {
      px(g, 0, 0, '#4b3443', W, H);
      px(g, 0, 0, '#604152', W, 6);
      // окно
      px(g, 10, 8, '#2a2030', 140, 88);
      const rr = rng(12);
      grad(g, 140, 84, ['#11142d', '#1d1d40', '#33254d'], 10, 92);
      // размытые огни
      for (let i = 0; i < 16; i++) {
        const x = 14 + rr() * 132, y = 52 + rr() * 38;
        glow(g, x, y, 3, rr() > .5 ? '255,170,90,.22' : '120,150,255,.18');
        px(g, x, y, rr() > .5 ? '#ffd25a' : '#8ed0f0', 2, 2);
      }
      // город
      for (let i = 0; i < 10; i++) {
        const bx = 12 + i * 14, bh = 10 + rr() * 20;
        px(g, bx, 92 - bh, '#181431', 11, bh);
        for (let wy = 92 - bh + 3; wy < 90; wy += 3) if (rr() > .5) px(g, bx + 2 + (rr() > .5 ? 0 : 3), wy, '#ffd25a', 1, 1);
      }
      px(g, 10, 92, 'rgba(140,170,255,.16)', 140, 2);
      // капли и струйки
      for (let i = 0; i < 34; i++) {
        const x = 12 + rr() * 134, y = 12 + rr() * 76;
        px(g, x, y, 'rgba(200,225,255,.45)', 1, 1);
        if (rr() > .7) line(g, x, y, x + 1, y + 4 + rr() * 6, 'rgba(200,225,255,.22)', 1);
      }
      // рама
      px(g, 78, 10, '#3a2a36', 4, 82);
      px(g, 10, 47, 140, 4, '#3a2a36');
      px(g, 9, 7, '#8a6a5c', 142, 2);
      px(g, 9, 96, '#8a6a5c', 142, 2);
      px(g, 8, 10, '#8a6a5c', 2, 86);
      px(g, 150, 10, '#8a6a5c', 2, 86);
      // подоконник
      px(g, 0, 98, '#5b4045', W, 22);
      px(g, 0, 98, '#7b5959', W, 2);
      px(g, 4, 100, '#4b343c', W - 8, 5);
      // кружка
      px(g, 112, 91, '#f5e6c6', 12, 9);
      px(g, 113, 92, '#7d4a38', 10, 4);
      px(g, 124, 94, '#f5e6c6', 3, 4);
      px(g, 117, 88, 'rgba(255,245,220,.35)', 2, 3);
      // растение
      px(g, 22, 90, '#9a6248', 10, 9);
      px(g, 21, 89, '#b57a58', 12, 2);
      for (let i = 0; i < 6; i++) {
        line(g, 27, 91, 20 + i * 3, 78 - (i % 3) * 3, '#4f7a4a', 2);
        px(g, 19 + i * 3, 77 - (i % 3) * 3, '#79a85f', 2, 2);
      }
    },

    /* ---------- лес ---------- */
    forest(g) {
      sky(g, ['#122a27', '#173b32', '#2b5541', '#527b58'], 105);
      // лучи
      for (let i = 0; i < 5; i++) {
        g.fillStyle = 'rgba(225,255,205,.045)';
        for (let y = 10; y < 100; y++) {
          const x = 35 + i * 22 + y * .25;
          g.fillRect(x, y, 10 + i * 3, 1);
        }
      }
      // стволы
      const r = rng(23);
      for (let i = 0; i < 12; i++) {
        const x = i * 15 + r() * 6, tw = 2 + Math.floor(r() * 3);
        const th = 60 + r() * 50;
        px(g, x, 120 - th, i % 3 ? '#173126' : '#213b2c', tw, th);
        px(g, x, 120 - th, '#2b4937', 1, th);
        if (i % 2 === 0) line(g, x, 45, x - 8, 30, '#173126', 1);
      }
      // крона
      for (let i = 0; i < 30; i++) {
        const x = r() * W, y = r() * 26;
        circle(g, x, y, 5 + r() * 8, i % 2 ? '#0f2a22' : '#173827');
      }
      px(g, 0, 103, '#203a2a', W, 17);
      // тропинка
      for (let y = 96; y < 120; y++) {
        const t = (y - 96) / 24;
        px(g, 78 - t * 10, y, 10 + t * 20, 1, '#6e6650');
      }
      // папоротники
      for (let i = 0; i < 10; i++) {
        const x = r() * W, y = 105 + r() * 12;
        for (let k = 0; k < 4; k++) line(g, x, y, x - 5 + k * 3, y - 4, '#3e6e48', 1);
      }
      pair(g, 72, 108, { gap: 5, h: 9, hand: true, a: { coat: '#253145', accent: '#ffd25a' }, b: { coat: '#4a3350', accent: '#f39bbd' } });
      // светлячки
      for (let i = 0; i < 16; i++) px(g, r() * W, 40 + r() * 60, i % 3 ? '#e6ff9a' : '#ffd25a', 1, 1);
    },

    /* ---------- костёр ---------- */
    campfire(g) {
      sky(g, ['#0a091b', '#16112f', '#291d40', '#3c2444'], 85);
      stars(g, W, H, 45, 18, 65);
      moon(g, 128, 19, 5, '#ffe8a3', '#d6ae63');
      // ели
      pine(g, 18, 95, 34, '#101c20', '#1a2d2b');
      pine(g, 35, 99, 24, '#0e1a1e', '#182b29');
      pine(g, 143, 97, 31, '#101c20', '#1a2d2b');
      px(g, 0, 93, '#171a22', W, 27);
      px(g, 0, 93, '#242334', W, 2);
      // свет
      glow(g, 80, 100, 25, '255,170,70,.09');
      glow(g, 80, 100, 16, '255,170,70,.08');
      // бревно
      px(g, 55, 105, '#3a261c', 50, 4);
      px(g, 55, 104, '#5b3a26', 50, 2);
      // огонь
      px(g, 70, 102, '#6b432a', 20, 4);
      for (let i = 0; i < 12; i++) {
        const h = 4 + (i % 4) * 2;
        px(g, 76 + (i % 5), 102 - h, i % 3 ? '#ff8a3d' : '#ffd25a', 2, h);
      }
      px(g, 79, 90, '#ff8a3d', 4, 9);
      px(g, 80, 92, '#ffd25a', 3, 6);
      px(g, 81, 95, '#fff1b0', 1, 3);
      for (let i = 0; i < 12; i++) {
        const r = rng(i + 40);
        px(g, 75 + r() * 12, 84 - r() * 18, r() > .5 ? '#ffd25a' : '#ff8a3d', 1, 1);
      }
      // двое
      pair(g, 43, 104, { sit: true, gap: 6, h: 8, a: { coat: '#231f30', accent: '#f39bbd' }, b: { coat: '#2e2536', accent: '#ffd25a' } });
      // палатка
      for (let i = 0; i < 13; i++) px(g, 112 - i, 104 - i, '#262033', 26 + i * 2, 1);
      px(g, 116, 93, '#3a3048', 2, 11);
      px(g, 119, 100, '#181322', 4, 4);
    },

    /* ---------- поезд ---------- */
    train(g) {
      // интерьер
      px(g, 0, 0, '#2a1e2f', W, H);
      px(g, 0, 0, '#3d2a3a', W, 12);
      px(g, 0, 0, '#4a3242', 8, H);
      px(g, 152, 0, '#4a3242', 8, H);
      // окно
      px(g, 14, 12, '#171126', 132, 72);
      sky(g, ['#ffd9a0', '#ffb37b', '#e97a83', '#8c5b8f'], 60);
      // обрезаем верх неба: перерисуем окно вручную
      px(g, 14, 12, '#171126', 132, 8);
      grad(g, 132, 60, ['#ffd9a0', '#ffb37b', '#e97a83', '#8c5b8f'], 18, 78);
      mountains(g, 132, 70, 14, '#6b4a7a', 5);
      hills(g, 132, 80, 3, '#6f8057', 4);
      px(g, 14, 80, '#5d6e49', 132, 4);
      // столбы за окном
      for (let i = 0; i < 5; i++) {
        const x = 22 + i * 27;
        px(g, x, 50, '#54394a', 2, 24);
        line(g, x, 51, x + 12, 55, '#54394a', 1);
      }
      // рама
      px(g, 14, 12, '#6b4a4a', 132, 3);
      px(g, 14, 81, '#6b4a4a', 132, 3);
      px(g, 14, 12, '#6b4a4a', 3, 72);
      px(g, 143, 12, '#6b4a4a', 3, 72);
      px(g, 79, 12, '#6b4a4a', 2, 72);
      // занавески
      for (let i = 0; i < 9; i++) {
        px(g, 8 + i, 8 + i, '#6d4556', 7 - i * .5, 44 + i * 2);
        px(g, 152 - 7 - i, 8 + i, '#6d4556', 7 - i * .5, 44 + i * 2);
      }
      // столик
      px(g, 0, 84, '#4b3340', W, 36);
      px(g, 0, 84, '#80595c', W, 3);
      px(g, 0, 87, '#35242f', W, 2);
      // два стакана
      const cup = (x, y, c1, c2) => {
        px(g, x, y, c1, 12, 10); px(g, x + 1, y + 1, c2, 10, 3);
        px(g, x + 12, y + 3, c1, 3, 4);
        px(g, x + 3, y - 3, 'rgba(255,245,220,.3)', 2, 3);
        px(g, x + 7, y - 4, 'rgba(255,245,220,.25)', 2, 3);
      };
      cup(48, 96, '#f5e6c6', '#7d4a38');
      cup(96, 96, '#f5e6c6', '#7d4a38');
      // билет
      px(g, 118, 101, '#f1dfb5', 18, 8);
      px(g, 120, 103, '#c05a5a', 14, 1);
      px(g, 120, 106, '#8a7a66', 10, 1);
      // лампа
      line(g, 80, 0, 80, 6, '#201826', 1);
      px(g, 76, 6, '#ffd25a', 9, 3);
      glow(g, 80, 8, 10, '255,210,90,.10');
    },

    /* ---------- снег ---------- */
    snow(g) {
      sky(g, ['#10172f', '#1e2748', '#394266', '#6c789c'], 92);
      stars(g, W, H, 24, 30, 55);
      // дом
      px(g, 6, 68, '#1d1b2b', 38, 26);
      px(g, 4, 66, '#2a2333', 42, 4);
      px(g, 8, 62, '#f4f7ff', 34, 5);
      px(g, 14, 74, '#ffd25a', 9, 8);
      px(g, 27, 74, '#ffd25a', 9, 8);
      px(g, 16, 76, '#7d5a3a', 1, 6); px(g, 29, 76, '#7d5a3a', 1, 6);
      px(g, 36, 58, '#3a2a36', 5, 12);
      // фонарь
      line(g, 121, 55, 121, 106, '#141020', 2);
      line(g, 121, 56, 130, 56, '#141020', 2);
      px(g, 128, 56, '#2c2330', 5, 4);
      px(g, 129, 57, '#ffd25a', 3, 2);
      glow(g, 130, 58, 12, '255,210,90,.10');
      // земля
      hills(g, W, 96, 3, '#cdd8f0', 4);
      px(g, 0, 99, '#e7edfb', W, 21);
      px(g, 0, 99, '#f8fbff', W, 2);
      // следы
      for (let i = 0; i < 8; i++) px(g, 92 + i * 4, 112 - i * 2, '#a9b7d4', 2, 1);
      // пара
      pair(g, 72, 108, { gap: 6, h: 11, hand: true, a: { coat: '#2f2b47', accent: '#ff8a8a' }, b: { coat: '#52405c', accent: '#8ed0f0' } });
      // снег
      flakes(g, W, H, 80, 7);
      // снежные шапки
      px(g, 68, 103, '#fff', 2, 1); px(g, 84, 96, '#fff', 2, 1);
    },

    /* ---------- звёзды ---------- */
    stars(g) {
      sky(g, ['#04040f', '#0b0b24', '#17143a', '#2b2051'], H);
      // млечный путь
      const r = rng(19);
      for (let i = 0; i < 900; i++) {
        const t = r();
        const x = t * W + (r() - .5) * 18;
        const y = 10 + t * 80 + Math.sin(t * 5) * 8 + (r() - .5) * 20;
        px(g, x, y, r() > .7 ? 'rgba(255,240,210,.5)' : 'rgba(170,170,255,.28)', 1, 1);
      }
      stars(g, W, H, 55, 2, 82);
      // созвездие
      const pts = [[70, 25], [76, 33], [86, 28], [96, 36], [108, 30], [114, 39], [104, 46], [92, 42], [80, 48]];
      for (let i = 0; i < pts.length - 1; i++) {
        line(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'rgba(255,210,90,.25)', 1);
      }
      pts.forEach(([x, y], i) => {
        px(g, x, y, i % 2 ? '#ffd25a' : '#fff1b0', 1, 1);
        if (i % 3 === 0) { px(g, x - 1, y, 'rgba(255,210,90,.4)', 3, 1); }
      });
      // падающая звезда
      for (let i = 0; i < 9; i++) px(g, 30 - i, 20 + i, `rgba(255,250,220,${.7 - i * .07})`, 1, 1);
      // холм
      hills(g, W, 102, 5, '#080714', 6);
      px(g, 0, 104, '#060510', W, 16);
      // двое
      pair(g, 68, 105, { sit: true, gap: 6, h: 8, a: { coat: '#0b0a1c', accent: '#ffd25a' }, b: { coat: '#0b0a1c', accent: '#f39bbd' } });
      px(g, 66, 101, '#141126', 24, 1);
    },

    /* ---------- комната ---------- */
    room(g) {
      px(g, 0, 0, '#553b4a', W, H);
      px(g, 0, 0, '#634455', W, 8);
      // окно
      px(g, 12, 16, '#251c32', 52, 54);
      grad(g, 46, 48, ['#10162e', '#243255', '#576287'], 20, 66);
      moon(g, 34, 28, 5, '#ffe8a3', '#d6ae63');
      flakes(g, 46, 44, 22, 8);
      px(g, 12, 16, '#8a635e', 52, 3);
      px(g, 12, 65, '#8a635e', 52, 3);
      px(g, 12, 16, '#8a635e', 3, 54);
      px(g, 61, 16, '#8a635e', 3, 54);
      px(g, 36, 16, '#8a635e', 2, 54);
      px(g, 12, 43, '#8a635e', 52, 2);
      // гирлянда
      for (let i = 0; i < 15; i++) {
        const x = 10 + i * 10, y = 12 + Math.sin(i * .7) * 4;
        px(g, x, y, '#e3c98f', 1, 1);
        if (i % 2 === 0) {
          const c = i % 4 === 0 ? '#ffd25a' : (i % 6 === 0 ? '#f39bbd' : '#8ed0f0');
          px(g, x, y + 1, c, 2, 2);
          glow(g, x + .5, y + 2, 3, '255,210,90,.10');
        }
      }
      // диван
      px(g, 0, 82, '#2f2637', W, 38);
      px(g, 6, 76, '#47394f', 88, 18);
      px(g, 10, 79, '#5a465c', 34, 10);
      px(g, 54, 79, '#4d3d54', 34, 10);
      px(g, 6, 92, '#382c41', 92, 14);
      px(g, 4, 90, '#2a2032', 98, 3);
      // плед
      for (let i = 0; i < 10; i++) px(g, 62 + i, 88 + i, '#b06a6e', 22 - i, 1);
      for (let i = 0; i < 10; i++) if (i % 3 === 0) px(g, 66 + i, 92 + i, '#d9a084', 3, 1);
      // столик
      px(g, 92, 94, '#6b432a', 54, 5);
      px(g, 96, 99, '#4a2e20', 3, 16);
      px(g, 139, 99, '#4a2e20', 3, 16);
      // кружки
      const mug = (x, y, c) => {
        px(g, x, y, c, 8, 7); px(g, x + 1, y + 1, '#6b3a2a', 6, 3);
        px(g, x + 8, y + 2, c, 2, 3);
        px(g, x + 3, y - 2, 'rgba(255,245,220,.3)', 1, 2);
      };
      mug(102, 87, '#f5e6c6');
      mug(120, 88, '#dfe9f5');
      // растение
      px(g, 140, 84, '#8a5a44', 11, 10);
      for (let i = 0; i < 6; i++) {
        line(g, 145, 84, 136 + i * 4, 68 - (i % 3) * 3, '#3f6e48', 2);
        px(g, 135 + i * 4, 67 - (i % 3) * 3, '#6da45b', 2, 2);
      }
      // картина
      px(g, 102, 24, '#2a2030', 30, 24);
      px(g, 105, 27, '#b07a6a', 24, 18);
      px(g, 109, 38, '#4f6b52', 16, 4);
      px(g, 115, 32, '#ffd25a', 4, 4);
      // лампа
      line(g, 74, 0, 74, 14, '#1b1420', 1);
      px(g, 68, 14, '#ffd25a', 12, 4);
      glow(g, 74, 16, 18, '255,210,90,.08');
      // кот
      px(g, 28, 96, '#1e1824', 14, 7); px(g, 38, 93, '#1e1824', 5, 5);
      px(g, 39, 91, '#1e1824', 2, 3); px(g, 43, 91, '#1e1824', 2, 3);
      px(g, 41, 95, '#ffd25a', 1, 1);
      px(g, 25, 99, '#1e1824', 4, 2);
    },

    /* ---------- кафе ---------- */
    cafe(g) {
      px(g, 0, 0, '#4e3440', W, H);
      px(g, 0, 0, '#644453', W, 10);
      // окно с дождём
      px(g, 86, 12, '#251d30', 64, 62);
      grad(g, 60, 56, ['#10162e', '#263458', '#5a5f83'], 16, 72);
      const r = rng(9);
      for (let i = 0; i < 10; i++) {
        glow(g, 92 + r() * 54, 40 + r() * 28, 3, '255,190,100,.16');
        px(g, 92 + r() * 54, 40 + r() * 28, '#ffd25a', 1, 1);
      }
      for (let i = 0; i < 22; i++) px(g, 88 + r() * 60, 16 + r() * 54, 'rgba(200,225,255,.4)', 1, 3);
      px(g, 86, 12, '#8a635e', 64, 3);
      px(g, 86, 71, '#8a635e', 64, 3);
      px(g, 86, 12, '#8a635e', 3, 62);
      px(g, 147, 12, '#8a635e', 3, 62);
      px(g, 118, 12, '#8a635e', 2, 62);
      // лампа
      line(g, 62, 0, 62, 18, '#1b1420', 1);
      for (let i = 0; i < 5; i++) px(g, 54 + i * 3, 18 + i, '#2e2434', 14 - i * 2, 1);
      px(g, 59, 18, '#ffd25a', 6, 2);
      glow(g, 62, 20, 16, '255,210,90,.10');
      // стол
      px(g, 0, 86, '#6b432a', W, 34);
      px(g, 0, 86, '#9a6d47', W, 3);
      px(g, 0, 89, '#4a2e20', W, 3);
      // кружки
      const cup = (x, y, c1, c2) => {
        px(g, x, y, '#2a1d22', 16, 12);
        px(g, x + 1, y + 1, c1, 14, 10);
        px(g, x + 2, y + 2, c2, 12, 4);
        px(g, x + 16, y + 4, c1, 3, 4);
        px(g, x + 4, y - 4, 'rgba(255,245,220,.3)', 2, 3);
        px(g, x + 9, y - 5, 'rgba(255,245,220,.24)', 2, 3);
      };
      cup(48, 96, '#f5e6c6', '#7d4a38');
      cup(108, 96, '#dfe9f5', '#6b4a38');
      // торт
      px(g, 82, 100, '#f1dfb5', 12, 8);
      px(g, 82, 100, '#d97a8e', 12, 2);
      px(g, 84, 103, '#fff1b0', 8, 5);
      px(g, 87, 96, '#d9434f', 2, 4);
      // растение
      px(g, 146, 78, '#8a5a44', 10, 9);
      for (let i = 0; i < 5; i++) line(g, 151, 78, 144 + i * 4, 64 - (i % 2) * 3, '#3f6e48', 2);
      // меню
      px(g, 12, 92, '#f1dfb5', 18, 22);
      px(g, 14, 95, '#8a5a44', 14, 1);
      px(g, 14, 99, '#8a7a66', 10, 1);
      px(g, 14, 103, '#8a7a66', 12, 1);
      px(g, 14, 107, '#8a7a66', 8, 1);
    },

    /* ---------- дорога ---------- */
    road(g) {
      sky(g, ['#ffd9a0', '#ffb37b', '#e97a83', '#8c5b8f', '#4b3a72'], 78);
      circle(g, 80, 70, 15, 'rgba(255,220,150,.2)');
      circle(g, 80, 70, 10, '#ffd25a');
      circle(g, 80, 68, 8, '#fff1b0');
      mountains(g, W, 76, 13, '#7b557b', 4);
      hills(g, W, 82, 3, '#8a7a54', 8);
      px(g, 0, 82, '#6b7446', W, 38);
      // поля
      for (let i = 0; i < 40; i++) {
        const r = rng(i + 3);
        px(g, r() * W, 84 + r() * 34, i % 2 ? '#899450' : '#7b8748', 3, 1);
      }
      // дорога
      for (let y = 82; y < 120; y++) {
        const t = (y - 82) / 38;
        const half = 5 + t * 34;
        px(g, 80 - half, y, half * 2, 1, i => 0);
      }
      for (let y = 82; y < 120; y++) {
        const t = (y - 82) / 38;
        const half = 5 + t * 34;
        px(g, 80 - half, y, half * 2, 1, '#4b4458');
      }
      for (let y = 84; y < 120; y += 6) {
        const t = (y - 82) / 38;
        px(g, 79, y, 2, 2 + t * 3, '#e8d9b0');
      }
      // столбы
      for (let i = 0; i < 5; i++) {
        const x = 118 - i * 12, y = 74 - i * 4, h = 20 - i * 4;
        line(g, x, y, x, y + h, '#4b3a4a', 1);
        line(g, x, y + 2, x - 6, y + 5, '#4b3a4a', 1);
        line(g, x, y + 2, x + 6, y + 5, '#4b3a4a', 1);
        if (i < 4) line(g, x, y + 4, x - 12, y + 8, 'rgba(60,45,60,.5)', 1);
      }
      pair(g, 76, 99, { gap: 5, h: 9, hand: true, silhouette: '#2a2033' });
      for (let i = 0; i < 7; i++) px(g, 74 + i * 2, 102 + i, '#3a2a36', 1, 1);
      bird(g, 34, 28, '#5a3a55'); bird(g, 44, 23, '#6b445f'); bird(g, 124, 34, '#5a3a55');
    },

    /* ---------- осень ---------- */
    autumn(g) {
      sky(g, ['#e8b98a', '#f3c98e', '#d98a6a', '#8a5a6a'], 90);
      circle(g, 122, 26, 11, 'rgba(255,220,150,.2)');
      circle(g, 122, 26, 7, '#ffe0a3');
      hills(g, W, 86, 3, '#8a644e', 4);
      px(g, 0, 94, '#7a4f38', W, 26);
      // деревья
      const tree = (x, y, s) => {
        px(g, x, y, '#3a2822', 3, 26);
        line(g, x + 1, y + 8, x - 7, y + 2, '#3a2822', 1);
        line(g, x + 2, y + 12, x + 9, y + 5, '#3a2822', 1);
        circle(g, x - 7, y + 1, 8, '#b65e34');
        circle(g, x + 8, y + 7, 8, '#d9823c');
        circle(g, x + 1, y - 5, 9, '#e8a344');
        circle(g, x - 3, y - 2, 5, '#f2bf58');
      };
      tree(22, 78, 1);
      tree(140, 72, 1);
      tree(58, 66, .8);
      // тропинка
      for (let y = 94; y < 120; y++) {
        const t = (y - 94) / 26;
        px(g, 80 - t * 8, y, 8 + t * 24, 1, '#c9a06a');
      }
      // ограда
      for (let i = 0; i < 8; i++) px(g, 106 + i * 6, 96, 1, 9, '#5b4130');
      px(g, 106, 99, 42, 1, '#5b4130');
      px(g, 106, 103, 42, 1, '#5b4130');
      // листья
      const r = rng(14);
      for (let i = 0; i < 40; i++) px(g, r() * W, 30 + r() * 76, ['#d9823c', '#e8a344', '#b65e34', '#f2bf58'][i % 4], 1 + (i % 2), 1);
      pair(g, 70, 108, { gap: 6, h: 10, hand: true, a: { coat: '#3f2a3a', accent: '#f2bf58' }, b: { coat: '#5a3a42', accent: '#ffd25a' } });
    },

    /* ---------- новый год ---------- */
    newyear(g) {
      px(g, 0, 0, '#253447', W, H);
      px(g, 0, 0, '#2e4055', W, 10);
      // окно с фейерверками
      px(g, 10, 16, '#151a2a', 52, 52);
      grad(g, 46, 48, ['#0d1226', '#182745', '#334d6b'], 20, 68);
      const fw = (x, y, c) => {
        for (let a = 0; a < 360; a += 40) {
          const rad = a * Math.PI / 180;
          line(g, x, y, x + Math.cos(rad) * 8, y + Math.sin(rad) * 8, c, 1);
        }
        px(g, x, y, '#fff1b0', 1, 1);
      };
      fw(24, 30, '#ffd25a'); fw(48, 24, '#f39bbd'); fw(38, 48, '#8ed0f0');
      flakes(g, 46, 46, 16, 8);
      px(g, 10, 16, '#8a635e', 52, 3);
      px(g, 10, 65, '#8a635e', 52, 3);
      px(g, 10, 16, '#8a635e', 3, 52);
      px(g, 59, 16, '#8a635e', 3, 52);
      px(g, 34, 16, '#8a635e', 2, 52);
      px(g, 10, 41, '#8a635e', 52, 2);
      // гирлянда
      for (let i = 0; i < 15; i++) {
        const x = 8 + i * 10, y = 12 + Math.sin(i * .65) * 4;
        px(g, x, y, '#e3c98f', 1, 1);
        if (i % 2 === 0) {
          const c = i % 4 === 0 ? '#ffd25a' : (i % 6 === 0 ? '#ff8a8a' : '#8ed0f0');
          px(g, x, y + 1, c, 2, 2);
        }
      }
      // ёлка
      px(g, 91, 92, '#4a3024', 7, 15);
      for (let i = 0; i < 10; i++) {
        const y = 50 + i * 4;
        const half = 5 + i * 2.4;
        px(g, 95 - half, y, half * 2, 4, i % 2 ? '#1f5236' : '#2c6b44');
      }
      // украшения
      const r = rng(10);
      for (let i = 0; i < 28; i++) {
        const y = 52 + r() * 44;
        const spread = 4 + (y - 50) * .55;
        const x = 95 + (r() - .5) * spread;
        const c = ['#ffd25a', '#ff8a8a', '#8ed0f0', '#f39bbd'][i % 4];
        px(g, x, y, c, 1, 1);
        if (i % 7 === 0) glow(g, x, y, 2, '255,210,90,.12');
      }
      px(g, 95, 46, '#ffd25a', 2, 2); px(g, 93, 45, '#fff1b0', 6, 1); px(g, 95, 44, '#ffd25a', 2, 1);
      // подарки
      px(g, 60, 96, '#b04a58', 16, 13);
      px(g, 60, 100, '#ffd25a', 16, 2);
      px(g, 67, 96, '#ffd25a', 2, 13);
      px(g, 76, 101, '#4e6b8a', 13, 10);
      px(g, 76, 104, '#f39bbd', 13, 2);
      px(g, 81, 101, '#f39bbd', 2, 10);
      // стол с кружками
      px(g, 0, 108, '#5b4045', W, 12);
      px(g, 110, 99, '#f5e6c6', 9, 8);
      px(g, 111, 100, '#7d4a38', 7, 3);
      px(g, 119, 102, '#f5e6c6', 3, 3);
      px(g, 136, 101, '#dfe9f5', 8, 6);
    },

    /* ---------- ночное озеро ---------- */
    lake(g) {
      sky(g, ['#070713', '#101127', '#1e1d3f', '#3b2d55'], 82);
      stars(g, W, H, 65, 27, 80);
      moon(g, 110, 20, 9, '#ffe8a3', '#c9a35e');
      circle(g, 110, 20, 16, 'rgba(255,232,163,.06)');
      mountains(g, W, 80, 16, '#121022', 7);
      px(g, 0, 80, '#0a0a18', W, 40);
      // вода
      for (let y = 82; y < 120; y += 2) {
        const r = rng(y);
        for (let i = 0; i < 5; i++) px(g, r() * W, y, 'rgba(120,130,200,.18)', 2 + r() * 8, 1);
      }
      // лунная дорожка
      for (let y = 82; y < 118; y += 2) {
        const len = 2 + (y - 82) * .25;
        px(g, 110 - len + (Math.sin(y) * 2), y, len * 2, 1, y % 4 ? 'rgba(255,226,150,.5)' : 'rgba(255,241,176,.7)');
      }
      // пирс
      for (let i = 0; i < 9; i++) {
        const y = 100 + i * 2, w = 32 - i;
        px(g, 46 - i * 3, y, w, 2, '#3a2a26');
        px(g, 46 - i * 3, y, w, 1, '#5b4032');
      }
      for (let i = 0; i < 4; i++) px(g, 38 + i * 8, 106, 2, 13, '#2b1f1e');
      // пара на пирсе
      pair(g, 57, 104, { sit: true, gap: 6, h: 8, a: { coat: '#0b0a1c', accent: '#ffd25a' }, b: { coat: '#0b0a1c', accent: '#f39bbd' } });
      // камыши
      for (let i = 0; i < 10; i++) {
        line(g, 4 + i * 3, 120, 6 + i * 3, 98 - (i % 4) * 4, '#253426', 1);
        px(g, 6 + i * 3, 98 - (i % 4) * 4, '#3d4f34', 1, 3);
      }
      // светлячки
      for (let i = 0; i < 12; i++) {
        const r = rng(i + 50);
        px(g, 20 + r() * 60, 88 + r() * 20, i % 3 ? '#ffd25a' : '#e6ff9a', 1, 1);
      }
    }
  };

  window.__PA_ADD_ART(ART);
})();
