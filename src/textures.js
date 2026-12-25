// textures.js — 石畳・石壁・炎などを計算で描く
import * as THREE from 'three';
import { makeRng } from './dungeon.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat = true, srgb = true) { const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function speckle(g, w, h, r, n, a) { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${r() * a})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); } }

// 4×4 マスぶんの石畳
export function floorTexture(pal, seed, moss) {
  const S = 512, [c, g] = canvas(S, S), r = makeRng(seed);
  g.fillStyle = pal.gap; g.fillRect(0, 0, S, S);
  const rows = 5; let y = 0;
  for (let j = 0; j < rows; j++) {
    const h = S / rows; let x = -r() * 70; const off = x;
    while (x < S + off) {
      let w = 80 + r() * 90; if (x + w > S + off - 50) w = S + off - x;
      const v = 0.8 + r() * 0.36, col = `rgb(${pal.floor.map(q => Math.min(255, q * v) | 0).join(',')})`;
      for (const ox of [0, S, -S]) {
        const X = x + ox + 3, Y = y + 3, W = w - 6, Hh = h - 6;
        g.fillStyle = col; g.beginPath(); g.roundRect(X, Y, W, Hh, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(X + 4, Y, W - 8, 3);
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(X + 4, Y + Hh - 4, W - 8, 4);
      }
      x += w;
    }
    y += h;
  }
  speckle(g, S, S, r, 5200, 0.16);
  // ひび
  for (let i = 0; i < 16; i++) { let x = r() * S, z = r() * S, a = r() * 6.28; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 11; z += Math.sin(a) * 11; g.lineTo(x, z); } g.stroke(); }
  // 苔
  for (let i = 0; i < moss; i++) { const x = r() * S, z = r() * S, R = 6 + r() * 26; for (let k = 0; k < 45; k++) { g.fillStyle = `rgba(${60 + r() * 30},${90 + r() * 40},${48 + r() * 20},${0.12 + r() * 0.3})`; const a = r() * 6.28, d = r() * R; g.fillRect(x + Math.cos(a) * d, z + Math.sin(a) * d, 3, 3); } }
  return tex(c);
}

export function wallTexture(pal, seed, moss) {
  const S = 256, [c, g] = canvas(S, S), r = makeRng(seed);
  g.fillStyle = pal.gap; g.fillRect(0, 0, S, S);
  const rows = 4;
  for (let j = 0; j < rows; j++) {
    const h = S / rows; let x = (j % 2) * -40;
    while (x < S) {
      const w = 70 + (r() * 3 | 0) * 18, v = 0.78 + r() * 0.4;
      for (const ox of [0, S]) {
        g.fillStyle = `rgb(${pal.wall.map(q => Math.min(255, q * v) | 0).join(',')})`; g.beginPath(); g.roundRect(x + ox + 2, j * h + 2, w - 4, h - 4, 9); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + ox + 7, j * h + 3, w - 14, 4);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + ox + 7, j * h + h - 9, w - 14, 6);
      }
      x += w;
    }
  }
  speckle(g, S, S, r, 2600, 0.2);
  for (let i = 0; i < moss; i++) { const x = r() * S, y = S * (0.6 + r() * 0.4); for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(64,${96 + r() * 30},52,${0.1 + r() * 0.3})`; g.fillRect(x + (r() - 0.5) * 34, y + (r() - 0.5) * 22, 3, 3); } }
  return tex(c);
}

export function woodTexture() {
  const [c, g] = canvas(128, 128), r = makeRng(5);
  for (let i = 0; i < 4; i++) { const v = 0.8 + r() * 0.35; g.fillStyle = `rgb(${122 * v | 0},${78 * v | 0},${44 * v | 0})`; g.fillRect(i * 32, 0, 32, 128); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(i * 32, 0, 2, 128); for (let k = 0; k < 20; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.25})`; g.fillRect(i * 32 + r() * 30, r() * 128, 1, 10 + r() * 30); } }
  return tex(c);
}

