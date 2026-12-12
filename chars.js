/* Pixel Year — конструктор персонажей. Общий для игры и студии. */
(function (root) {
  'use strict';
  const OUT = '#241a2e';
  const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
  const hex = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; };
  const shade = (c, k) => { const a = hex(c); return '#' + a.map(x => clamp(Math.round(x * k), 0, 255).toString(16).padStart(2, '0')).join(''); };
  const lighten = (c, k) => { const a = hex(c); return '#' + a.map(x => clamp(Math.round(x + (255 - x) * k), 0, 255).toString(16).padStart(2, '0')).join(''); };

  const OPTIONS = {
    hair: [['short', 'Короткая', 'Short'], ['buzz', 'Ёжик', 'Buzz'], ['spiky', 'Торчком', 'Spiky'], ['curly', 'Кудри', 'Curly'], ['bob', 'Каре', 'Bob'], ['long', 'Длинные', 'Long'],
      ['bangs', 'Длинные с чёлкой', 'Long + bangs'], ['ponytail', 'Хвост', 'Ponytail'], ['bun', 'Пучок', 'Bun'], ['twin', 'Два хвостика', 'Pigtails']],
    hat: [['none', 'Без шапки', 'None'], ['beanie', 'Шапка', 'Beanie'], ['pompom', 'Шапка с помпоном', 'Pom-pom beanie'], ['cap', 'Кепка', 'Cap'], ['capback', 'Кепка назад', 'Backwards cap'],
      ['bucket', 'Панама', 'Bucket hat'], ['beret', 'Берет', 'Beret'], ['headphones', 'Наушники', 'Headphones'], ['earmuffs', 'Наушники-меховушки', 'Earmuffs'], ['flowers', 'Венок', 'Flower crown']],
    glasses: [['none', 'Без очков', 'None'], ['round', 'Круглые', 'Round'], ['square', 'Квадратные', 'Square'], ['sun', 'Солнцезащитные', 'Sunglasses']],
    top: [['tshirt', 'Футболка', 'T-shirt'], ['hoodie', 'Худи', 'Hoodie'], ['zip', 'Зип-худи', 'Zip hoodie'], ['puffer', 'Пуховик', 'Puffer jacket'], ['sweater', 'Свитер в полоску', 'Striped sweater'],
      ['shirt', 'Рубашка', 'Shirt'], ['jersey', 'Джерси', 'Jersey'], ['leather', 'Косуха', 'Leather jacket'], ['tank', 'Майка', 'Tank top'], ['dress', 'Платье', 'Dress']],
    bottom: [['jeans', 'Джинсы', 'Jeans'], ['baggy', 'Широкие джинсы', 'Baggy jeans'], ['cargo', 'Карго', 'Cargo pants'], ['shorts', 'Шорты', 'Shorts'], ['skirt', 'Юбка', 'Skirt'], ['leggings', 'Лосины', 'Leggings']],
    shoes: [['sneakers', 'Кроссовки', 'Sneakers'], ['white', 'Белые кеды', 'White sneakers'], ['highs', 'Высокие кеды', 'High-tops'], ['newrock', 'New Rock (платформа)', 'New Rock platforms'],
      ['boots', 'Ботинки', 'Boots'], ['uggs', 'Угги', 'Uggs']],
    bag: [['none', 'Без сумки', 'None'], ['backpack', 'Рюкзак', 'Backpack'], ['cross', 'Сумка через плечо', 'Crossbody bag'], ['tote', 'Шоппер', 'Tote bag'], ['guitar', 'Гитара за спиной', 'Guitar']],
    neck: [['none', 'Ничего', 'None'], ['scarf', 'Шарф', 'Scarf'], ['chain', 'Цепочка', 'Chain'], ['bow', 'Бабочка', 'Bow tie']],
  };
  const SKINS = ['#fbe3cf', '#f6d2b5', '#f1c9a5', '#e2b48c', '#c98e62', '#a06a44', '#7a4e33'];
  const PALETTE = ['#1d1a1a', '#3b2a20', '#6b4423', '#a0522d', '#e3b45c', '#f2d27a', '#ececec', '#c9c9c9', '#b03a3a', '#e88fb5', '#d94a52', '#e8812c',
    '#f0b429', '#2f9a5a', '#3f8a5a', '#4a78d9', '#2f3350', '#8e5bd9', '#1f1d2b', '#f4f1ea', '#6fb7e6', '#7a5c3a'];

  function normalize(h) {
    h = h || {};
    const o = {
      name: h.name || '', skin: h.skin || '#f1c9a5',
      hair: typeof h.hair === 'object' && h.hair ? { style: h.hair.style || 'short', color: h.hair.color || '#3b2a20' } : { style: h.hairStyle === 'long' ? 'long' : 'short', color: h.hair || '#3b2a20' },
      hat: Object.assign({ type: 'none', color: '#d94a52' }, h.hat || {}),
      glasses: Object.assign({ type: 'none', color: '#1f1d2b' }, h.glasses || {}),
      top: typeof h.top === 'object' && h.top ? Object.assign({ type: 'tshirt', color: '#d94a52', color2: '#f4f1ea' }, h.top) : { type: 'tshirt', color: h.shirt || '#d94a52', color2: '#f4f1ea' },
      bottom: typeof h.bottom === 'object' && h.bottom ? Object.assign({ type: 'jeans', color: '#2f3350' }, h.bottom) : { type: 'jeans', color: h.pants || '#2f3350' },
      shoes: Object.assign({ type: 'sneakers', color: '#f4f1ea' }, h.shoes || {}),
      bag: Object.assign({ type: 'none', color: '#7a5c3a' }, h.bag || {}),
      neck: Object.assign({ type: 'none', color: '#d94a52' }, h.neck || {}),
    };
    return o;
  }

  function sprite(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const R = (a, b, ww, hh, col) => { if (ww <= 0 || hh <= 0) return; x.fillStyle = col; x.fillRect(a + 1, b + 1, ww, hh); };
    draw(R, x);
    const id = x.getImageData(0, 0, w, h), d = id.data, pts = [];
    const op = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 40;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!op(i, j) && (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1))) pts.push([i, j]);
    x.fillStyle = OUT; for (const [i, j] of pts) x.fillRect(i, j, 1, 1);
    return c;
  }

  // ---------- drawing parts (coordinates in a 20x32 box) ----------
  function drawHero(R, H, dir, f, kiss) {
    const S = H.skin, SD = shade(S, .86), HC = H.hair.color, HD = shade(HC, .7), HL = lighten(HC, .18);
    const T = H.top.color, TD = shade(T, .78), T2 = H.top.color2 || '#f4f1ea', B = H.bottom.color, BD = shade(B, .75), BL = lighten(B, .15);
    const SH = H.shoes.color, SHD = shade(SH, .7), HT = H.hat.color, HTD = shade(HT, .75), BG = H.bag.color, BGD = shade(BG, .72), NK = H.neck.color;
    const step = f === 1 ? 1 : f === 3 ? -1 : 0, bob = (f === 1 || f === 3) ? -1 : 0;
    const y0 = 1 + bob; // vertical offset for bobbing (body+head), feet stay
    const side = dir === 'right', back = dir === 'up';
    const top = H.top.type, bot = H.bottom.type, shoe = H.shoes.type, hair = H.hair.style, hat = H.hat.type, bag = H.bag.type;
    const longHair = ['long', 'bangs', 'bob'].includes(hair);
    const hatCovers = ['beanie', 'pompom', 'cap', 'capback', 'bucket', 'beret'].includes(hat);

    // ----- behind-body layers
    if (!side && !back && longHair) { const len = hair === 'bob' ? 11 : 19; R(3, y0 + 5, 2, len, HD); R(15, y0 + 5, 2, len, HD); }
    if (side && longHair) R(4, y0 + 5, 4, hair === 'bob' ? 7 : 14, HD);
    if (!back && bag === 'backpack' && side) { R(3, y0 + 13, 4, 9, BG); R(3, y0 + 13, 1, 9, BGD); R(4, y0 + 17, 2, 2, BGD); }
    if (bag === 'guitar' && !back) { R(side ? 3 : 15, y0 + 3, 2, 11, '#5b3a22'); R(side ? 2 : 14, y0 + 1, 4, 3, '#3a2418'); if (side) { R(1, y0 + 13, 6, 9, '#c98a3a'); R(3, y0 + 16, 2, 2, '#3a2418'); } }
    if (!side && !back && hair === 'ponytail') R(16, y0 + 4, 2, 8, HD);
    if (!side && hair === 'twin') { R(1, y0 + 5, 3, 7, HC); R(16, y0 + 5, 3, 7, HC); R(2, y0 + 11, 2, 2, HD); R(16, y0 + 11, 2, 2, HD); }

    // ----- legs & shoes
    const legTop = y0 + 21, feet = 29; // feet fixed rows 28..29
    const bare = ['shorts', 'skirt'].includes(bot) || top === 'dress';
    const legCol = bot === 'leggings' ? B : bare ? S : B;
    const legColD = bot === 'leggings' ? BD : bare ? SD : BD;
    const shoeRows = shoe === 'newrock' ? 4 : shoe === 'boots' || shoe === 'uggs' || shoe === 'highs' ? 3 : 2;
    const drawShoe = (x, w, lift, front) => {
      const yb = feet - lift; // bottom row
      if (shoe === 'newrock') { R(x - 1, yb - 3, w + 2, 2, '#1d1a22'); R(x - 1, yb - 1, w + 2, 1, '#a9adb8'); R(x - 1, yb, w + 2, 1, '#2a2730'); R(x, yb - 3, 1, 1, '#a9adb8'); R(x + w - 1, yb - 2, 1, 1, '#a9adb8'); }
      else if (shoe === 'boots') { R(x, yb - 2, w, 2, SH); R(x, yb, w + (front ? 1 : 0), 1, SHD); }
      else if (shoe === 'uggs') { R(x - 1, yb - 2, w + 1, 3, SH); R(x - 1, yb - 2, w + 1, 1, lighten(SH, .35)); }
      else if (shoe === 'highs') { R(x, yb - 2, w, 2, SH); R(x, yb, w + (front ? 1 : 0), 1, '#f4f1ea'); R(x + (front ? w - 1 : 0), yb - 1, 1, 1, '#f4f1ea'); }
      else if (shoe === 'white') { R(x, yb - 1, w + (front ? 1 : 0), 1, '#f4f1ea'); R(x, yb, w + (front ? 1 : 0), 1, '#c9c9c9'); }
      else { R(x, yb - 1, w + (front ? 1 : 0), 1, SH); R(x, yb, w + (front ? 1 : 0), 1, '#f4f1ea'); }
    };
    if (!side) {
      const ll = step > 0 ? 1 : 0, rl = step < 0 ? 1 : 0;
      const wide = bot === 'baggy' ? 1 : 0;
      const lh = feet - shoeRows + 1 - legTop - ll, rh = feet - shoeRows + 1 - legTop - rl;
      R(6 - wide, legTop, 3 + wide, lh, legCol); R(11, legTop, 3 + wide, rh, legColD);
      if (!bare && bot !== 'leggings') { R(7, legTop + 3, 1, 1, BL); R(12, legTop + 3, 1, 1, BL); }
      if (bot === 'cargo') { R(5, legTop + 2, 1, 3, BD); R(14, legTop + 2, 1, 3, BD); }
      drawShoe(5, 4, ll, true); drawShoe(11, 4, rl, true);
    } else {
      const fx = step > 0 ? 1 : step < 0 ? -1 : 0;
      const lh = feet - shoeRows + 1 - legTop;
      R(8 - fx, legTop, 3, lh, legColD); R(10 + fx, legTop, 3, lh, legCol);
      drawShoe(8 - fx, 4, 0, true); drawShoe(10 + fx, 4, 0, true);
    }
    // ----- bottoms (hips)
    if (top !== 'dress') {
      if (bot === 'skirt') { R(side ? 6 : 5, legTop - 1, side ? 9 : 10, 4, B); R(side ? 6 : 5, legTop + 2, side ? 9 : 10, 1, BD); }
      else if (bot === 'shorts') { R(side ? 7 : 6, legTop - 1, side ? 7 : 8, 3, B); R(side ? 7 : 6, legTop + 1, side ? 7 : 8, 1, BD); }
      else R(side ? 7 : 6, legTop - 1, side ? 7 : 8, 2, B);
    } else { R(side ? 6 : 5, legTop - 1, side ? 9 : 10, 5, T); R(side ? 6 : 5, legTop + 3, side ? 9 : 10, 1, TD); }

    // ----- torso
    const tY = y0 + 13, tH = 8;
    const wide = top === 'puffer' ? 1 : 0;
    const tx = side ? 7 - wide : 6 - wide, tw = side ? 6 + wide * 2 : 8 + wide * 2;
    const sleeveFull = !['tshirt', 'tank', 'jersey'].includes(top);
    if (top === 'tank') { R(tx, tY + 1, tw, tH - 1, T); R(tx, tY, 2, 1, S); R(tx + tw - 2, tY, 2, 1, S); R(tx + 2, tY, tw - 4, 1, T); }
    else { R(tx, tY, tw, tH, T); R(side ? tx : tx + tw - 2, tY, 2, tH, TD); }
    if (!back) {
      if (top === 'hoodie') { R(tx + 2, tY + 5, tw - 4, 2, TD); if (!side) { R(8, tY, 1, 3, T2); R(11, tY, 1, 3, T2); } }
      if (top === 'zip') { if (!side) { R(9, tY, 1, tH, T2); R(8, tY, 1, 1, T2); R(11, tY, 1, 1, T2); } }
      if (top === 'puffer') { R(tx, tY + 2, tw, 1, TD); R(tx, tY + 5, tw, 1, TD); R(tx + 1, tY - 1, tw - 2, 1, TD); }
      if (top === 'sweater') { R(tx, tY + 3, tw, 2, T2); }
      if (top === 'shirt' && !side) { R(8, tY, 2, 2, T2); R(10, tY, 2, 2, T2); R(9, tY + 3, 1, 1, T2); R(10, tY + 5, 1, 1, T2); }
      if (top === 'jersey') { R(tx, tY, tw, 1, T2); if (!side) { R(9, tY + 2, 2, 1, T2); R(10, tY + 3, 1, 3, T2); } }
      if (top === 'leather') { if (!side) { R(9, tY, 2, tH, T2); R(8, tY, 1, 2, TD); R(11, tY, 1, 2, TD); R(7, tY + 4, 1, 1, '#c9c9c9'); } }
      if (top === 'tshirt' && !side) R(9, tY, 2, 1, S);
      if (top === 'dress') { R(tx, tY + 6, tw, 1, TD); }
    } else {
      if (top === 'hoodie') R(tx + 1, tY, tw - 2, 3, TD);
      if (top === 'sweater') R(tx, tY + 3, tw, 2, T2);
      if (top === 'jersey') { R(tx, tY, tw, 1, T2); R(9, tY + 2, 2, 4, T2); }
    }
    // backpack on back (up view) / straps (down view)
    if (bag === 'backpack') { if (back) { R(6, tY, 8, 9, BG); R(7, tY + 4, 6, 3, BGD); R(6, tY, 8, 1, BGD); } else if (!side) { R(7, tY, 1, 5, BGD); R(12, tY, 1, 5, BGD); } }
    if (bag === 'guitar' && back) { R(7, tY - 10, 2, 12, '#5b3a22'); R(5, tY + 2, 7, 9, '#c98a3a'); R(7, tY + 5, 2, 2, '#3a2418'); R(6, tY - 12, 4, 3, '#3a2418'); }
    if (bag === 'cross') { if (!side) { for (let i = 0; i < 7; i++) R(7 + i, tY + i, 1, 1, BGD); R(12, tY + 6, 4, 3, BG); R(12, tY + 6, 4, 1, BGD); } else { R(11, tY + 6, 3, 3, BG); R(11, tY + 6, 3, 1, BGD); } }
    // neckwear
    if (H.neck.type === 'scarf') { R(side ? 7 : 6, tY - 1, side ? 6 : 8, 2, NK); if (!back) R(side ? 11 : 11, tY + 1, 2, 4, shade(NK, .85)); }
    if (H.neck.type === 'chain' && !back && !side) { R(8, tY + 1, 1, 1, '#ffd25a'); R(9, tY + 2, 2, 1, '#ffd25a'); R(11, tY + 1, 1, 1, '#ffd25a'); }
    if (H.neck.type === 'bow' && !back && !side) { R(8, tY, 1, 2, NK); R(11, tY, 1, 2, NK); R(9, tY, 2, 1, shade(NK, .8)); }

    // ----- arms
    const sw = (f === 1 ? 1 : f === 3 ? -1 : 0);
    const armCol = sleeveFull ? T : S, armColD = sleeveFull ? TD : SD;
    if (!side) {
      const al = -sw, ar = sw;
      R(4 - wide, tY + al, 2, 6, armCol); R(14 + wide, tY + ar, 2, 6, armColD);
      if (!sleeveFull && top !== 'tank') { R(4, tY + al, 2, 2, T); R(14, tY + ar, 2, 2, TD); }
      R(4 - wide, tY + 6 + al, 2, 2, S); R(14 + wide, tY + 6 + ar, 2, 2, SD);
      if (bag === 'tote') { R(15, tY + 7 + ar, 1, 2, BGD); R(14, tY + 9 + ar, 5, 5, BG); R(14, tY + 9 + ar, 5, 1, BGD); }
    } else {
      const ax = 9 + sw;
      R(ax, tY, 3, 6, armColD); if (!sleeveFull && top !== 'tank') R(ax, tY, 3, 2, TD); R(ax, tY + 6, 3, 2, S);
      if (bag === 'tote') { R(ax + 1, tY + 8, 1, 1, BGD); R(ax - 1, tY + 9, 5, 5, BG); }
    }
    // ----- neck
    R(9, y0 + 12, 2, 1, SD);

    // ----- head
    const hy = y0;
    if (!side) {
      R(5, hy + 3, 10, 9, S); R(6, hy + 11, 8, 1, S); R(13, hy + 4, 2, 7, SD);
      if (!back) {
        if (kiss) { R(7, hy + 8, 2, 1, OUT); R(11, hy + 8, 2, 1, OUT); }
        else { R(7, hy + 7, 1, 2, OUT); R(12, hy + 7, 1, 2, OUT); R(7, hy + 7, 1, 1, '#4a3a6a'); R(12, hy + 7, 1, 1, '#4a3a6a'); }
        R(6, hy + 9, 2, 1, '#f2a0a6'); R(12, hy + 9, 2, 1, '#f2a0a6'); R(9, hy + 10, 2, 1, SD);
      }
    } else {
      R(7, hy + 3, 8, 9, S); R(8, hy + 11, 6, 1, S); R(15, hy + 7, 1, 2, S);
      if (kiss) { R(12, hy + 8, 2, 1, OUT); R(15, hy + 9, 1, 1, '#e86a7a'); } else { R(13, hy + 7, 1, 2, OUT); R(13, hy + 7, 1, 1, '#4a3a6a'); }
      R(12, hy + 9, 2, 1, '#f2a0a6'); R(9, hy + 7, 1, 2, SD);
    }
    // ----- hair
    if (!side && !back) {
      if (hair === 'buzz') { R(5, hy + 2, 10, 2, HD); R(5, hy + 4, 10, 1, HD); }
      else if (hair === 'curly') { R(4, hy + 1, 12, 4, HC); R(3, hy + 2, 14, 3, HC); R(3, hy + 5, 2, 4, HC); R(15, hy + 5, 2, 4, HC); for (let i = 3; i < 17; i += 2) R(i, hy, 1, 1, HC); R(6, hy + 2, 1, 1, HL); R(10, hy + 1, 1, 1, HL); R(13, hy + 3, 1, 1, HL); R(6, hy + 5, 2, 1, HC); R(11, hy + 5, 3, 1, HC); }
      else if (hair === 'spiky') { R(5, hy + 2, 10, 3, HC); for (let i = 5; i < 15; i += 2) { R(i, hy, 1, 2, HC); } R(4, hy + 4, 1, 3, HC); R(15, hy + 4, 1, 3, HC); R(7, hy + 2, 1, 1, HL); }
      else {
        R(6, hy + 1, 8, 1, HC); R(5, hy + 2, 10, 1, HC); R(4, hy + 3, 12, 2, HC); R(7, hy + 2, 2, 1, HL);
        if (hair === 'bangs' || hair === 'bob') R(5, hy + 5, 10, 1, HC);
        else { R(5, hy + 5, 3, 1, HC); R(12, hy + 5, 3, 1, HD); }
        R(4, hy + 5, 1, 3, HC); R(15, hy + 5, 1, 3, HD);
        if (longHair) { R(3, hy + 5, 2, hair === 'bob' ? 6 : 12, HC); R(15, hy + 5, 2, hair === 'bob' ? 6 : 12, HD); }
        if (hair === 'bun') { R(8, hy - 1, 4, 2, HC); R(9, hy - 1, 1, 1, HL); }
        if (hair === 'ponytail') R(14, hy + 2, 3, 2, HC);
      }
    } else if (back) {
      R(5, hy + 1, 10, 11, HC); R(4, hy + 3, 12, 7, HC); R(11, hy + 2, 4, 9, HD); R(7, hy + 2, 2, 2, HL);
      if (hair === 'buzz') { R(5, hy + 1, 10, 11, HD); R(4, hy + 3, 12, 7, HD); R(6, hy + 3, 8, 8, S); R(5, hy + 4, 10, 6, SD); R(5, hy + 2, 10, 3, HD); }
      if (longHair) { R(4, hy + 11, 12, hair === 'bob' ? 1 : 8, HC); R(11, hy + 11, 5, hair === 'bob' ? 1 : 8, HD); }
      if (hair === 'ponytail') { R(9, hy + 8, 3, 8, HC); R(9, hy + 7, 3, 1, '#d94a52'); }
      if (hair === 'bun') { R(8, hy - 1, 4, 3, HC); }
      if (hair === 'twin') { R(1, hy + 5, 3, 7, HC); R(16, hy + 5, 3, 7, HC); }
      if (hair === 'curly') { for (let i = 4; i < 16; i += 2) R(i, hy, 1, 1, HC); R(3, hy + 4, 1, 6, HC); R(16, hy + 4, 1, 6, HC); }
    } else {
      if (hair === 'buzz') { R(7, hy + 2, 7, 2, HD); R(7, hy + 4, 3, 3, HD); }
      else {
        R(7, hy + 1, 7, 1, HC); R(6, hy + 2, 9, 3, HC); R(6, hy + 5, 4, 4, HC); R(6, hy + 5, 2, 5, HD); R(10, hy + 5, 3, 1, HC); R(9, hy + 2, 2, 1, HL);
        if (hair === 'bangs' || hair === 'bob') R(13, hy + 5, 2, 1, HC);
        if (hair === 'curly') { R(5, hy + 1, 10, 6, HC); for (let i = 6; i < 15; i += 2) R(i, hy, 1, 1, HC); R(5, hy + 7, 3, 3, HC); }
        if (hair === 'spiky') for (let i = 7; i < 14; i += 2) R(i, hy - 1, 1, 2, HC);
        if (hair === 'ponytail') { R(3, hy + 3, 3, 2, HC); R(2, hy + 5, 3, 7, HD); }
        if (hair === 'bun') R(5, hy, 4, 3, HC);
        if (hair === 'twin') R(4, hy + 5, 3, 7, HC);
      }
    }
    // ----- hats
    if (hat !== 'none') {
      if (!side) {
        if (hat === 'beanie' || hat === 'pompom') { R(5, hy, 10, 4, HT); R(4, hy + 2, 12, 2, HT); R(4, hy + 4, 12, 2, HTD); for (let i = 5; i < 15; i += 2) R(i, hy + 1, 1, 2, HTD); if (hat === 'pompom') { R(8, hy - 2, 4, 3, '#f4f1ea'); R(9, hy - 2, 1, 1, '#ffffff'); } }
        if (hat === 'cap') { R(5, hy + 1, 10, 3, HT); R(4, hy + 2, 12, 2, HT); R(9, hy, 2, 1, HTD); if (!back) R(3, hy + 4, 14, 2, HTD); else R(4, hy + 4, 12, 1, HTD); }
        if (hat === 'capback') { R(5, hy + 1, 10, 3, HT); R(4, hy + 2, 12, 2, HT); if (!back) { R(5, hy + 4, 10, 1, HTD); R(8, hy + 2, 4, 1, '#f4f1ea'); } else R(5, hy + 4, 10, 2, HTD); }
        if (hat === 'bucket') { R(5, hy, 10, 4, HT); R(2, hy + 4, 16, 2, HTD); R(5, hy + 3, 10, 1, shade(HT, .9)); }
        if (hat === 'beret') { R(4, hy + 1, 11, 3, HT); R(3, hy + 2, 13, 2, HT); R(9, hy, 1, 1, HTD); R(4, hy + 4, 10, 1, HTD); }
        if (hat === 'headphones') { R(4, hy, 12, 1, '#2b2b3a'); R(3, hy + 1, 1, 5, '#2b2b3a'); R(16, hy + 1, 1, 5, '#2b2b3a'); R(2, hy + 6, 3, 4, HT); R(15, hy + 6, 3, 4, HT); }
        if (hat === 'earmuffs') { R(4, hy, 12, 1, HTD); R(2, hy + 6, 3, 4, HT); R(15, hy + 6, 3, 4, HT); R(2, hy + 6, 1, 1, '#ffffff'); }
        if (hat === 'flowers') { const fc = ['#ff6b81', '#ffd25a', '#ffffff', '#9fd8ff']; for (let i = 0; i < 6; i++) R(4 + i * 2, hy + 2 + (i % 2), 2, 2, fc[i % 4]); R(5, hy + 4, 10, 1, '#4f9a4a'); }
      } else {
        if (hat === 'beanie' || hat === 'pompom') { R(6, hy, 9, 4, HT); R(5, hy + 3, 10, 2, HTD); if (hat === 'pompom') R(9, hy - 2, 4, 3, '#f4f1ea'); }
        if (hat === 'cap') { R(6, hy + 1, 9, 3, HT); R(13, hy + 4, 5, 1, HTD); R(14, hy + 3, 3, 1, HTD); }
        if (hat === 'capback') { R(6, hy + 1, 9, 3, HT); R(2, hy + 4, 5, 1, HTD); R(3, hy + 3, 3, 1, HTD); }
        if (hat === 'bucket') { R(6, hy, 9, 4, HT); R(3, hy + 4, 15, 2, HTD); }
        if (hat === 'beret') { R(6, hy + 1, 10, 3, HT); R(12, hy, 4, 2, HT); }
        if (hat === 'headphones') { R(7, hy, 7, 1, '#2b2b3a'); R(8, hy + 6, 3, 4, HT); }
        if (hat === 'earmuffs') { R(7, hy, 7, 1, HTD); R(8, hy + 6, 3, 4, HT); }
        if (hat === 'flowers') { const fc = ['#ff6b81', '#ffd25a', '#ffffff']; for (let i = 0; i < 4; i++) R(7 + i * 2, hy + 2, 2, 2, fc[i % 3]); }
      }
    }
    // ----- glasses
    const G = H.glasses.type, GC = H.glasses.color || '#1f1d2b';
    if (G !== 'none' && !back) {
      if (!side) {
        const lens = G === 'sun' ? '#2b2b3a' : '#cfe8ff';
        R(6, hy + 7, 3, 2, lens); R(11, hy + 7, 3, 2, lens); R(9, hy + 7, 2, 1, GC);
        if (G !== 'sun') { R(7, hy + 7, 1, 2, OUT); R(12, hy + 7, 1, 2, OUT); }
        if (G === 'square' || G === 'sun') { R(6, hy + 6, 3, 1, GC); R(11, hy + 6, 3, 1, GC); }
        if (G === 'round') { R(6, hy + 9, 3, 1, GC); R(11, hy + 9, 3, 1, GC); }
        if (G === 'sun') { R(6, hy + 7, 1, 1, '#6b6b8a'); R(11, hy + 7, 1, 1, '#6b6b8a'); }
      } else { R(12, hy + 7, 3, 2, G === 'sun' ? '#2b2b3a' : '#cfe8ff'); R(9, hy + 7, 3, 1, GC); if (G !== 'sun') R(13, hy + 7, 1, 2, OUT); }
    }
    // ----- earrings for long hair styles? (subtle gold) when neck chain chosen
  }

  const cache = new Map();
  function build(hero) {
    const H = normalize(hero);
    const key = JSON.stringify(H); if (cache.has(key)) return cache.get(key);
    const W = 22, Ht = 34;
    const mk = (dir, f, kiss) => sprite(W, Ht, R => drawHero(R, H, dir, f, kiss));
    const flip = c => { const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; const x = d.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return d; };
    const F = { down: [0, 1, 2, 3].map(f => mk('down', f)), up: [0, 1, 2, 3].map(f => mk('up', f)), right: [0, 1, 2, 3].map(f => mk('right', f)) };
    F.left = F.right.map(flip); F.kissR = mk('right', 0, true); F.kissL = flip(F.kissR); F.w = W; F.h = Ht;
    cache.set(key, F); return F;
  }
  function random(seed) {
    const r = () => Math.random();
    const pick = a => a[Math.floor(r() * a.length)];
    return {
      skin: pick(SKINS), hair: { style: pick(OPTIONS.hair)[0], color: pick(['#1d1a1a', '#3b2a20', '#6b4423', '#a0522d', '#e3b45c', '#f2d27a', '#b03a3a', '#e88fb5']) },
      hat: { type: r() < .5 ? 'none' : pick(OPTIONS.hat)[0], color: pick(PALETTE) }, glasses: { type: r() < .7 ? 'none' : pick(OPTIONS.glasses)[0], color: '#1f1d2b' },
      top: { type: pick(OPTIONS.top)[0], color: pick(PALETTE), color2: pick(PALETTE) }, bottom: { type: pick(OPTIONS.bottom)[0], color: pick(['#2f3350', '#3a2f50', '#1f1d2b', '#5a6b8c', '#6fb7e6', '#7a5c3a', '#c9c9c9']) },
      shoes: { type: pick(OPTIONS.shoes)[0], color: pick(PALETTE) }, bag: { type: r() < .5 ? 'none' : pick(OPTIONS.bag)[0], color: pick(PALETTE) }, neck: { type: r() < .6 ? 'none' : pick(OPTIONS.neck)[0], color: pick(PALETTE) },
    };
  }
  /* ---------- питомцы: собака и кошка, вид сбоку, 20×16 ---------- */
  const PET_COLORS = {
    dog: [['ginger', 'Рыжая', 'Ginger', { b: '#d9843a', d: '#a85a22', l: '#f2b06a', w: '#fbecd6' }],
      ['golden', 'Золотистая', 'Golden', { b: '#e2b45c', d: '#b8862e', l: '#f4d58e', w: '#fbf0d6' }],
      ['black', 'Чёрная', 'Black', { b: '#34303d', d: '#1d1a24', l: '#545064', w: '#d9b48a' }],
      ['white', 'Белая', 'White', { b: '#f2eee6', d: '#cfc6b8', l: '#ffffff', w: '#ffffff' }],
      ['brown', 'Шоколадная', 'Brown', { b: '#7a4a2a', d: '#53301a', l: '#9c6a44', w: '#e9d6bc' }],
      ['grey', 'Серая', 'Grey', { b: '#8a8a96', d: '#5e5e6a', l: '#b0b0bc', w: '#ecebf0' }],
      ['spotted', 'Пятнистая', 'Spotted', { b: '#f4f0e8', d: '#cfc6b8', l: '#ffffff', w: '#ffffff', spots: '#2b2733' }],
      ['tricolor', 'Трёхцветная (бигль)', 'Tricolor', { b: '#c98a4a', d: '#2b2733', l: '#e0aa6c', w: '#fbf6ec', saddle: '#2b2733' }]],
    cat: [['ginger', 'Рыжая', 'Ginger', { b: '#e08a3a', d: '#b05e1e', l: '#f6b46e', w: '#fbecd6', stripes: '#b8641f' }],
      ['black', 'Чёрная', 'Black', { b: '#2e2a36', d: '#1b1822', l: '#4a4458', w: '#3a3545', eye: '#f2d23c' }],
      ['white', 'Белая', 'White', { b: '#f4f1ea', d: '#d3cbbd', l: '#ffffff', w: '#ffffff' }],
      ['grey', 'Серая', 'Grey', { b: '#8c8e9c', d: '#626472', l: '#b4b6c2', w: '#e6e6ee', stripes: '#6a6c7a' }],
      ['tabby', 'Полосатая', 'Tabby', { b: '#a8916e', d: '#6e5a40', l: '#c9b38e', w: '#efe4cf', stripes: '#5e4a32' }],
      ['calico', 'Трёхцветная', 'Calico', { b: '#f4f0e8', d: '#cfc6b8', l: '#ffffff', w: '#ffffff', patch1: '#e08a3a', patch2: '#2e2a36' }],
      ['siamese', 'Сиамская', 'Siamese', { b: '#efe2c8', d: '#cdb894', l: '#fbf3e2', w: '#fbf3e2', point: '#5a3d2e', eye: '#5fb2f0' }],
      ['bw', 'Чёрно-белая', 'Tuxedo', { b: '#2e2a36', d: '#1b1822', l: '#4a4458', w: '#f4f1ea', eye: '#9be06a' }]],
  };
  const PET_TYPES = [['none', 'Без питомца', 'No pet'], ['dog', 'Собака', 'Dog'], ['cat', 'Кошка', 'Cat']];
  function normPet(p) { p = p || {}; const type = ['dog', 'cat'].includes(p.type) ? p.type : 'none'; const cols = PET_COLORS[type] || []; const color = cols.some(c => c[0] === p.color) ? p.color : (cols[0] || [''])[0]; return { type, color, name: String(p.name || '').slice(0, 20) }; }
  function petCanvas(W, H, draw) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const R = (a, b, w, h, col) => { if (!col) return; x.fillStyle = col; x.fillRect(a, b, w, h); }; draw(R);
    const im = x.getImageData(0, 0, W, H), d = im.data, src = new Uint8ClampedArray(d), o = hex(OUT);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const k = (y * W + i) * 4; if (src[k + 3]) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = i + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && src[(Y * W + X) * 4 + 3]; });
      if (nb) { d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255; } }
    x.putImageData(im, 0, 0); return c;
  }
  // f: 0..3 — фаза шага, pose: 'walk' | 'sit'
  function drawDog(R, C, f, pose, wag) {
    const B = C.b, D = C.d, L = C.l, Wh = C.w;
    if (pose === 'sit') {
      R(1, 12, 5, 2, B); R(1, 11, 2, 1, B);                         // хвост лежит
      R(5, 8, 7, 6, B); R(4, 10, 3, 4, B); R(6, 7, 5, 2, B);         // тело и бедро
      R(5, 13, 4, 1, D); R(9, 9, 3, 5, L);                          // тень, грудь
      R(10, 10, 2, 4, B); R(10, 13, 2, 1, Wh);                       // передние лапы
      R(9, 2, 6, 6, B); R(14, 4, 3, 3, B); R(15, 5, 2, 2, Wh);       // голова и морда
      R(9, 3, 2, 5, D); R(10, 2, 2, 1, D);                           // ухо
      R(13, 4, 1, 1, '#1d1a24'); R(16, 4, 1, 1, '#1d1a24');          // глаз, нос
      R(15, 7, 1, 1, '#e8708a');                                     // язык
      if (C.spots) { R(7, 9, 2, 2, C.spots); R(11, 3, 1, 1, C.spots); R(5, 11, 1, 1, C.spots); }
      if (C.saddle) { R(5, 8, 5, 2, C.saddle); }
      return;
    }
    const lg = [[0, 1], [1, 0], [0, -1], [-1, 0]][f % 4];
    const tw = wag ? (f % 2 ? 0 : 1) : 0;
    R(1, 4 + tw, 2, 2, B); R(2, 6, 2, 2, B);                         // хвост
    R(3, 6, 10, 5, B); R(4, 5, 8, 1, B); R(4, 10, 8, 1, L); R(3, 10, 1, 1, D); // тело
    R(4, 11, 2, 3 + Math.max(0, lg[0]), D); R(7, 11, 2, 3 + Math.max(0, -lg[0]), B); // задние лапы
    R(10 + lg[1], 11, 2, 3, D); R(12 - lg[1], 11, 2, 3, B);          // передние лапы
    R(4, 13 + Math.max(0, lg[0]), 2, 1, Wh); R(12 - lg[1], 13, 2, 1, Wh);
    R(11, 1, 6, 6, B); R(16, 3, 3, 3, B); R(17, 4, 2, 2, Wh); R(12, 6, 4, 1, L); // голова, морда
    R(11, 2, 2, 5, D); R(12, 1, 2, 1, D);                            // висячее ухо
    R(15, 3, 1, 1, '#1d1a24'); R(18, 3, 1, 1, '#1d1a24');            // глаз, нос
    if (f % 2) R(17, 6, 1, 1, '#e8708a');                            // язык
    if (C.spots) { R(5, 6, 2, 2, C.spots); R(9, 7, 2, 1, C.spots); R(7, 9, 1, 1, C.spots); R(14, 2, 1, 1, C.spots); }
    if (C.saddle) { R(4, 5, 7, 2, C.saddle); R(5, 7, 5, 1, C.saddle); }
  }
  function drawCat(R, C, f, pose, wag) {
    const B = C.b, D = C.d, L = C.l, Wh = C.w, P = C.point, E = C.eye || '#7bd06a';
    if (pose === 'sit') {
      R(2, 13, 6, 1, P || B); R(1, 12, 2, 1, P || B);                // хвост вокруг лап
      R(5, 8, 6, 6, B); R(4, 10, 3, 4, B); R(9, 9, 2, 5, L);          // тело
      R(9, 11, 2, 3, P || B); R(9, 13, 2, 1, P ? P : Wh);              // лапки
      R(8, 3, 7, 5, B); R(8, 1, 2, 2, P || B); R(13, 1, 2, 2, P || B); R(9, 2, 1, 1, '#e8a0b0'); // голова, уши
      if (P) R(11, 4, 4, 3, P);
      R(13, 4, 1, 1, E); R(10, 4, 1, 1, E); R(12, 6, 1, 1, '#e8708a');
      if (C.w !== B && !P) R(10, 6, 4, 2, Wh);
      if (C.stripes) { R(5, 9, 1, 3, C.stripes); R(7, 8, 1, 3, C.stripes); R(10, 3, 1, 1, C.stripes); R(12, 3, 1, 1, C.stripes); }
      if (C.patch1) { R(5, 9, 3, 2, C.patch1); R(13, 3, 2, 2, C.patch2); R(8, 3, 2, 2, C.patch1); }
      return;
    }
    const lg = [[0, 1], [1, 0], [0, -1], [-1, 0]][f % 4], tw = wag ? (f % 2) : 0;
    R(1, 1 + tw, 2, 2, P || B); R(1, 3, 2, 3, P || B); R(2, 6, 2, 2, P || B); // хвост трубой
    R(3, 7, 10, 4, B); R(4, 6, 8, 1, B); R(4, 10, 8, 1, L);           // тело
    R(4, 11, 2, 3, P || D); R(7 + lg[0], 11, 2, 3, P || B); R(10 + lg[1], 11, 2, 3, P || D); R(12 - lg[1], 11, 2, 3, P || B); // лапы
    if (!P && Wh !== B) { R(12 - lg[1], 13, 2, 1, Wh); R(7 + lg[0], 13, 2, 1, Wh); }
    R(12, 3, 6, 5, B); R(12, 1, 2, 2, P || B); R(16, 1, 2, 2, P || B); R(13, 2, 1, 1, '#e8a0b0'); // голова, уши
    if (P) R(14, 4, 4, 3, P);
    if (!P && Wh !== B) R(15, 6, 3, 2, Wh);
    R(16, 4, 1, 1, E); R(17, 6, 1, 1, '#e8708a');
    if (C.stripes) { R(5, 7, 1, 3, C.stripes); R(7, 6, 1, 3, C.stripes); R(9, 7, 1, 3, C.stripes); R(14, 3, 1, 1, C.stripes); R(1, 4, 2, 1, C.stripes); }
    if (C.patch1) { R(5, 7, 3, 2, C.patch1); R(9, 8, 2, 2, C.patch2); R(12, 3, 2, 2, C.patch2); R(15, 3, 2, 1, C.patch1); }
  }
  const petCache = new Map();
  function buildPet(pet) {
    const p = normPet(pet); if (p.type === 'none') return null;
    const key = p.type + ':' + p.color; if (petCache.has(key)) return petCache.get(key);
    const C = (PET_COLORS[p.type].find(c => c[0] === p.color) || PET_COLORS[p.type][0])[3];
    const dr = p.type === 'dog' ? drawDog : drawCat, W = 21, H = 16;
    const mk = (f, pose, wag) => petCanvas(W, H, R => dr((a, b, w, h, c) => R(a + 1, b + 1, w, h, c), C, f, pose, wag));
    const flip = c => { const d = document.createElement('canvas'); d.width = c.width; d.height = c.height; const x = d.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return d; };
    const F = { right: [0, 1, 2, 3].map(f => mk(f, 'walk')), wagR: [0, 1].map(f => mk(f, 'walk', true)), sitR: mk(0, 'sit'), w: W, h: H, type: p.type };
    F.left = F.right.map(flip); F.wagL = F.wagR.map(flip); F.sitL = flip(F.sitR);
    petCache.set(key, F); return F;
  }
  // сколько героев можно в подарке: для пары — 1–2, для друзей — до MAX_HEROES
  const MAX_HEROES = 6;
  function heroLimit(mode) { return mode === 'friends' ? MAX_HEROES : 2; }
  function heroCount(n, mode) { n = Math.round(Number(n)) || 2; return Math.max(1, Math.min(heroLimit(mode), n)); }
  // расстановка героев и питомца на превью — анкета и студия рисуют одинаково (сцена 5:3)
  function lineup(n, pet) {
    n = Math.max(1, Math.min(MAX_HEROES, n | 0)); const w = n <= 2 ? 100 : n <= 4 ? 130 : 160, h = Math.round(w * .6), dy = h - 60; let xs, px;
    if (n === 1) { xs = [pet ? 28 : 39]; px = 58; }
    else if (n === 2) { const x0 = pet ? 12 : 22; xs = [x0, x0 + 32]; px = 76; }
    else { const pw = pet ? 25 : 0, step = Math.min(28, (w - 10 - 22 - pw) / (n - 1)), tot = step * (n - 1) + 22 + pw, x0 = (w - tot) / 2;
      xs = Array.from({ length: n }, (_, k) => Math.round(x0 + k * step)); px = Math.round(x0 + step * (n - 1) + 22 + 3); }
    return { w, h, xs, px, heroY: 18 + dy, petY: 36 + dy, groundY: 44 + dy, shadowY: 50 + dy };
  }
  root.PixelChars = { build, normalize, random, OPTIONS, SKINS, PALETTE, buildPet, normPet, PET_COLORS, PET_TYPES, MAX_HEROES, heroLimit, heroCount, lineup };
})(window);
