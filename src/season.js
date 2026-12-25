// season.js — 里の季節。暦が巻き戻るたびに、ひとつ先の季節の十日になる（見た目だけ。進み具合には関わらない）
import { css, mix, lite, dark, glow, oval, poly, stroke, h2 } from './art.js';
export const SEASONS = [
  { id: 'haru', name: '春', say: '' },
  { id: 'aki', name: '秋', say: 'ずれた暦は、里を紅葉の季節へ運びました。', grass: ['#b0a04c', '#c0a850', '#6c6430'], blade: ['#8c8a38', '#e4c060'], bush: ['#a8642c', '#d8a040'], front: ['#3a2814', '#6c4a20'], moss: [122, 96, 48], flower: ['#e8483c', '#f0a040', '#b890ff', '#ffffff'] },
  { id: 'fuyu', name: '冬', say: 'ずれた暦は、里を雪の季節へ運びました。', grass: ['#e4ecf6', '#d4e0f0', '#9cb0cc'], blade: ['#a8b8cc', '#ffffff'], bush: ['#b4c8dc', '#eef4fc'], front: ['#8298b8', '#d8e4f4'], moss: [206, 216, 232], flower: ['#e0384c', '#ffffff', '#e0384c', '#ff8a98'] },
  { id: 'natsu', name: '夏', say: 'ずれた暦は、里を蛍の季節へ運びました。', grass: ['#58a43c', '#68b444', '#285e2c'], blade: ['#2c7a34', '#8cd850'], bush: ['#2c7a3c', '#58a848'], front: ['#0c2c1c', '#1c5428'], moss: [74, 108, 48], flower: ['#ffc830', '#ffd850', '#70a8ff', '#ffffff'] },
];
export const seasonIx = loop => ((Math.max(1, loop || 1) - 1) % 4 + 4) % 4;
// いまの季節。里を出て場所へ入るときに main が決め、庭と回廊の絵がこれを見る
let now = 0; export const setSeason = ix => { now = ix; }, season = () => now;
export const seasonOf = sv => SEASONS[seasonIx(sv.loop)];
const MOMIJI = ['#d8432c', '#e8702c', '#f0a030', '#e8c040', '#c83028'], sin = Math.sin, TAU = Math.PI * 2;
// 葉の色: 春の色 c を、その季節の色へ
export function leafCol(ix, c, sd, pine) {
  if (ix === 0) return c; const r = h2(Math.floor(sd * 7), 3, 61);
  if (ix === 1) return pine ? mix(c, '#6c7038', 0.25) : MOMIJI[Math.floor(r * 5)]; if (ix === 2) return pine ? mix(c, '#dce8f4', 0.34) : mix('#c8d8ea', '#f4f8ff', r); return pine ? c : mix('#2f8a3c', '#64b444', r);
}
// 屋根の雪: 棟から軒へ、まるい縁で
export function snowRoof(g, x0, y0, x1, y1, xa, xb) {
  const H = y1 - y0, n = Math.max(4, Math.round((x1 - x0) / 11)), k = 0.62, L = xa + (x0 - xa) * k, R = xb + (x1 - xb) * k, y = y0 + H * k; g.save(); g.beginPath(); g.moveTo(xa - 1, y0 - 2.4); g.lineTo(xb + 1, y0 - 2.4); g.lineTo(R + 1, y - 2);
  for (let i = n; i > 0; i--) { const a = L + (R - L) * i / n, b = L + (R - L) * (i - 1) / n, d = 2.4 + h2(i, x0 | 0, 7) * H * 0.2; g.bezierCurveTo(a - 0.6, y + d, b + 0.6, y + d, b, y - 1); } g.closePath(); const q = g.createLinearGradient(0, y0 - 2, 0, y + 5); q.addColorStop(0, '#ffffff'); q.addColorStop(0.7, '#eaf1fb'); q.addColorStop(1, '#b4c8e4'); g.fillStyle = q; g.fill(); stroke(g, 'rgba(110,136,178,0.65)', 0.7);
  for (let x = x0 + 5; x < x1 - 3; x += 7 + h2(x | 0, 1, 8) * 8) { const l = 2 + h2(x | 0, 2, 8) * 5; poly(g, [x - 0.9, y1, x + 0.9, y1, x, y1 + l]); g.fillStyle = 'rgba(226,240,255,0.92)'; g.fill(); } g.restore();
}
export const hill = (ix, c) => (ix === 1 ? mix(c, '#b07c34', 0.62) : ix === 2 ? mix(c, '#eef4fc', 0.8) : ix === 3 ? mix(c, '#3c8c34', 0.5) : c);
// 冬の木: 葉を落とした枝に、雪がのる
export function bareTree(g, sd) {
  const S = []; const go = (x, y, a, l, w, d) => { const X = x + Math.cos(a) * l, Y = y + sin(a) * l, cx = (x + X) / 2 + (h2(d, w * 9 | 0, sd) - 0.5) * 4, cy = (y + Y) / 2; S.push([x, y, cx, cy, X, Y, w]); if (d < 4) for (const k of d === 0 ? [-0.62, 0.02, 0.58] : [-0.44, 0.42]) go(X, Y, a + k + (h2(d * 7 + k * 10 | 0, X | 0, sd) - 0.5) * 0.3, l * (0.7 + h2(X | 0, d, sd) * 0.14), w * 0.62, d + 1); };
  go(0, 1, -Math.PI / 2, 25, 6, 0); g.lineCap = 'round'; const P = (q, dy) => { g.beginPath(); g.moveTo(q[0], q[1] + dy); g.quadraticCurveTo(q[2], q[3] + dy, q[4], q[5] + dy); };
  for (const q of S) { P(q, 0); stroke(g, '#3c2a2c', q[6] + 0.9); } for (const q of S) { P(q, 0); stroke(g, '#7c6058', q[6]); } for (const q of S) if (Math.abs(q[5] - q[1]) < Math.abs(q[4] - q[0]) * 2.6) { P(q, -q[6] * 0.42 - 0.5); stroke(g, '#ffffff', Math.max(1.1, q[6] * 0.62)); }
  for (const q of S) if (q[6] < 1.2) { oval(g, q[4], q[5] - 0.6, 1.9 + h2(q[4] | 0, 3, sd) * 1.6, 1.3); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); } oval(g, 0, 1, 12, 2.6); g.fillStyle = '#ffffff'; g.fill(); g.lineCap = 'butt';
}
// 木にのる雪・枝の下の落ち葉
export function treeExtra(g, ix, pine, sd) {
  if (ix === 2) for (const [x, y, w] of [[-7, -30, 9], [7, -42, 8], [-4, -53, 7], [0, -66, 6]]) { oval(g, x, y, w, w * 0.36); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); }
  if (ix === 1 && !pine) for (let i = 0; i < 16; i++) { const x = (h2(i, sd, 41) - 0.5) * 48; oval(g, x, 1 + h2(i, sd, 42) * 4, 1.7, 0.9, h2(i, sd, 43) * 3); g.fillStyle = MOMIJI[i % 5]; g.fill(); }
}
// 地面にちらす: 落ち葉・雪だまり・ひまわりと朝顔
export function ground(g, ix, W, GY, FY) {
  if (ix === 1) for (let i = 0; i < 620; i++) { const x = h2(i, 1, 51) * W, y = GY + 3 + h2(i, 2, 51) * 48; oval(g, x, y, 1.5 + h2(i, 4, 51), 0.9, h2(i, 3, 51) * 3); g.fillStyle = css(MOMIJI[i % 5], y > FY - 9 && y < FY + 13 ? 0.7 : 0.92); g.fill(); }
  if (ix === 2) { for (let i = 0; i < 130; i++) { const x = h2(i, 1, 52) * W, e = i % 2, y = e ? FY + 13 + h2(i, 2, 52) * 5 : FY - 10 + h2(i, 2, 52) * 3, w = 14 + h2(i, 3, 52) * 24; oval(g, x, y, w, 3.4 + h2(i, 4, 52) * 2); g.fillStyle = 'rgba(244,249,255,0.9)'; g.fill(); } for (let x = 40; x < W; x += 13) { oval(g, x, FY + 2 + sin(x * 0.4) * 2, 2, 1); g.fillStyle = 'rgba(120,140,176,0.4)'; g.fill(); } }
  if (ix === 3) for (let i = 0; i < 26; i++) { const x = h2(i, 1, 53) * W, y = FY + 21 + h2(i, 2, 53) * 8, l = 17 + h2(i, 3, 53) * 13, r = 4.6 + h2(i, 4, 53) * 1.6, X = x + 2, Y = y - l; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 1, y - l * 0.6, X, Y); stroke(g, '#3a7a2c', 1.5); for (const d of [-1, 1]) { oval(g, x + d * 3.6, y - l * 0.45 + d, 3.6, 1.7, d * -0.5); g.fillStyle = '#4c9838'; g.fill(); } for (let k = 0; k < 13; k++) { const a = k / 13 * TAU; oval(g, X + Math.cos(a) * r, Y + sin(a) * r, 2.5, 1.2, a); g.fillStyle = k % 2 ? '#ffc820' : '#ffe050'; g.fill(); } oval(g, X, Y, r * 0.68); g.fillStyle = '#6c3c1c'; g.fill(); oval(g, X - 0.7, Y - 0.8, r * 0.36); g.fillStyle = '#94582c'; g.fill(); }
}
// 舞うもの。k = 0..1 の進み
export function drift(g, ix, i, px, t, f) {
  const a = sin(t * Math.PI);
  if (ix === 1) { const y = t * 262, w = f * 0.035 + i; g.save(); g.translate(px, y); g.rotate(w); g.scale(1, 0.35 + 0.65 * Math.abs(sin(w * 1.3))); const p = []; for (let k = 0; k < 14; k++) { const b = k / 14 * TAU, r = k % 2 ? 1.5 : 3.7 - Math.abs(k - 7) * 0.08; p.push(Math.cos(b) * r, sin(b) * r); } poly(g, p); g.fillStyle = css(MOMIJI[i % 5], a); g.fill(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 5); stroke(g, css('#8a3018', a), 0.6); g.restore(); }
  else if (ix === 2) for (const o of [0, 1, 2]) { const u = (t + o * 0.37) % 1, r = 0.8 + ((i * 7 + o * 5) % 5) * 0.4, x = ((px + o * 187 + 40) % 560) - 40; oval(g, x + sin(f * 0.02 + i + o) * 6, u * 268, r); g.fillStyle = `rgba(255,255,255,${0.55 + r * 0.16})`; g.fill(); }
  else if (ix === 3) { const y = 150 + h2(i, 5, 54) * 92 + sin(f * 0.017 + i * 2) * 12, k = Math.max(0, sin(f * 0.04 + i * 1.7)); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, px, y, 10, '#c8ff60', 0.8 * k); g.restore(); oval(g, px, y, 1); g.fillStyle = `rgba(240,255,170,${0.25 + 0.75 * k})`; g.fill(); }
  else { g.save(); g.translate(px, t * 262); g.rotate(f * 0.03 + i); oval(g, 0, 0, 2.2, 1.2); g.fillStyle = `rgba(255,${178 + (i % 4) * 14},200,${a * 0.95})`; g.fill(); g.restore(); } void lite; void dark;
}
