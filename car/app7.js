/* ===== speed · core: state, save, helpers, procedural textures ===== */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const fmt = (n) => Math.round(n).toLocaleString('ar-EG');

/* ---------- save ---------- */
const KEY = 'speed.save.v1';
const DEF = {
  ver: 1,
  coins: 250,
  owned: ['sedan'],
  sel: 'sedan',
  colors: {},
  wheels: {},
  damage: {},
  best: {},
  upgrades: {},
  theme: 'city',
  carTheme: {}
};
let S = JSON.parse(JSON.stringify(DEF));

function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') S = Object.assign({}, DEF, o);
    }
  } catch (e) {}
  if (!Array.isArray(S.owned) || !S.owned.length) S.owned = ['sedan'];
  if (!S.damage || typeof S.damage !== 'object') S.damage = {};
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function addCoins(n) { S.coins = Math.max(0, Math.round(S.coins + n)); save(); syncCoins(); }
function syncCoins() {
  ['cHome', 'cGarage', 'cRoads', 'cService', 'cShop', 'hCoins'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = fmt(S.coins);
  });
}

/* ---------- damage ---------- */
function dmgOf(id) {
  const d = S.damage[id] || {};
  return { engine: clamp(d.engine || 0, 0, 100), tires: clamp(d.tires || 0, 0, 100), body: clamp(d.body || 0, 0, 100) };
}
function dmgTotal(id) { const d = dmgOf(id); return d.engine + d.tires + d.body; }
function repairCost(id) { return Math.round(dmgTotal(id) * 2.6) + (dmgTotal(id) > 0 ? 40 : 0); }
function addDamage(id, e, t, b) {
  const d = dmgOf(id);
  S.damage[id] = { engine: clamp(d.engine + e, 0, 100), tires: clamp(d.tires + t, 0, 100), body: clamp(d.body + b, 0, 100) };
  save();
}
/* performance multipliers from wear */
function perfOf(id) {
  const d = dmgOf(id);
  return {
    speed: 1 - 0.22 * (d.engine / 100) - 0.06 * (d.body / 100),
    steer: 1 - 0.30 * (d.tires / 100),
    dmg: d
  };
}

/* ---------- screens ---------- */
const SCREENS = ['scrHome', 'scrGarage', 'scrRoads', 'scrService', 'scrOver', 'scrPause', 'scrAbout'];
function show(id) {
  SCREENS.forEach((s) => { const el = document.getElementById(s); if (el) el.classList.toggle('hide', s !== id); });
  const hud = document.getElementById('hud');
  if (hud) hud.classList.toggle('hide', id !== null);
}
function hideAll() { show('__none__'); }

/* ---------- toast ---------- */
let toastT = 0;
function toast(msg, ms) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), ms || 1500);
}
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {} }

/* ---------- procedural textures (no downloads) ---------- */
function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c: c, g: c.getContext('2d') };
}
function texFrom(c, rx, ry) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx || 1, ry || 1);
  t.anisotropy = 4;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function texAsphalt(base) {
  const { c, g } = canvas2d(256, 256);
  g.fillStyle = base || '#1b1d24';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const a = Math.random() * 0.10;
    g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
    const s = Math.random() < 0.85 ? 1.3 : 2.4;
    g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.22).toFixed(3) + ')';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2.2, 2.2);
  }
  return texFrom(c, 3, 3);
}


