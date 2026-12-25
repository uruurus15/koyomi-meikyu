// sky.js — 里の空。一日目のやわらかい朝から十日目の赤い夕闇まで、日ごとに色と月が変わる
import { mk, h2, css, mix, lite, dark, glow, puff, oval, ball, poly, smooth, clamp01, noise } from './art.js';
const TAU = Math.PI * 2, sin = Math.sin;
// 上の空・下の空・地平の光・遠い山・近い山・景色にかける色・明るさ
const PAL = [
  ['#5aa0d8', '#d8ecec', '#fff2c8', '#7ea6c8', '#4c8468', '#ffffff', 1],
  ['#4a90d0', '#f4ecc8', '#ffe8a8', '#7c9cc4', '#4c8460', '#fffaf0', 1],
  ['#4c7cc4', '#ffd8a0', '#ffd080', '#8088b4', '#54784c', '#fff0dc', 0.97],
  ['#4c5ca4', '#ffb07c', '#ffb060', '#7c6c9c', '#4c5c44', '#ffdcc0', 0.88],
  ['#3a3a7c', '#f0788c', '#ff9060', '#64508c', '#3c4448', '#e8b8b8', 0.74],
  ['#241c50', '#b04468', '#ff6a50', '#443468', '#242c3c', '#b894bc', 0.6],
  ['#080818', '#3a1840', '#a82838', '#1c1838', '#10142a', '#6c6ca8', 0.42], // 十一日目の夜
];
export function palOf(day) { const t = day > 10 ? 6 : (day - 1) / 9 * 5, i = Math.min(5, t | 0), k = Math.min(1, t - i), a = PAL[i], b = PAL[Math.min(6, i + 1)]; if (day > 10) return { sky0: PAL[6][0], sky1: PAL[6][1], hor: PAL[6][2], far: PAL[6][3], near: PAL[6][4], tint: PAL[6][5], lum: 0.42, night: 1 }; const q = n => css(mix(a[n], b[n], k)); return { sky0: q(0), sky1: q(1), hor: q(2), far: q(3), near: q(4), tint: q(5), lum: a[6] + (b[6] - a[6]) * k, night: smooth(6, 10.5, day) }; }

