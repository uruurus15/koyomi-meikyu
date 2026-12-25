// brush.js — 題字まわりの明朝の字・札・和紙(十日めぐりの表紙にそろえる)
export const SERIF = "'Shippori Mincho', 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', serif";
const FIRE = [[0, '#fffbe8'], [0.34, '#ffdc90'], [0.72, '#ff9248'], [1, '#e4402a']];
// fire = 白から朱へのうつり。それ以外は一色。暗い縁と、にじむ灯を重ねる
export function ink(g, s, x, y, size, { color = '#ffe9c4', fire = false, align = 'center', a = 1, weight = 800, glow = '#1a0620' } = {}) {
  g.save(); g.globalAlpha = a; g.font = `${weight} ${size}px ${SERIF}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = fire ? 'rgba(255,90,40,0.65)' : glow; g.shadowBlur = size * 0.45; g.lineWidth = Math.max(2.5, size * 0.11); g.strokeStyle = fire ? '#300812' : 'rgba(26,6,32,0.85)'; g.strokeText(s, x, y);
  g.shadowBlur = 0; let fill = color;
  if (fire) { fill = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); for (const [k, c] of FIRE) fill.addColorStop(k, c); }
  g.fillStyle = fill; g.fillText(s, x, y); g.restore();
}
// 縦書き。y は一文字目の上。返すのは下の端
export function column(g, s, x, y, size, opts = {}, step = 1.04) {
  [...s].forEach((c, i) => ink(g, c, x, y + size * step * (i + 0.5), size, opts));
  return y + size * step * [...s].length;
}
// 朱の落款
export function seal(g, c, x, y, s) {
  g.save(); g.fillStyle = '#c4261a'; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = '#ffd8c8'; g.lineWidth = Math.max(1, s * 0.05); g.strokeRect(x - s * 0.39, y - s * 0.39, s * 0.78, s * 0.78);
  g.font = `800 ${s * 0.6}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff2e4'; g.fillText(c, x, y + s * 0.03); g.restore();
}
// 暗い紅の地に金の縁の札。sel は選んでいる札
export function button(g, r, label, size, sel) {
  g.save(); const q = g.createLinearGradient(0, r.y, 0, r.y + r.h); q.addColorStop(0, sel ? '#e04c2e' : 'rgba(74,24,38,0.94)'); q.addColorStop(1, sel ? '#9c2016' : 'rgba(34,10,28,0.94)');
  g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, size * 0.24); g.shadowColor = sel ? 'rgba(255,120,60,0.55)' : 'rgba(10,0,10,0.5)'; g.shadowBlur = size * 0.6; g.fillStyle = q; g.fill();
  g.shadowBlur = 0; g.strokeStyle = sel ? '#ffd88a' : '#b8863c'; g.lineWidth = 1.5; g.stroke();
  g.font = `700 ${size}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = sel ? '#fffbe8' : '#ffeecb'; g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.04); g.restore();
}
// 和紙の札
export function washi(g, x, y, w, h) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 10); g.shadowColor = 'rgba(10,0,12,0.6)'; g.shadowBlur = 24; g.fillStyle = '#f1e4c4'; g.fill(); g.shadowBlur = 0;
  g.strokeStyle = '#a8783c'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(168,120,60,0.45)'; g.lineWidth = 1; g.strokeRect(x + 7, y + 7, w - 14, h - 14); g.restore();
}
export function word(g, s, x, y, size, color, align = 'center', weight = 700) {
  g.save(); g.font = `${weight} ${size}px ${SERIF}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y); g.restore();
}