function texAsphaltNormal(size) {
  const S = size || 256;
  const o = canvas2d(S, S), c = o.c, g = o.g;
  const h = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) h[i] = Math.random() * 0.4;
  for (let pass = 0; pass < 3; pass++) {
    const t = h.slice();
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const xm = (x - 1 + S) % S, xp = (x + 1) % S, ym = (y - 1 + S) % S, yp = (y + 1) % S;
        h[y * S + x] = (t[y * S + xm] + t[y * S + xp] + t[ym * S + x] + t[yp * S + x]) * 0.25;
      }
    }
  }
  for (let i = 0; i < S * S; i++) h[i] += Math.random() * 0.22;
  const img = g.createImageData(S, S), d = img.data, k = 2.4;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const xm = (x - 1 + S) % S, xp = (x + 1) % S, ym = (y - 1 + S) % S, yp = (y + 1) % S;
      const nx = -(h[y * S + xp] - h[y * S + xm]) * k;
      const ny = -(h[yp * S + x] - h[ym * S + x]) * k;
      const l = Math.sqrt(nx * nx + ny * ny + 1);
      const p = (y * S + x) * 4;
      d[p] = (nx / l * 0.5 + 0.5) * 255;
      d[p + 1] = (ny / l * 0.5 + 0.5) * 255;
      d[p + 2] = (1 / l * 0.5 + 0.5) * 255;
      d[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function texDash() {
  const { c, g } = canvas2d(64, 256);
  g.clearRect(0, 0, 64, 256);
  const grd = g.createLinearGradient(20, 0, 44, 0);
  grd.addColorStop(0, 'rgba(255,255,255,.55)');
  grd.addColorStop(0.5, 'rgba(255,255,255,.95)');
  grd.addColorStop(1, 'rgba(255,255,255,.55)');
  g.fillStyle = grd;
  g.fillRect(21, 8, 22, 150);
  const t = texFrom(c, 1, 1);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function texWindows(tint) {
  const SZ = 512;
  const { c, g } = canvas2d(SZ, SZ);
  g.fillStyle = tint || '#0e1119';
  g.fillRect(0, 0, SZ, SZ);
  const cols = 12, rows = 16;
  const cw = SZ / cols, ch = SZ / rows;
  /* horizontal floor bands so each storey reads */
  for (let y = 0; y < rows; y++) {
    g.fillStyle = 'rgba(255,255,255,.035)';
    g.fillRect(0, y * ch, SZ, 1.5);
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(0, y * ch + ch - 3, SZ, 3);
  }
  for (let y = 0; y < rows; y++) {
    const floorLit = Math.random() < 0.12;
    for (let x = 0; x < cols; x++) {
      const ww = cw * 0.56, wh = ch * 0.44;
      const wx = x * cw + (cw - ww) / 2, wy = y * ch + (ch - wh) / 2;
      /* dark mullion frame */
      g.fillStyle = 'rgba(0,0,0,.62)';
      g.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
      /* sill shadow under every window */
      const sh = g.createLinearGradient(0, wy + wh + 2, 0, wy + wh + 11);
      sh.addColorStop(0, 'rgba(0,0,0,.55)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh;
      g.fillRect(wx - 3, wy + wh + 2, ww + 6, 9);
      const on = floorLit ? 0.9 : Math.random();
      if (on > 0.5) {
        const warm = Math.random() < 0.68;
        const a = 0.45 + Math.random() * 0.55;
        const grad = g.createLinearGradient(wx, wy, wx, wy + wh);
        if (warm) {
          grad.addColorStop(0, 'rgba(255,226,170,' + a + ')');
          grad.addColorStop(1, 'rgba(255,186,110,' + a * 0.75 + ')');
        } else {
          grad.addColorStop(0, 'rgba(190,225,255,' + a + ')');
          grad.addColorStop(1, 'rgba(120,175,240,' + a * 0.8 + ')');
        }
        g.fillStyle = grad;
        g.fillRect(wx, wy, ww, wh);
        /* window cross bars */
        g.fillStyle = 'rgba(10,12,18,.5)';
        g.fillRect(wx + ww * 0.48, wy, ww * 0.05, wh);
      } else {
        const grad2 = g.createLinearGradient(wx, wy, wx, wy + wh);
        grad2.addColorStop(0, 'rgba(120,150,190,.16)');
        grad2.addColorStop(1, 'rgba(40,60,90,.10)');
        g.fillStyle = grad2;
        g.fillRect(wx, wy, ww, wh);
      }
    }
  }
  return texFrom(c, 1, 1);
}

/* highway gantry sign plate: dark green with white lettering bars + arrow */
function texRoadSign() {
  const { c, g } = canvas2d(256, 96);
  g.fillStyle = '#0f3d26';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = 'rgba(230,245,235,.9)';
  g.lineWidth = 3;
  g.strokeRect(5, 5, 246, 86);
  g.fillStyle = 'rgba(235,248,240,.92)';
  const rows = [[16, 14, 120], [16, 34, 92], [16, 54, 108], [16, 74, 60]];
  rows.forEach((r) => g.fillRect(r[0], r[1], r[2], 6));
  /* arrow */
  g.beginPath();
  g.moveTo(196, 48); g.lineTo(232, 48);
  g.lineWidth = 7; g.strokeStyle = 'rgba(235,248,240,.92)'; g.stroke();
  g.beginPath(); g.moveTo(232, 48); g.lineTo(218, 38); g.lineTo(218, 58); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

/* soft round blob used for contact shadows / light pools */
function texBlob() {
  const { c, g } = canvas2d(128, 128);
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, 'rgba(0,0,0,.55)');
  rg.addColorStop(0.55, 'rgba(0,0,0,.28)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
function texGlow(color) {
  const { c, g } = canvas2d(128, 128);
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  rg.addColorStop(0, color || 'rgba(255,235,180,1)');
  rg.addColorStop(0.35, 'rgba(255,225,160,.55)');
  rg.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

/* small sky gradient for the environment map */

function texEnvCity() {
  const o = canvas2d(512, 256), c = o.c, g = o.g;
  const lg = g.createLinearGradient(0, 0, 0, 256);
  lg.addColorStop(0, '#0a1230');
  lg.addColorStop(0.45, '#26375c');
  lg.addColorStop(0.62, '#54658c');
  lg.addColorStop(1, '#0a0d14');
  g.fillStyle = lg; g.fillRect(0, 0, 512, 256);
  const rg = g.createRadialGradient(256, 168, 8, 256, 168, 215);
  rg.addColorStop(0, 'rgba(255,214,150,.8)');
  rg.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 512, y = 148 + Math.random() * 92, r = 2 + Math.random() * 7;
    const cg = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = Math.random() < 0.7;
    cg.addColorStop(0, warm ? 'rgba(255,232,182,.95)' : 'rgba(168,208,255,.95)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg;
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

function texSky(top, bottom) {
  const { c, g } = canvas2d(16, 128);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, top);
  grd.addColorStop(0.55, bottom);
  grd.addColorStop(1, '#05060a');
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
/* ===== speed · cars: catalog + procedural car models ===== */
'use strict';

/* color swatches: {hex, price} — first one is always free */
const SWATCH = {
  silver: { hex: 0xa2adc2, price: 0 },
  white: { hex: 0xf2f4f8, price: 60 },
  black: { hex: 0x14161c, price: 60 },
  red: { hex: 0xd8203a, price: 90 },
  blue: { hex: 0x1f4fb0, price: 90 },
  green: { hex: 0x1f7a4d, price: 90 },
  orange: { hex: 0xe8721c, price: 110 },
  purple: { hex: 0x5b2a86, price: 130 },
  gold: { hex: 0xc9a227, price: 180 },
  cyan: { hex: 0x17b6c9, price: 150 }
};
const WHEELS = [
  { id: 'stock', name: 'ستوك', rim: 0xb9c0cc, size: 1.0, price: 0 },
  { id: 'sport', name: 'سبورت', rim: 0x2b2f38, size: 1.08, price: 80 },
  { id: 'gold', name: 'ذهبي', rim: 0xd9b45a, size: 1.06, price: 160 }
];

const CARS = [
  { id: 'sedan', name: 'سيدان المدينة', type: 'sedan', price: 0, len: 4.55, wid: 1.82, ride: 0.30, roof: 'sedan', grille: 'wide', lamp: 'strip', rim: 'spoke5',
    colors: ['silver', 'white', 'black', 'blue', 'red'], tag: 'بداية هادية' },
  { id: 'taxi', name: 'تاكسي', type: 'sedan', price: 300, len: 4.6, wid: 1.84, ride: 0.31, roof: 'sedan', grille: 'wide', lamp: 'round', rim: 'dish',
    colors: ['gold', 'white', 'silver'], tag: 'شغل البلد' },
  { id: 'mini', name: 'ميني', type: 'hatch', price: 420, len: 3.35, wid: 1.62, ride: 0.26, roof: 'hatch', grille: 'slit', lamp: 'round', rim: 'spoke5',
    colors: ['red', 'cyan', 'white', 'black'], tag: 'أصغر عربية' },
  { id: 'hatch', name: 'هاتشباك', type: 'hatch', price: 550, len: 3.95, wid: 1.74, ride: 0.28, roof: 'hatch', grille: 'mesh', lamp: 'strip', rim: 'spoke5',
    colors: ['red', 'white', 'cyan', 'black', 'orange'], tag: 'خفيفة وسريعة' },
  { id: 'van', name: 'فان', type: 'van', price: 900, len: 4.9, wid: 1.9, ride: 0.36, roof: 'van', grille: 'wide', lamp: 'strip', rim: 'dish',
    colors: ['white', 'silver', 'blue'], tag: 'شنطة كبيرة' },
  { id: 'pickup', name: 'بيك أب', type: 'pickup', price: 1100, len: 5.1, wid: 1.96, ride: 0.40, roof: 'pickup', grille: 'mesh', lamp: 'quad', rim: 'mesh',
    colors: ['green', 'silver', 'orange', 'black', 'white'], tag: 'حوض ورا' },
  { id: 'sport', name: 'سبورت', type: 'sport', price: 1200, len: 4.5, wid: 1.88, ride: 0.22, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'turbine',
    colors: ['red', 'black', 'orange', 'white', 'gold'], tag: 'أسرع في اللف' },
  { id: 'wagon', name: 'واجن', type: 'sedan', price: 1400, len: 4.8, wid: 1.84, ride: 0.30, roof: 'wagon', grille: 'wide', lamp: 'strip', rim: 'spoke5',
    colors: ['silver', 'green', 'black', 'blue'], tag: 'عائلية وطويلة' },
  { id: 'suv', name: 'SUV', type: 'suv', price: 1500, len: 4.85, wid: 1.95, ride: 0.44, roof: 'suv', grille: 'mesh', lamp: 'quad', rim: 'mesh',
    colors: ['black', 'silver', 'green', 'blue', 'white'], tag: 'عالية وثابتة' },
  { id: 'muscle', name: 'ماسل', type: 'muscle', price: 1900, len: 4.75, wid: 1.92, ride: 0.24, roof: 'muscle', grille: 'mesh', lamp: 'quad', rim: 'dish',
    colors: ['black', 'red', 'purple', 'gold', 'white'], tag: 'صوت وحش' },
  { id: 'hothatch', name: 'هوت هاتش', type: 'hatch', price: 2050, len: 4.0, wid: 1.78, ride: 0.24, roof: 'hatch', grille: 'mesh', lamp: 'strip', rim: 'turbine',
    colors: ['orange', 'red', 'white', 'cyan'], tag: 'شد ولف' },
  { id: 'coupe', name: 'كوبيه', type: 'sport', price: 2200, len: 4.62, wid: 1.84, ride: 0.24, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'spoke5',
    colors: ['black', 'red', 'silver', 'blue'], tag: 'سقف مايل' },
  { id: 'classic', name: 'كلاسيك', type: 'sedan', price: 2350, len: 4.9, wid: 1.86, ride: 0.36, roof: 'sedan', grille: 'round', lamp: 'round', rim: 'dish',
    colors: ['gold', 'green', 'white', 'red'], tag: 'شياكة قديمة' },
  { id: 'rally', name: 'رالي', type: 'hatch', price: 2500, len: 4.05, wid: 1.8, ride: 0.34, roof: 'hatch', grille: 'mesh', lamp: 'quad', rim: 'mesh',
    colors: ['blue', 'white', 'red'], tag: 'مطبات وتراب' },
  { id: 'offroad', name: 'أوف رود', type: 'suv', price: 2650, len: 4.7, wid: 1.98, ride: 0.58, roof: 'suv', grille: 'mesh', lamp: 'round', rim: 'mesh',
    colors: ['green', 'black', 'orange', 'silver'], tag: 'عالي عن الأرض' },
  { id: 'roadster', name: 'رودستر', type: 'sport', price: 2800, len: 4.15, wid: 1.8, ride: 0.22, roof: 'roadster', grille: 'slit', lamp: 'round', rim: 'turbine',
    colors: ['red', 'white', 'silver'], tag: 'مفتوحة' },
  { id: 'pickupxl', name: 'بيك أب كبير', type: 'pickup', price: 2950, len: 5.6, wid: 2.02, ride: 0.46, roof: 'pickup', grille: 'mesh', lamp: 'quad', rim: 'mesh',
    colors: ['black', 'silver', 'green'], tag: 'حوض ضخم' },
  { id: 'electric', name: 'كهربائية', type: 'sport', price: 3100, len: 4.7, wid: 1.86, ride: 0.24, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'dish',
    colors: ['cyan', 'white', 'black'], tag: 'صامتة وسريعة' },
  { id: 'minibus', name: 'ميني باص', type: 'van', price: 3300, len: 5.4, wid: 1.96, ride: 0.38, roof: 'van', grille: 'wide', lamp: 'strip', rim: 'dish',
    colors: ['white', 'blue', 'silver'], tag: 'نقل وشنط' },
  { id: 'police', name: 'شرطة', type: 'sedan', price: 3600, len: 4.8, wid: 1.88, ride: 0.28, roof: 'sedan', grille: 'wide', lamp: 'strip', rim: 'spoke5',
    colors: ['white', 'blue', 'black'], tag: 'لوحة وفلاشر' },
  { id: 'limo', name: 'ليموزين', type: 'sedan', price: 4300, len: 6.4, wid: 1.9, ride: 0.30, roof: 'wagon', grille: 'wide', lamp: 'strip', rim: 'dish',
    colors: ['black', 'white', 'gold'], tag: 'طويلة جدًا' },
  { id: 'truck', name: 'شاحنة', type: 'van', price: 4700, len: 6.0, wid: 2.1, ride: 0.5, roof: 'van', grille: 'mesh', lamp: 'quad', rim: 'mesh',
    colors: ['orange', 'blue', 'white'], tag: 'أكبر وزن' },
  { id: 'suvlux', name: 'SUV فخم', type: 'suv', price: 5400, len: 5.0, wid: 1.98, ride: 0.46, roof: 'suv', grille: 'mesh', lamp: 'strip', rim: 'turbine',
    colors: ['black', 'silver', 'white', 'gold'], tag: 'جلد وكشافات' },
  { id: 'coupesport', name: 'كوبيه سبورت', type: 'sport', price: 5900, len: 4.72, wid: 1.92, ride: 0.20, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'turbine',
    colors: ['red', 'gold', 'black'], tag: 'جنوط كبيرة' },
  { id: 'musclex', name: 'ماسل X', type: 'muscle', price: 6300, len: 4.85, wid: 1.96, ride: 0.22, roof: 'muscle', grille: 'mesh', lamp: 'quad', rim: 'dish',
    colors: ['black', 'red', 'purple'], tag: 'سكوب على الكبوت' },
  { id: 'sedanlux', name: 'سيدان فخم', type: 'sedan', price: 7100, len: 5.1, wid: 1.9, ride: 0.3, roof: 'sedan', grille: 'mesh', lamp: 'strip', rim: 'spoke5',
    colors: ['black', 'silver', 'white'], tag: 'هدوء وفخامة' },
  { id: 'supercar', name: 'سوبر كار', type: 'sport', price: 9000, len: 4.6, wid: 1.98, ride: 0.16, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'turbine',
    colors: ['gold', 'red', 'black', 'cyan'], tag: 'منخفضة أوي' },
  { id: 'hyper', name: 'هايبر', type: 'sport', price: 13000, len: 4.75, wid: 2.02, ride: 0.14, roof: 'coupe', grille: 'slit', lamp: 'strip', rim: 'turbine',
    colors: ['cyan', 'white', 'black'], tag: 'أسرع حاجة' },
  { id: 'legend', name: 'أسطورة', type: 'muscle', price: 17500, len: 4.95, wid: 2.0, ride: 0.2, roof: 'muscle', grille: 'mesh', lamp: 'quad', rim: 'dish',
    colors: ['gold', 'black', 'red'], tag: 'وحش الشارع' },
  { id: 'phantom', name: 'فانتوم', type: 'sedan', price: 24000, len: 5.6, wid: 1.94, ride: 0.28, roof: 'wagon', grille: 'mesh', lamp: 'strip', rim: 'turbine',
    colors: ['black', 'gold', 'white'], tag: 'أغلى عربية' }
];
const CAR_BY_ID = {};
CARS.forEach((c) => { CAR_BY_ID[c.id] = c; });

function carColor(id) {
  const c = CAR_BY_ID[id];
  const key = S.colors[id] || c.colors[0];
  return (SWATCH[key] || SWATCH.silver).hex;
}
function wheelOf(id) {
  const w = S.wheels[id] || 'stock';
  return WHEELS.find((x) => x.id === w) || WHEELS[0];
}

/* ---------- geometry helpers ---------- */
function taperBox(w, h, d, topX, topZ, topShiftZ) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * topX);
      p.setZ(i, p.getZ(i) * topZ + (topShiftZ || 0));
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/* rounded box: box with segments whose corners are pushed onto a rounded shell */
function roundBox(w, h, d, r, seg) {
  seg = seg || 3;
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const p = g.attributes.position;
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const cx = clamp(v.x, -hx, hx), cy = clamp(v.y, -hy, hy), cz = clamp(v.z, -hz, hz);
    const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    p.setXYZ(i, cx + (dx / len) * r, cy + (dy / len) * r, cz + (dz / len) * r);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function mesh(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}

/* merge every mesh under a group into one mesh per material (fewer draw calls) */
function mergeGeos(parts) {
  const groups = new Map();
  parts.forEach((p) => {
    const k = p.mat.uuid;
    if (!groups.has(k)) groups.set(k, { mat: p.mat, geos: [] });
    groups.get(k).geos.push(p.geo);
  });
  const out = [];
  groups.forEach((G) => {
    const pos = [], nor = [], uv = [], idx = [];
    let off = 0;
    G.geos.forEach((g) => {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ind = g.index;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0);
      }
      if (ind) { for (let i = 0; i < ind.count; i++) idx.push(ind.getX(i) + off); }
      else { for (let i = 0; i < p.count; i++) idx.push(i + off); }
      off += p.count;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, G.mat);
    m.castShadow = true;
    out.push(m);
  });
  return out;
}

/* build one car. opt: {color, wheel:{rim,size}, lights:bool, stripes:bool} */
function buildCar(spec, opt) {
  opt = opt || {};
  const col = opt.color != null ? opt.color : 0xcfd6e6;
  const wheel = opt.wheel || WHEELS[0];
  const L = spec.len, W = spec.wid, R = spec.ride;
  const grp = new THREE.Group();
  const tilt = new THREE.Group();          /* roll/pitch applied here */
  grp.add(tilt);

  const paint = new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.5, roughness: 0.30, envMapIntensity: 1.05,
    clearcoat: 0.9, clearcoatRoughness: 0.10 });
  const paintDark = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).multiplyScalar(0.55), metalness: 0.45,
    roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x070b12, metalness: 0.9, roughness: 0.03, transparent: true,
    opacity: 0.86, envMapIntensity: 2.4, clearcoat: 1.0, clearcoatRoughness: 0.02 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0c10, metalness: 0.05, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: wheel.rim, metalness: 1.0, roughness: 0.22 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, metalness: 1.0, roughness: 0.18 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe9b0, emissiveIntensity: 2.6, metalness: 0.2, roughness: 0.3 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2d2d, emissive: 0xd40000, emissiveIntensity: 2.2, metalness: 0.2, roughness: 0.4 });

  const roof = spec.roof || (spec.type === 'pickup' ? 'pickup' : spec.type === 'suv' ? 'suv' : spec.type === 'sport' ? 'coupe' : 'sedan');
  const BODY_H = { sedan: 0.62, hatch: 0.60, coupe: 0.52, sport: 0.52, muscle: 0.58, wagon: 0.64, suv: 0.74, pickup: 0.74, van: 0.82, roadster: 0.48 };
  const CAB_H = { sedan: 0.62, hatch: 0.62, coupe: 0.46, sport: 0.48, muscle: 0.54, wagon: 0.66, suv: 0.78, pickup: 0.66, van: 0.92, roadster: 0.34 };
  const CAB_L = { sedan: 0.44, hatch: 0.50, coupe: 0.42, sport: 0.40, muscle: 0.42, wagon: 0.54, suv: 0.50, pickup: 0.34, van: 0.56, roadster: 0.28 };
  const CAB_Z = { sedan: 0.07, hatch: 0.10, coupe: 0.09, sport: 0.09, muscle: 0.04, wagon: 0.02, suv: 0.03, pickup: 0.20, van: 0.0, roadster: 0.10 };
  const bodyH = spec.h != null ? spec.h : (BODY_H[roof] != null ? BODY_H[roof] : 0.62);
  const bodyY = R + bodyH / 2;

  /* main body */
  const bodyGeo = roundBox(W, bodyH, L, Math.min(0.22, bodyH * 0.38), 4);
  tilt.add(mesh(bodyGeo, paint, 0, bodyY, 0));

  /* lower skirt / sills */
  tilt.add(mesh(new THREE.BoxGeometry(W * 1.005, 0.16, L * 0.82), paintDark, 0, R + 0.06, 0));

  /* cabin */
  let cabLen = L * (CAB_L[roof] != null ? CAB_L[roof] : 0.44);
  let cabH = CAB_H[roof] != null ? CAB_H[roof] : 0.62;
  let cabZ = -L * (CAB_Z[roof] != null ? CAB_Z[roof] : 0.07);
  if (spec.cl != null) cabLen = L * spec.cl;
  if (spec.ch != null) cabH = spec.ch;
  if (spec.cz != null) cabZ = -L * spec.cz;

  const cabY = R + bodyH + cabH / 2 - 0.02;
  /* coupe / roadster get a sloping rear roof, vans and wagons a boxy one */
  const slope = roof === 'coupe' || roof === 'roadster' ? 0.62 : roof === 'muscle' ? 0.86 : 0.98;
  const cabGeo = slope < 0.97
    ? taperBox(W * 0.80, cabH, cabLen * 0.94, 0.90, slope, -cabLen * 0.06)
    : roundBox(W * 0.80, cabH, cabLen * 0.94, 0.18, 4);
  tilt.add(mesh(cabGeo, paint, 0, cabY, cabZ));

  /* windows: slightly inset dark boxes on the 4 sides of the cabin */
  const winT = 0.055;
  const winY = cabY + cabH * 0.06;
  const winH = cabH * 0.56;
  const sideW = new THREE.BoxGeometry(W * 0.845, winH, cabLen * 0.80);
  tilt.add(mesh(sideW, glass, 0, winY, cabZ));
  const windGeo = taperBox(W * 0.80, winH, 0.10, 0.92, 1, 0);
  tilt.add(mesh(windGeo, glass, 0, winY, cabZ + cabLen * 0.46));
  tilt.add(mesh(windGeo, glass, 0, winY, cabZ - cabLen * 0.46));

  /* roof */
  if (roof !== 'roadster') tilt.add(mesh(roundBox(W * 0.72, 0.09, cabLen * 0.78, 0.04, 2), paintDark, 0, cabY + cabH / 2 - 0.01, cabZ));

  /* hood + trunk hints */
  if (spec.type !== 'pickup') {
    tilt.add(mesh(roundBox(W * 0.86, 0.07, L * 0.18, 0.035, 2), paintDark, 0, R + bodyH + 0.01, L * 0.30));
  } else {
    /* open bed */
    const bedY = R + bodyH * 0.55;
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.92, 0.30, L * 0.44), paintDark, 0, bedY, L * 0.27));
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.80, 0.08, L * 0.40), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }), 0, bedY + 0.12, L * 0.27));
  }

  /* wheel arches + side crease */
  const wrA = 0.36 * (spec.type === 'suv' || spec.type === 'pickup' ? 1.12 : 1.0) * wheel.size;
  const wzA = L * 0.31;
  const archMat = new THREE.MeshStandardMaterial({ color: 0x0a0c11, roughness: 0.75, metalness: 0.2 });
  [[-1, wzA], [1, wzA], [-1, -wzA], [1, -wzA]].forEach((q) => {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(wrA * 1.12, wrA * 1.12, 0.10, 12, 1, true, 0, Math.PI), archMat);
    a.rotation.z = Math.PI / 2;
    a.rotation.y = Math.PI / 2;
    a.position.set(q[0] * (W / 2 - 0.02), R + 0.02, q[1]);
    tilt.add(a);
  });
  const crease = new THREE.Mesh(new THREE.BoxGeometry(W * 1.002, 0.035, L * 0.66), new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.5, metalness: 0.4 }));
  crease.position.set(0, R + bodyH * 0.62, -L * 0.02);
  tilt.add(crease);

  /* side mirrors + door shut lines + hood badge */
  [-1, 1].forEach((sx) => {
    tilt.add(mesh(new THREE.BoxGeometry(0.10, 0.10, 0.20), paintDark, sx * (W * 0.52), cabY - cabH * 0.18, cabZ + cabLen * 0.30));
    tilt.add(mesh(new THREE.BoxGeometry(0.03, 0.06, 0.02), paintDark, sx * (W * 0.46), cabY - cabH * 0.26, cabZ + cabLen * 0.34));
  });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x0a0c11, roughness: 0.6, metalness: 0.3 });
  [-1, 1].forEach((sx) => {
    tilt.add(mesh(new THREE.BoxGeometry(0.012, bodyH * 0.62, 0.02), lineMat, sx * (W / 2 + 0.002), R + bodyH * 0.52, -L * 0.06));
    tilt.add(mesh(new THREE.BoxGeometry(0.012, bodyH * 0.62, 0.02), lineMat, sx * (W / 2 + 0.002), R + bodyH * 0.52, L * 0.12));
  });
  tilt.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), chrome, 0, R + bodyH + 0.035, L * 0.26));

  /* bumpers */
  tilt.add(mesh(new THREE.BoxGeometry(W * 0.96, 0.20, 0.16), chrome, 0, R + 0.20, L / 2 - 0.04));
  tilt.add(mesh(new THREE.BoxGeometry(W * 0.96, 0.20, 0.16), chrome, 0, R + 0.20, -L / 2 + 0.04));

  /* head lights (front = +Z) — style per model */
  const hx = W * 0.34;
  const lampStyle = spec.lamp || 'strip';
  if (lampStyle === 'round') {
    [-hx, hx].forEach((sx) => {
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.10, 12), lightMat);
      c1.rotation.x = Math.PI / 2;
      c1.position.set(sx, R + bodyH * 0.74, L / 2 - 0.02);
      tilt.add(c1);
      const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 6, 14), chrome);
      ringG.position.set(sx, R + bodyH * 0.74, L / 2 - 0.01);
      tilt.add(ringG);
    });
  } else if (lampStyle === 'quad') {
    [-hx - 0.08, -hx + 0.14, hx - 0.14, hx + 0.08].forEach((sx) => {
      tilt.add(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.08), lightMat, sx, R + bodyH * 0.72, L / 2 - 0.01));
    });
  } else {
    tilt.add(mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), lightMat, -hx, R + bodyH * 0.72, L / 2 - 0.01));
    tilt.add(mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), lightMat, hx, R + bodyH * 0.72, L / 2 - 0.01));
  }
  /* tail lights */
  tilt.add(mesh(new THREE.BoxGeometry(0.30, 0.14, 0.07), tailMat, -hx, R + bodyH * 0.74, -L / 2 + 0.01));
  tilt.add(mesh(new THREE.BoxGeometry(0.30, 0.14, 0.07), tailMat, hx, R + bodyH * 0.74, -L / 2 + 0.01));

  /* plate + rear reflector strip */
  tilt.add(mesh(new THREE.BoxGeometry(0.46, 0.14, 0.03), new THREE.MeshStandardMaterial({ color: 0xe8eef7, roughness: 0.6 }),
    0, R + bodyH * 0.34, -L / 2 - 0.02));
  tilt.add(mesh(new THREE.BoxGeometry(W * 0.86, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.4, metalness: 0.6 }),
    0, R + bodyH * 0.52, -L / 2 - 0.015));

  /* grill — wide / mesh / slit / round */
  const grMat = new THREE.MeshStandardMaterial({ color: 0x0c0e13, metalness: 0.85, roughness: 0.38 });
  const grStyle = spec.grille || 'wide';
  if (grStyle === 'mesh') {
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.56, 0.24, 0.06), grMat, 0, R + bodyH * 0.54, L / 2 + 0.005));
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.58, 0.025, 0.05), chrome, 0, R + bodyH * 0.66, L / 2 + 0.012));
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.58, 0.025, 0.05), chrome, 0, R + bodyH * 0.42, L / 2 + 0.012));
  } else if (grStyle === 'slit') {
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.62, 0.07, 0.05), grMat, 0, R + bodyH * 0.5, L / 2 + 0.005));
  } else if (grStyle === 'round') {
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.30, 0.20, 0.05), grMat, 0, R + bodyH * 0.55, L / 2 + 0.005));
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.32, 0.02, 0.04), chrome, 0, R + bodyH * 0.63, L / 2 + 0.01));
  } else {
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.42, 0.18, 0.06), grMat, 0, R + bodyH * 0.55, L / 2 + 0.005));
  }

  /* sport spoiler */
  if (spec.type === 'sport' || spec.type === 'muscle') {
    tilt.add(mesh(new THREE.BoxGeometry(W * 0.78, 0.05, 0.28), paintDark, 0, R + bodyH + 0.30, -L / 2 + 0.22));
    tilt.add(mesh(new THREE.BoxGeometry(0.07, 0.28, 0.1), paintDark, -W * 0.32, R + bodyH + 0.16, -L / 2 + 0.24));
    tilt.add(mesh(new THREE.BoxGeometry(0.07, 0.28, 0.1), paintDark, W * 0.32, R + bodyH + 0.16, -L / 2 + 0.24));
  }
  /* suv roof rails */
  if (spec.type === 'suv') {
    tilt.add(mesh(new THREE.BoxGeometry(0.06, 0.06, cabLen * 0.8), chrome, -W * 0.30, cabY + cabH / 2 + 0.05, cabZ));
    tilt.add(mesh(new THREE.BoxGeometry(0.06, 0.06, cabLen * 0.8), chrome, W * 0.30, cabY + cabH / 2 + 0.05, cabZ));
  }

  /* wheels */
  const wheels = [];
  const wr = 0.36 * (spec.type === 'suv' || spec.type === 'pickup' ? 1.12 : 1.0) * wheel.size;
  const wz = L * 0.31, wx = W / 2 - 0.06;
  [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]].forEach((p) => {
    const g = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, 0.26, 14), rubber);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    g.add(tyre);
    /* rim: hub + 5 spokes, merged into one mesh */
    const rimParts = [];
    const hub = new THREE.CylinderGeometry(wr * 0.20, wr * 0.20, 0.30, 10);
    hub.rotateZ(Math.PI / 2);
    rimParts.push({ geo: hub, mat: rimMat });
    const disc = new THREE.CylinderGeometry(wr * 0.60, wr * 0.60, 0.06, 16);
    disc.rotateZ(Math.PI / 2);
    rimParts.push({ geo: disc, mat: rimMat });
    const rimStyle = spec.rim || 'spoke5';
    const spokeCount = rimStyle === 'mesh' ? 10 : rimStyle === 'turbine' ? 7 : 5;
    if (rimStyle === 'dish') {
      const d2 = new THREE.CylinderGeometry(wr * 0.78, wr * 0.78, 0.05, 18);
      d2.rotateZ(Math.PI / 2);
      rimParts.push({ geo: d2, mat: rimMat });
    } else {
      for (let s = 0; s < spokeCount; s++) {
        const thin = rimStyle === 'mesh' ? 0.035 : 0.055;
        const sp = new THREE.BoxGeometry(thin, wr * (rimStyle === 'turbine' ? 0.98 : 0.92), 0.10);
        sp.rotateX((s / spokeCount) * Math.PI * 2);
        if (rimStyle === 'turbine') sp.rotateZ(0.22);
        sp.translate(0.02, 0, 0);
        rimParts.push({ geo: sp, mat: rimMat });
      }
    }
    mergeGeos(rimParts).forEach((m) => { m.castShadow = true; g.add(m); });
    g.position.set(p[0], wr, p[1]);
    tilt.add(g);
    wheels.push(g);
  });

  /* soft contact shadow (cheap, no shadow map needed on traffic) */
  if (opt.blob) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, L * 1.15),
      new THREE.MeshBasicMaterial({ map: texBlob(), transparent: true, depthWrite: false, opacity: 0.32 }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    grp.add(sh);
  }

  if (opt.merge) {
    tilt.updateMatrixWorld(true);
    const parts = [];
    tilt.traverse((o) => {
      if (o.isMesh) {
        const g = o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        parts.push({ geo: g, mat: o.material });
      }
    });
    while (tilt.children.length) tilt.remove(tilt.children[0]);
    mergeGeos(parts).forEach((m) => tilt.add(m));
    wheels.length = 0;
  }

  grp.userData = {
    tilt: tilt, wheels: wheels,
    dims: { halfW: W / 2, halfL: L / 2, len: L, wid: W },
    headMat: lightMat, tailMat: tailMat
  };
  return grp;
}