// 炎 4 こま
export function flameFrames(cold) {
  const out = [];
  for (let n = 0; n < 4; n++) {
    const [c, g] = canvas(48, 72), r = makeRng(40 + n);
    const lean = (n - 1.5) * 3.2;
    const cols = cold ? ['#2a5cff', '#5fc0ff', '#e8fbff'] : ['#d8401a', '#ff8e22', '#ffd860', '#fff8e0'];
    cols.forEach((col, i) => {
      const k = 1 - i * 0.22, x = 24, y = 58;
      g.fillStyle = col; g.beginPath(); g.moveTo(x, y + 10 * k);
      g.bezierCurveTo(x - 20 * k, y + 8 * k, x - 14 * k, y - 16 * k, x + lean * k + (r() - 0.5) * 5, y - 50 * k - r() * 6);
      g.bezierCurveTo(x + 6 * k, y - 22 * k, x + 20 * k, y - 4 * k, x, y + 10 * k); g.fill();
    });
    out.push(tex(c, false));
  }
  return out;
}
export function glowTexture() {
  const [c, g] = canvas(64, 64), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64); return tex(c, false);
}
export function webTexture() {
  const [c, g] = canvas(128, 128); g.strokeStyle = 'rgba(220,226,240,0.75)'; g.lineWidth = 1;
  const rays = 7; for (let i = 0; i < rays; i++) { const a = i / (rays - 1) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 126, Math.sin(a) * 126); g.stroke(); }
  for (let R = 22; R < 120; R += 19) { g.beginPath(); for (let i = 0; i < rays; i++) { const a = i / (rays - 1) * Math.PI / 2, x = Math.cos(a) * R, y = Math.sin(a) * R; if (i) { const b = (i - 0.5) / (rays - 1) * Math.PI / 2; g.quadraticCurveTo(Math.cos(b) * R * 0.86, Math.sin(b) * R * 0.86, x, y); } else g.moveTo(x, y); } g.stroke(); }
  return tex(c, false);
}
export function bannerTexture(col) {
  const [c, g] = canvas(64, 128);
  g.fillStyle = col; g.beginPath(); g.moveTo(4, 0); g.lineTo(60, 0); g.lineTo(60, 112); g.lineTo(46, 98); g.lineTo(32, 126); g.lineTo(18, 102); g.lineTo(4, 118); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 10; x < 60; x += 17) g.fillRect(x, 0, 7, 100);
  // 三日月の紋(こよみの髪かざり)
  g.fillStyle = '#d8a84a'; g.beginPath(); g.arc(32, 46, 16, 0, 6.29); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(39, 40, 14, 0, 6.29); g.fill(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = col; g.fillRect(14, 28, 40, 36);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d8a84a'; g.fillRect(4, 0, 56, 5);
  return tex(c, false);
}
export function blobTexture() {
  const [c, g] = canvas(64, 64), q = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  q.addColorStop(0, 'rgba(0,0,0,0.7)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return tex(c, false, false);
}
export function puddleTexture(seed, rim) {
  const [c, g] = canvas(128, 128), r = makeRng(seed);
  g.fillStyle = '#fff';
  for (let i = 0; i < 11; i++) { g.beginPath(); g.ellipse(64 + (r() - 0.5) * 50, 64 + (r() - 0.5) * 50, 16 + r() * 24, 12 + r() * 20, r() * 3, 0, 6.29); g.fill(); }
  if (rim) { const [d, h] = canvas(128, 128); h.drawImage(c, 0, 0); h.globalCompositeOperation = 'destination-out'; h.drawImage(c, 5, 5, 118, 118); return tex(d, false); }
  return tex(c, false, false);
}
export function splatTexture(seed) {
  const [c, g] = canvas(64, 64), r = makeRng(seed); g.fillStyle = '#fff';
  g.beginPath(); g.arc(32, 32, 13, 0, 6.29); g.fill();
  for (let i = 0; i < 22; i++) { const a = r() * 6.29, d = 8 + r() * 22; g.beginPath(); g.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 1 + r() * 5 * (1 - d / 40), 0, 6.29); g.fill(); }
  return tex(c, false, false);
}
export function runeTexture(moon) {
  const [c, g] = canvas(moon ? 128 : 256, moon ? 128 : 256);
  if (moon) { // 格子から落ちる月の光
    g.fillStyle = 'rgba(170,200,255,0.8)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(14 + i * 27, 14 + j * 27, 19, 19);
  } else { // 魔法陣: 二重の輪のあいだに刻み文字、内に六芒星
    g.strokeStyle = g.fillStyle = '#8ad4ff'; g.translate(128, 128); g.lineCap = 'round';
    const ring = (R, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R, 0, 6.29); g.stroke(); };
    ring(122, 5); ring(92, 4); ring(38, 4);
    g.lineWidth = 5; for (const s of [0, 1]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * 2 + s) * 1.0472 - 1.5708; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 90, Math.sin(a) * 90); } g.closePath(); g.stroke(); }
    const GL = [[0, -9, 0, 9, 0, -9, 7, -3], [-5, 9, -5, -9, 5, 9, 5, -9], [0, 9, 0, -9, -6, -2, 6, -2], [-5, -9, 5, 0, 5, 0, -5, 9], [0, 9, 0, -9, 0, 0, 7, -7], [-6, 9, 0, -9, 0, -9, 6, 9]];
    g.lineWidth = 4; for (let i = 0; i < 18; i++) { const q = GL[(i * 5) % 6]; g.save(); g.rotate(i / 18 * 6.2832); g.translate(0, -107); for (let k = 0; k < q.length; k += 4) { g.beginPath(); g.moveTo(q[k], q[k + 1]); g.lineTo(q[k + 2], q[k + 3]); g.stroke(); } g.restore(); }
    for (let i = 0; i < 6; i++) { const a = i * 1.0472 - 1.5708; g.beginPath(); g.arc(Math.cos(a) * 65, Math.sin(a) * 65, 5, 0, 6.29); g.fill(); }
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.7854, R = i % 2 ? 8 : 27; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.fill();
  }
  return tex(c, false);
}