const wv = (x, a, b, c, p) => sin(x * TAU * a + p) * 0.5 + sin(x * TAU * b + p * 2) * 0.3 + sin(x * TAU * c + p * 3) * 0.2;
const layerMemo = new Map();
function ridge(key, w, h, base, amp, p, c0, c1, tree, snow) {
  const id = key + c0 + c1; if (layerMemo.has(id)) return layerMemo.get(id); if (layerMemo.size > 40) layerMemo.clear();
  const m = mk(w, h, 2), g = m.g; g.beginPath(); g.moveTo(0, h); const Y = x => { let y = base - wv(x / w, 2, 5, 13, p) * amp; if (tree) y -= Math.abs(sin(x / w * TAU * 41 + p)) * tree + Math.abs(sin(x / w * TAU * 67 + p)) * tree * 0.6; return y; };
  for (let x = 0; x <= w; x += 1.5) g.lineTo(x, Y(x)); g.lineTo(w, h); g.closePath(); const q = g.createLinearGradient(0, base - amp, 0, h); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fill();
  g.save(); g.globalCompositeOperation = 'source-atop'; const nz = noise(128, 5, 3 + p | 0, 4); // 山ひだ
  for (let i = 0; i < 260; i++) { const x = h2(i, 1, p * 9 | 0) * w, y = Y(x) + h2(i, 2, 5) * h * 0.55, L = 6 + h2(i, 3, 5) * 16, d = h2(i, 4, 5) > 0.5 ? 1 : -1, v = nz[((y * 2 | 0) % 128) * 128 + ((x | 0) % 128)]; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * L * 0.3, y + L * 0.4, x + d * L * 0.7, y + L); g.strokeStyle = v > 0.5 ? css(lite(c0, 0.3), 0.16) : css(dark(c0, 0.5), 0.16); g.lineWidth = 1.2; g.stroke(); }
  if (snow) for (let x = 0; x <= w; x += 3) { const y = Y(x), t = base - amp * 0.35; if (y < t) { poly(g, [x - 4, y - 1, x + 4, y - 1, x + 2.4, y + (t - y) * 0.7 + (x % 2) * 3, x - 1, y + (t - y) * 0.45, x - 3, y + (t - y) * 0.75]); g.fillStyle = snow; g.fill(); } }
  g.restore(); layerMemo.set(id, m); return m;
}
// 月: 日が進むほど満ちて、大きく赤くなる
export function moon(g, x, y, r, day, f, white = false) { // white: 白さをとり戻した満月
  const k = clamp01((day - 1) / 10), col = css(white ? '#fff6dc' : mix('#fffbe8', '#ff7a58', smooth(0.45, 1, k))), a = 0.45 + 0.55 * smooth(0.2, 0.7, k);
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, r * 4.4, col, 0.22 + 0.4 * k); glow(g, x, y, r * 1.9, col, 0.3 + 0.35 * k); g.restore(); g.save(); g.globalAlpha *= a; ball(g, x, y, r, col, { hi: 0.5, lo: 0.2, lw: 0 });
  g.save(); oval(g, x, y, r); g.clip(); for (const [a1, b, q] of [[-0.35, -0.25, 0.26], [0.3, 0.3, 0.2], [0.2, -0.45, 0.14], [-0.3, 0.45, 0.17], [0.55, -0.1, 0.11], [-0.05, 0.05, 0.3]]) { oval(g, x + a1 * r, y + b * r, r * q, r * q * 0.86); g.fillStyle = css(dark(col, 0.3), 0.26); g.fill(); } g.restore();
  const ph = k < 0.92 ? k / 0.92 : 1; if (ph < 0.98) { g.save(); oval(g, x, y, r * 1.02); g.clip(); g.beginPath(); g.arc(x, y, r * 1.04, -Math.PI / 2, Math.PI / 2, true); g.ellipse(x, y, Math.abs(1 - ph * 2) * r * 1.04, r * 1.04, 0, Math.PI / 2, -Math.PI / 2, ph < 0.5); g.closePath(); g.fillStyle = 'rgba(60,80,130,0.42)'; g.fill(); g.restore(); }
  g.restore(); void f;
}
export function drawSky(g, W, gy, ox, day, f, { mx = 330, my = 52, white = false } = {}) {
  const P = palOf(day), q = g.createLinearGradient(0, 0, 0, gy); q.addColorStop(0, P.sky0); q.addColorStop(0.72, P.sky1); q.addColorStop(1, P.hor); g.fillStyle = q; g.fillRect(0, 0, W, gy + 2);
  if (P.night > 0) for (let i = 0; i < 130; i++) { const x = ((h2(i, 7) * 560 - ox * 0.02) % 560 + 560) % 560 - 30, y = h2(i, 8) * gy * 0.72, tw = 0.5 + 0.5 * sin(f * 0.05 + i), r = 0.3 + h2(i, 9) ** 3 * 0.9; g.fillStyle = `rgba(255,248,232,${P.night * (0.3 + 0.7 * tw) * (1 - y / gy)})`; oval(g, x, y, r); g.fill(); if (r > 0.9) glow(g, x, y, 6, '#e8d8ff', P.night * tw * 0.6); }
  moon(g, mx - ox * 0.03, my, 13 + day * 1.7, day, f, white);
  const cc = css(mix(mix('#ffffff', P.hor, 0.35), P.sky0, day > 10 ? 0.8 : P.night * 0.55)); for (let i = 0; i < 8; i++) { const s = 0.8 + (i % 3) * 0.34, x = ((i * 131 + f * (0.03 + i * 0.006) - ox * 0.08) % 760 + 760) % 760 - 130, y = 34 + (i * 41 % 74); for (const [a, b, r] of [[0, 0, 26], [22, 4, 19], [-23, 5, 18], [7, -7, 18], [40, 7, 12], [-40, 8, 12]]) puff(g, x + a * s, y + b * s, r * s, cc, 0.8 - P.night * 0.35, i % 4, r * 0.5 * s); }
  const L = [[ridge('a', 640, 110, 62, 44, 1.1, P.far, css(mix(P.far, P.hor, 0.55)), 0, day < 5 ? 'rgba(255,255,255,0.75)' : ''), 0.08, 0, 640], [ridge('b', 640, 76, 42, 24, 2.6, css(mix(P.far, P.near, 0.55)), css(mix(P.near, P.hor, 0.38)), 1.6), 0.18, 2, 640], [ridge('c', 640, 50, 28, 11, 4.2, P.near, css(mix(P.near, P.hor, 0.16)), 3.6), 0.34, 4, 640]];
  L.forEach(([m, k, dy, w], n) => { const o = ((ox * k) % w + w) % w; for (let x = -o; x < W; x += w) g.drawImage(m.c, x, gy - m.h + dy, w + 0.4, m.h); const z = g.createLinearGradient(0, gy - m.h * 0.7, 0, gy); z.addColorStop(0, css(P.hor, 0)); z.addColorStop(1, css(P.hor, [0.55, 0.34, 0.18][n] * (day > 10 ? 0.5 : 1))); g.fillStyle = z; g.fillRect(0, gy - m.h * 0.7, W, m.h * 0.7 + dy); });
  return P;
}