/* yellow oncoming traffic variants */
const TRAFFIC_TYPES = [
  { id: 'taxi', type: 'sedan', len: 4.5, wid: 1.94, ride: 0.30, colors: ['#f5c518'] },
  { id: 'van', type: 'suv', len: 5.0, wid: 2.04, ride: 0.40, colors: ['#e8b81c'] },
  { id: 'pick', type: 'pickup', len: 5.2, wid: 2.02, ride: 0.42, colors: ['#f0c24a'] },
  { id: 'hatch2', type: 'hatch', len: 4.0, wid: 1.84, ride: 0.28, colors: ['#ffd23f'] },
  { id: 'musc2', type: 'muscle', len: 4.8, wid: 2.04, ride: 0.26, colors: ['#e0a91b'] }
];
/* ===== speed · world: themes, road, scenery ===== */
'use strict';

const THEMES = {
  city: {
    id: 'city', name: 'ليل المدينة', desc: 'نور وناطحات سحاب', scenery: 'city',
    sky: ['#0a1330', '#243354'], fog: 0x1d2a4a, fogNear: 120, fogFar: 560,
    road: '#262a33', ground: 0x1d2430, sun: '#cfe0ff', amb: 0.46, dir: 1.18,
    dirPos: [-40, 60, 30], glow: 'rgba(210,225,255,.85)', pools: true, accent: '#8fb6ff'
  },
  desert: {
    id: 'desert', name: 'صحرا', desc: 'شمس وغبار', scenery: 'desert',
    sky: ['#7fb4e8', '#e8c9a0'], fog: 0xd9c3a1, fogNear: 40, fogFar: 240,
    road: '#3a3630', ground: 0xc9ab7e, sun: '#fff2d8', amb: 0.85, dir: 1.35,
    dirPos: [60, 80, 20], glow: 'rgba(255,240,200,.9)', pools: false, accent: '#e8b56a'
  },
  mountain: {
    id: 'mountain', name: 'جبل', desc: 'غروب وضباب', scenery: 'mountain',
    sky: ['#2a1b45', '#c4744f'], fog: 0x4a3550, fogNear: 25, fogFar: 170,
    road: '#232630', ground: 0x2f3a2c, sun: '#ffd9b0', amb: 0.6, dir: 0.9,
    dirPos: [-50, 45, -20], glow: 'rgba(255,210,170,.85)', pools: false, accent: '#c98bd6'
  },
  highway: {
    id: 'highway', name: 'طريق سريع', desc: 'سرعة وأضواء بعيدة', scenery: 'highway',
    sky: ['#04080f', '#141d33'], fog: 0x121a2b, fogNear: 170, fogFar: 720,
    road: '#17191f', ground: 0x131923, sun: '#bdd3ff', amb: 0.30, dir: 1.2,
    dirPos: [-30, 70, 40], glow: 'rgba(180,205,255,.8)', pools: true, accent: '#7fa8ff'
  },
  rain: {
    id: 'rain', name: 'مطر', desc: 'أسفلت مبلول وبرق', scenery: 'city', wet: true,
    sky: ['#060a12', '#1a2333'], fog: 0x18202e, fogNear: 55, fogFar: 360,
    road: '#14161c', ground: 0x161c26, sun: '#9fb6d8', amb: 0.28, dir: 0.85,
    dirPos: [-20, 50, 25], glow: 'rgba(150,180,230,.7)', pools: true, accent: '#6fa8ff'
  },
  cityday: { id: 'cityday', name: 'مدينة نهار', desc: 'شمس وناس', scenery: 'city',
    sky: ['#5b93d6', '#cfe3f5'], fog: 0xb9cbe0, fogNear: 170, fogFar: 720,
    road: '#3a3d44', ground: 0x5c636e, sun: '#fff6e0', amb: 0.95, dir: 1.55,
    dirPos: [50, 90, 30], glow: 'rgba(255,250,230,.9)', pools: false, accent: '#ffd9a0', gcol: 0x5c636e
  },
  desertnight: { id: 'desertnight', name: 'صحرا بالليل', desc: 'قمر ورمل بارد', scenery: 'desert',
    sky: ['#04081a', '#1b2440'], fog: 0x121a2c, fogNear: 80, fogFar: 430,
    road: '#22242c', ground: 0x2c2a24, sun: '#9fb6e8', amb: 0.24, dir: 0.6,
    dirPos: [-30, 70, 30], glow: 'rgba(190,210,255,.75)', pools: true, accent: '#8fa8ff', gcol: 0x2c2a24
  },
  mountaindawn: { id: 'mountaindawn', name: 'جبل الفجر', desc: 'ضباب وردي', scenery: 'mountain',
    sky: ['#2a2450', '#e8a273'], fog: 0x5b4661, fogNear: 35, fogFar: 210,
    road: '#262931', ground: 0x33382f, sun: '#ffd2b0', amb: 0.5, dir: 1.0,
    dirPos: [40, 40, -20], glow: 'rgba(255,200,160,.85)', pools: false, accent: '#e8a273', gcol: 0x33382f
  },
  tunnel: { id: 'tunnel', name: 'نفق', desc: 'أضواء ومسافة', scenery: 'tunnel',
    sky: ['#03050a', '#080c12'], fog: 0x080c12, fogNear: 30, fogFar: 250,
    road: '#1c1e24', ground: 0x0d1016, sun: '#cfe0ff', amb: 0.16, dir: 0.3,
    dirPos: [-20, 40, 20], glow: 'rgba(255,225,170,.85)', pools: true, accent: '#ffcf80', gcol: 0x0d1016
  },
  seabridge: { id: 'seabridge', name: 'جسر البحر', desc: 'ميه ونجوم', scenery: 'sea',
    sky: ['#061229', '#24507e'], fog: 0x122639, fogNear: 150, fogFar: 620,
    road: '#22262e', ground: 0x0a2740, sun: '#cfe0ff', amb: 0.34, dir: 0.85,
    dirPos: [-40, 60, 30], glow: 'rgba(170,210,255,.8)', pools: true, accent: '#7fc8ff', gcol: 0x0a2740
  },
  industrial: { id: 'industrial', name: 'منطقة صناعية', desc: 'مواسير ودخان', scenery: 'industrial',
    sky: ['#12141c', '#3a3040'], fog: 0x2a2530, fogNear: 90, fogFar: 430,
    road: '#24262c', ground: 0x2a2c30, sun: '#ffd9b0', amb: 0.3, dir: 0.95,
    dirPos: [30, 60, 20], glow: 'rgba(255,200,150,.75)', pools: true, accent: '#ffb066', gcol: 0x2a2c30
  },
  village: { id: 'village', name: 'قرى', desc: 'بيوت ونخل', scenery: 'village',
    sky: ['#0d1526', '#2a3b52'], fog: 0x1e2a38, fogNear: 70, fogFar: 390,
    road: '#26262a', ground: 0x33342c, sun: '#ffe9c0', amb: 0.34, dir: 1.05,
    dirPos: [-30, 55, 25], glow: 'rgba(255,220,170,.8)', pools: true, accent: '#ffcf8a', gcol: 0x33342c
  },
  coastal: { id: 'coastal', name: 'ساحل', desc: 'بحر وشمس', scenery: 'sea',
    sky: ['#12324f', '#8fc0e0'], fog: 0x2a4a63, fogNear: 160, fogFar: 660,
    road: '#2c2f36', ground: 0x3a5a55, sun: '#fff6e0', amb: 0.72, dir: 1.3,
    dirPos: [60, 70, 20], glow: 'rgba(255,245,210,.85)', pools: false, accent: '#ffd9a0', gcol: 0x3a5a55
  },
  forest: { id: 'forest', name: 'غابة ضباب', desc: 'شجر وضباب', scenery: 'forest',
    sky: ['#0b1410', '#22302a'], fog: 0x1b2a24, fogNear: 35, fogFar: 230,
    road: '#232622', ground: 0x233026, sun: '#cfe8d0', amb: 0.42, dir: 0.7,
    dirPos: [-30, 45, 20], glow: 'rgba(200,235,210,.7)', pools: false, accent: '#9fd8b0', gcol: 0x233026
  },
  storm: { id: 'storm', name: 'عاصفة', desc: 'مطر وبرق', scenery: 'city', wet: true,
    sky: ['#04060b', '#121a26'], fog: 0x0e141d, fogNear: 25, fogFar: 200,
    road: '#191b21', ground: 0x141a22, sun: '#8fa8d8', amb: 0.18, dir: 0.45,
    dirPos: [-20, 50, 25], glow: 'rgba(150,180,230,.7)', pools: true, accent: '#7fa8ff', gcol: 0x141a22
  }
};
const THEME_LIST = ['city', 'cityday', 'rain', 'storm', 'highway', 'tunnel', 'seabridge', 'coastal',
  'desert', 'desertnight', 'mountain', 'mountaindawn', 'forest', 'industrial', 'village'];