// こよみの狐火: 右を頭にした尾の長い炎。ゆらぎ 6 こま
export function foxfireTextures() {
  return Array.from({ length: 6 }, (_, f) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), ph = f / 6 * Math.PI * 2;
    const flame = (k, col) => { // 頭は丸く、尾は波打って三つに裂ける
      const y = (x, a) => 32 + Math.sin(ph + x * 0.07 + a) * (100 - x) * 0.07, R = 21 * k, hx = 98;
      g.beginPath(); g.moveTo(hx + R, 32); g.bezierCurveTo(hx + R, 32 - R * 1.25, hx - R * 1.4, 32 - R * 1.15, 58, y(58, 0) - 13 * k);
      g.quadraticCurveTo(40, y(40, 0.3) - 13 * k, 98 - 82 * k, y(16, 0.4) - 15 * k); g.quadraticCurveTo(44, y(44, 0) - 6 * k, 50, y(50, 0) - 3 * k);
      g.quadraticCurveTo(30, y(30, 1) - 2, 98 - 95 * k, y(4, 1)); g.quadraticCurveTo(32, y(32, 1) + 5 * k, 52, y(52, 0.6) + 4 * k);
      g.quadraticCurveTo(40, y(40, 2) + 12 * k, 98 - 74 * k, y(24, 2) + 17 * k); g.bezierCurveTo(60, y(60, 0) + 16 * k, hx - R * 1.2, 32 + R * 1.2, hx, 32 + R); g.quadraticCurveTo(hx + R, 32 + R * 0.9, hx + R, 32); g.closePath(); g.fillStyle = col; g.fill();
    };
    flame(1.06, 'rgba(14,34,110,0.85)'); flame(0.94, '#2c7cf0'); flame(0.7, '#6cc4ff'); flame(0.42, '#f2fcff');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}

// 吹きつける炎のかたまり: 白熱 → 橙 → 赤くすすけた色
export function puffTextures() {
  return [['#ff9a20', '#ffd84a', '#fffbe0'], ['#e8480c', '#ff8a18', '#ffd040'], ['#8a1c08', '#d83c0c', '#ff8420']].map((cols, n) => {
    const [c, g] = canvas(64, 64), r = makeRng(70 + n);
    cols.forEach((col, i) => { const R = 25 - i * 7.5; g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI * 2, x = 32 + Math.cos(a) * R * 0.62, y = 32 + Math.sin(a) * R * 0.62, q = R * (0.42 + r() * 0.16); g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); } g.arc(32, 32, R * 0.75, 0, 7); g.fill(); });
    return tex(c, false);
  });
}
