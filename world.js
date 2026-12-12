/* ============================================================
   КАРТА ГОДА — полноэкранный пиксельный мир
   Пиксельная дорога от мая к декабрю: сундуки-главы, два героя,
   озёра, деревни, погода и свет. Камера идёт за героем, клик по
   земле строит маршрут, клик по сундуку открывает месяц.
   ============================================================ */
window.WorldMap = (function () {
  'use strict';

  /* ---------- утилиты ---------- */
  const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const hex = h => {
    h = String(h || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  };
  const rgb = (c, a) => a == null ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const shade = (c, k) => rgb(hex(c).map(x => clamp(x * k, 0, 255)));
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  let SEED = 7;
  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263 + SEED * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const rnd01 = (x, y) => (hash(x, y) % 10000) / 10000;
  function mulberry(a) {
    return () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let q = Math.imul(a ^ a >>> 15, 1 | a);
      q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q;
      return ((q ^ q >>> 14) >>> 0) / 4294967296;
    };
  }
  function vnoise(x, y, s) {
    const gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
    const sm = q => q * q * (3 - 2 * q);
    const a = rnd01(gx, gy), b = rnd01(gx + 1, gy), c = rnd01(gx, gy + 1), d = rnd01(gx + 1, gy + 1);
    return lerp(lerp(a, b, sm(fx)), lerp(c, d, sm(fx)), sm(fy));
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(q => (q + .5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

  /* ---------- календарь: сезоны по настоящему номеру месяца ---------- */
  const GROUND = {
    1: [236, 241, 250], 2: [230, 237, 249], 3: [168, 200, 118], 4: [146, 204, 104],
    5: [126, 200, 96], 6: [106, 188, 86], 7: [118, 182, 80], 8: [150, 178, 78],
    9: [198, 168, 88], 10: [210, 148, 76], 11: [150, 138, 112], 12: [234, 240, 250]
  };
  const SEASON = { 1: 'w', 2: 'w', 3: 'sp', 4: 'sp', 5: 'sp', 6: 'su', 7: 'su', 8: 'su', 9: 'au', 10: 'au', 11: 'au', 12: 'w' };
  const NIGHT = { 1: .38, 2: .25, 3: 0, 4: 0, 5: 0, 6: .04, 7: .1, 8: .5, 9: .05, 10: .2, 11: .38, 12: .5 };
  const TINT = {
    1: [140, 150, 255], 2: [170, 170, 255], 3: [255, 250, 230], 4: [255, 245, 230],
    5: [255, 240, 210], 6: [255, 230, 180], 7: [255, 170, 110], 8: [90, 90, 200],
    9: [255, 220, 170], 10: [255, 180, 120], 11: [130, 140, 200], 12: [110, 130, 255]
  };
  const RATE = { 1: 26, 2: 14, 3: 4, 4: 32, 5: 12, 6: 4, 7: 4, 8: 8, 9: 9, 10: 18, 11: 40, 12: 34 };
  const FIN = { ground: [146, 204, 124], season: 'sp', night: .12, tint: [255, 238, 205], rate: 13 };
  const SPRING = [126, 200, 96];

  const H = 420, SP = 238, U0 = 92, CV = 212, CELL = 4;
  const OFF = [-34, 40, -28, 36, -40, 28, -36, 42, -24, 34, -38, 30];

  /* ---------- спрайты ---------- */
  const OUT = '#241a2e';
  function sprite(w, h, draw, outline = OUT) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const R = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
    draw(x, R);
    if (outline) {
      const id = x.getImageData(0, 0, w, h), d = id.data, pts = [];
      const op = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 40;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (!op(i, j) && (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1))) pts.push([i, j]);
      }
      x.fillStyle = outline;
      for (const [i, j] of pts) x.fillRect(i, j, 1, 1);
    }
    return c;
  }
  function blobShade(R, cx, cy, circles, pal, opt = {}) {
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (const [x, y, r] of circles) {
      minx = Math.min(minx, x - r); maxx = Math.max(maxx, x + r);
      miny = Math.min(miny, y - r); maxy = Math.max(maxy, y + r);
    }
    const rr = Math.max(maxx - minx, maxy - miny) / 2;
    for (let j = Math.floor(miny); j <= maxy; j++) for (let i = Math.floor(minx); i <= maxx; i++) {
      if (!circles.some(([x, y, r]) => (i - x) ** 2 + (j - y) ** 2 <= r * r)) continue;
      const q = ((cx - i) * .65 + (cy - j) * .85) / rr + (bayer(i, j) - .5) * .45;
      let col = q > .35 ? pal[2] : q > -.3 ? pal[1] : pal[0];
      if (opt.dots && hash(i * 3, j * 7) % opt.dots[1] === 0) col = opt.dots[0];
      R(i, j, 1, 1, col);
    }
  }
  const TP = {
    green: ['#2f6f3e', '#3f9a4a', '#6cc46a'],
    blossom: ['#c8608c', '#f39bbd', '#ffd6e6'],
    autumn: ['#a8461e', '#df7a2e', '#f6b449'],
    gold: ['#b37d18', '#e3b12e', '#f8dd70'],
    dark: ['#1f5236', '#2d7046', '#4f9a5c']
  };
  function treeSprite(kind) {
    return sprite(26, 34, (x, R) => {
      R(11, 21, 4, 10, '#7a4a2a'); R(13, 21, 2, 10, '#5b351d'); R(10, 29, 6, 2, '#6a3e22');
      blobShade(R, 13, 14, [[13, 14, 9], [8, 12, 5.5], [18, 11, 5.5], [13, 7, 5.5], [9, 18, 5], [17, 18, 5]], TP[kind],
        kind === 'blossom' ? { dots: ['#ffffff', 11] } : kind === 'autumn' ? { dots: ['#c0392b', 17] } : {});
    });
  }
  function pineSprite(snow) {
    return sprite(22, 36, (x, R) => {
      R(10, 30, 3, 5, '#6b4028'); R(11, 30, 2, 5, '#4f2e1b');
      [[30, 10], [23, 8], [16, 6], [10, 4]].forEach(([by, hw], k) => {
        for (let r = 0; r < 9; r++) {
          const half = Math.max(0, Math.round(hw * r / 8)), y = by - 8 + r;
          for (let i = -half; i <= half; i++) {
            const q = -i / (half + 1) + (bayer(i + 11, y) - .5) * .5;
            R(11 + i, y, 1, 1, q > .35 ? '#4f9a63' : q > -.35 ? '#2f7a4e' : '#1f5a3a');
          }
        }
        if (snow) {
          for (let r = 0; r < 3; r++) {
            const half = Math.round(hw * r / 8), y = by - 8 + r;
            for (let i = -half; i <= half; i++) if (r < 2 || hash(i, y + k) % 3) R(11 + i, y, 1, 1, '#f4f8ff');
          }
        }
      });
    });
  }
  function birchSprite(snow, autumn) {
    return sprite(20, 38, (x, R) => {
      R(9, 13, 3, 23, '#f2efe8');
      for (let y = 15; y < 35; y += 4) R(9 + (y % 8 ? 0 : 1), y, 2, 1, '#2b2b35');
      R(11, 13, 1, 23, '#cfcac0');
      if (!snow) blobShade(R, 10, 11, [[10, 11, 7], [6, 14, 4.5], [14, 14, 4.5], [10, 6, 4.5]], autumn ? TP.gold : ['#4f8f3a', '#73b04a', '#a8d86a']);
      else {
        for (const [a, b, n] of [[9, 13, -1], [11, 13, 1], [10, 9, 0]]) for (let k = 0; k < 6; k++) R(a + n * k, b - k, 1, 1, '#6b6b70');
        R(4, 7, 4, 1, '#f4f8ff'); R(14, 7, 4, 1, '#f4f8ff'); R(9, 3, 3, 1, '#f4f8ff');
      }
    });
  }
  function bushSprite(pal) { return sprite(14, 12, (x, R) => blobShade(R, 7, 7, [[7, 7, 5], [4, 8, 3.5], [10, 8, 3.5]], pal)); }
  function rockSprite(snow) {
    return sprite(13, 11, (x, R) => {
      blobShade(R, 6, 6, [[6, 7, 4.5], [9, 7, 3.2]], ['#6d7183', '#9097a8', '#c2c7d3']);
      if (snow) { R(3, 2, 6, 1, '#f4f8ff'); R(2, 3, 8, 1, '#f4f8ff'); }
    });
  }
  function stumpSprite() {
    return sprite(12, 10, (x, R) => {
      R(2, 3, 8, 6, '#7a4a2a'); R(2, 2, 8, 2, '#c99a62'); R(4, 2, 4, 1, '#a87a48'); R(7, 3, 3, 6, '#5b351d');
    });
  }
  function lampSprite(lit) {
    return sprite(9, 28, (x, R) => {
      R(4, 8, 1, 18, '#3a3550'); R(3, 25, 3, 2, '#3a3550'); R(2, 2, 5, 6, '#3a3550');
      R(3, 3, 3, 4, lit ? '#ffe9a0' : '#8d88a3'); R(1, 1, 7, 1, '#3a3550'); R(4, 0, 1, 1, '#3a3550');
    });
  }
  function benchSprite() {
    return sprite(18, 12, (x, R) => {
      R(1, 2, 16, 2, '#a8683c'); R(1, 5, 16, 2, '#c07a46');
      R(2, 7, 2, 4, '#5b3a22'); R(14, 7, 2, 4, '#5b3a22'); R(1, 1, 16, 1, '#8a5530');
    });
  }
  function snowmanSprite() {
    return sprite(16, 23, (x, R) => {
      blobShade(R, 8, 16, [[8, 16, 5.5]], ['#c8d6ee', '#e8f0fc', '#ffffff']);
      blobShade(R, 8, 8, [[8, 8, 4]], ['#c8d6ee', '#e8f0fc', '#ffffff']);
      R(6, 7, 1, 1, OUT); R(9, 7, 1, 1, OUT); R(8, 9, 3, 1, '#f08a24');
      R(4, 11, 8, 2, '#d9434f'); R(10, 13, 2, 3, '#d9434f'); R(5, 2, 6, 3, '#2b2b3a'); R(4, 4, 8, 1, '#2b2b3a');
      R(1, 13, 3, 1, '#6b4a36'); R(12, 13, 3, 1, '#6b4a36'); R(8, 15, 1, 1, OUT); R(8, 18, 1, 1, OUT);
    });
  }
  function pumpkinSprite() {
    return sprite(12, 11, (x, R) => {
      blobShade(R, 6, 7, [[4, 7, 3.4], [8, 7, 3.4], [6, 7, 3.6]], ['#b8541a', '#ea8a2c', '#ffb54f']);
      R(5, 2, 2, 2, '#4f7a2c'); R(6, 5, 1, 5, '#c8661f');
    });
  }
  function tentSprite() {
    return sprite(26, 21, (x, R) => {
      for (let r = 0; r < 16; r++) {
        const half = Math.round(r * .82);
        for (let i = -half; i <= half; i++) R(13 + i, 3 + r, 1, 1, i < 0 ? '#e48a3a' : '#c66a24');
      }
      for (let r = 4; r < 16; r++) {
        const half = Math.round((r - 4) * .35);
        for (let i = -half; i <= half; i++) R(13 + i, 3 + r, 1, 1, '#3a2418');
      }
      R(12, 1, 2, 3, '#6b4028');
    });
  }
  function signSprite() {
    return sprite(26, 23, (x, R) => {
      R(12, 11, 2, 11, '#6b4028'); R(1, 1, 24, 12, '#b07a46'); R(1, 1, 24, 2, '#cf9a62'); R(2, 11, 22, 1, '#8a5530');
    });
  }
  function houseSprite(roof, snow, opt = {}) {
    return sprite(40, 44, (x, R) => {
      R(25, 4, 6, 12, '#8a3a2e'); R(25, 4, 6, 2, '#5a2a22');
      if (snow) R(25, 3, 6, 2, '#f4f8ff');
      const wall = opt.wall || '#e9d6ae';
      R(5, 21, 30, 20, wall); R(5, 21, 30, 2, shade(wall, .87)); R(31, 23, 4, 18, shade(wall, .92));
      for (let y = 6; y <= 22; y++) {
        const q = (y - 6) / 15, l = Math.round(20 - q * 18), r = Math.round(20 + q * 18);
        for (let i = l; i <= r; i++) R(i, y, 1, 1, (y % 3 === 0) ? shade(roof, .78) : (i > 20 ? shade(roof, .9) : roof));
      }
      if (snow) {
        for (let y = 6; y <= 12; y++) {
          const q = (y - 6) / 15, l = Math.round(20 - q * 18), r = Math.round(20 + q * 18);
          for (let i = l; i <= r; i++) if (y < 10 || hash(i, y) % 3) R(i, y, 1, 1, '#f4f8ff');
        }
        R(1, 22, 38, 1, '#f4f8ff');
      }
      if (opt.cafe) {
        for (let i = 5; i < 35; i++) R(i, 24, 1, 3, Math.floor(i / 3) % 2 ? '#d9434f' : '#fff4ea');
        R(6, 27, 28, 1, '#a8323c');
      }
      R(17, 29, 7, 11, '#7a4a2a'); R(17, 29, 7, 1, '#5b351d'); R(22, 34, 1, 1, '#ffd25a');
      for (const wx of [8, 27]) {
        R(wx, 28, 6, 6, '#3a3a5a'); R(wx + 1, 29, 4, 4, '#8fb8e0');
        R(wx + 3, 29, 1, 4, '#3a3a5a'); R(wx + 1, 31, 4, 1, '#3a3a5a');
      }
      R(3, 40, 34, 2, '#b0a080');
    });
  }
  function cafeSprite(snow) {
    return sprite(44, 39, (x, R) => {
      R(5, 14, 34, 23, '#e8dcc8'); R(5, 14, 34, 2, '#d4c5ad');
      for (let y = 3; y <= 15; y++) {
        const q = (y - 3) / 12, l = Math.round(22 - q * 19), r = Math.round(22 + q * 19);
        for (let i = l; i <= r; i++) R(i, y, 1, 1, y % 3 ? '#5a4a6a' : '#493b58');
      }
      if (snow) R(2, 15, 40, 1, '#f4f8ff');
      for (let i = 6; i < 39; i++) R(i, 18, 1, 4, Math.floor(i / 3) % 2 ? '#d9434f' : '#fff4ea');
      R(6, 22, 32, 1, '#a8323c');
      R(9, 26, 10, 9, '#3a3a5a'); R(10, 27, 8, 7, '#8fb8e0'); R(13, 27, 1, 7, '#3a3a5a');
      R(26, 28, 7, 9, '#7a4a2a');
      R(7, 36, 30, 2, '#b0a080');
      R(37, 4, 3, 10, '#8a3a2e'); R(37, 3, 3, 2, '#f4f8ff');
    });
  }
  function createChest(open) {
    return sprite(22, 20, (x, R) => {
      const wood = '#a0602c', woodL = '#c47e40', woodD = '#7a4520', gold = '#ffce54', goldD = '#d39a2a';
      R(2, 10, 18, 9, wood); R(2, 10, 18, 2, woodL); R(15, 12, 5, 7, woodD);
      R(4, 10, 2, 9, gold); R(16, 10, 2, 9, goldD);
      if (!open) {
        R(2, 4, 18, 7, woodL); R(3, 3, 16, 1, woodL); R(2, 8, 18, 3, wood);
        R(15, 4, 5, 7, wood); R(4, 3, 2, 8, gold); R(16, 3, 2, 8, goldD);
        R(9, 9, 4, 5, gold); R(10, 11, 2, 2, OUT);
      } else {
        R(2, 1, 18, 5, '#7a4520'); R(3, 0, 16, 1, '#7a4520');
        R(4, 1, 2, 5, goldD); R(16, 1, 2, 5, goldD); R(3, 7, 16, 3, '#3b2010');
        R(4, 8, 4, 2, gold); R(9, 7, 5, 3, '#ffe28a'); R(15, 8, 3, 2, gold);
      }
    });
  }
  function createGift(open) {
    return sprite(36, 34, (x, R) => {
      const box = '#d9434f', boxD = '#a82d3a', boxL = '#ef6a75', rib = '#ffd25a', ribD = '#d79a2a';
      R(3, 14, 30, 19, box); R(3, 27, 30, 6, boxD); R(27, 14, 6, 19, boxD);
      R(16, 14, 4, 19, rib); R(18, 14, 2, 19, ribD);
      if (!open) {
        R(1, 8, 34, 7, boxL); R(1, 13, 34, 2, box);
        R(16, 8, 4, 7, rib); R(8, 2, 8, 7, rib); R(20, 2, 8, 7, rib);
        R(10, 3, 4, 4, ribD); R(22, 3, 4, 4, ribD); R(16, 5, 4, 5, ribD);
      } else R(4, 15, 28, 2, '#5a1820');
    });
  }
  function platformSprite() {
    return sprite(34, 14, (x, R) => {
      for (let j = 0; j < 12; j++) for (let i = 0; i < 32; i++) {
        const e = ((i - 15.5) / 15.5) ** 2 + ((j - 5.5) / 5.5) ** 2;
        if (e > 1) continue;
        R(i + 1, j + 1, 1, 1, j < 5 ? (e < .5 ? '#c7c2d6' : '#aaa5bd') : (j < 8 ? '#8d88a3' : '#6f6a86'));
      }
      R(6, 6, 2, 1, '#78b26a'); R(25, 7, 3, 1, '#78b26a');
    });
  }
  function boatSprite() {
    return sprite(22, 11, (x, R) => {
      R(2, 4, 18, 3, '#a8683c'); R(4, 7, 14, 2, '#8a5530'); R(2, 4, 18, 1, '#c98a52'); R(8, 3, 6, 1, '#f4f1ea');
    });
  }
  function giftPileSprite() {
    return sprite(20, 13, (x, R) => {
      R(1, 5, 7, 7, '#4a78d9'); R(4, 5, 1, 7, '#ffd25a'); R(8, 3, 6, 9, '#d9434f');
      R(10, 3, 1, 9, '#fff'); R(14, 7, 5, 5, '#3f9a4a'); R(16, 7, 1, 5, '#ffd25a');
    });
  }
  function blanketSprite() {
    return sprite(24, 13, (x, R) => {
      for (let j = 0; j < 11; j++) for (let i = 0; i < 22; i++) R(i + 1, j + 1, 1, 1, ((i >> 2) + (j >> 2)) % 2 ? '#e05a5a' : '#fff4ea');
      R(9, 2, 6, 4, '#c98a3a'); R(10, 1, 4, 1, '#8a5530'); R(17, 6, 3, 4, '#fbe36a');
    });
  }
  const SPR = {};
  function buildSprites() {
    SPR.treeG = treeSprite('green'); SPR.treeB = treeSprite('blossom');
    SPR.treeA = treeSprite('autumn'); SPR.treeY = treeSprite('gold'); SPR.treeD = treeSprite('dark');
    SPR.pine = pineSprite(false); SPR.pineS = pineSprite(true);
    SPR.birch = birchSprite(false); SPR.birchS = birchSprite(true); SPR.birchA = birchSprite(false, true);
    SPR.bushG = bushSprite(TP.green); SPR.bushA = bushSprite(['#8a4a1e', '#c4702a', '#e9a24a']);
    SPR.bushS = bushSprite(['#c8d6ee', '#e4ecf8', '#ffffff']);
    SPR.rock = rockSprite(false); SPR.rockS = rockSprite(true); SPR.stump = stumpSprite();
    SPR.houseR = houseSprite('#c8463e', false); SPR.houseRS = houseSprite('#c8463e', true);
    SPR.houseB = houseSprite('#4a6fb0', true); SPR.houseBn = houseSprite('#4a6fb0', false);
    SPR.cafe = cafeSprite(false); SPR.cafeS = cafeSprite(true);
    SPR.lamp = lampSprite(true); SPR.lampOff = lampSprite(false); SPR.bench = benchSprite();
    SPR.snowman = snowmanSprite(); SPR.pumpkin = pumpkinSprite(); SPR.tent = tentSprite();
    SPR.sign = signSprite(); SPR.platform = platformSprite(); SPR.boat = boatSprite();
    SPR.giftPile = giftPileSprite(); SPR.blanket = blanketSprite();
    SPR.chest = createChest(false); SPR.chestOpen = createChest(true);
    SPR.gift = createGift(false); SPR.giftOpen = createGift(true);
  }

  /* ---------- состояние ---------- */
  const S = {
    months: [], cm: [], ground: [], ground2: [], season: [], night: [], tint: [], rate: [],
    selected: 0, viewed: new Set(), complete: new Set(), ready: false, running: false, raf: 0,
    hero: { x: U0, y: CV, facing: 'right', moving: false, dist: 0, idle: 0 },
    mate: { x: U0 - 18, y: CV + 1, facing: 'right', moving: false, dist: 0, idle: 0 },
    trail: [], route: [], routeDots: [], onArrive: null, marker: null,
    cam: { x: 0, y: 0, shake: 0 },
    screen: [], parts: [], birds: [], prints: [], twinklePhase: 0, hug: null, hearts: [],
    time: 0, lastFrame: 0, hintShown: false, warpGlow: 0, glowOn: false, glowStart: 0,
    climate: null, shift: null, seasonLabel: null, openToken: 0, openTimer: 0
  };
  let W = null, options = {}, canvas = null, ctx = null, view = null, v = null, lightC = null, lc = null;
  let VW = 460, VH = 300, SC = 2, DPR = 1;
  let heroesF = [], HERO_NAMES = [];
  let washCv = null, washPat = null, washCol = '';

  function buildTables() {
    const list = S.months;
    const n = list.length;
    S.cm = [list[0] ? list[0].month : 5]
      .concat(list.map(m => clamp(Number(m.month) || 1, 1, 12)))
      .concat([list[0] ? list[0].month : 5]);
    S.ground = S.cm.map((cm, i) => i === n + 1 ? FIN.ground : GROUND[cm]);
    S.season = S.cm.map((cm, i) => i === n + 1 ? FIN.season : SEASON[cm]);
    S.night = S.cm.map((cm, i) => i === n + 1 ? FIN.night : NIGHT[cm]);
    S.tint = S.cm.map((cm, i) => i === n + 1 ? FIN.tint : TINT[cm]);
    S.rate = S.cm.map((cm, i) => i === n + 1 ? FIN.rate : RATE[cm]);
    S.ground2 = S.ground.map((c, i) => S.season[i] === 'w' ? [216, 226, 243] : c.map(q => Math.round(q * .9)));
  }
  const kAt = u => clamp((u - U0) / SP, 0, S.ground.length - 1);
  const seasonAt = u => S.season[clamp(Math.round(kAt(u)), 0, S.season.length - 1)];
  const monthNumAt = u => S.cm[clamp(Math.round(kAt(u)), 0, S.cm.length - 1)];

  /* ---------- сборка мира ---------- */
  function buildWorld() {
    buildTables();
    const N = S.months.length;
    const nodes = [{ kind: 'start', u: U0, v: CV }];
    for (let i = 0; i < N; i++) {
      const off = OFF[i % OFF.length];
      nodes.push({
        kind: 'month', m: i, u: U0 + (i + 1) * SP, v: CV + off,
        side: off < 0 ? -1 : 1
      });
    }
    nodes.push({ kind: 'finale', u: U0 + (N + 1) * SP, v: CV });
    nodes.forEach(n => {
      if (n.kind === 'month') {
        n.cu = n.u; n.cv = n.v + n.side * 32;
        n.pu = n.u + 28; n.pv = n.v + n.side * 30;
      }
      if (n.kind === 'finale') { n.gu = n.u + 10; n.gv = n.v + 6; }
    });
    const worldW = Math.ceil(nodes[nodes.length - 1].u + 180);
    W = {
      nodes, w: worldW, h: H, path: [], lights: [], twinkles: [], water: [], foot: [],
      fires: [], mills: [], boats: [], lakes: [], rivers: [], objects: [], welcome: null, mask: null, grid: null
    };

    // дорога: сплайн через все месяцы
    const pts = nodes.map(n => ({ u: n.u, v: n.v }));
    let prev = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const steps = i === 0 ? 120 : 100;
      for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
        const q = k / steps, q2 = q * q, q3 = q2 * q;
        const f = (a, b, c, d) => .5 * (2 * b + (-a + c) * q + (2 * a - 5 * b + 4 * c - d) * q2 + (-a + 3 * b - 3 * c + d) * q3);
        const pt = { u: f(p0.u, p1.u, p2.u, p3.u), v: f(p0.v, p1.v, p2.v, p3.v) };
        if (prev && Math.hypot(pt.u - prev.u, pt.v - prev.v) < .3) continue;
        W.path.push(pt); prev = pt;
      }
    }
    W.pv = new Float32Array(W.w + 2);
    let pi = 0, lastV = CV;
    for (let u = 0; u < W.pv.length; u++) {
      while (pi < W.path.length - 1 && W.path[pi].u < u) pi++;
      W.pv[u] = W.path[pi] ? W.path[pi].v : lastV;
      lastV = W.pv[u];
    }

    const mask = new Uint8Array(W.w * H); W.mask = mask;
    const idx = (u, vv) => {
      u = Math.round(u); vv = Math.round(vv);
      return (u < 0 || vv < 0 || u >= W.w || vv >= H) ? -1 : vv * W.w + u;
    };

    // реки и озёра — как в большом мире
    const riverKs = [3.45, 6.65, 9.75].filter(k => k < N + .8);
    for (const k of riverKs) {
      const r = { u: U0 + k * SP, frozen: seasonAt(U0 + k * SP) === 'w' };
      W.rivers.push(r);
      for (let vv = 0; vv < H; vv++) {
        const cu = r.u + Math.sin(vv / 31 + r.u) * 9;
        for (let du = -10; du <= 10; du++) {
          const i = idx(cu + du, vv);
          if (i >= 0) mask[i] = Math.abs(du) > 7 ? 3 : 6;
        }
      }
    }
    const lakeKs = [1.55, 5.5, 8.35].filter(k => k < N - .3).concat([N + .42]);
    for (const k of lakeKs) {
      const u = U0 + k * SP;
      const pv = pathV(u);
      let vv = pv > CV ? pv - 92 : pv + 92;
      vv = clamp(vv, 58, H - 58);
      W.lakes.push({ u, v: vv, ru: 38, rv: 23, type: seasonAt(u) === 'w' ? 'ice' : 'water' });
    }
    for (const L of W.lakes) {
      for (let dv = -L.rv - 4; dv <= L.rv + 4; dv++) for (let du = -L.ru - 4; du <= L.ru + 4; du++) {
        const e = (du / L.ru) ** 2 + (dv / L.rv) ** 2 + (vnoise(du + L.u, dv, 7) - .5) * .22;
        const e2 = (du / (L.ru + 4)) ** 2 + (dv / (L.rv + 4)) ** 2;
        const i = idx(L.u + du, L.v + dv);
        if (i < 0) continue;
        if (e <= 1) mask[i] = 4; else if (e2 <= 1 && mask[i] === 0) mask[i] = 3;
      }
    }
    const plaza = (u, vv, r) => {
      for (let dv = -r; dv <= r; dv++) for (let du = -r; du <= r; du++) {
        if (du * du + dv * dv > r * r) continue;
        const i = idx(u + du, vv + dv); if (i >= 0) mask[i] = 5;
      }
    };
    nodes.forEach(n => {
      if (n.kind === 'month') plaza(n.cu, n.cv, 18);
      if (n.kind === 'finale') plaza(n.gu, n.gv, 42);
    });
    plaza(U0 + 6, CV, 30);

    // тропинка поверх воды делает мостики
    for (const p of W.path) {
      for (let dv = -12; dv <= 12; dv++) for (let du = -12; du <= 12; du++) {
        if (du * du + dv * dv > 139) continue;
        const i = idx(p.u + du, p.v + dv); if (i < 0) continue;
        const m = mask[i];
        if (m === 4 || m === 6) mask[i] = 7;
        else if (m !== 5) mask[i] = 1;
      }
      for (let dv = -8; dv <= 8; dv++) for (let du = -8; du <= 8; du++) {
        if (du * du + dv * dv > 66) continue;
        const i = idx(p.u + du, p.v + dv); if (i < 0) continue;
        const m = mask[i];
        if (m === 7 || m === 5) continue;
        mask[i] = 2;
      }
    }

    // пиксельная земля
    const wc = document.createElement('canvas'); wc.width = W.w; wc.height = H;
    const w = wc.getContext('2d');
    const img = w.createImageData(W.w, H), d = img.data;
    const rnd = mulberry(SEED + 99);
    for (let y = 0; y < H; y++) for (let x = 0; x < W.w; x++) {
      const k = kAt(x), a = Math.floor(k), b = Math.min(a + 1, S.ground.length - 1);
      const f = clamp((k - a - .3) / .4, 0, 1), gi = bayer(x, y) < f ? b : a;
      const se = S.season[gi], m = mask[y * W.w + x];
      const n = vnoise(x, y, 19), n2 = vnoise(x + 999, y, 6);
      let c = (n > .58 ? S.ground2[gi] : S.ground[gi]).slice();
      const h = hash(x, y);
      if (m === 0) {
        if (n2 > .82 && bayer(x, y) > .5) c = c.map(q => q * (se === 'w' ? .97 : 1.06));
        if (se === 'w' && h % 97 === 0) c = [255, 255, 255];
      } else if (m === 1) {
        c = se === 'w' ? [150, 166, 198] : se === 'au' ? [146, 104, 62] : [150, 112, 70];
        if (n2 > .68) c = c.map(q => q * .93);
      } else if (m === 2) {
        c = se === 'w' ? [196, 208, 230] : se === 'au' ? [198, 152, 100] : [210, 172, 118];
        if (n2 > .7 && bayer(x, y) > .4) c = c.map(q => q * .93);
        if (h % 53 === 0) c = se === 'w' ? [180, 194, 220] : [174, 138, 97];
        if (h % 29 === 0) c = [252, 245, 230];
      } else if (m === 3) {
        c = se === 'w' ? [214, 224, 240] : [204, 190, 142];
      } else if (m === 4) {
        const lk = W.lakes.find(L => Math.abs(L.u - x) < L.ru + 10);
        if (lk && lk.type === 'ice') {
          c = [190, 220, 244]; if ((x + y * 2) % 23 < 2) c = [228, 242, 252];
        } else c = n > .5 ? [70, 150, 214] : [82, 162, 222];
      } else if (m === 6) {
        const r = W.rivers.find(q => Math.abs(q.u - x) < 20);
        if (r && r.frozen) {
          c = [196, 224, 246]; if ((x * 3 + y) % 31 < 2) c = [232, 244, 254];
        } else c = n > .5 ? [64, 140, 206] : [76, 154, 216];
      } else if (m === 7) {
        c = (y % 3 === 0) ? [164, 108, 64] : (x + y) % 9 ? [184, 124, 72] : [204, 146, 92];
      } else if (m === 5) {
        const chk = ((x >> 3) + (y >> 3)) & 1;
        c = chk ? [196, 192, 206] : [182, 178, 196];
        if ((x & 7) === 0 || (y & 7) === 0) c = [150, 146, 168];
        if (se === 'w' && h % 5 === 0) c = [238, 243, 252];
      }
      const i = (y * W.w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    w.putImageData(img, 0, 0);

    for (let k = 0; k < 1400; k++) {
      const x = Math.floor(rnd() * W.w), y = Math.floor(rnd() * H), m = mask[y * W.w + x];
      if (m === 4 || m === 6) {
        const u = x;
        const r = W.rivers.find(q => Math.abs(q.u - u) < 20), L = W.lakes.find(q => Math.abs(q.u - u) < q.ru + 10);
        const ice = (r && r.frozen && m === 6) || (L && L.type === 'ice' && m === 4);
        if (!ice) W.water.push({ x, y, p: rnd() * 6 });
      }
    }
    // травинки, цветы, листья, снег
    const det = (x, y, col) => { w.fillStyle = col; w.fillRect(x, y, 1, 1); };
    for (let k = 0; k < W.w * H / 95; k++) {
      const x = Math.floor(rnd() * W.w), y = Math.floor(rnd() * H);
      if (mask[y * W.w + x] !== 0) continue;
      const se = seasonAt(x);
      if (se === 'w') {
        if (rnd() < .22) { det(x, y, '#c9d6ec'); det(x + 1, y, '#c9d6ec'); }
      } else if (se === 'au') {
        const cs = ['#d8782f', '#e9b23c', '#b6452b', '#8a5a2a'];
        det(x, y, cs[k % 4]); if (rnd() < .3) det(x + 1, y, cs[(k + 1) % 4]);
      } else {
        const g = rgb(S.ground[clamp(Math.round(kAt(x)), 0, S.ground.length - 1)].map(q => q * .76));
        det(x, y, g); det(x + 1, y - 1, g); det(x + 2, y, g);
        if (rnd() < .2) det(x + 1, y - 2, ['#ffffff', '#ffe15c', '#f06a9b', '#a77ff0', '#ff9a5a'][k % 5]);
      }
    }
    // камешки на тропинке
    for (const p of W.path) {
      if (Math.floor(p.u) % 17 !== 0) continue;
      const i = idx(p.u, p.v); if (i < 0 || mask[i] !== 2) continue;
      det(Math.round(p.u) + (hash(p.u, p.v) % 9) - 4, Math.round(p.v) + (hash(p.v, p.u) % 7) - 3, 'rgba(90,60,40,.45)');
    }

    buildObjects(w, rnd);
    wc._pixel = true;
    W.canvas = wc;
    buildGrid();
    S.ready = true;
  }
  const pathV = u => W && W.pv ? W.pv[clamp(Math.round(u), 0, W.pv.length - 1)] : CV;

  function buildObjects(w, rnd) {
    const N = S.months.length;
    const objs = [], occ = W.foot;
    const addFoot = (u, vv, fw, fh) => { W.foot.push([u - fw / 2, vv - fh, fw, fh + 1]); };
    const free = (u, vv, r) => W.foot.every(([x, y, ww, hh]) => {
      const cx = x + ww / 2, cy = y + hh / 2;
      return Math.hypot(cx - u, cy - vv) > r * .7 + Math.max(ww, hh) * .42;
    }) && !objs.some(o => Math.hypot(o.u - u, o.v - vv) < r + o.r);
    const maskAt = (u, vv) => {
      const x = Math.round(u), y = Math.round(vv);
      return (x < 0 || y < 0 || x >= W.w || y >= H) ? 255 : W.mask[y * W.w + x];
    };
    const place = (u, vv, spr, r = 8, foot = null) => {
      if (maskAt(u, vv) === 4 || maskAt(u, vv) === 6) return null;
      if (!free(u, vv, r)) return null;
      const o = { u, v: vv, r, by: vv, x: Math.round(u - spr.width / 2), y: Math.round(vv - spr.height + 2), spr };
      objs.push(o);
      W.objects.push(o);
      addFoot(u, vv, foot ? foot[0] : Math.max(4, spr.width * .42), foot ? foot[1] : 4);
      return o;
    };
    const landmark = (k, dv, spr, r = 9, foot = null, du = 0) => {
      const n = W.nodes[clamp(k, 1, N)];
      if (!n) return null;
      const u = n.u + du, sd = -n.side;
      const vv = pathV(u) + sd * dv;
      return place(u, vv, spr, r, foot);
    };
    const monthAt = cm => S.months.findIndex(m => Number(m.month) === cm);
    const posOf = cm => { const i = monthAt(cm); return i < 0 ? null : i + 1; };
    const sideOffset = (k, dv, du = 0) => {
      const n = W.nodes[clamp(k, 1, N)], u = n.u + du;
      return { u, v: pathV(u) - n.side * dv };
    };
    // отметки, чтобы сундуки и подходы оставались свободными
    for (const n of W.nodes) {
      if (n.kind === 'month') {
        objs.push({ u: n.cu, v: n.cv, r: 28, by: -1, spr: null, reserve: true });
        objs.push({ u: n.u, v: n.v, r: 20, by: -1, spr: null, reserve: true });
      }
      if (n.kind === 'finale') {
        objs.push({ u: n.gu, v: n.gv, r: 35, by: -1, spr: null, reserve: true });
      }
      if (n.kind === 'start') objs.push({ u: n.u, v: n.v, r: 22, by: -1, spr: null, reserve: true });
    }

    // стартовая деревня
    place(U0 - 54, pathV(U0 - 54) - 62, S.season[0] === 'w' ? SPR.houseRS : SPR.houseR, 23, [30, 12]);
    place(U0 + 38, pathV(U0 + 38) + 72, SPR.houseBn, 23, [30, 12]);
    const sign = place(U0 + 16, pathV(U0 + 16) - 22, SPR.sign, 8, [10, 5]);
    if (sign) W.welcome = sign;
    // фонари у старта
    for (const du of [-30, 32]) {
      const u = U0 + du, vv = pathV(u) + 20;
      const o = place(u, vv, SPR.lamp, 4, [3, 3]);
      if (o) W.lights.push({ x: u, y: vv - 22, r: 26, col: [255, 214, 140], lamp: 1 });
    }

    // ориентиры по месяцам
    if (posOf(5) != null) {
      landmark(posOf(5), 39, SPR.bench, 8, [14, 4], -18);
      landmark(posOf(5), 54, SPR.treeB, 13, [5, 4], 22);
      landmark(posOf(5), 34, SPR.bushG, 6, [7, 3], 44);
    }
    if (posOf(6) != null) {
      const L = W.lakes.find(q => Math.abs(q.u - (U0 + posOf(6) * SP)) < 90);
      if (L) {
        const b = place(L.u + 8, L.v + (L.v < CV ? L.rv - 7 : -L.rv + 7), SPR.boat, 8, [1, 1]);
        if (b) W.boats.push({ x: L.u + 8, y: L.v + (L.v < CV ? L.rv - 7 : -L.rv + 7) });
      }
      landmark(posOf(6), 38, SPR.bench, 8, [14, 4], 34);
    }
    if (posOf(7) != null) {
      landmark(posOf(7), 40, SPR.tent, 12, [22, 8], -16);
      const n = W.nodes[posOf(7)];
      const fu = n.u + 20, fv = n.v - n.side * 37;
      W.fires.push({ x: fu, y: fv });
      W.lights.push({ x: fu, y: fv - 3, r: 48, col: [255, 150, 60], fire: 1 });
      addFoot(fu, fv, 8, 4);
    }
    if (posOf(8) != null) {
      landmark(posOf(8), 38, SPR.sign, 7, [8, 4], 18);
      landmark(posOf(8), 52, SPR.treeY, 13, [5, 4], -28);
    }
    if (posOf(9) != null) {
      const n = W.nodes[posOf(9)];
      const u = n.u - 12, vv = pathV(u) + n.side * 68;
      const o = place(u, vv, seasonAt(u) === 'w' ? SPR.cafeS : SPR.cafe, 24, [34, 13]);
      if (o) {
        W.lights.push({ x: u - 9, y: vv - 12, r: 24, col: [255, 190, 120], win: 1 });
        W.lights.push({ x: u + 11, y: vv - 12, r: 24, col: [255, 190, 120], win: 1 });
      }
    }
    if (posOf(10) != null) {
      for (let k = 0; k < 4; k++) landmark(posOf(10), 36 + (k % 2) * 7, SPR.pumpkin, 3, [6, 2], -24 + k * 12);
      landmark(posOf(10), 48, SPR.treeA, 13, [5, 4], 30);
    }
    if (posOf(11) != null) {
      for (let k = 0; k < 3; k++) {
        const s = sideOffset(posOf(11), 31 + (k % 2) * 4, -32 + k * 28);
        const o = place(s.u, s.v, SPR.lamp, 4, [3, 3]);
        if (o) W.lights.push({ x: s.u, y: s.v - 22, r: 30, col: [255, 214, 140], lamp: 1 });
      }
    }
    if (posOf(12) != null) {
      landmark(posOf(12), 38, SPR.snowman, 7, [10, 4], -18);
      landmark(posOf(12), 54, SPR.pineS, 12, [5, 4], 24);
    }
    if (posOf(1) != null) {
      landmark(posOf(1), 39, SPR.snowman, 7, [10, 4], 20);
      landmark(posOf(1), 56, SPR.pineS, 12, [5, 4], -24);
    }
    if (posOf(2) != null) {
      landmark(posOf(2), 38, SPR.bench, 8, [14, 4], -20);
      landmark(posOf(2), 54, SPR.pineS, 12, [5, 4], 18);
    }
    if (posOf(3) != null) {
      landmark(posOf(3), 40, SPR.birch, 11, [4, 4], -20);
      landmark(posOf(3), 50, SPR.bushG, 6, [7, 3], 24);
    }
    if (posOf(4) != null) {
      landmark(posOf(4), 38, SPR.blanket, 9, [1, 1], -20);
      landmark(posOf(4), 54, SPR.treeB, 13, [5, 4], 20);
      landmark(posOf(4), 35, SPR.bushG, 6, [7, 3], -42);
    }

    // финальный сад: большая яблоня, гирлянды, подарки
    const fin = W.nodes[W.nodes.length - 1];
    const fu = fin.u - 6, fv = fin.v - 54;
    const ft = place(fu, fv, SPR.treeB, 18, [9, 5]);
    if (ft) {
      W.lights.push({ x: fu, y: fv - 28, r: 85, col: [255, 210, 140], tree: 1 });
      for (let k = 0; k < 46; k++) {
        const ty = 8 + Math.floor(rnd() * 24), half = Math.round(3 + ty * .35);
        W.twinkles.push({
          x: Math.round(fu) + Math.round((rnd() * 2 - 1) * half),
          y: Math.round(fv - 34) + ty,
          c: ['#ff5a5a', '#ffe15c', '#7fd0ff', '#ff9ff0', '#9dff8a'][k % 5], p: rnd() * 7
        });
      }
    }
    for (const [du, dv] of [[-38, 34], [50, 30], [-48, -10], [58, -20]]) {
      const o = place(fin.u + du, fin.v + dv, SPR.giftPile, 6, [12, 4]);
      if (o) W.lights.push({ x: fin.u + du, y: fin.v + dv - 10, r: 18, col: [255, 180, 210] });
    }
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * .9 + k * .35;
      const u = fin.u + 18 + Math.cos(a) * 37, vv = fin.v + 11 + Math.sin(a) * 29;
      const o = place(u, vv, SPR.lamp, 4, [3, 3]);
      if (o) W.lights.push({ x: u, y: vv - 22, r: 28, col: [255, 205, 130], lamp: 1 });
    }

    // лес по сезонам
    const mixes = {
      w: [['pineS', .55], ['birchS', .2], ['bushS', .15], ['rockS', .1]],
      sp: [['treeB', .3], ['treeG', .2], ['birch', .2], ['bushG', .2], ['rock', .1]],
      su: [['treeG', .35], ['pine', .2], ['birch', .15], ['bushG', .2], ['rock', .1]],
      au: [['treeA', .35], ['treeY', .25], ['birchA', .15], ['bushA', .2], ['rock', .05]]
    };
    const count = Math.floor(W.w * H / 5200);
    for (let k = 0; k < count; k++) {
      const u = 8 + rnd() * (W.w - 16), vv = 8 + rnd() * (H - 16);
      const dist = Math.abs(vv - pathV(u));
      if (dist < 27) continue;
      const se = seasonAt(u), mix = mixes[se];
      let q = rnd(), name = mix[0][0];
      for (const [nm, p] of mix) { if (q < p) { name = nm; break; } q -= p; }
      const spr = SPR[name]; if (!spr) continue;
      const big = spr.width > 17;
      if (big && dist < 38) continue;
      if (maskAt(u, vv) === 4 || maskAt(u, vv) === 6 || maskAt(u, vv) === 5) continue;
      if (!free(u, vv, big ? 12 : 6)) continue;
      place(u, vv, spr, big ? 12 : 6, big ? [6, 4] : [4, 3]);
    }

    // статический свет у окон
    for (const o of W.objects) {
      if (o.reserve || !o.spr) continue;
      if (o.spr === SPR.houseR || o.spr === SPR.houseBn || o.spr === SPR.houseRS) {
        W.lights.push({ x: o.x + 11, y: o.y + 31, r: 15, col: [255, 200, 110], win: 1 });
        W.lights.push({ x: o.x + 30, y: o.y + 31, r: 15, col: [255, 200, 110], win: 1 });
      }
    }

    objs.sort((a, b) => a.by - b.by);
    for (const o of objs) {
      if (!o.spr) continue;
      w.fillStyle = 'rgba(0,0,0,.17)';
      w.beginPath();
      w.ellipse(o.x + o.spr.width / 2, o.v + 1, o.spr.width * .35, 2.6, 0, 0, 7);
      w.fill();
      w.drawImage(o.spr, o.x, o.y);
    }
    W.objects = objs;
  }

  /* ---------- сетка и поиск пути ---------- */
  function buildGrid() {
    const gw = Math.ceil(W.w / CELL), gh = Math.ceil(H / CELL), g = new Uint8Array(gw * gh);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      let water = 0;
      for (const [ox, oy] of [[1, 1], [3, 3], [2, 2]]) {
        const x = cx * CELL + ox, y = cy * CELL + oy;
        if (x >= W.w || y >= H) { water++; continue; }
        const m = W.mask[y * W.w + x];
        if (m === 4 || m === 6) water++;
      }
      if (water >= 2 || cx < 1 || cy < 1 || cx >= gw - 1 || cy >= gh - 1) g[cy * gw + cx] = 1;
    }
    const block = (x, y, ww, hh) => {
      for (let cy = Math.floor(y / CELL); cy <= Math.floor((y + hh) / CELL); cy++)
        for (let cx = Math.floor(x / CELL); cx <= Math.floor((x + ww) / CELL); cx++)
          if (cx >= 0 && cy >= 0 && cx < gw && cy < gh) g[cy * gw + cx] = 1;
    };
    for (const [x, y, ww, hh] of W.foot) block(x, y, ww, hh);
    for (const n of W.nodes) {
      if (n.kind === 'month') block(n.cu - 11, n.cv - 7, 22, 10);
      if (n.kind === 'finale') block(n.gu - 15, n.gv - 9, 30, 11);
    }
    W.grid = { g, gw, gh };
  }
  const walkable = (x, y) => {
    if (!W || !W.grid) return false;
    const { g, gw, gh } = W.grid;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    return cx >= 0 && cy >= 0 && cx < gw && cy < gh && !g[cy * gw + cx];
  };
  function nearestWalkable(x, y) {
    if (!W || !W.grid) return null;
    const { g, gw, gh } = W.grid;
    const cx0 = Math.floor(x / CELL), cy0 = Math.floor(y / CELL);
    for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const cx = cx0 + dx, cy = cy0 + dy;
      if (cx >= 0 && cy >= 0 && cx < gw && cy < gh && !g[cy * gw + cx]) {
        return { x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2 };
      }
    }
    return null;
  }
  function findPath(a, b) {
    const { g, gw, gh } = W.grid;
    const sx = Math.floor(a.x / CELL), sy = Math.floor(a.y / CELL);
    const tx = Math.floor(b.x / CELL), ty = Math.floor(b.y / CELL);
    const N = gw * gh;
    const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [];
    const push = (i, f) => {
      heap.push([f, i]); let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last; let k = 0;
        for (;;) {
          const l = 2 * k + 1, r = l + 1; let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m;
        }
      }
      return top;
    };
    const hFn = (x, y) => {
      const dx = Math.abs(x - tx), dy = Math.abs(y - ty);
      return Math.max(dx, dy) + .414 * Math.min(dx, dy);
    };
    const s0 = sy * gw + sx, t0 = ty * gw + tx;
    if (s0 === t0) return [];
    gs[s0] = 0; push(s0, hFn(sx, sy));
    let it = 0;
    while (heap.length && it++ < 70000) {
      const [, i] = pop();
      if (closed[i]) continue;
      closed[i] = 1;
      if (i === t0) break;
      const x = i % gw, y = (i / gw) | 0;
      for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx;
        if (g[j] && j !== t0) continue;
        if (dx && dy && (g[y * gw + nx] || g[ny * gw + x])) continue;
        const ng = gs[i] + c;
        if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + hFn(nx, ny)); }
      }
    }
    if (from[t0] < 0 && s0 !== t0) return null;
    const cells = [];
    for (let i = t0; i !== -1 && i !== s0; i = from[i]) cells.push(i);
    cells.reverse();
    const pts = cells.map(i => ({ x: (i % gw) * CELL + CELL / 2, y: ((i / gw) | 0) * CELL + CELL / 2 }));
    if (pts.length) pts[pts.length - 1] = { x: b.x, y: b.y };
    const los = (p, q) => {
      const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2);
      for (let k = 1; k < n; k++) {
        const x = lerp(p.x, q.x, k / n), y = lerp(p.y, q.y, k / n);
        if (!walkable(x, y)) return false;
      }
      return true;
    };
    const out = []; let cur = { x: a.x, y: a.y }, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let j = pts.length - 1; j > k; j--) if (los(cur, pts[j])) { far = j; break; }
      out.push(pts[far]); cur = pts[far]; k = far + 1;
    }
    return out;
  }
  function goTo(target, cb) {
    if (!W || S.warp) return false;
    endHug();
    const dest = walkable(target.x, target.y) ? target : nearestWalkable(target.x, target.y);
    if (!dest) return false;
    const route = findPath(S.hero, dest);
    if (!route) return false;
    S.route = route;
    S.hero.moving = route.length > 0;
    S.onArrive = cb || null;
    S.marker = { x: dest.x, y: dest.y, t: S.time };
    S.routeDots = [];
    let prev = { x: S.hero.x, y: S.hero.y };
    for (const p of route) {
      const n = Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) / 8);
      for (let k = 1; k <= n; k++) S.routeDots.push({ x: lerp(prev.x, p.x, k / n), y: lerp(prev.y, p.y, k / n) });
      prev = p;
    }
    if (!S.hero.moving) {
      const fn = S.onArrive; S.onArrive = null;
      if (fn) fn();
    }
    options.onInteract && options.onInteract();
    return true;
  }
  function approachOf(px, py) {
    const cands = [[-29, 3], [29, 3], [-24, 17], [24, 17], [0, 22], [-20, -16], [20, -16], [0, -24]]
      .map(([dx, dy]) => ({ x: px + dx, y: py + dy }))
      .filter(p => walkable(p.x, p.y));
    cands.sort((a, b) => Math.hypot(a.x - S.hero.x, a.y - S.hero.y) - Math.hypot(b.x - S.hero.x, b.y - S.hero.y));
    return cands[0] || nearestWalkable(px, py + 22);
  }
  function chestCenter(i) {
    const n = W && W.nodes[i + 1];
    return n ? { x: n.cu, y: n.cv } : { x: U0, y: CV };
  }
  function giftCenter() {
    const n = W && W.nodes[W.nodes.length - 1];
    return n ? { x: n.gu, y: n.gv } : { x: U0, y: CV };
  }
  function placeHeroAt(x, y) {
    const q = walkable(x, y) ? { x, y } : nearestWalkable(x, y);
    if (!q) return;
    endHug();
    S.openToken++;
    if (S.openTimer) { clearTimeout(S.openTimer); S.openTimer = 0; }
    S.hero.x = q.x; S.hero.y = q.y;
    S.mate.x = q.x - 17; S.mate.y = q.y + 1;
    S.mate.facing = 'right';
    S.route = []; S.routeDots = []; S.hero.moving = false; S.onArrive = null;
    S.trail = [];
    snapCam();
  }

  /* ---------- отрисовка ---------- */
  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cw = rect.width || window.innerWidth || 390;
    const ch = rect.height || window.innerHeight || 844;
    const mobile = cw < 720;
    const tile = mobile ? 2.05 : 3;
    VW = clamp(Math.round(cw / tile), mobile ? 168 : 320, mobile ? 270 : 560);
    VH = clamp(Math.round(VW * ch / Math.max(1, cw)), 230, 640);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    SC = Math.max(1, cw * DPR / VW);
    canvas.width = Math.max(1, Math.round(VW * SC));
    canvas.height = Math.max(1, Math.round(VH * SC));
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    view = view || document.createElement('canvas');
    view.width = VW; view.height = VH;
    v = view.getContext('2d');
    v.imageSmoothingEnabled = false;
    lightC = lightC || document.createElement('canvas');
    lightC.width = VW; lightC.height = VH;
    lc = lightC.getContext('2d');
    snapCam();
  }
  function camTarget() {
    if (!W) return { x: 0, y: 0 };
    return {
      x: clamp(S.hero.x - VW / 2, 0, Math.max(0, W.w - VW)),
      y: clamp(S.hero.y - VH * .56, 0, Math.max(0, H - VH))
    };
  }
  function snapCam() {
    if (!W) return;
    const t = camTarget();
    S.cam.x = t.x; S.cam.y = t.y;
  }
  function nightAt() {
    if (!W) return 0;
    const u = S.cam.x + VW / 2, k = kAt(u);
    const a = Math.floor(k), b = Math.min(a + 1, S.night.length - 1);
    const own = lerp(S.night[a], S.night[b], ease(clamp(k - a, 0, 1)));
    const cl = climateAt();
    return cl ? lerp(own, cl.night, climateMix()) : own;
  }
  function tintAt() {
    if (!W) return [255, 255, 255];
    const u = S.cam.x + VW / 2, k = kAt(u);
    const a = Math.floor(k), b = Math.min(a + 1, S.tint.length - 1);
    const own = mixc(S.tint[a], S.tint[b], ease(clamp(k - a, 0, 1)));
    const cl = climateAt();
    return cl ? mixc(own, cl.tint, climateMix()) : own;
  }

  /* ---------- смена сезона: каждая цель двигает мир к следующему месяцу ---------- */
  function climateAt() {
    if (!S.climate) return null;
    const fin = !!S.climate.fin;
    return {
      fin,
      ground: fin ? FIN.ground : GROUND[S.climate.cm],
      season: fin ? FIN.season : SEASON[S.climate.cm],
      night: fin ? FIN.night : NIGHT[S.climate.cm],
      tint: fin ? FIN.tint : TINT[S.climate.cm],
      rate: fin ? FIN.rate : RATE[S.climate.cm]
    };
  }
  function shiftPulse() {
    if (!S.shift) return 0;
    const q = clamp((S.time - S.shift.t0) / S.shift.dur, 0, 1);
    if (q >= 1) { S.shift = null; return 0; }
    return Math.sin(Math.PI * q);
  }
  function climateMix() {
    const base = S.climate ? .34 : 0;
    return Math.min(1, base + shiftPulse() * .55);
  }
  function beginSeasonShift(i) {
    const next = S.months[i + 1];
    S.climate = next
      ? { cm: clamp(Number(next.month) || 1, 1, 12), fin: false }
      : { cm: 0, fin: true };
    S.shift = { t0: S.time, dur: 3.1 };
    S.seasonLabel = { t0: S.time, text: next ? `→ ${next.full || next.short || ''}` : '→ ВЕСНА' };
    const cl = climateAt();
    const cm = cl.fin ? 5 : S.climate.cm;
    const se = cl.season;
    const type = cm === 3 || cm === 10 ? 'rain'
      : cm === 7 ? 'fly'
      : se === 'w' ? 'snow'
      : cm === 5 || cm === 4 ? 'petal'
      : se === 'au' ? 'leaf' : 'bfly';
    const n = type === 'rain' ? 30 : 44;
    for (let k = 0; k < n && S.screen.length < 150; k++) {
      const p = { type, x: Math.random() * VW, y: Math.random() * VH, t: Math.random() * 9, life: 99 };
      if (type === 'snow') { p.vy = 12 + Math.random() * 14; p.vx = -3; p.sz = Math.random() < .25 ? 2 : 1; }
      else if (type === 'rain') { p.vy = 160 + Math.random() * 60; p.vx = -30; p.life = 4; }
      else if (type === 'petal') { p.vy = 10 + Math.random() * 8; p.vx = 10 + Math.random() * 8; p.life = 8; }
      else if (type === 'leaf') { p.vy = 12 + Math.random() * 8; p.vx = 8 + Math.random() * 10; p.life = 8; p.c = ['#d8782f', '#e9b23c', '#b6452b'][Math.random() * 3 | 0]; }
      else if (type === 'fly') { p.vy = -2; p.vx = 0; p.life = 3 + Math.random() * 3; }
      else if (type === 'bfly') { p.vy = -4; p.vx = 8 * (Math.random() < .5 ? -1 : 1); p.life = 5; p.c = ['#ffe15c', '#ff9ff0', '#ffffff', '#9fd8ff'][Math.random() * 4 | 0]; }
      S.screen.push(p);
    }
    if (S.screen.length > 160) S.screen.splice(0, S.screen.length - 160);
  }
  function isOpen(i) {
    const m = S.months[i];
    return !!(m && (m.complete || S.complete.has(i)));
  }
  function nextIdx() {
    for (let i = 0; i < S.months.length; i++) if (!isOpen(i)) return i;
    return -1;
  }
  function allOpen() { return nextIdx() < 0; }
  function screenOf(x, y) { return { x: Math.round(x - S.cam.x), y: Math.round(y - S.cam.y) }; }
  function inView(x, y, m = 40) {
    return x > S.cam.x - m && x < S.cam.x + VW + m && y > S.cam.y - m && y < S.cam.y + VH + m;
  }

  const R = (x, y, w, h, c) => { v.fillStyle = c; v.fillRect(Math.round(x), Math.round(y), w, h); };
  function burst(x, y, n = 26, cols = ['#ffd25a', '#fff5c0', '#ff9ff0', '#7fd0ff']) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 7, sp = 20 + Math.random() * 50;
      S.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 70,
        life: .6 + Math.random() * .7, c: cols[k % cols.length], sz: Math.random() < .3 ? 2 : 1
      });
    }
  }
  function mote(x, y) {
    if (S.parts.length > 220) return;
    S.parts.push({
      x, y, vx: (Math.random() - .5) * 3, vy: -7 - Math.random() * 7, g: -1.5,
      life: 1.4 + Math.random() * 1.2, c: ['#e2d6ff', '#ffe9a0', '#9fe0ff', '#ffffff', '#c9a8ff'][Math.random() * 5 | 0],
      mote: 1, ph: Math.random() * 7
    });
  }

  function drawChestAura(x, y, strong, i) {
    const ph = S.time * 2.1 + i * 1.7, pulse = .5 + .5 * Math.sin(ph), cy0 = y - 9, k = strong ? 1.25 : 1;
    v.save();
    const r = (25 + pulse * 5) * k;
    const g = v.createRadialGradient(x, cy0, 0, x, cy0, r);
    g.addColorStop(0, `rgba(150,90,255,${.42 + pulse * .14})`);
    g.addColorStop(.45, `rgba(120,80,240,${.2 + pulse * .08})`);
    g.addColorStop(1, 'rgba(90,60,200,0)');
    v.fillStyle = g; v.fillRect(x - r, cy0 - r, r * 2, r * 2);
    v.globalCompositeOperation = 'lighter';
    const r2 = (11 + pulse * 3) * k;
    const g2 = v.createRadialGradient(x, cy0 + 1, 0, x, cy0 + 1, r2);
    g2.addColorStop(0, `rgba(255,220,130,${.5 + pulse * .25})`);
    g2.addColorStop(1, 'rgba(255,180,90,0)');
    v.fillStyle = g2; v.fillRect(x - r2, cy0 + 1 - r2, r2 * 2, r2 * 2);
    const a0 = S.time * .45 + i;
    for (let j = 0; j < 6; j++) {
      const a = a0 + j * Math.PI / 3, len = (24 + 7 * Math.sin(ph * .7 + j * 2)) * k, w = .16;
      const gr = v.createLinearGradient(x, cy0, x + Math.cos(a) * len, cy0 + Math.sin(a) * len);
      gr.addColorStop(0, `rgba(255,230,160,${.16 + pulse * .1})`); gr.addColorStop(1, 'rgba(160,110,255,0)');
      v.fillStyle = gr; v.beginPath(); v.moveTo(x, cy0);
      v.lineTo(x + Math.cos(a - w) * len, cy0 + Math.sin(a - w) * len);
      v.lineTo(x + Math.cos(a + w) * len, cy0 + Math.sin(a + w) * len);
      v.closePath(); v.fill();
    }
    v.lineWidth = 1;
    for (let j = 0; j < 2; j++) {
      const q = (S.time * .55 + j * .5 + i * .13) % 1;
      v.strokeStyle = `rgba(150,100,255,${(1 - q) * .7})`;
      v.beginPath(); v.ellipse(x + .5, y - 1.5, 8 + q * 16 * k, 2.5 + q * 5 * k, 0, 0, 7); v.stroke();
    }
    v.restore();
  }
  function chestSparkle(x, y, m) {
    const pulse = .5 + .5 * Math.sin(S.time * 3.3 + m * 1.7);
    v.save();
    v.globalAlpha = .55 + pulse * .45; R(x + 3, y + 10, 16, 1, '#fff2b8');
    v.globalAlpha = .35 + pulse * .4; R(x + 6, y + 11, 10, 1, '#ffd25a');
    v.globalAlpha = .7 + pulse * .3; R(x + 10, y + 11, 2, 2, '#fffbe6');
    v.globalAlpha = 1;
    if (pulse > .8) {
      const gx = x + 2 + ((S.time * 9 + m * 5) | 0) % 18;
      R(gx, y + 9, 1, 1, '#ffffff'); R(gx, y + 11, 1, 1, '#ffffff');
    }
    v.restore();
  }
  // Подписи не рисуем в пиксельный буфер: копим их и выводим в разрешении экрана,
  // иначе при растягивании буфера текст получается мыльным.
  let labelQueue = [];
  function label(text, x, y, color = '#ffffff', size = 6, align = 'center') {
    labelQueue.push({ text, x: Math.round(x), y: Math.round(y), color, size, align, alpha: v.globalAlpha });
  }
  function flushLabels(dx, dy) {
    if (!labelQueue.length || !ctx) return;
    ctx.save();
    ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
    for (const L of labelQueue) {
      const fs = Math.max(4, Math.round(L.size * SC));
      ctx.font = `${fs}px "Press Start 2P", monospace`;
      ctx.textAlign = L.align;
      ctx.globalAlpha = clamp(L.alpha, 0, 1);
      const X = L.x * SC + dx, Y = L.y * SC + dy;
      ctx.lineWidth = Math.max(2, Math.round(fs / 2.4));
      ctx.strokeStyle = 'rgba(24,16,38,.9)';
      ctx.strokeText(L.text, X, Y);
      ctx.fillStyle = L.color;
      ctx.fillText(L.text, X, Y);
    }
    ctx.restore();
    labelQueue.length = 0;
  }

  function drawChestsAndHeroes(cx, cy) {
    const objs = [];
    const fs = clamp(Math.round(VW / 76), 4, 7);
    const next = nextIdx();
    for (let i = 0; i < S.months.length; i++) {
      const n = W.nodes[i + 1];
      if (!inView(n.cu, n.cv, 80)) continue;
      const open = isOpen(i), sel = S.selected === i, isNext = i === next;
      const c = { x: n.cu, y: n.cv };
      if (!open) {
        const chance = isNext || sel ? .16 : .08;
        if (Math.random() < chance) mote(c.x + (Math.random() * 20 - 10), c.y - 8 - Math.random() * 6);
      }
      const drawing = () => {
        if (!open) drawChestAura(cx(c.x), cy(c.y), isNext || sel, i);
        const sp = screenOf(c.x, c.y);
        v.drawImage(SPR.platform, Math.round(sp.x) - 17, Math.round(sp.y) - 9);
        let bob = isNext ? -Math.round(Math.abs(Math.sin(S.time * 4)) * 2) : 0;
        let sh = 0;
        if (S.openFx && S.openFx[i] != null && S.time - S.openFx[i] < .6) sh = Math.round(Math.sin(S.time * 55) * 1.5);
        v.drawImage(open ? SPR.chestOpen : SPR.chest, Math.round(sp.x) - 11 + sh, Math.round(sp.y) - 21 + bob);
        if (!open) chestSparkle(Math.round(sp.x) - 11 + sh, Math.round(sp.y) - 21 + bob, i);
        if (isNext) {
          const ay = Math.round(sp.y) - 35 - Math.round(Math.abs(Math.sin(S.time * 4)) * 3);
          R(sp.x - 3, ay, 7, 2, '#ffd25a'); R(sp.x - 2, ay + 2, 5, 1, '#ffd25a');
          R(sp.x - 1, ay + 3, 3, 1, '#ffd25a'); R(sp.x, ay + 4, 1, 1, '#ffd25a');
        }
        if (sel) {
          const yy = Math.round(sp.y) + 9;
          R(sp.x - 6, yy, 12, 1, '#ffd25a'); R(sp.x - 4, yy + 1, 8, 1, 'rgba(255,210,90,.5)');
        }
        if (open && Math.sin(S.time * 3 + i) > .7) R(sp.x - 4 + ((S.time * 4 | 0) % 8), Math.round(sp.y) - 14, 1, 1, '#fff5c0');
        label(S.months[i].short || '', sp.x, Math.round(sp.y) + 19, sel ? '#ffe27a' : open ? '#ffd25a' : '#f4eee5', fs);
      };
      objs.push({ y: c.y, d: drawing });
    }
    // финальный подарок
    const fn = W.nodes[W.nodes.length - 1];
    if (inView(fn.gu, fn.gv, 100)) {
      const st = allOpen(), bob = st ? -Math.round(Math.abs(Math.sin(S.time * 3)) * 2) : 0;
      objs.push({ y: fn.gv + 2, d: () => {
        const p = screenOf(fn.gu, fn.gv);
        if (st) {
          const gl = v.createRadialGradient(p.x, p.y - 12, 0, p.x, p.y - 12, 28);
          gl.addColorStop(0, 'rgba(255,220,140,.42)'); gl.addColorStop(1, 'rgba(255,180,90,0)');
          v.fillStyle = gl; v.fillRect(p.x - 28, p.y - 40, 56, 56);
        }
        v.drawImage(st ? SPR.giftOpen : SPR.gift, p.x - 18, p.y - 30 + bob);
        if (Math.random() < (st ? .22 : .08)) mote(p.x + (Math.random() * 20 - 10), p.y - 12 - Math.random() * 8);
        label('ФИНАЛ', p.x, p.y + 18, st ? '#ffe27a' : '#e1d6c6', fs);
      } });
    }
    // герои
    const chars = [
      { p: S.hero, f: heroesF[0], name: HERO_NAMES[0], k: 0 },
      { p: S.mate, f: heroesF[1], name: HERO_NAMES[1], k: 1 }
    ].filter(c => c.f);
    for (const c of chars) {
      objs.push({ y: c.p.y + c.k * .1, d: () => {
        const p = screenOf(c.p.x, c.p.y);
        v.fillStyle = 'rgba(0,0,0,.23)';
        v.beginPath(); v.ellipse(p.x, p.y + 1, 6, 2, 0, 0, 7); v.fill();
        const fw = c.f.w || 22, fh = c.f.h || 34;
        const frame = c.p.moving ? Math.floor(c.p.dist / 5) % 4 : 0;
        let img = c.f[c.p.facing] && c.f[c.p.facing][frame] || c.f.down[0];
        if (S.warp && S.warp.i === c.k) {
          const q = clamp((S.time - S.warp.t0) / .4, 0, 1), sy = Math.max(.08, 1 - Math.sin(q * Math.PI) * .92);
          v.drawImage(img, p.x - fw / 2, p.y + 2 - fh * sy, fw, fh * sy);
        } else {
          v.drawImage(img, p.x - fw / 2, p.y + 2 - fh);
        }
        if (c.name) {
          // когда герои стоят вплотную, разводим подписи наружу, чтобы они не наезжали
          const other = c.k === 0 ? S.mate : S.hero;
          const near = Math.abs(other.x - c.p.x) < 30 && Math.abs(other.y - c.p.y) < 14;
          const out = near ? (c.p.x >= other.x ? 1 : -1) : 0;
          label(c.name, p.x + out * 10, p.y - 37, c.k ? '#ffe9a0' : '#ffffff', clamp(Math.round(VW / 90), 4, 6), out > 0 ? 'left' : out < 0 ? 'right' : 'center');
        }
      } });
    }
    objs.sort((a, b) => a.y - b.y).forEach(o => o.d());
    // объятие: руки за спинами друг друга
    if (S.hug && S.hug.phase === 'hug') {
      const a = screenOf(S.hero.x, S.hero.y), b = screenOf(S.mate.x, S.mate.y);
      const y = Math.round((a.y + b.y) / 2) - 24;
      const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
      R(x0 + 3, y, Math.max(2, x1 - x0 - 6), 1, '#f4f1ea');
      R(x0 + 3, y + 1, Math.max(2, x1 - x0 - 6), 1, '#cfc8bd');
      R(x0 + 2, y, 1, 2, '#e8b79b'); R(x1 - 2, y, 1, 2, '#e8b79b');
    }
    // сердечки
    for (const q of S.hearts) {
      const p = screenOf(q.x, q.y);
      heartAt(p.x, p.y, q.c, clamp(q.life / .7, 0, 1));
    }
  }
  const HEART = ['01010', '11111', '11111', '01110', '00100'];
  function heartAt(x, y, col, a) {
    v.globalAlpha = a;
    v.fillStyle = col;
    for (let j = 0; j < 5; j++) {
      const row = HEART[j];
      for (let i = 0; i < 5; i++) if (row[i] === '1') v.fillRect(x + i - 2, y + j - 2, 1, 1);
    }
    v.fillStyle = '#fff0f6';
    v.fillRect(x - 1, y - 1, 1, 1);
    v.globalAlpha = 1;
  }

  // светящаяся дорога после финала: огоньки бегут от старта к финалу
  function drawPathGlow(cx, cy) {
    if (!S.glowOn || !W || !W.path.length) return;
    const last = W.path[W.path.length - 1].u + 24;
    const q = clamp((S.time - S.glowStart) / 3.2, 0, 1);
    const head = q >= 1 ? last : lerp(W.path[0].u - 20, last, ease(q));
    v.save();
    v.globalCompositeOperation = 'lighter';
    for (let i = 0; i < W.path.length; i += 4) {
      const p = W.path[i];
      if (p.u > head) break;
      const x = p.u - cx, y = p.v - cy;
      if (x < -26 || y < -26 || x > VW + 26 || y > VH + 26) continue;
      const tw = .5 + .5 * Math.sin(S.time * 2.4 - p.u * .16);
      const near = p.u > head - 46;
      const r = (near ? 15 : 11) + tw * 2;
      const a = near ? .6 + tw * .25 : .22 + tw * .16;
      const g = v.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,240,190,${a})`);
      g.addColorStop(.5, `rgba(255,202,104,${a * .5})`);
      g.addColorStop(1, 'rgba(255,170,60,0)');
      v.fillStyle = g;
      v.fillRect(x - r, y - r, r * 2, r * 2);
    }
    v.restore();
  }

  function lighting(cx, cy) {
    const night = nightAt(), tint = tintAt();
    v.globalCompositeOperation = 'soft-light';
    v.fillStyle = rgb(tint, .5); v.fillRect(0, 0, VW, VH);
    v.globalCompositeOperation = 'source-over';
    if (night <= .02) return;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, VW, VH);
    lc.fillStyle = `rgba(14,16,46,${clamp(night, 0, .82)})`; lc.fillRect(0, 0, VW, VH);
    lc.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const L of W.lights) {
      const x = L.x - cx, y = L.y - cy;
      if (x < -90 || y < -90 || x > VW + 90 || y > VH + 90) continue;
      let r = L.r;
      if (L.fire) r *= .9 + Math.sin(S.time * 13) * .06 + Math.sin(S.time * 7) * .05;
      if (L.lamp) r *= .97 + Math.sin(S.time * 3 + L.x) * .03;
      lights.push([x, y, r, L.col, L.win ? .7 : 1]);
    }
    for (let i = 0; i < S.months.length; i++) {
      const n = W.nodes[i + 1], c = screenOf(n.cu, n.cv);
      if (!inView(n.cu, n.cv, 60)) continue;
      if (!isOpen(i)) lights.push([c.x, c.y - 8, (i === nextIdx() ? 34 : 26) + Math.sin(S.time * 4) * 4, [255, 210, 90], 1]);
      else lights.push([c.x, c.y - 8, 20, [255, 220, 140], .8]);
    }
    const gp = screenOf(fnX(), fnY());
    if (inView(fnX(), fnY(), 60)) lights.push([gp.x, gp.y - 10, 44 + Math.sin(S.time * 3) * 4, [255, 190, 200], 1]);
    const hp = screenOf(S.hero.x, S.hero.y);
    lights.push([hp.x, hp.y - 12, 44, [200, 210, 255], .5]);
    for (const [x, y, r, , a] of lights) {
      const g = lc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.fillRect(x - r, y - r, r * 2, r * 2);
    }
    v.drawImage(lightC, 0, 0);
    v.globalCompositeOperation = 'lighter';
    for (const [x, y, r, col, a] of lights) {
      const g = v.createRadialGradient(x, y, 0, x, y, r * .8);
      g.addColorStop(0, rgb(col, .2 * night * a)); g.addColorStop(1, rgb(col, 0));
      v.fillStyle = g; v.fillRect(x - r, y - r, r * 2, r * 2);
    }
    v.globalCompositeOperation = 'source-over';
  }
  const fnX = () => W.nodes[W.nodes.length - 1].gu;
  const fnY = () => W.nodes[W.nodes.length - 1].gv;

  /* ---------- погода и частицы ---------- */
  function weather(dt) {
    const cl = climateAt();
    const cm = cl ? (cl.fin ? 5 : S.climate.cm) : monthNumAt(S.cam.x + VW / 2);
    const se = cl ? cl.season : seasonAt(S.cam.x + VW / 2);
    const rate = cl ? cl.rate : (RATE[cm] || 0);
    const type = cm === 3 || cm === 10 ? 'rain'
      : cm === 7 ? 'fly'
      : se === 'w' ? 'snow'
      : cm === 5 || cm === 4 ? 'petal'
      : se === 'au' ? 'leaf' : 'bfly';
    S._acc = (S._acc || 0) + rate * dt;
    while (S._acc > 1 && S.screen.length < 120) {
      S._acc--;
      const p = { type, x: Math.random() * VW, y: -4, t: Math.random() * 9, life: 99 };
      if (type === 'snow') { p.vy = 12 + Math.random() * 14; p.vx = -3; p.sz = Math.random() < .25 ? 2 : 1; }
      if (type === 'rain') { p.vy = 160 + Math.random() * 60; p.vx = -30; p.x += 30; }
      if (type === 'petal') { p.vy = 10 + Math.random() * 8; p.vx = 10 + Math.random() * 8; p.x -= 40; }
      if (type === 'leaf') { p.vy = 12 + Math.random() * 8; p.vx = 8 + Math.random() * 10; p.x -= 40; p.c = ['#d8782f', '#e9b23c', '#b6452b'][Math.random() * 3 | 0]; }
      if (type === 'fly') { p.y = Math.random() * VH; p.vy = -2; p.vx = 0; p.life = 3 + Math.random() * 3; }
      if (type === 'bfly') { p.y = Math.random() * VH; p.vy = -4; p.vx = 8 * (Math.random() < .5 ? -1 : 1); p.life = 5; p.c = ['#ffe15c', '#ff9ff0', '#ffffff', '#9fd8ff'][Math.random() * 4 | 0]; }
      S.screen.push(p);
    }
    S._acc = Math.min(S._acc, 3);
    for (const p of S.screen) {
      p.t += dt; p.life -= dt;
      const sw = p.type === 'snow' ? Math.sin(p.t * 2) * 6
        : (p.type === 'fly' || p.type === 'bfly') ? Math.sin(p.t * 3) * 10
        : p.type === 'leaf' ? Math.sin(p.t * 4) * 8 : 0;
      p.x += (p.vx + sw) * dt; p.y += p.vy * dt;
    }
    S.screen = S.screen.filter(p => p.y < VH + 6 && p.x > -50 && p.x < VW + 50 && p.life > 0);
    if (['sp', 'su', 'au'].includes(se) && Math.random() < dt * .05 && S.birds.length < 2) {
      const dir = Math.random() < .5 ? 1 : -1;
      S.birds.push({ x: dir > 0 ? -20 : VW + 20, y: 10 + Math.random() * VH * .35, vx: dir * (40 + Math.random() * 20), n: 3 + (Math.random() * 3 | 0), t: 0 });
    }
    for (const b of S.birds) { b.x += b.vx * dt; b.t += dt; }
    S.birds = S.birds.filter(b => b.x > -60 && b.x < VW + 60);
  }

  /* ---------- объятия после долгого простоя ---------- */
  const HUG_GAP = 5; // половинное расстояние между центрами
  function beginHug() {
    const hero = S.hero, mate = S.mate;
    const sign = mate.x >= hero.x ? 1 : -1;
    const midX = (hero.x + mate.x) / 2;
    S.hug = {
      phase: 'walk', t: 0, sign, acc: 0,
      hx: midX - sign * HUG_GAP, hy: hero.y,
      mx: midX + sign * HUG_GAP, my: hero.y
    };
  }
  function updateHug(dt) {
    const hg = S.hug, hero = S.hero, mate = S.mate;
    hero.moving = false; mate.moving = false;
    hero.facing = hg.sign > 0 ? 'right' : 'left';
    mate.facing = hg.sign > 0 ? 'left' : 'right';
    if (hg.phase === 'walk') {
      const spd = 28;
      const dx = hg.hx - hero.x, dy = hg.hy - hero.y, d = Math.hypot(dx, dy);
      if (d > .4) {
        const st = Math.min(d, spd * dt);
        hero.x += dx / d * st; hero.y += dy / d * st; hero.dist += st; hero.moving = true;
      }
      const mdx = hg.mx - mate.x, mdy = hg.my - mate.y, md = Math.hypot(mdx, mdy);
      if (md > .4) {
        const st = Math.min(md, spd * dt);
        mate.x += mdx / md * st; mate.y += mdy / md * st; mate.dist += st; mate.moving = true;
      }
      if (d < .6 && md < .6) { hg.phase = 'hug'; hg.t = 0; }
      return;
    }
    hg.t += dt;
    // лёгкое покачивание в объятиях
    const bob = Math.sin(hg.t * 2.2) * .35;
    hero.y = hg.hy + bob; mate.y = hg.my + bob;
    hg.acc += dt;
    const rate = .34;
    while (hg.acc >= rate) {
      hg.acc -= rate;
      const m = (hero.x + mate.x) / 2;
      S.hearts.push({
        x: m + (Math.random() * 40 - 20),
        y: hero.y - 6 - Math.random() * 28,
        vy: -(9 + Math.random() * 7),
        life: 1.5 + Math.random() * 1.1,
        t: 0, ph: Math.random() * 7,
        c: Math.random() < .5 ? '#ff86b8' : '#ff6fa8'
      });
    }
  }
  function endHug() {
    if (!S.hug) return;
    S.hug = null;
    S.hero.idle = 0;
  }

  /* ---------- цикл ---------- */
  function update(dt) {
    S.time += dt;
    // финал достигнут — зажигаем весь путь
    if (allOpen()) { if (!S.glowOn) { S.glowOn = true; S.glowStart = S.time; } }
    else S.glowOn = false;
    if (S.warpGlow > 0) S.warpGlow = Math.max(0, S.warpGlow - dt * 2.6);
    if (S.warp && S.time - S.warp.t0 > .55) S.warp = null;

    const hero = S.hero;
    if (S.route.length) {
      hero.moving = true;
      let remaining = 70 * dt;
      while (remaining > 0 && S.route.length) {
        const p = S.route[0];
        const dx = p.x - hero.x, dy = p.y - hero.y, d = Math.hypot(dx, dy);
        if (d < .5) { S.route.shift(); continue; }
        const step = Math.min(remaining, d);
        hero.x += dx / d * step; hero.y += dy / d * step;
        hero.dist += step;
        hero.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        remaining -= step;
        hero.moving = true;
        if (step >= d) S.route.shift();
      }
      S.idle = 0;
      if (!S.route.length) {
        hero.moving = false;
        S.routeDots = [];
        const fn = S.onArrive; S.onArrive = null;
        if (fn) fn();
      }
    } else {
      hero.moving = false;
      hero.idle += dt;
      // долго стоим без движения — герои подходят друг к другу и обнимаются
      if (!S.hug && !S.warp && hero.idle >= 5) beginHug();
    }
    // спутница идёт по следу
    if (S.trail.length === 0 || Math.hypot(S.trail[S.trail.length - 1].x - hero.x, S.trail[S.trail.length - 1].y - hero.y) > 1.5) {
      S.trail.push({ x: hero.x, y: hero.y });
      if (S.trail.length > 110) S.trail.shift();
    }
    if (S.hug) updateHug(dt);
    else {
      let mt;
      if (hero.moving && S.trail.length > 12) mt = S.trail[S.trail.length - 13];
      else {
        // стоя рядом, девушка всегда занимает фиксированную сторону героя:
        // иначе при взгляде вверх/вниз цель зависела от её текущего места и она
        // бесконечно перебегала сквозь героя с боку на бок
        const side = hero.facing === 'left' ? 16 : -16;
        mt = { x: hero.x + side, y: hero.y + 1 };
      }
      const mdx = mt.x - S.mate.x, mdy = mt.y - S.mate.y, md = Math.hypot(mdx, mdy);
      if (md > 100) { S.mate.x = mt.x; S.mate.y = mt.y; }
      else if (md > .6) {
        const st = Math.min(md, 78 * dt);
        S.mate.x += mdx / md * st; S.mate.y += mdy / md * st;
        S.mate.dist += st; S.mate.moving = true;
        S.mate.facing = Math.abs(mdx) > Math.abs(mdy) ? (mdx > 0 ? 'right' : 'left') : (mdy > 0 ? 'down' : 'up');
      } else { S.mate.moving = false; S.mate.facing = hero.facing; }
    }
    // маршрутные точки
    if (S.routeDots.length) {
      while (S.routeDots.length && Math.hypot(S.routeDots[0].x - hero.x, S.routeDots[0].y - hero.y) < 5) S.routeDots.shift();
    }
    // частицы
    for (const p of S.parts) {
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    S.parts = S.parts.filter(p => p.life > 0);
    // сердечки над обнимающимися
    for (const q of S.hearts) {
      q.t += dt; q.life -= dt;
      q.y += q.vy * dt; q.x += Math.sin(q.t * 3.1 + q.ph) * 5 * dt;
    }
    S.hearts = S.hearts.filter(q => q.life > 0);
    weather(dt);
    // камера
    const t = camTarget();
    S.cam.x = lerp(S.cam.x, t.x, 1 - Math.pow(.0008, dt));
    S.cam.y = lerp(S.cam.y, t.y, 1 - Math.pow(.0008, dt));
    if (Math.abs(S.cam.x - t.x) < .1) S.cam.x = t.x;
    if (Math.abs(S.cam.y - t.y) < .1) S.cam.y = t.y;
    if (S.cam.shake > 0) S.cam.shake = Math.max(0, S.cam.shake - dt * 4);
  }

  function seasonWash() {
    const cl = climateAt();
    if (!cl) return;
    const pulse = shiftPulse();
    const key = cl.ground.join(',');
    if (!washCv) { washCv = document.createElement('canvas'); washCv.width = 4; washCv.height = 4; }
    if (washCol !== key) {
      washCol = key;
      const c = washCv.getContext('2d');
      c.clearRect(0, 0, 4, 4);
      c.fillStyle = rgb(cl.ground);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) & 1) c.fillRect(x, y, 1, 1);
      washPat = v.createPattern(washCv, 'repeat');
    }
    if (!washPat) return;
    v.save();
    v.globalAlpha = .05 + pulse * .2;
    v.fillStyle = washPat;
    v.fillRect(0, 0, VW, VH);
    v.restore();
  }

  function draw() {
    if (!W || !v) return;
    labelQueue.length = 0;
    const cx = Math.round(S.cam.x), cy = Math.round(S.cam.y);
    v.fillStyle = '#0b0a16';
    v.fillRect(0, 0, VW, VH);
    v.drawImage(W.canvas, cx, cy, VW, VH, 0, 0, VW, VH);

    // вода
    for (const q of W.water) {
      if (!inView(q.x, q.y, 2)) continue;
      if (Math.sin(S.time * 2.5 + q.p) > .7) R(q.x - cx, q.y - cy, 2, 1, 'rgba(255,255,255,.55)');
    }
    // маршрут
    if (S.routeDots.length) {
      const nD = S.routeDots.length;
      S.routeDots.forEach((q, i) => {
        if (!inView(q.x, q.y, 4)) return;
        const x = Math.round(q.x - cx), y = Math.round(q.y - cy);
        const pulse = Math.sin(S.time * 7 - i * .55) * .5 + .5;
        const fade = i > nD - 3 ? .55 : 1;
        R(x - 2, y - 1, 5, 3, `rgba(40,22,8,${.5 * fade})`);
        R(x - 1, y - 2, 3, 5, `rgba(40,22,8,${.5 * fade})`);
        R(x - 1, y - 1, 3, 3, `rgba(255,${200 + Math.round(pulse * 40)},${70 + Math.round(pulse * 90)},${(.85 + pulse * .15) * fade})`);
        if (pulse > .8) R(x, y - 1, 1, 1, 'rgba(255,255,255,.9)');
      });
    }
    // метка цели
    if (S.marker && S.hero.moving) {
      const ph = ((S.time - S.marker.t) * 1.5) % 1;
      const mx = Math.round(S.marker.x - cx), my = Math.round(S.marker.y - cy);
      v.fillStyle = 'rgba(40,22,8,.35)'; v.beginPath(); v.ellipse(mx + .5, my + .5, 5, 2.5, 0, 0, 7); v.fill();
      v.lineWidth = 1;
      v.strokeStyle = `rgba(40,22,8,${(1 - ph) * .6})`;
      v.beginPath(); v.ellipse(mx + .5, my + 1.5, 3 + ph * 8, 1.5 + ph * 4, 0, 0, 7); v.stroke();
      v.strokeStyle = `rgba(255,214,90,${1 - ph})`;
      v.beginPath(); v.ellipse(mx + .5, my + .5, 3 + ph * 8, 1.5 + ph * 4, 0, 0, 7); v.stroke();
      const by = my - 9 - Math.round(Math.abs(Math.sin(S.time * 5)) * 3);
      R(mx - 2, by - 1, 5, 4, '#2a1608'); R(mx - 1, by, 3, 2, '#ffd25a'); R(mx, by + 3, 1, 2, '#2a1608');
    }
    // костры
    for (const f of W.fires) {
      if (!inView(f.x, f.y, 20)) continue;
      const x = Math.round(f.x - cx), y = Math.round(f.y - cy);
      R(x - 4, y, 8, 2, '#6b4028');
      for (let k = 0; k < 6; k++) {
        const fl = Math.sin(S.time * 12 + k * 2);
        R(x - 3 + k, y - 2 - Math.abs(fl) * 4 - (k % 3), 1, 2 + Math.abs(fl) * 3 | 0, k % 2 ? '#ffd25a' : '#ff7a2a');
      }
    }
    // гирлянды у финала
    for (const q of W.twinkles) {
      if (!inView(q.x, q.y, 4)) continue;
      if (Math.sin(S.time * 3 + q.p) > -.2) R(q.x - cx, q.y - cy, 1, 1, q.c);
    }
    // частицы мира
    for (const p of S.parts) {
      v.globalAlpha = clamp(p.life * 2, 0, 1);
      if (p.mote) {
        const tw = .5 + .5 * Math.sin(S.time * 9 + p.ph);
        v.globalAlpha *= .45 + .55 * tw;
        const X = Math.round(p.x - cx + Math.sin(S.time * 2.2 + p.ph) * 1.5), Y = Math.round(p.y - cy);
        R(X, Y, 1, 1, p.c);
        if (tw > .7) { v.globalAlpha *= .45; R(X - 1, Y, 1, 1, p.c); R(X + 1, Y, 1, 1, p.c); R(X, Y - 1, 1, 1, p.c); R(X, Y + 1, 1, 1, p.c); }
      } else R(p.x - cx, p.y - cy, p.sz || 1, p.sz || 1, p.c);
    }
    v.globalAlpha = 1;

    // лёгкие облака в ясный день
    const k = clamp(Math.round(kAt(cx + VW / 2)), 0, S.season.length - 1);
    if (nightAt() < .15 && ['sp', 'su'].includes(S.season[k])) {
      v.fillStyle = 'rgba(30,40,60,.08)';
      for (let i = 0; i < 3; i++) {
        const x = ((S.time * 8 + i * 190) % (VW + 200)) - 100, y = (i * 83 + 30) % VH;
        v.beginPath(); v.ellipse(x, y, 60, 22, 0, 0, 7); v.ellipse(x + 30, y + 10, 40, 16, 0, 0, 7); v.fill();
      }
    }

    lighting(S.cam.x, S.cam.y);
    drawPathGlow(cx, cy);
    drawChestsAndHeroes(x => x - cx, y => y - cy);
    seasonWash();
    if (S.seasonLabel) {
      const q = (S.time - S.seasonLabel.t0) / 2.7;
      if (q >= 1) S.seasonLabel = null;
      else {
        const a = q < .18 ? q / .18 : 1 - clamp((q - .68) / .32, 0, 1);
        v.save();
        v.globalAlpha = clamp(a, 0, 1);
        label(S.seasonLabel.text, VW / 2, 24 + (1 - Math.min(1, q / .25)) * 8, '#ffe27a', clamp(Math.round(VW / 64), 6, 10));
        v.restore();
      }
    }

    // осадки
    for (const p of S.screen) {
      const x = Math.round(p.x), y = Math.round(p.y);
      if (p.type === 'snow') R(x, y, p.sz, p.sz, '#ffffff');
      else if (p.type === 'rain') R(x, y, 1, 3, 'rgba(190,210,255,.6)');
      else if (p.type === 'petal') R(x, y, (p.t * 4 | 0) % 2 + 1, 1, (p.t * 3 | 0) % 2 ? '#ffc4da' : '#ffe8f0');
      else if (p.type === 'leaf') { const f = (p.t * 5 | 0) % 2; R(x, y, f ? 2 : 1, f ? 1 : 2, p.c); }
      else if (p.type === 'fly') {
        v.globalAlpha = (Math.sin(p.t * 5) * .5 + .5) * clamp(p.life, 0, 1);
        R(x, y, 1, 1, '#fff6a0');
        v.fillStyle = 'rgba(255,240,140,.25)'; v.fillRect(x - 1, y - 1, 3, 3);
        v.globalAlpha = 1;
      } else if (p.type === 'bfly') {
        const f = (p.t * 10 | 0) % 2;
        R(x - (f ? 1 : 0), y, f ? 3 : 1, 1, p.c); R(x, y + 1, 1, 1, OUT);
      }
    }
    // птицы
    for (const b of S.birds) for (let i = 0; i < b.n; i++) {
      const bx = b.x - Math.sign(b.vx) * i * 7, by = b.y + Math.abs(i - b.n / 2) * 4, f = (b.t * 8 + i | 0) % 2;
      R(bx - 2, by - f, 2, 1, '#3a3550'); R(bx + 1, by - f, 2, 1, '#3a3550'); R(bx, by, 1, 1, '#3a3550');
    }

    // тёплый белый «прыжок» по карте
    if (S.warpGlow > 0) {
      v.fillStyle = `rgba(255,248,225,${S.warpGlow * .35})`;
      v.fillRect(0, 0, VW, VH);
    }

    ctx.imageSmoothingEnabled = false;
    const sh = S.cam.shake > 0 ? (Math.random() * 2 - 1) * S.cam.shake * SC : 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(view, 0, 0, VW, VH, sh, sh * .6, canvas.width, canvas.height);
    flushLabels(sh, sh * .6);
  }

  function loop(ts) {
    if (!S.running) return;
    S.raf = requestAnimationFrame(loop);
    if (ts - S.lastFrame < 32) return;
    const dt = Math.min(.06, (ts - S.lastFrame) / 1000 || .03);
    S.lastFrame = ts;
    try { update(dt); draw(); } catch (e) { /* продолжаем рисовать */ }
  }

  /* ---------- ввод ---------- */
  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / Math.max(1, r.width) * VW;
    const y = (e.clientY - r.top) / Math.max(1, r.height) * VH;
    return { x: S.cam.x + x, y: S.cam.y + y };
  }
  function interactHint() {
    if (S.hintShown) return;
    S.hintShown = true;
    options.onInteract && options.onInteract();
  }
  function walkToChest(i, then) {
    const c = chestCenter(i);
    if (Math.hypot(S.hero.x - c.x, S.hero.y - c.y) < 43) {
      S.hero.facing = c.x < S.hero.x ? 'left' : c.x > S.hero.x ? 'right' : 'up';
      then && then();
      return true;
    }
    const ap = approachOf(c.x, c.y);
    if (!ap) return false;
    return goTo(ap, () => {
      S.hero.facing = c.x < S.hero.x ? 'left' : c.x > S.hero.x ? 'right' : 'up';
      then && then();
    });
  }
  function openMonthFromMap(i) {
    S.selected = i;
    options.onSelect && options.onSelect(i);
    interactHint();
    walkToChest(i, () => {
      S.openFx = S.openFx || {};
      S.openFx[i] = S.time;
      burst(chestCenter(i).x, chestCenter(i).y - 12, 38);
      beginSeasonShift(i);
      const token = ++S.openToken;
      if (S.openTimer) clearTimeout(S.openTimer);
      S.openTimer = setTimeout(() => {
        if (token !== S.openToken || !S.running) return;
        options.onOpenMonth && options.onOpenMonth(i);
      }, 1200);
    });
  }
  function openFinaleFromMap() {
    const g = giftCenter();
    interactHint();
    const ap = approachOf(g.x, g.y - 2);
    if (!ap) { options.onFinale && options.onFinale(); return; }
    goTo(ap, () => {
      S.hero.facing = g.x < S.hero.x ? 'left' : 'right';
      burst(g.x, g.y - 10, 26, ['#ffffff', '#ffd25a', '#ff9ff0']);
      beginSeasonShift(S.months.length - 1);
      options.onFinale && options.onFinale();
    });
  }
  function onCanvasClick(e) {
    if (!W || !S.running) return;
    endHug();
    const p = canvasPoint(e);
    let best = -1, bd = 26;
    for (let i = 0; i < S.months.length; i++) {
      const c = chestCenter(i), d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { openMonthFromMap(best); return; }
    const g = giftCenter();
    if (Math.hypot(g.x - p.x, g.y - p.y) < 27) { openFinaleFromMap(); return; }
    goTo(p, null);
  }

  /* ---------- публичный интерфейс ---------- */
  function setupHeroes() {
    if (!window.PixelChars || !PixelChars.build) { heroesF = []; return; }
    // Максим: белый лонгслив, синие джинсы, белые кеды
    const h1 = {
      skin: '#f6d2b5', hair: { style: 'short', color: '#6b4423' },
      hat: { type: 'none', color: '#d94a52' }, glasses: { type: 'none', color: '#1f1d2b' },
      top: { type: 'shirt', color: '#f4f1ea', color2: '#f4f1ea' },
      bottom: { type: 'jeans', color: '#4a78d9' }, shoes: { type: 'white', color: '#f4f1ea' },
      bag: { type: 'none', color: '#7a5c3a' }, neck: { type: 'none', color: '#d94a52' }
    };
    // Таня: длинные волосы с чёлкой, очки, белая футболка, чёрные джинсы
    const h2 = {
      skin: '#f6d2b5', hair: { style: 'bangs', color: '#3b2a20' },
      hat: { type: 'none', color: '#f39bbd' }, glasses: { type: 'round', color: '#3b2a20' },
      top: { type: 'tshirt', color: '#f4f1ea', color2: '#dcd7cc' },
      bottom: { type: 'jeans', color: '#26232e' }, shoes: { type: 'white', color: '#f4f1ea' },
      bag: { type: 'none', color: '#7a5c3a' }, neck: { type: 'none', color: '#f39bbd' }
    };
    // фолбэк, если картинок из папки «персонажи» нет
    heroesF = [PixelChars.build(h1), PixelChars.build(h2)];
    loadHeroSprite('maksim', 0);
    loadHeroSprite('tanya', 1);
    const cast = (options.names || []).map(x => String(x || '').trim());
    HERO_NAMES = [cast[0] || '', cast[1] || ''];
  }
  // готовые спрайты 22×34 из папки «персонажи»: 4 вида + покачивание при ходьбе
  function loadHeroSprite(base, k) {
    const dirs = ['down', 'up', 'left', 'right'];
    const F = { down: [], up: [], left: [], right: [], w: 22, h: 34 };
    let pending = dirs.length, ok = true;
    const done = () => { if (--pending === 0 && ok) heroesF[k] = F; };
    for (const d of dirs) {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 22, h = img.naturalHeight || 34;
        const still = document.createElement('canvas');
        still.width = w; still.height = h;
        const stillCtx = still.getContext('2d');
        stillCtx.imageSmoothingEnabled = false;
        stillCtx.drawImage(img, 0, 0);
        const src = stillCtx.getImageData(0, 0, w, h).data;
        const legTop = h - 10, mid = Math.floor(w / 2);
        // 4 кадра цикла ходьбы: покачивание корпусом + шаг ногами
        for (let f = 0; f < 4; f++) {
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const x = c.getContext('2d');
          x.imageSmoothingEnabled = false;
          const out = x.createImageData(w, h);
          const bob = f % 2 ? -1 : 0;
          for (let y = 0; y < h; y++) {
            for (let xx = 0; xx < w; xx++) {
              let sy = y - bob;
              if (f % 2 && y >= legTop + bob) {
                const left = xx < mid;
                sy += (f === 1 ? 1 : -1) * (left ? 1 : -1);
              }
              if (sy < 0 || sy >= h) continue;
              const si = (sy * w + xx) * 4, di = (y * w + xx) * 4;
              out.data[di] = src[si]; out.data[di + 1] = src[si + 1];
              out.data[di + 2] = src[si + 2]; out.data[di + 3] = src[si + 3];
            }
          }
          x.putImageData(out, 0, 0);
          F[d][f] = c;
        }
        F.w = w; F.h = h;
        done();
      };
      img.onerror = () => { ok = false; done(); };
      img.src = `sprites/${base}-${d}.png?v=2`;
    }
  }
  function init(opts) {
    options = opts || {};
    canvas = options.canvas;
    if (!canvas) return false;
    S.months = Array.isArray(options.months) ? options.months : [];
    S.complete = new Set(S.months.map((m, i) => m.complete ? i : -1).filter(i => i >= 0));
    SEED = 7;
    buildSprites();
    setupHeroes();
    resize();
    buildWorld();
    S.selected = clamp(Number(options.selected) || 0, 0, Math.max(0, S.months.length - 1));
    placeHeroAt(U0 + 12, CV);
    S.cam.x = 0;
    S.cam.y = clamp(CV - VH * .56, 0, Math.max(0, H - VH));
    S.snap = true;
    S.hero.facing = 'right';
    canvas.addEventListener('click', onCanvasClick);
    S.ready = true;
    return true;
  }
  function setProgress(months, selected) {
    if (!W) return;
    if (Array.isArray(months)) {
      S.months = months;
      const now = new Set();
      S.months.forEach((m, i) => {
        if (m.complete) {
          now.add(i);
          if (!S.complete.has(i)) {
            S.openFx = S.openFx || {};
            S.openFx[i] = S.time;
            const c = chestCenter(i);
            burst(c.x, c.y - 12, 24, ['#ffffff', '#ffd25a']);
          }
        }
      });
      S.complete = now;
    }
    if (selected != null) S.selected = clamp(Number(selected) || 0, 0, Math.max(0, S.months.length - 1));
  }
  function select(i) {
    if (!S.months[i]) return;
    S.selected = i;
    const c = chestCenter(i);
    burst(c.x, c.y - 8, 10, ['#ffffff', '#ffd25a']);
  }
  function focusMonth(i, open) {
    if (!W || !S.months[i]) return false;
    S.selected = i;
    const c = chestCenter(i);
    const ap = approachOf(c.x, c.y) || { x: c.x, y: c.y + 24 };
    placeHeroAt(ap.x, ap.y);
    S.warpGlow = 1;
    burst(c.x, c.y - 10, open ? 30 : 18, ['#ffffff', '#ffd25a', '#ff9ff0']);
    interactHint();
    if (open) setTimeout(() => { options.onOpenMonth && options.onOpenMonth(i); }, 180);
    return true;
  }
  function focusFinale(open) {
    if (!W) return false;
    const g = giftCenter();
    const ap = approachOf(g.x, g.y - 2) || { x: g.x, y: g.y + 24 };
    placeHeroAt(ap.x, ap.y);
    S.warpGlow = 1;
    burst(g.x, g.y - 10, 34, ['#ffffff', '#ffd25a', '#ff9ff0']);
    interactHint();
    if (open) setTimeout(() => options.onFinale && options.onFinale(), 180);
    return true;
  }
  function start() {
    if (!S.ready) return;
    if (S.running) return;
    S.running = true;
    S.lastFrame = 0;
    S.raf = requestAnimationFrame(loop);
  }
  function stop() {
    S.running = false;
    if (S.raf) cancelAnimationFrame(S.raf);
    S.raf = 0;
  }
  function reset() {
    if (!W) return;
    S.selected = 0;
    S.complete = new Set();
    S.climate = null; S.shift = null; S.seasonLabel = null; washCol = '';
    S.hug = null; S.hearts = []; S.hero.idle = 0;
    S.openToken++;
    if (S.openTimer) { clearTimeout(S.openTimer); S.openTimer = 0; }
    placeHeroAt(U0 + 12, CV);
    S.warpGlow = 1;
    interactHint();
  }

  return {
    init, start, stop, resize, setProgress, select, focusMonth, focusFinale, reset,
    allOpen,
    get selected() { return S.selected; },
    get ready() { return S.ready; }
  };
})();