const WORLD = {
  scene: null, theme: null, root: null, fields: [], road: null,
  sky: null, sun: null, lights: {}, fog: null, scrollT: 0, dist: 0
};

function skyMaterial(top, bottom, glow) {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(top) },
      bot: { value: new THREE.Color(bottom) },
      glow: { value: new THREE.Color(glow || '#8fb6ff') }
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 glow; varying vec3 vP;' +
      'void main(){ vec3 n = normalize(vP); float h = n.y;' +
      ' float t = clamp(h*1.55+0.16, 0.0, 1.0);' +
      ' vec3 col = mix(bot, top, t);' +
      ' float band = pow(max(0.0, 1.0 - abs(h)*2.4), 3.0);' +
      ' col += glow * band * 0.45;' +
      ' float haze = pow(max(0.0, 1.0 - abs(h)*7.0), 2.0);' +
      ' col += glow * haze * 0.12;' +
      ' gl_FragColor = vec4(col, 1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false
  });
}

function makeField(geo, mat, n, spawnFn) {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  const st = [];
  for (let i = 0; i < n; i++) st.push(spawnFn(i, true));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  function write(i) {
    const o = st[i];
    e.set(0, o.ry || 0, 0);
    q.setFromEuler(e);
    v.set(o.x, o.y || 0, o.z);
    s.set(o.sx || 1, o.sy || 1, o.sz || 1);
    m.compose(v, q, s);
    im.setMatrixAt(i, m);
  }
  for (let i = 0; i < n; i++) write(i);
  im.instanceMatrix.needsUpdate = true;
  return { im: im, st: st, write: write };
}

function buildWorld(scene, themeId) {
  WORLD.scene = scene;
  WORLD.theme = THEMES[themeId] || THEMES.city;
  const T = WORLD.theme;

  if (WORLD.root) {
    scene.remove(WORLD.root);
    WORLD.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  WORLD.root = new THREE.Group();
  WORLD.fields = [];
  scene.add(WORLD.root);

  scene.fog = new THREE.Fog(T.fog, T.fogNear, T.fogFar);
  scene.background = new THREE.Color(T.fog);

  /* ---- lights ---- */
  Object.keys(WORLD.lights).forEach((k) => { if (WORLD.lights[k]) scene.remove(WORLD.lights[k]); });
  const hemi = new THREE.HemisphereLight(new THREE.Color(T.sky[0]), new THREE.Color(T.ground), T.amb);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(new THREE.Color(T.sun), T.dir);
  dir.position.set(T.dirPos[0], T.dirPos[1], T.dirPos[2]);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  const sc = dir.shadow.camera;
  sc.left = -26; sc.right = 26; sc.top = 30; sc.bottom = -18; sc.near = 1; sc.far = 160;
  dir.shadow.bias = -0.0012;
  dir.shadow.normalBias = 0.02;
  dir.shadow.radius = 3.5;
  scene.add(dir);
  scene.add(dir.target);
  WORLD.lights = { hemi: hemi, dir: dir };

  /* ---- sky ---- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), skyMaterial(T.sky[0], T.sky[1], T.accent));
  WORLD.root.add(sky);
  WORLD.sky = sky;

  /* simple stars (one draw call) — only for night skies */
  if (!T.day) {
    const N = 420, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.72 + 0.04;
      const r = 470;
      pos[i * 3] = Math.cos(u) * Math.sin(v) * r;
      pos[i * 3 + 1] = Math.cos(v) * r;
      pos[i * 3 + 2] = Math.sin(u) * Math.sin(v) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false, depthWrite: false });
    const starField = new THREE.Points(sg, sm);
    WORLD.root.add(starField);
  }

  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: texGlow(T.glow), transparent: true, depthWrite: false, fog: false }));
  sunSpr.scale.set(120, 120, 1);
  sunSpr.position.set(T.dirPos[0] * 4, Math.max(40, T.dirPos[1] * 2.2), T.dirPos[2] * 4);
  WORLD.root.add(sunSpr);
  WORLD.sun = sunSpr;

  /* ---- ground ---- */
  const gTex = texAsphalt('#2a2c33');
  gTex.repeat.set(60, 60);
  const gCol = T.gcol != null ? T.gcol : (T.id === 'city' ? 0x252d3d : T.id === 'highway' ? 0x1b2028 : T.id === 'rain' ? 0x171c24 : T.ground);
  const gMat = new THREE.MeshStandardMaterial({ color: gCol, roughness: 0.99, metalness: 0.0, map: gTex, envMapIntensity: 0.06 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), gMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.03, 200);
  ground.receiveShadow = true;
  WORLD.root.add(ground);

  /* ---- road ---- */
  const ROAD_W = 14, ROAD_LEN = 760, ROAD_Z = 300;
  const asTex = texAsphalt(T.road);
  asTex.repeat.set(4, 76);
  const asN = texAsphaltNormal(256);
  asN.repeat.set(4, 76);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: asTex, normalMap: asN,
    normalScale: new THREE.Vector2(1.35, 1.35), roughness: 0.5, metalness: 0.14, envMapIntensity: 0.7 });
  if (T.wet) { roadMat.roughness = 0.38; roadMat.metalness = 0.42; roadMat.envMapIntensity = 0.9; roadMat.color.setHex(0x9aa2b0); }
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, ROAD_LEN), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, ROAD_Z);
  road.receiveShadow = true;
  WORLD.root.add(road);
  WORLD.road = road;
  WORLD.roadTex = asTex;

  /* edge lines */
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6ff, emissive: 0x333a4a, roughness: 0.5 });
  [-1, 1].forEach((sgn) => {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.22, ROAD_LEN), edgeMat);
    e.rotation.x = -Math.PI / 2;
    e.position.set(sgn * (ROAD_W / 2 - 0.28), 0.012, ROAD_Z);
    WORLD.root.add(e);
  });

  /* lane dashes (3 dividers) */
  const dTex = texDash();
  dTex.repeat.set(1, 190);
  const dashMat = new THREE.MeshBasicMaterial({ map: dTex, transparent: true, opacity: 0.9, depthWrite: false });
  [-3.5, 0, 3.5].forEach((x) => {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, ROAD_LEN), dashMat);
    d.rotation.x = -Math.PI / 2;
    d.position.set(x, 0.014, ROAD_Z);
    WORLD.root.add(d);
  });
  WORLD.dashTex = dTex;

  /* ---- sidewalks + curbs so the road never floats on a void ---- */
  const walkTex = texAsphalt('#3c424e');
  walkTex.repeat.set(2, 90);
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xa8b0c2, map: walkTex, roughness: 0.9, metalness: 0.02 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b8, roughness: 0.75, metalness: 0.1 });
  [-1, 1].forEach((sgn) => {
    if (T.id === 'highway') return;
    const walk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, ROAD_LEN), walkMat);
    walk.position.set(sgn * (ROAD_W / 2 + 1.8), 0.1, ROAD_Z);
    walk.receiveShadow = true;
    WORLD.root.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, ROAD_LEN), curbMat);
    curb.position.set(sgn * (ROAD_W / 2 + 0.13), 0.14, ROAD_Z);
    curb.receiveShadow = true;
    WORLD.root.add(curb);
    /* concrete apron behind the pavement so the sides are ground, not void */
    const apronTex = texAsphalt('#333a47');
    apronTex.repeat.set(3, 70);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, ROAD_LEN),
      new THREE.MeshStandardMaterial({ color: 0x3b4250, map: apronTex, roughness: 0.96, metalness: 0.02 }));
    apron.position.set(sgn * (ROAD_W / 2 + 3.6 + 9), 0.08, ROAD_Z);
    apron.receiveShadow = true;
    WORLD.root.add(apron);
  });

  /* ---- scenery per theme ---- */
  const span = 470, back = -70;
  const rep = (o, first) => {
    o.z = first === false ? span + rnd(0, 40) : rnd(back, span);
    return o;
  };

  if (T.scenery === 'city') {
    /* dry grass + dirt patches on the city ground, one draw call */
    const patchMat = new THREE.MeshStandardMaterial({ color: 0x2b3a2c, roughness: 1.0 });
    const patches = makeField(new THREE.BoxGeometry(1, 0.12, 1), patchMat, 54, () => rep({
      x: (Math.random() < 0.5 ? -1 : 1) * rnd(11.5, 24), y: 0.14, z: 0, sx: rnd(1.6, 4.5), sz: rnd(1.6, 4.5), ry: rnd(0, 3.14) }));
    WORLD.root.add(patches.im);
    WORLD.fields.push({ f: patches, kind: 'patch' });
    const winTex = texWindows('#0d1019');
    const bMat = new THREE.MeshStandardMaterial({ color: 0x323d54, map: winTex, roughness: 0.55, metalness: 0.3,
      emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 3.1 });
    /* per-building UV tiling: one window is ~2m wide, one storey ~3.4m, whatever the building size */
    bMat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 uvScale;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvUv = uv * uvScale;');
    };
    bMat.customProgramCacheKey = () => 'bldgUV';
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const b = makeField(bGeo, bMat, 46, () => { const sx = rnd(7, 15); return rep({ x: (Math.random() < 0.5 ? -1 : 1) * (10 + sx / 2 + rnd(0, 12)), y: 0, z: 0, sx: sx, sy: rnd(14, 54), sz: rnd(7, 15), ry: rnd(-0.1, 0.1) }); });
    b.st.forEach((o) => { o.y = o.sy / 2; });
    /* tile the window texture per building so windows stay a sane size */
    const uvA = new Float32Array(b.st.length * 2);
    for (let i = 0; i < b.st.length; i++) {
      const o = b.st[i];
      uvA[i * 2] = Math.max(0.6, o.sx / 21);
      uvA[i * 2 + 1] = Math.max(0.6, o.sy / 46);
    }
    bGeo.setAttribute('uvScale', new THREE.InstancedBufferAttribute(uvA, 2));
    /* facade tint variation per building */
    const bc = new THREE.Color();
    for (let i = 0; i < b.st.length; i++) {
      const k = 0.72 + Math.random() * 0.5;
      bc.setRGB(k * 0.95, k * 0.99, k * 1.06);
      b.im.setColorAt(i, bc);
    }
    if (b.im.instanceColor) b.im.instanceColor.needsUpdate = true;
    WORLD.root.add(b.im);
    WORLD.fields.push({ f: b, kind: 'b' });

    /* rooftop clutter: parapet boxes + AC units, one draw call */
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.85, metalness: 0.15 });
    const roof = makeField(new THREE.BoxGeometry(1, 1, 1), roofMat, 46, (i) => {
      const o = b.st[i];
      return { x: o.x + rnd(-1.5, 1.5), y: o.sy + 0.5, z: o.z, sx: rnd(1.2, 3.2), sy: rnd(0.6, 1.8), sz: rnd(1.2, 3.2), ry: rnd(0, 3.14) };
    });
    WORLD.root.add(roof.im);
    WORLD.fields.push({ f: roof, kind: 'roof', ref: b });

    /* street lights */
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3c, metalness: 0.7, roughness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd98a, emissiveIntensity: 3.4 });
    const poles = makeField(new THREE.CylinderGeometry(0.15, 0.19, 7, 6), poleMat, 26, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * 8.6, y: 3.5, z: 0 }));
    WORLD.root.add(poles.im);
    const lamps = makeField(new THREE.BoxGeometry(1.1, 0.16, 0.34), lampMat, 26, (i) => {
      const p = poles.st[i];
      return { x: p.x * 0.92, y: 6.9, z: p.z, ry: 0 };
    });
    WORLD.root.add(lamps.im);
    const poolMat = new THREE.MeshBasicMaterial({ map: texGlow('rgba(255,226,170,.9)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.72 });
    const pools = makeField(new THREE.PlaneGeometry(9, 16), poolMat, 26, (i) => {
      const p = poles.st[i];
      return { x: p.x * 0.75, y: 0.03, z: p.z, ry: 0 };
    });
    pools.im.renderOrder = 2;
    WORLD.root.add(pools.im);
    WORLD.fields.push({ f: poles, kind: 'pole' }, { f: lamps, kind: 'lamp', ref: poles }, { f: pools, kind: 'pool', ref: poles });

    /* street trees on the sidewalks */
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d3f30, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b3a26, roughness: 0.95, flatShading: true });
    const trees = makeField(new THREE.CylinderGeometry(0.12, 0.17, 2.1, 6), trunkMat, 26,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * (ROAD_W / 2 + 2.5), y: 1.15, z: 0 }));
    WORLD.root.add(trees.im);
    const canopy = makeField(new THREE.SphereGeometry(0.78, 7, 5), leafMat, 26, (i) => {
      const t = trees.st[i];
      return { x: t.x, y: 2.4 + rnd(0, 0.7), z: t.z, sy: rnd(0.62, 1.35), sx: rnd(0.6, 1.3), sz: rnd(0.6, 1.3) };
    });
    const tc = new THREE.Color();
    for (let i = 0; i < canopy.st.length; i++) {
      const k = 0.62 + Math.random() * 0.7;
      tc.setRGB(k * 0.9, k, k * 0.86);
      canopy.im.setColorAt(i, tc);
    }
    if (canopy.im.instanceColor) canopy.im.instanceColor.needsUpdate = true;
    WORLD.root.add(canopy.im);
    WORLD.fields.push({ f: trees, kind: 'tree' }, { f: canopy, kind: 'tree', ref: trees });
  }

  if (T.scenery === 'desert') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7358, roughness: 0.95, flatShading: true });
    const rocks = makeField(new THREE.DodecahedronGeometry(1, 0), rockMat, 46, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(11, 70), y: 0.2, z: 0, sx: rnd(1, 4.5), sy: rnd(0.8, 3.4), sz: rnd(1, 4.5), ry: rnd(0, 6) }));
    rocks.st.forEach((o) => { o.y = o.sy * 0.35; });
    WORLD.root.add(rocks.im);
    WORLD.fields.push({ f: rocks, kind: 'rock' });

    const cacMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.85 });
    const cacti = makeField(new THREE.CylinderGeometry(0.26, 0.32, 3.4, 7), cacMat, 26, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(10, 40), y: 1.7, z: 0, sy: rnd(0.7, 1.5) }));
    WORLD.root.add(cacti.im);
    WORLD.fields.push({ f: cacti, kind: 'cactus' });

    const duneMat = new THREE.MeshStandardMaterial({ color: 0xd9bc8c, roughness: 1 });
    const dunes = makeField(new THREE.ConeGeometry(1, 1, 7), duneMat, 14, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(90, 220), y: 0, z: 0, sx: rnd(40, 90), sy: rnd(14, 34), sz: rnd(40, 90) }));
    dunes.st.forEach((o) => { o.y = o.sy / 2 - 2; });
    WORLD.root.add(dunes.im);
    WORLD.fields.push({ f: dunes, kind: 'dune' });
  }

  if (T.scenery === 'mountain') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1d3b2a, roughness: 0.9, flatShading: true });
    const trunks = makeField(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 5), trunkMat, 40, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(10, 40), y: 1.1, z: 0 }));
    WORLD.root.add(trunks.im);
    const leaves = makeField(new THREE.ConeGeometry(1.6, 6, 6), leafMat, 40, (i) => {
      const t = trunks.st[i];
      return { x: t.x, y: 4.6, z: t.z, sy: rnd(0.8, 1.4), ry: rnd(0, 6) };
    });
    WORLD.root.add(leaves.im);
    WORLD.fields.push({ f: trunks, kind: 'trunk' }, { f: leaves, kind: 'leaf', ref: trunks });

    const mtMat = new THREE.MeshStandardMaterial({ color: 0x2b2740, roughness: 1, flatShading: true });
    const mts = makeField(new THREE.ConeGeometry(1, 1, 6), mtMat, 12, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(110, 260), y: 0, z: 0, sx: rnd(60, 130), sy: rnd(50, 120), sz: rnd(60, 130) }));
    mts.st.forEach((o) => { o.y = o.sy / 2 - 6; });
    WORLD.root.add(mts.im);
    WORLD.fields.push({ f: mts, kind: 'mt' });
  }

  if (T.scenery === 'highway') {
    const railMat = new THREE.MeshStandardMaterial({ color: 0x4a5464, metalness: 0.5, roughness: 0.55, envMapIntensity: 0.35 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4a5361, metalness: 0.6, roughness: 0.5 });
    [-1, 1].forEach((sgn) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, ROAD_LEN), railMat);
      rail.position.set(sgn * (ROAD_W / 2 + 1.15), 0.82, ROAD_Z);
      WORLD.root.add(rail);
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, ROAD_LEN), railMat);
      rail2.position.set(sgn * (ROAD_W / 2 + 1.15), 0.5, ROAD_Z);
      WORLD.root.add(rail2);
    });
    /* shoulder strips so the sides read as ground, not void */
    const shMat = new THREE.MeshBasicMaterial({ color: 0x222834 });
    [-1, 1].forEach((sgn) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(5, 0.14, ROAD_LEN), shMat);
      sh.position.set(sgn * (ROAD_W / 2 + 3.5), 0.07, ROAD_Z);
      sh.receiveShadow = true;
      WORLD.root.add(sh);
    });
    const posts = makeField(new THREE.BoxGeometry(0.12, 0.9, 0.12), postMat, 90, () => rep({
      x: (Math.random() < 0.5 ? -1 : 1) * (ROAD_W / 2 + 1.15), y: 0.45, z: 0 }));
    WORLD.root.add(posts.im);
    WORLD.fields.push({ f: posts, kind: 'post' });

    const gMat = new THREE.MeshStandardMaterial({ color: 0x2b3240, metalness: 0.6, roughness: 0.45 });
    const signTex = texRoadSign();
    const gSign = new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5, roughness: 0.65, metalness: 0.1 });
    const gant = makeField(new THREE.BoxGeometry(19, 0.5, 0.4), gMat, 5, () => rep({ x: 0, y: 7.2, z: 0 }));
    WORLD.root.add(gant.im);
    WORLD.fields.push({ f: gant, kind: 'gantry' });
    const signs = makeField(new THREE.BoxGeometry(3.2, 1.2, 0.12), gSign, 5, () => rep({ x: rnd(-2.4, 2.4), y: 6.75, z: 0 }));
    WORLD.root.add(signs.im);
    WORLD.fields.push({ f: signs, kind: 'sign' });

    const farTex = texWindows('#0a0d14');
    farTex.repeat.set(2.4, 3.2);
    const farMat = new THREE.MeshStandardMaterial({ color: 0x2a3242, map: farTex, emissive: 0xffffff, emissiveMap: farTex,
      emissiveIntensity: 2.0, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.05 });
    const far = makeField(new THREE.BoxGeometry(1, 1, 1), farMat, 44, () => rep({
      x: (Math.random() < 0.5 ? -1 : 1) * rnd(90, 320), y: 0, z: 0, sx: rnd(14, 40), sy: rnd(20, 90), sz: rnd(14, 40) }));
    far.st.forEach((o) => { o.y = o.sy / 2; });
    WORLD.root.add(far.im);
    WORLD.fields.push({ f: far, kind: 'far' });

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3c, metalness: 0.7, roughness: 0.4 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd98a, emissiveIntensity: 3.2 });
    const poles = makeField(new THREE.CylinderGeometry(0.14, 0.18, 8, 6), poleMat, 18, () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * 8.4, y: 4, z: 0 }));
    WORLD.root.add(poles.im);
    WORLD.fields.push({ f: poles, kind: 'pole' });
    const heads = makeField(new THREE.BoxGeometry(1.1, 0.18, 0.5), lampMat, 18, (i) => {
      const p = poles.st[i];
      return { x: p.x * 0.86, y: 8.1, z: p.z };
    });
    WORLD.root.add(heads.im);
    WORLD.fields.push({ f: heads, kind: 'head', ref: poles });
  }

  if (T.scenery === 'tunnel') {
    /* concrete tube: two walls + ceiling, with a row of ceiling lamps */
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.92, metalness: 0.05, map: texAsphalt('#3a3e46') });
    [-1, 1].forEach((sgn) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.5, ROAD_LEN), wallMat);
      w.position.set(sgn * (ROAD_W / 2 + 1.4), 3.75, ROAD_Z);
      WORLD.root.add(w);
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, ROAD_LEN),
        new THREE.MeshStandardMaterial({ color: 0x8e95a4, roughness: 0.8 }));
      ledge.position.set(sgn * (ROAD_W / 2 + 0.9), 1.05, ROAD_Z);
      WORLD.root.add(ledge);
    });
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 3.2, 0.5, ROAD_LEN),
      new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.95 }));
    ceil.position.set(0, 7.6, ROAD_Z);
    WORLD.root.add(ceil);
    const tubeLamp = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe0a0, emissiveIntensity: 3.6 });
    const tl = makeField(new THREE.BoxGeometry(2.6, 0.16, 0.5), tubeLamp, 42, () => rep({ x: 0, y: 7.2, z: 0 }));
    WORLD.root.add(tl.im);
    WORLD.fields.push({ f: tl, kind: 'lamp' });
    const tlPool = makeField(new THREE.PlaneGeometry(7, 12),
      new THREE.MeshBasicMaterial({ map: texGlow('rgba(255,226,170,.85)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }), 42,
      (i) => ({ x: 0, y: 0.05, z: tl.st[i].z }));
    tlPool.im.renderOrder = 2;
    WORLD.root.add(tlPool.im);
    WORLD.fields.push({ f: tlPool, kind: 'pool', ref: tl });
  }

  if (T.scenery === 'sea') {
    const railSteel = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, metalness: 1.0, roughness: 0.2 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshStandardMaterial({ color: 0x0d2c46, roughness: 0.18, metalness: 0.7, envMapIntensity: 1.1 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -1.4, 200);
    WORLD.root.add(water);
    const parMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.85, metalness: 0.1 });
    [-1, 1].forEach((sgn) => {
      const par = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, ROAD_LEN), parMat);
      par.position.set(sgn * (ROAD_W / 2 + 0.6), 0.55, ROAD_Z);
      WORLD.root.add(par);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, ROAD_LEN), railSteel);
      rail.position.set(sgn * (ROAD_W / 2 + 0.6), 1.18, ROAD_Z);
      WORLD.root.add(rail);
    });
    const piers = makeField(new THREE.CylinderGeometry(1.5, 1.8, 9, 8), parMat, 22,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(12, 16), y: -5, z: 0 }));
    WORLD.root.add(piers.im);
    WORLD.fields.push({ f: piers, kind: 'pier' });
    const buoys = makeField(new THREE.SphereGeometry(0.5, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb040, emissiveIntensity: 2.4 }), 14,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(18, 60), y: -1.1, z: 0 }));
    WORLD.root.add(buoys.im);
    WORLD.fields.push({ f: buoys, kind: 'buoy' });
  }

  if (T.scenery === 'industrial') {
    const shedMat = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.9, metalness: 0.25, map: texAsphalt('#4a4f58') });
    const sheds = makeField(new THREE.BoxGeometry(1, 1, 1), shedMat, 26, () => { const sx = rnd(10, 26); return rep({ x: (Math.random() < 0.5 ? -1 : 1) * (12 + sx / 2 + rnd(0, 20)), y: 0, z: 0, sx: sx, sy: rnd(5, 11), sz: rnd(12, 30) }); });
    sheds.st.forEach((o) => { o.y = o.sy / 2; });
    WORLD.root.add(sheds.im);
    WORLD.fields.push({ f: sheds, kind: 'shed' });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x8a8f98, roughness: 0.55, metalness: 0.65 });
    const tanks = makeField(new THREE.CylinderGeometry(2.4, 2.4, 8, 14), tankMat, 16,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(14, 45), y: 4, z: 0 }));
    WORLD.root.add(tanks.im);
    WORLD.fields.push({ f: tanks, kind: 'tank' });
    const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x6d727c, roughness: 0.8, metalness: 0.3 });
    const chim = makeField(new THREE.CylinderGeometry(0.8, 1.2, 26, 10), chimneyMat, 8,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(30, 90), y: 13, z: 0 }));
    WORLD.root.add(chim.im);
    const tip = makeField(new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 3.0 }), 8,
      (i) => ({ x: chim.st[i].x, y: 26.6, z: chim.st[i].z }));
    WORLD.root.add(tip.im);
    WORLD.fields.push({ f: chim, kind: 'chimney' }, { f: tip, kind: 'chimtip', ref: chim });
  }

  if (T.scenery === 'village') {
    const houseTex = texWindows('#1a1712');
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x8d7f66, map: houseTex, roughness: 0.95, metalness: 0.05,
      emissive: 0xffffff, emissiveMap: houseTex, emissiveIntensity: 1.6 });
    houseMat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 uvScale;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvUv = uv * uvScale;');
    };
    houseMat.customProgramCacheKey = () => 'houseUV';
    const houses = makeField(new THREE.BoxGeometry(1, 1, 1), houseMat, 40, () => { const sx = rnd(5, 9); return rep({ x: (Math.random() < 0.5 ? -1 : 1) * (11 + sx / 2 + rnd(0, 14)), y: 0, z: 0, sx: sx, sy: rnd(3.2, 6.5), sz: rnd(5, 9), ry: rnd(-0.3, 0.3) }); });
    houses.st.forEach((o) => { o.y = o.sy / 2; });
    const uvA = new Float32Array(houses.st.length * 2);
    for (let i = 0; i < houses.st.length; i++) { const o = houses.st[i]; uvA[i * 2] = Math.max(0.5, o.sx / 6); uvA[i * 2 + 1] = Math.max(0.5, o.sy / 6); }
    houses.im.geometry.setAttribute('uvScale', new THREE.InstancedBufferAttribute(uvA, 2));
    WORLD.root.add(houses.im);
    WORLD.fields.push({ f: houses, kind: 'house' });
    const roofM = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.95 });
    const roofs = makeField(new THREE.BoxGeometry(1, 1, 1), roofM, 40, (i) => {
      const o = houses.st[i];
      return { x: o.x, y: o.sy + 0.2, z: o.z, sx: o.sx * 1.06, sy: 0.4, sz: o.sz * 1.06, ry: o.ry };
    });
    WORLD.root.add(roofs.im);
    WORLD.fields.push({ f: roofs, kind: 'roof', ref: houses });
    const palmTrunk = new THREE.MeshStandardMaterial({ color: 0x5b4a34, roughness: 0.95 });
    const palmLeaf = new THREE.MeshStandardMaterial({ color: 0x24512f, roughness: 0.9, flatShading: true });
    const palms = makeField(new THREE.CylinderGeometry(0.16, 0.26, 4.2, 6), palmTrunk, 24,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * (ROAD_W / 2 + rnd(2, 8)), y: 2.1, z: 0 }));
    WORLD.root.add(palms.im);
    const fronds = makeField(new THREE.ConeGeometry(1.5, 1.1, 7), palmLeaf, 24, (i) => {
      const t = palms.st[i];
      return { x: t.x, y: 4.5, z: t.z, sy: rnd(0.7, 1.2), sx: rnd(0.8, 1.3), sz: rnd(0.8, 1.3) };
    });
    WORLD.root.add(fronds.im);
    WORLD.fields.push({ f: palms, kind: 'palm' }, { f: fronds, kind: 'frond', ref: palms });
  }

  if (T.scenery === 'forest') {
    const trunkMat2 = new THREE.MeshStandardMaterial({ color: 0x3a3026, roughness: 0.95 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x16301f, roughness: 0.95, flatShading: true });
    const tr = makeField(new THREE.CylinderGeometry(0.18, 0.28, 3.4, 6), trunkMat2, 90,
      () => rep({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(9, 60), y: 1.7, z: 0 }));
    WORLD.root.add(tr.im);
    const cn = makeField(new THREE.ConeGeometry(1.5, 5.2, 7), leafMat2, 90, (i) => {
      const t = tr.st[i];
      return { x: t.x, y: 4.6, z: t.z, sy: rnd(0.8, 1.5), sx: rnd(0.8, 1.4), sz: rnd(0.8, 1.4) };
    });
    WORLD.root.add(cn.im);
    WORLD.fields.push({ f: tr, kind: 'ftrunk' }, { f: cn, kind: 'fleaf', ref: tr });
  }

  if (T.wet) {
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xa8c6ff, transparent: true, opacity: 0.5, depthWrite: false });
    const rain = makeField(new THREE.BoxGeometry(0.035, 0.85, 0.035), rainMat, 520, () => ({
      x: rnd(-26, 26), y: rnd(0.5, 30), z: rnd(-60, 90) }));
    WORLD.root.add(rain.im);
    WORLD.fields.push({ f: rain, kind: 'rain' });

    const sheenMat = new THREE.MeshStandardMaterial({ color: 0x141b28, roughness: 0.16, metalness: 0.6, envMapIntensity: 0.9 });
    [-1, 1].forEach((sgn) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, ROAD_LEN), sheenMat);
      s.position.set(sgn * (ROAD_W / 2 + 1.8), 0.205, ROAD_Z);
      WORLD.root.add(s);
    });
  }

  WORLD.dist = 0;
  return WORLD;
}

/* advance the world: scroll road texture, recycle scenery */
function updateWorld(dt, speed) {
  const T = WORLD.theme;
  if (!T) return;
  WORLD.dist += speed * dt;
  /* asphalt + dashes scroll toward the camera */
  if (WORLD.roadTex) WORLD.roadTex.offset.y = (WORLD.dist / 10) % 1;
  if (WORLD.dashTex) WORLD.dashTex.offset.y = -(WORLD.dist / 12) % 1;

  for (let k = 0; k < WORLD.fields.length; k++) {
    const F = WORLD.fields[k], st = F.f.st;
    for (let i = 0; i < st.length; i++) {
      if (F.kind === 'rain') {
        const o = st[i];
        o.y -= 30 * dt;
        o.z -= speed * dt;
        if (o.y < 0.15 || o.z < -70) { o.y = rnd(16, 34); o.z = rnd(-40, 95); o.x = rnd(-26, 26); }
        F.f.write(i);
        continue;
      }
      st[i].z -= speed * dt;
      if (st[i].z < -80) {
        st[i].z = 460 + rnd(0, 40);
        if (F.kind === 'b') { st[i].sx = rnd(7, 15); st[i].sy = rnd(14, 54); st[i].sz = rnd(7, 15); st[i].x = (Math.random() < 0.5 ? -1 : 1) * (10 + st[i].sx / 2 + rnd(0, 12)); st[i].y = st[i].sy / 2; }
        if (F.kind === 'rock') { st[i].sx = rnd(1, 4.5); st[i].sy = rnd(0.8, 3.4); st[i].sz = rnd(1, 4.5); st[i].y = st[i].sy * 0.35; st[i].x = (Math.random() < 0.5 ? -1 : 1) * rnd(11, 70); }
        if (F.kind === 'cactus') { st[i].x = (Math.random() < 0.5 ? -1 : 1) * rnd(10, 40); st[i].sy = rnd(0.7, 1.5); st[i].y = 1.7 * st[i].sy; }
        if (F.kind === 'trunk') { st[i].x = (Math.random() < 0.5 ? -1 : 1) * rnd(10, 40); }
        if (F.kind === 'roof') { st[i].sx = rnd(1.2, 3.2); st[i].sy = rnd(0.6, 1.8); st[i].sz = rnd(1.2, 3.2); st[i].ox = rnd(-1.5, 1.5); }
        if (F.kind === 'far') { st[i].sx = rnd(14, 40); st[i].sy = rnd(20, 90); st[i].sz = rnd(14, 40); st[i].y = st[i].sy / 2; st[i].x = (Math.random() < 0.5 ? -1 : 1) * rnd(90, 320); }
      }
      F.f.write(i);
      if (F.ref) { /* followers keep the same z as their reference */
        const r = F.ref.st[i];
        const o = st[i];
        o.z = r.z; o.x = (F.kind === 'lamp' ? r.x * 0.92 : F.kind === 'pool' ? r.x * 0.75 : F.kind === 'roof' ? r.x + (o.ox || 0) : r.x);
        if (F.kind === 'roof') o.y = r.sy + o.sy / 2;
        F.f.write(i);
      }
    }
    F.f.im.instanceMatrix.needsUpdate = true;
  }
  if (T.wet && WORLD.lights && WORLD.lights.hemi) {
    WORLD.flashT = Math.max(0, (WORLD.flashT || 0) - dt);
    if (WORLD.flashT <= 0 && Math.random() < dt * 0.18) WORLD.flashT = 0.18;
    const f = WORLD.flashT > 0 ? WORLD.flashT / 0.18 : 0;
    WORLD.lights.hemi.intensity = T.amb + f * 2.6;
    if (WORLD.lights.dir) WORLD.lights.dir.intensity = T.dir + f * 1.6;
  }

  /* sun sprite follows so it never leaves the sky */
  if (WORLD.sun) WORLD.sun.position.z = WORLD.sun.position.z; /* static */
}

function disposeWorld() {
  if (WORLD.root && WORLD.scene) {
    WORLD.scene.remove(WORLD.root);
    WORLD.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
    WORLD.root = null;
  }
}
/* ===== speed · game: renderer, driving, traffic, coins, missions ===== */
'use strict';

const LANES = [-5.25, -1.75, 1.75, 5.25];

const G = {
  mode: 'menu', paused: false, t: 0, orbit: 0,
  speed: 0, cruise: 26, dist: 0, coins: 0, overtakes: 0, clean: 0, near: 0, fast: 0, hits: 0,
  x: 0, vx: 0, steer: 0,
  traffic: [], coinPool: [], shake: 0, hitCd: 0,
  mission: null, missionDone: 0,
  tripCoins: 0, tripDmg: { engine: 0, tires: 0, body: 0 },
  fpsAcc: 0, fpsN: 0, pr: 1, lastHit: 0
};

let renderer, scene, camera, player = null, playerId = null, composer = null, bloomPass = null, gradePass = null, ssaoPass = null;
const QUAL = { ssao: true, bloom: true, grade: true };
let carSpec = null, WHEELSET = null;
let coinGeo, coinMat;

/* ---------------- missions ---------------- */
const MISSION_POOL = [
  { id: 'coins', txt: 'اجمع {n} عملة', n: 25, reward: 120 },
  { id: 'dist', txt: 'امشي {n} متر', n: 1200, reward: 150 },
  { id: 'over', txt: 'عدّي {n} عربية', n: 30, reward: 180 },
  { id: 'speed', txt: 'وصل {n} كم/س', n: 120, reward: 100 },
  { id: 'clean', txt: 'امشي {n} متر من غير خبطة', n: 700, reward: 200 },
  { id: 'coins', txt: 'اجمع {n} عملة', n: 45, reward: 220 },
  { id: 'dist', txt: 'امشي {n} متر', n: 2500, reward: 260 },
  { id: 'over', txt: 'عدّي {n} عربية', n: 15, reward: 140 },
  { id: 'clean', txt: 'امشي {n} متر من غير خبطة', n: 350, reward: 130 },
  { id: 'speed', txt: 'وصل {n} كم/س', n: 150, reward: 170 },
  { id: 'coins', txt: 'اجمع {n} عملة', n: 70, reward: 300 },
  { id: 'dist', txt: 'امشي {n} متر', n: 4000, reward: 380 },
  { id: 'clean', txt: 'امشي {n} متر من غير خبطة', n: 1500, reward: 340 },
  { id: 'near', txt: 'عدّي {n} عربية قريبة أوي', n: 6, reward: 200 },
  { id: 'combo', txt: 'عدّي {n} عربية من غير ولا خبطة', n: 12, reward: 240 },
  { id: 'fast', txt: 'امشي {n} متر وأنت فوق ١١٠ كم/س', n: 600, reward: 260 },
  { id: 'near', txt: 'عدّي {n} عربية قريبة أوي', n: 12, reward: 320 },
  { id: 'fast', txt: 'امشي {n} متر وأنت فوق ١١٠ كم/س', n: 1200, reward: 380 }
];

function newMission() {
  const m = MISSION_POOL[(G.missionDone + Math.floor(Math.random() * 3)) % MISSION_POOL.length];
  G.mission = { id: m.id, txt: m.txt.replace('{n}', fmt(m.n)), need: m.n, got: 0, reward: m.reward, base: 0 };
  G.mission.base = { coins: G.coins, dist: G.dist, over: G.overtakes, clean: G.clean, near: G.near, fast: G.fast,
    combo: G.overtakes - G.hits, speed: 0 }[m.id];
  paintMission();
}
function missionTick() {
  const m = G.mission;
  if (!m) return;
  let got = 0;
  if (m.id === 'coins') got = G.coins - m.base;
  else if (m.id === 'dist') got = G.dist - m.base;
  else if (m.id === 'over') got = G.overtakes - m.base;
  else if (m.id === 'clean') got = G.clean - m.base;
  else if (m.id === 'near') got = G.near - m.base;
  else if (m.id === 'fast') got = G.fast - m.base;
  else if (m.id === 'combo') got = (G.overtakes - G.hits) - m.base;
  else if (m.id === 'speed') got = Math.round(G.speed * 3.6);
  m.got = Math.max(0, got);
  if (m.got >= m.need) {
    addCoins(m.reward);
    G.tripCoins += m.reward;
    toast('خلصت المهمة! +' + fmt(m.reward) + ' 🪙', 1900);
    buzz([15, 40, 15]);
    G.missionDone++;
    newMission();
    return;
  }
  paintMission();
}
function paintMission() {
  const el = document.getElementById('mission');
  if (!el || !G.mission) return;
  const m = G.mission;
  const pct = clamp((m.got / m.need) * 100, 0, 100);
  el.innerHTML = '<div class="mrow"><span class="mtxt">' + m.txt + '</span><span class="mrw">+' + fmt(m.reward) + '🪙</span></div>' +
    '<div class="mtrack"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
}

/* ---------------- setup ---------------- */
function initThree() {
  const canvas = document.getElementById('gl');
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(58, 1, 0.5, 900);

  /* cheap environment for metal reflections (procedural, no files) */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = texEnvCity();
  scene.environment = pmrem.fromEquirectangular(envTex).texture;
  pmrem.dispose();

  try { const q = new URLSearchParams(location.search).get('theme'); if (q && THEMES[q]) { S.theme = q; } } catch (e) {}
  buildWorld(scene, S.theme || 'city');
  /* post chain: SSAO -> bloom -> grading. Each step drops out if the addons are missing. */
  rebuildComposer();
  /* soft fill light from behind the camera so the player car reads well */
  const fill = new THREE.DirectionalLight(0xffffff, 1.0);
  fill.position.set(-4, 9, -14);
  fill.target.position.set(0, 0.8, 4);
  scene.add(fill); scene.add(fill.target);
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
}


/* (re)build the post-processing chain from the quality flags */
function rebuildComposer() {
  composer = null; bloomPass = null; gradePass = null; ssaoPass = null;
  try {
    if (!THREE.EffectComposer || !THREE.RenderPass) return;
    composer = new THREE.EffectComposer(renderer);
    if (QUAL.ssao && THREE.SSAOPass) {
      ssaoPass = new THREE.SSAOPass(scene, camera, window.innerWidth || 1280, window.innerHeight || 720);
      ssaoPass.kernelRadius = 0.55;
      ssaoPass.minDistance = 0.0016;
      ssaoPass.maxDistance = 0.10;
      composer.addPass(ssaoPass);
    } else {
      composer.addPass(new THREE.RenderPass(scene, camera));
    }
    if (QUAL.bloom && THREE.UnrealBloomPass) {
      bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth || 1280, window.innerHeight || 720), 0.38, 0.6, 0.86);
      composer.addPass(bloomPass);
    }
    if (QUAL.grade && THREE.ShaderPass) {
      gradePass = new THREE.ShaderPass({
        uniforms: { tDiffuse: { value: null }, vig: { value: 0.34 }, sat: { value: 1.06 }, con: { value: 1.04 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D tDiffuse; uniform float vig; uniform float sat; uniform float con; varying vec2 vUv;' +
          'void main(){ vec4 c = texture2D(tDiffuse, vUv);' +
          ' float l = dot(c.rgb, vec3(0.299,0.587,0.114));' +
          ' c.rgb = mix(vec3(l), c.rgb, sat);' +
          ' c.rgb = (c.rgb - 0.5) * con + 0.5;' +
          ' vec2 d = vUv - 0.5; float v = 1.0 - vig * dot(d, d) * 2.2;' +
          ' c.rgb *= clamp(v, 0.0, 1.0);' +
          ' gl_FragColor = c; }'
      });
      composer.addPass(gradePass);
    }
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
  } catch (e) { composer = null; bloomPass = null; gradePass = null; ssaoPass = null; }
}

function drawFrame() {
  if (composer) composer.render();
  else renderer.render(scene, camera);
}

function resize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  if (ssaoPass && ssaoPass.setSize) ssaoPass.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  sizePreview();
}

/* ---------------- player car ---------------- */
function rebuildPlayer() {
  if (player) { scene.remove(player); }
  const id = S.sel;
  carSpec = CAR_BY_ID[id] || CARS[0];
  playerId = id;
  const wheel = wheelOf(id);
  WHEELSET = wheel;
  player = buildCar(carSpec, { color: carColor(id), wheel: wheel, blob: false });
  player.position.set(G.x, 0, 0);
  scene.add(player);
  applyUpgrades();
}
function applyUpgrades() {
  const up = (S.upgrades && S.upgrades[S.sel]) || { engine: 0, tires: 0 };
  const perf = perfOf(S.sel);
  G.cruise = (25 + (up.engine || 0) * 2.4) * perf.speed;
  G.steerMul = (1 + (up.tires || 0) * 0.09) * perf.steer;
}

/* ---------------- traffic + coins ---------------- */
function buildTraffic() {
  G.traffic.forEach((t) => scene.remove(t.obj));
  G.traffic = [];
  for (let i = 0; i < 6; i++) {
    const spec = TRAFFIC_TYPES[i % TRAFFIC_TYPES.length];
    const obj = buildCar(spec, { color: new THREE.Color(spec.colors[0]).getHex(), wheel: WHEELS[0], merge: true });
    obj.userData.tilt.rotation.y = Math.PI; /* faces the player */
    scene.add(obj);
    G.traffic.push({ obj: obj, lane: i % 4, x: LANES[i % 4], z: 60 + i * 34, dims: obj.userData.dims, hit: false });
  }
  G.traffic.forEach((t) => { t.obj.position.set(t.x, 0, t.z); });
}

function buildCoins() {
  G.coinPool.forEach((c) => scene.remove(c.obj));
  G.coinPool = [];
  coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.09, 14);
  coinMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 1.0, roughness: 0.22, emissive: 0x6b4c00, emissiveIntensity: 0.35 });
  for (let i = 0; i < 16; i++) {
    const o = new THREE.Mesh(coinGeo, coinMat);
    o.rotation.z = Math.PI / 2;
    o.position.set(LANES[i % 4], 0.9, 200 + i * 22);
    o.castShadow = false;
    scene.add(o);
    G.coinPool.push({ obj: o, lane: i % 4, x: LANES[i % 4], z: o.position.z, taken: false });
  }
}

function recycleCoin(c) {
  c.lane = (Math.random() * 4) | 0;
  c.x = LANES[c.lane] + rnd(-0.5, 0.5);
  c.z = 210 + rnd(0, 90);
  c.taken = false;
  c.obj.visible = true;
  c.obj.position.set(c.x, 0.9, c.z);
}
function recycleTraffic(t) {
  t.lane = (Math.random() * 4) | 0;
  t.x = LANES[t.lane];
  t.z = 200 + rnd(0, 110);
  t.hit = false;
  t.obj.position.set(t.x, 0, t.z);
}

/* ---------------- trip control ---------------- */
function startTrip() {
  G.mode = 'play';
  G.paused = false;
  G.speed = 0;
  G.dist = 0; G.coins = 0; G.overtakes = 0; G.clean = 0; G.near = 0; G.fast = 0; G.hits = 0;
  G.x = LANES[1]; G.vx = 0;
  G.tripCoins = 0; G.tripDmg = { engine: 0, tires: 0, body: 0 };
  G.missionDone = 0;
  G.hitCd = 0;
  rebuildPlayer();
  buildTraffic();
  camera.position.set(G.x * 0.9, 3.7, -8.6);
  camera.lookAt(G.x * 0.9, 1.15, 14);
  camera.fov = 62; camera.updateProjectionMatrix();
  buildCoins();
  applyUpgrades();
  newMission();
  show(null);
  document.getElementById('hud').classList.remove('hide');
  document.getElementById('hScore').textContent = '0';
  syncCoins();
  toast('يلا بينا 🏁', 1400);
}
function endTrip() {
  G.mode = 'menu';
  document.getElementById('hud').classList.add('hide');
  /* bank damage */
  addDamage(S.sel, G.tripDmg.engine, G.tripDmg.tires, G.tripDmg.body);
  const key = S.theme || 'city';
  S.best[key] = Math.max(S.best[key] || 0, Math.round(G.dist));
  save();
  /* summary */
  document.getElementById('oScore').textContent = fmt(G.dist);
  document.getElementById('oTitle').textContent = G.dist > 500 ? 'رحلة حلوة' : 'خلصت الرحلة';
  const d = G.tripDmg;
  const rows = [
    ['المسافة', fmt(G.dist) + ' م'],
    ['عملات الجولة', '+' + fmt(G.tripCoins + Math.round(G.dist / 20)) + ' 🪙'],
    ['ضرر المحرك', '+' + Math.round(d.engine)],
    ['ضرر الإطارات', '+' + Math.round(d.tires)],
    ['ضرر الهيكل', '+' + Math.round(d.body)]
  ];
  document.getElementById('oDmg').innerHTML = rows.map((r) =>
    '<div class="dmgline"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
  addCoins(G.tripCoins + Math.round(G.dist / 20));
  S.xp = (S.xp || 0) + Math.round(G.dist / 10) + G.tripCoins;
  save();
  show('scrOver');
  G.orbit = 0;
}

/* ---------------- per-frame ---------------- */
function updatePlay(dt) {
  const up = (S.upgrades && S.upgrades[S.sel]) || { engine: 0, tires: 0 };
  const perf = perfOf(S.sel);
  const maxSpeed = (30 + (up.engine || 0) * 2.6) * perf.speed;

  /* throttle: auto accelerate toward cruise, gravity of drag */
  const accel = 7.5;
  G.speed = clamp(G.speed + accel * dt * (G.speed < maxSpeed ? 1 : 0.4), 0, maxSpeed);
  if (G.speed > maxSpeed) G.speed -= 6 * dt;

  /* steering */
  const steerIn = inputAxis();
  G.steer = lerp(G.steer, steerIn, Math.min(1, dt * 9));
  const lat = 13.5 * (G.steerMul || 1);
  G.vx = lerp(G.vx, G.steer * lat, Math.min(1, dt * 7));
  G.x = clamp(G.x + G.vx * dt, -6.0, 6.0);

  /* body roll */
  if (player) {
    player.position.x = G.x;
    const tl = player.userData.tilt;
    tl.rotation.z = lerp(tl.rotation.z, -G.vx * 0.012, Math.min(1, dt * 6));
    tl.rotation.y = lerp(tl.rotation.y, -G.steer * 0.06, Math.min(1, dt * 5));
    player.userData.wheels.forEach((w) => { w.rotation.x -= G.speed * dt * 0.9; });
  }

  /* distance */
  G.dist += G.speed * dt;
  G.clean += G.speed * dt;
  if (G.speed * 3.6 > 110) G.fast += G.speed * dt;
  G.hitCd = Math.max(0, G.hitCd - dt);

  updateWorld(dt, G.speed);

  /* traffic */
  const closing = G.speed + 17;
  G.traffic.forEach((t) => {
    t.z -= closing * dt;
    t.obj.position.set(t.x, 0, t.z);
    if (t.obj.userData.wheels.length) t.obj.userData.wheels.forEach((w) => { w.rotation.x += closing * dt * 0.9; });
    /* collision */
    const dz = Math.abs(t.z - 0);
    const dx = Math.abs(t.x - G.x);
    const minZ = t.dims.halfL + carSpec.len / 2 - 0.35;
    const minX = t.dims.halfW + carSpec.wid / 2 - 0.22;
    if (!t.hit && G.hitCd <= 0 && dz < minZ && dx < minX) {
      t.hit = true;
      onCrash(t);
    }
    if (t.z < -8) {
      if (!t.hit) { G.overtakes++; if (Math.abs(t.x - G.x) < 3.2) G.near++; }
      recycleTraffic(t);
    }
  });

  /* coins */
  G.coinPool.forEach((c) => {
    if (c.taken) return;
    c.z -= G.speed * dt;
    c.obj.position.set(c.x, 0.85 + Math.sin(G.t * 4 + c.x) * 0.08, c.z);
    c.obj.rotation.y += dt * 3.2;
    if (c.z < -8) { recycleCoin(c); return; }
    const dz = Math.abs(c.z), dx = Math.abs(c.x - G.x);
    if (dz < 2.2 && dx < 1.7) {
      c.taken = true;
      c.obj.visible = false;
      G.coins++;
      G.tripCoins += 1;
      buzz(8);
      const el = document.getElementById('hCoins');
      if (el) el.textContent = fmt(S.coins + G.tripCoins);
    }
  });

  /* hud */
  document.getElementById('hScore').textContent = fmt(G.dist);
  document.getElementById('hSpeed').textContent = Math.round(G.speed * 3.6);
  missionTick();

  /* camera follow */
  const camX = G.x * 0.9;
  camera.position.x = lerp(camera.position.x, camX, Math.min(1, dt * 4));
  camera.position.y = lerp(camera.position.y, 3.7 + G.speed * 0.008, Math.min(1, dt * 3));
  camera.position.z = lerp(camera.position.z, -8.6, Math.min(1, dt * 3));
  const look = new THREE.Vector3(G.x * 0.9, 1.5, 13);
  camera.lookAt(look);
  camera.fov = lerp(camera.fov, 62 + G.speed * 0.18, Math.min(1, dt * 3));
  camera.updateProjectionMatrix();

  /* shake */
  if (G.shake > 0) {
    G.shake = Math.max(0, G.shake - dt * 2.2);
    camera.position.x += rnd(-1, 1) * G.shake * 0.55;
    camera.position.y += rnd(-1, 1) * G.shake * 0.4;
  }
  if (WORLD.lights.dir) {
    WORLD.lights.dir.position.z = 20;
    WORLD.lights.dir.target.position.set(0, 0, 10);
    WORLD.lights.dir.target.updateMatrixWorld();
  }
}

function onCrash(t) {
  const e = rnd(3, 7), ti = rnd(2, 5), b = rnd(5, 9);
  G.tripDmg.engine += e; G.tripDmg.tires += ti; G.tripDmg.body += b;
  G.speed *= 0.42;
  G.clean = 0;
  G.hits++;
  G.hitCd = 1.1;
  G.shake = 1.0;
  buzz([20, 50, 25]);
  toast('خبطة! خد بالك 💥', 1500);
  /* push the traffic car aside so it doesn't re-trigger */
  t.z -= 6;
  applyUpgrades();
}

function inputAxis() {
  let a = 0;
  if (keys.left) a -= 1;
  if (keys.right) a += 1;
  if (touchAxis) a = touchAxis;
  return clamp(a, -1, 1);
}

/* ---------------- menu / garage camera ---------------- */
function updateMenu(dt) {
  updateWorld(dt, 6);
  G.orbit += dt * 0.28;
  const r = G.mode === 'garage' ? 7.6 : 9.2;
  const y = G.mode === 'garage' ? 2.4 : 3.1;
  camera.position.set(Math.sin(G.orbit) * r, y, Math.cos(G.orbit) * r);
  camera.lookAt(0, 0.85, 0);
  camera.fov = 48;
  camera.updateProjectionMatrix();
  if (player) {
    player.position.x = 0;
    const tl = player.userData.tilt;
    tl.rotation.z = 0; tl.rotation.y = G.mode === 'garage' ? G.orbit * 0.0 : 0;
  }
  if (WORLD.lights.dir) {
    WORLD.lights.dir.position.set(-16, 22, 14);
    WORLD.lights.dir.target.position.set(0, 0, 0);
    WORLD.lights.dir.target.updateMatrixWorld();
  }
}

/* ---------------- loop ---------------- */
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
  lastT = now;
  if (G.paused) { drawFrame(); return; }
  G.t += dt;
  if (G.mode === 'play') updatePlay(dt);
  else updateMenu(dt);
  drawFrame();
  /* dynamic resolution: keep the phone smooth */
  G.fpsAcc += dt; G.fpsN++;
  if (G.fpsAcc > 1.5) {
    const fps = G.fpsN / G.fpsAcc;
    G.fpsAcc = 0; G.fpsN = 0;
    const cur = renderer.getPixelRatio();
    if (fps < 46 && QUAL.ssao) { QUAL.ssao = false; rebuildComposer(); }
    else if (fps < 42 && QUAL.bloom) { QUAL.bloom = false; rebuildComposer(); }
    else if (fps < 38 && QUAL.grade) { QUAL.grade = false; rebuildComposer(); }
    else if (fps < 42 && cur > 0.75) { renderer.setPixelRatio(Math.max(0.75, cur - 0.15)); resize(); }
    else if (fps > 57 && cur < Math.min(2, window.devicePixelRatio || 1)) { renderer.setPixelRatio(Math.min(2, cur + 0.1)); resize(); }
  }
}

/* ---------------- input ---------------- */
const keys = { left: false, right: false };
let touchAxis = 0;

function bindInput() {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
    if (e.key === 'Escape' && G.mode === 'play') togglePause();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  const hold = (el, dir) => {
    if (!el) return;
    const on = (e) => { e.preventDefault(); touchAxis = dir; el.classList.add('on'); };
    const off = () => { if (touchAxis === dir) touchAxis = 0; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold(document.getElementById('tLeft'), -1);
  hold(document.getElementById('tRight'), 1);

  /* drag anywhere on the canvas steers too */
  const cv = document.getElementById('gl');
  let dragging = false, sx = 0, baseX = 0;
  cv.addEventListener('pointerdown', (e) => { if (G.mode !== 'play') return; dragging = true; sx = e.clientX; baseX = G.x; });
  cv.addEventListener('pointermove', (e) => {
    if (!dragging || G.mode !== 'play') return;
    const dx = (e.clientX - sx) / (window.innerWidth * 0.42);
    G.x = clamp(baseX + dx * 5.5, -6, 6);
    G.vx = 0;
  });
  const stop = () => { dragging = false; };
  cv.addEventListener('pointerup', stop);
  cv.addEventListener('pointercancel', stop);
}

function togglePause() {
  if (G.mode !== 'play') return;
  G.paused = !G.paused;
  if (G.paused) show('scrPause'); else show(null);
}

/* ---------------- UI wiring ---------------- */

/* ---------------- level / unlocks ---------------- */
function carLevel(c) {
  return c.price >= 15000 ? 6 : c.price >= 9000 ? 5 : c.price >= 5000 ? 4 : c.price >= 2500 ? 3 : c.price >= 1000 ? 2 : 1;
}
function roadLevel(id) {
  const i = THEME_LIST.indexOf(id);
  return i < 0 ? 1 : i < 5 ? 1 : i < 10 ? 2 : 3;
}
function myLevel() { return 1 + Math.floor((S.xp || 0) / 5000); }
function xpForNext() { return (myLevel()) * 5000 - (S.xp || 0); }

function refreshGarage() {
  syncCoins();
  updateGaragePreview();
  const id = S.sel;
  const c = CAR_BY_ID[id];
  const owned = S.owned.indexOf(id) >= 0;
  document.getElementById('gName').textContent = c.name;
  document.getElementById('gState').textContent = (owned ? c.tag : 'مش مملوكة') + ' · مستواك ' + myLevel();
  const list = document.getElementById('gList');
  const lvl = myLevel();
  list.innerHTML = CARS.map((car) => {
    const own = S.owned.indexOf(car.id) >= 0;
    const sel = car.id === S.sel;
    const lock = !own && lvl < carLevel(car);
    return '<div class="ccard' + (sel ? ' sel' : '') + (lock ? ' locked' : '') + '" data-car="' + car.id + '">' +
      '<div class="thumb" style="background:linear-gradient(160deg,#' + ('000000' + carColor(car.id).toString(16)).slice(-6) + ',#0c0e13)">' + (lock ? '🔒' : '🚗') + '</div>' +
      '<b>' + car.name + '</b><small>' + (own ? 'مملوكة' : lock ? 'مستوى ' + carLevel(car) : fmt(car.price) + ' 🪙') + '</small></div>';
  }).join('');
  $$('#gList .ccard').forEach((el) => {
    el.onclick = () => {
      const cc = CAR_BY_ID[el.dataset.car];
      if (cc && S.owned.indexOf(cc.id) < 0 && myLevel() < carLevel(cc)) { toast('لازم توصل مستوى ' + carLevel(cc) + ' الأول', 1700); return; }
      S.sel = el.dataset.car; save(); refreshGarage(); rebuildPlayer(); buzz(8);
    };
  });

  const col = S.colors[id] || c.colors[0];
  document.getElementById('gColors').innerHTML = c.colors.map((k) => {
    const sw = SWATCH[k];
    const price = k === c.colors[0] ? 0 : sw.price;
    return '<div class="sw' + (k === col ? ' sel' : '') + (price ? ' lock' : '') + '" data-col="' + k + '" ' +
      'style="background:#' + ('000000' + sw.hex.toString(16)).slice(-6) + '">' +
      (price ? '<span class="pr">' + price + '</span>' : '') + '</div>';
  }).join('');
  $$('#gColors .sw').forEach((el) => {
    el.onclick = () => {
      const k = el.dataset.col;
      const price = k === c.colors[0] ? 0 : SWATCH[k].price;
      if (price && S.coins < price) { toast('محتاج ' + fmt(price) + ' عملة'); return; }
      if (price) addCoins(-price);
      S.colors[id] = k; save(); rebuildPlayer(); refreshGarage(); buzz(8);
    };
  });

  const wid = S.wheels[id] || 'stock';
  document.getElementById('gWheels').innerHTML = WHEELS.map((w) =>
    '<div class="sw' + (w.id === wid ? ' sel' : '') + (w.price ? ' lock' : '') + '" data-w="' + w.id + '" ' +
    'style="background:#' + ('000000' + w.rim.toString(16)).slice(-6) + '">' +
    (w.price ? '<span class="pr">' + w.price + '</span>' : '') + '</div>').join('');
  $$('#gWheels .sw').forEach((el) => {
    el.onclick = () => {
      const w = WHEELS.find((x) => x.id === el.dataset.w);
      if (w.price && S.coins < w.price) { toast('محتاج ' + fmt(w.price) + ' عملة'); return; }
      if (w.price) addCoins(-w.price);
      S.wheels[id] = w.id; save(); rebuildPlayer(); refreshGarage(); buzz(8);
    };
  });

  /* upgrades */
  const up = (S.upgrades && S.upgrades[id]) || { engine: 0, tires: 0 };
  const rows = [['محرك', 'engine'], ['إطارات', 'tires']].map((r) => {
    const lvl = up[r[1]] || 0;
    const cost = 150 * (lvl + 1);
    const maxed = lvl >= 5;
    return '<div class="dmgline"><span>' + r[0] + ' · مستوى ' + lvl + '/5</span>' +
      '<b>' + (maxed ? 'أعلى مستوى' : fmt(cost) + ' 🪙') + '</b></div>';
  }).join('');
  const box = document.getElementById('gUp');
  if (box) {
    box.innerHTML = rows;
    const b = document.getElementById('gUpBtns');
    if (b) {
      b.innerHTML = '<button class="btn ghost sm" id="upEngine">ترقية محرك</button>' +
        '<button class="btn ghost sm" id="upTires">ترقية إطارات</button>';
      document.getElementById('upEngine').onclick = () => buyUp('engine');
      document.getElementById('upTires').onclick = () => buyUp('tires');
    }
  }

  const act = document.getElementById('gAction');
  if (owned) {
    act.textContent = 'اختار وروح';
    act.disabled = false;
    act.onclick = () => { rebuildPlayer(); go('scrHome'); };
  } else {
    act.textContent = 'اشتري · ' + fmt(c.price) + ' 🪙';
    act.disabled = S.coins < c.price;
    act.onclick = () => {
      if (S.coins < c.price) { toast('محتاج ' + fmt(c.price) + ' عملة'); return; }
      addCoins(-c.price);
      S.owned.push(c.id);
      S.colors[c.id] = c.colors[0];
      save();
      toast('العربية بقت بتاعتك 🎉', 1800);
      refreshGarage();
    };
  }
}

function buyUp(kind) {
  const id = S.sel;
  if (!S.upgrades) S.upgrades = {};
  const up = S.upgrades[id] || (S.upgrades[id] = { engine: 0, tires: 0 });
  const lvl = up[kind] || 0;
  if (lvl >= 5) { toast('وصلت لأعلى مستوى'); return; }
  const cost = 150 * (lvl + 1);
  if (S.coins < cost) { toast('محتاج ' + fmt(cost) + ' عملة'); return; }
  addCoins(-cost);
  up[kind] = lvl + 1;
  save();
  applyUpgrades();
  refreshGarage();
  buzz(10);
}

function refreshRoads() {
  syncCoins();
  const rc = document.getElementById('rCount');
  if (rc) rc.textContent = THEME_LIST.length + ' طرق · مستواك ' + myLevel();
  const el = document.getElementById('rList');
  el.innerHTML = THEME_LIST.map((id) => {
    const t = THEMES[id];
    const best = S.best[id] || 0;
    const lock = myLevel() < roadLevel(id);
    return '<div class="rcard' + (id === S.theme ? ' sel' : '') + (lock ? ' locked' : '') + '" data-t="' + id + '">' +
      '<div class="sw2" style="background:linear-gradient(160deg,' + t.sky[0] + ',' + t.sky[1] + ')"></div>' +
      '<div style="flex:1"><b>' + (lock ? '🔒 ' : '') + t.name + '</b><small>' + (lock ? 'افتحه في مستوى ' + roadLevel(id) : t.desc + ' · أحسن مسافة ' + fmt(best) + ' م') + '</small></div>' +
      (id === S.theme ? '<span style="color:var(--gold);font-weight:900">✓</span>' : '') + '</div>';
  }).join('');
  $$('#rList .rcard').forEach((el2) => {
    el2.onclick = () => {
      if (myLevel() < roadLevel(el2.dataset.t)) { toast('الطريق ده بيفتح في مستوى ' + roadLevel(el2.dataset.t), 1800); return; }
      S.theme = el2.dataset.t; save();
      buildWorld(scene, S.theme);
      refreshRoads();
      toast('الطريق اتغير: ' + THEMES[S.theme].name);
    };
  });
}

function refreshService() {
  syncCoins();
  const id = S.sel;
  const c = CAR_BY_ID[id];
  const d = dmgOf(id);
  document.getElementById('sCar').textContent = c.name;
  const rows = [['المحرك', d.engine], ['الإطارات', d.tires], ['الهيكل', d.body]];
  document.getElementById('sBars').innerHTML = rows.map((r) => {
    const good = 100 - r[1];
    const col = good > 66 ? '#63e0a5' : good > 33 ? '#f0c97a' : '#ff6b6b';
    return '<div class="brow"><span class="n">' + r[0] + '</span><span class="track"><i class="fill" style="width:' + good + '%;background:' + col + '"></i></span><span class="v">' + Math.round(good) + '%</span></div>';
  }).join('');
  const cost = repairCost(id);
  const note = document.getElementById('sNote');
  note.textContent = cost > 40 ? 'التصليح الكامل بـ ' + fmt(cost) + ' عملة. كل ما الضرر يزيد، العربية بتبقى أبطأ.' : 'العربية زي الفل، مش محتاجة تصليح.';
  const btn = document.getElementById('sFix');
  btn.textContent = 'تصليح كامل · ' + fmt(cost) + ' 🪙';
  btn.disabled = cost <= 40 || S.coins < cost;
  btn.onclick = () => {
    if (S.coins < cost) { toast('محتاج ' + fmt(cost) + ' عملة'); return; }
    addCoins(-cost);
    S.damage[id] = { engine: 0, tires: 0, body: 0 };
    save(); applyUpgrades(); refreshService(); toast('العربية اتصلحت ✅');
  };
}


/* ---------------- garage 3D preview ---------------- */
let pv = null;

function initPreview() {
  if (pv) return pv;
  const canvas = document.getElementById('gPrev');
  if (!canvas || !window.THREE) return null;
  const r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
  r.outputEncoding = THREE.sRGBEncoding;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;

  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, 1.8, 0.1, 60);

  const pm = new THREE.PMREMGenerator(r);
  sc.environment = pm.fromEquirectangular(texEnvCity()).texture;
  pm.dispose();

  sc.add(new THREE.HemisphereLight(0xa9c2ff, 0x0a0d16, 0.5));
  const key = new THREE.DirectionalLight(0xfff3dc, 1.45);
  key.position.set(4.2, 6.4, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1; key.shadow.camera.far = 18;
  key.shadow.camera.left = -4; key.shadow.camera.right = 4;
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0012;
  sc.add(key);
  const rimA = new THREE.DirectionalLight(0x86a8ff, 0.95); rimA.position.set(-5, 2.6, -4); sc.add(rimA);
  const rimB = new THREE.DirectionalLight(0xf0c97a, 0.65); rimB.position.set(-3.4, 1.1, 4.6); sc.add(rimB);

  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.1, 56),
    new THREE.MeshBasicMaterial({ color: 0x0a0e18 }));
  disc.rotation.x = -Math.PI / 2;
  sc.add(disc);
  /* soft contact shadow that always reads well */
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.6),
    new THREE.MeshBasicMaterial({ map: texBlob(), transparent: true, opacity: 0.85, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.006;
  sc.add(blob);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.66, 72),
    new THREE.MeshBasicMaterial({ color: 0xf0c97a, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; sc.add(ring);

  const spin = new THREE.Group();
  sc.add(spin);
  pv = { r: r, sc: sc, cam: cam, spin: spin, car: null, t: 0, raf: 0 };
  return pv;
}

function disposeTree(obj) {
  if (!obj) return;
  obj.traverse(function (o) {
    if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(function (m) { if (m && m.dispose) m.dispose(); });
    }
  });
}

function updateGaragePreview() {
  const p = initPreview();
  if (!p) return;
  if (p.car) { p.spin.remove(p.car); disposeTree(p.car); p.car = null; }
  const spec = CAR_BY_ID[S.sel] || CARS[0];
  const wid = S.wheels[S.sel] || 'stock';
  const wheel = WHEELS.filter(function (w) { return w.id === wid; })[0] || WHEELS[0];
  const ck = S.colors[S.sel] || spec.colors[0];
  const col = (SWATCH[ck] || SWATCH.silver).hex;
  const car = buildCar(spec, { color: col, wheel: wheel, lights: true });
  car.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  car.rotation.y = 0;
  p.spin.add(car);
  p.car = car;
  sizePreview();
}

function sizePreview() {
  if (!pv) return;
  const c = pv.r.domElement;
  const w = Math.max(1, c.clientWidth), h = Math.max(1, c.clientHeight);
  pv.r.setSize(w, h, false);
  pv.cam.aspect = w / h;
  pv.cam.updateProjectionMatrix();
  fitPreview();
}

function fitPreview() {
  if (!pv || !pv.car) return;
  const box = new THREE.Box3().setFromObject(pv.car);
  const sp = box.getBoundingSphere(new THREE.Sphere());
  const vFov = pv.cam.fov * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * pv.cam.aspect);
  const dist = (sp.radius / Math.sin(Math.min(vFov, hFov) / 2)) * 1.08;
  const dir = new THREE.Vector3(0.60, 0.44, 0.82).normalize();
  pv.cam.position.copy(sp.center).add(dir.multiplyScalar(dist));
  pv.cam.lookAt(sp.center);
}

function previewFrame() {
  if (!pv) return;
  pv.raf = requestAnimationFrame(previewFrame);
  pv.t += 0.016;
  if (pv.car) pv.car.rotation.y = Math.sin(pv.t * 0.35) * 0.55;
  pv.r.render(pv.sc, pv.cam);
}
function startPreview() {
  if (!pv) updateGaragePreview();
  if (!pv || pv.raf) return;
  sizePreview();
  pv.raf = requestAnimationFrame(previewFrame);
}
function stopPreview() {
  if (pv && pv.raf) { cancelAnimationFrame(pv.raf); pv.raf = 0; }
}

/* ---------------- navigation ---------------- */
function go(scr) {
  if (scr === 'scrGarage') { G.mode = 'garage'; refreshGarage(); }
  else if (scr === 'scrRoads') { G.mode = 'menu'; refreshRoads(); }
  else if (scr === 'scrService') { G.mode = 'menu'; refreshService(); }
  else if (scr === 'scrShop') { G.mode = 'menu'; renderShop(G.shopTab || 'cars'); }
  else G.mode = 'menu';
  show(scr);
  if (scr === 'scrGarage') startPreview(); else stopPreview();
}

function bindUI() {
  document.getElementById('btnPlay').onclick = () => { buzz(12); startTrip(); };
  document.getElementById('btnGarage').onclick = () => go('scrGarage');
  document.getElementById('btnRoads').onclick = () => go('scrRoads');
  document.getElementById('btnService').onclick = () => go('scrService');
  document.getElementById('btnShop').onclick = () => go('scrShop');
  document.getElementById('shBack').onclick = () => go('scrHome');
  $$('.tab').forEach((t) => {
    t.onclick = () => {
      $$('.tab').forEach((x) => x.classList.remove('sel'));
      t.classList.add('sel');
      G.shopTab = t.dataset.tab;
      renderShop(G.shopTab);
    };
  });
  document.getElementById('btnAbout').onclick = () => show('scrAbout');
  document.getElementById('aBack').onclick = () => go('scrHome');
  document.getElementById('gBack').onclick = () => go('scrHome');
  document.getElementById('rBack').onclick = () => go('scrHome');
  document.getElementById('sBack').onclick = () => go('scrHome');
  document.getElementById('btnPause').onclick = togglePause;
  document.getElementById('pResume').onclick = togglePause;
  document.getElementById('pHome').onclick = () => { G.paused = false; endTrip(); };
  document.getElementById('oAgain').onclick = () => startTrip();
  document.getElementById('oGarage').onclick = () => go('scrGarage');
  document.getElementById('oHome').onclick = () => go('scrHome');
}

/* ---------------- boot ---------------- */
function boot() {
  loadSave();
  initThree();
  rebuildPlayer();
  bindInput();
  bindUI();
  syncCoins();
  show('scrHome');
  const ld = document.getElementById('loading');
  if (ld) ld.classList.add('hide');
  requestAnimationFrame((t) => { lastT = t; frame(t); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && G.mode === 'play' && !G.paused) {
      G.paused = true; show('scrPause');
    }
  });
  /* PWA */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(() => {
        const p = document.getElementById('pwaPill');
        if (p) p.textContent = 'أوف لاين · متثبتة على الجهاز';
      }).catch(() => {});
    });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();


/* ---------------- shop ---------------- */
function renderShop(tab) {
  tab = tab || 'cars';
  G.shopTab = tab;
  syncCoins();
  const list = document.getElementById('shList');
  if (!list) return;
  const id = S.sel, spec = CAR_BY_ID[id];
  let items = [];

  if (tab === 'cars') {
    items = CARS.map((c) => {
      const own = S.owned.indexOf(c.id) >= 0;
      return {
        ic: '🚗', name: c.name, sub: own ? (c.id === id ? 'شغالة دلوقتي' : 'مملوكة · ' + c.tag) : c.tag + ' · ' + c.len + 'م',
        btn: own ? (c.id === id ? 'شغالة' : 'اختار') : fmt(c.price) + ' 🪙', own: own,
        fn: () => {
          if (own) { S.sel = c.id; save(); rebuildPlayer(); toast('بقت عربيتك'); renderShop('cars'); return; }
          if (S.coins < c.price) { toast('محتاج ' + fmt(c.price) + ' عملة'); return; }
          addCoins(-c.price); S.owned.push(c.id); S.colors[c.id] = c.colors[0]; S.sel = c.id; save();
          rebuildPlayer(); toast('مبروك! ' + c.name + ' بقت بتاعتك 🎉', 1800); renderShop('cars');
        }
      };
    });
  } else if (tab === 'up') {
    const up = (S.upgrades && S.upgrades[id]) || { engine: 0, tires: 0 };
    [['engine', 'ترقية محرك', 'سرعة أعلى'], ['tires', 'ترقية إطارات', 'تحكم أحسن']].forEach((r) => {
      const lvl = up[r[0]] || 0;
      items.push({
        ic: r[0] === 'engine' ? '⚙️' : '🛞', name: r[1], sub: 'مستوى ' + lvl + '/5 · ' + r[2],
        btn: lvl >= 5 ? 'أعلى مستوى' : fmt(150 * (lvl + 1)) + ' 🪙', own: lvl >= 5,
        fn: () => { buyUp(r[0]); renderShop('up'); }
      });
    });
  } else {
    WHEELS.forEach((w) => {
      const own = (S.wheels[id] || 'stock') === w.id;
      items.push({
        ic: '🛞', name: 'جنوط ' + w.name, sub: own ? 'مركّبة' : 'شكل مختلف للعربية',
        btn: own ? 'مركّبة' : (w.price ? fmt(w.price) + ' 🪙' : 'مجانًا'), own: own,
        fn: () => {
          if (w.price && S.coins < w.price) { toast('محتاج ' + fmt(w.price) + ' عملة'); return; }
          if (!own && w.price) addCoins(-w.price);
          S.wheels[id] = w.id; save(); rebuildPlayer(); renderShop('parts');
        }
      });
    });
    spec.colors.forEach((k) => {
      const sw = SWATCH[k];
      const price = k === spec.colors[0] ? 0 : sw.price;
      const own = (S.colors[id] || spec.colors[0]) === k;
      items.push({
        ic: '🎨', name: 'لون ' + ({ silver: 'فضي', white: 'أبيض', black: 'أسود', red: 'أحمر', blue: 'أزرق', green: 'أخضر', orange: 'برتقالي', purple: 'بنفسجي', gold: 'ذهبي', cyan: 'سماوي' }[k] || k),
        sub: own ? 'متركّب' : (price ? 'لون مميز' : 'لون أساسي'),
        btn: own ? 'متركّب' : (price ? fmt(price) + ' 🪙' : 'مجانًا'), own: own,
        fn: () => {
          if (price && S.coins < price) { toast('محتاج ' + fmt(price) + ' عملة'); return; }
          if (!own && price) addCoins(-price);
          S.colors[id] = k; save(); rebuildPlayer(); renderShop('parts');
        }
      });
    });
  }

  list.innerHTML = items.map((it, i) =>
    '<div class="sitem"><div class="sic">' + it.ic + '</div><div class="stx"><b>' + it.name + '</b><small>' + it.sub + '</small></div>' +
    '<button class="sbuy' + (it.own ? ' own' : '') + '" data-i="' + i + '">' + it.btn + '</button></div>').join('');
  $$('#shList .sbuy').forEach((b) => { b.onclick = () => items[+b.dataset.i].fn(); });
  $$('.tab').forEach((t) => t.classList.toggle('sel', t.dataset.tab === tab));
   }
