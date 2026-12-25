// touch.js — スマホの操作: 左側のどこでも移動スティック、右下に攻撃と回避
import { rr } from './art.js';

const R = 56; // スティックの可動半径
export class Touch {
  constructor() {
    this.on = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.stick = null; this.btn = new Map(); this.dodgeEdge = false; this.safe = { t: 0, r: 0, b: 0, l: 0 }; this.W = 0; this.H = 0;
  }
  resize(W, H) {
    this.W = W; this.H = H;
    const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(p); const s = getComputedStyle(p); this.safe = { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 }; p.remove();
  }
  get k() { return Math.max(0.8, Math.min(1.3, Math.min(this.W, this.H) / 400)); }
  buttons() {
    const k = this.k, x = this.W - this.safe.r, y = this.H - this.safe.b;
    return [{ id: 'atk', x: x - 68 * k, y: y - 80 * k, r: 46 * k }, { id: 'dodge', x: x - 152 * k, y: y - 46 * k, r: 33 * k }];
  }
  menuButton(top) { const k = this.k; return { x: this.W - this.safe.r - 62 * k, y: top, w: 50 * k, h: 40 * k }; }
  down(id, x, y, swallow) {
    const b = this.buttons().find(q => Math.hypot(x - q.x, y - q.y) < q.r * 1.3);
    if (b) { this.btn.set(id, { id: b.id, swallow }); if (b.id === 'dodge' && !swallow) this.dodgeEdge = true; return; }
    if (x < this.W * 0.55 && !this.stick) this.stick = { id, ox: x, oy: y, x, y };
  }
  move(id, x, y) {
    const s = this.stick; if (!s || s.id !== id) return;
    s.x = x; s.y = y;
    const dx = x - s.ox, dy = y - s.oy, d = Math.hypot(dx, dy), m = R * this.k;
    if (d > m) { s.ox = x - dx / d * m; s.oy = y - dy / d * m; } // 指が遠くへ行ったら、根元もついてくる
  }
  up(id) { if (this.stick?.id === id) this.stick = null; this.btn.delete(id); }
  clear() { this.stick = null; this.btn.clear(); this.dodgeEdge = false; }
  get held() { return !!this.stick || this.btn.size > 0; }
  input() {
    let x = 0, y = 0; const s = this.stick;
    if (s) { const m = R * this.k; x = (s.x - s.ox) / m; y = (s.y - s.oy) / m; const l = Math.hypot(x, y); if (l < 0.18) x = y = 0; }
    return { x, y, atk: [...this.btn.values()].some(b => b.id === 'atk' && !b.swallow), dodge: this.dodgeEdge };
  }
  drawMenuButton(g, top, dpr) {
    const b = this.menuButton(top), k = this.k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 0.85;
    rr(g, b.x, b.y, b.w, b.h, 8 * k); g.fillStyle = 'rgba(20,12,26,0.8)'; g.fill(); g.strokeStyle = 'rgba(226,180,96,0.85)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#f4e8d0'; for (let i = 0; i < 3; i++) g.fillRect(b.x + 14 * k, b.y + (12 + i * 7) * k, b.w - 28 * k, 3 * k);
    g.globalAlpha = 1;
  }
  draw(g, dpr) {
    const k = this.k, s = this.stick;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const circle = (x, y, r, fill, line) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 2; g.stroke(); } };
    const ox = s ? s.ox : this.safe.l + 90 * k, oy = s ? s.oy : this.H - this.safe.b - 90 * k;
    g.globalAlpha = s ? 0.75 : 0.4;
    circle(ox, oy, R * k, 'rgba(20,12,26,0.6)', '#e8bc64');
    let dx = 0, dy = 0; if (s) { dx = s.x - s.ox; dy = s.y - s.oy; }
    circle(ox + dx, oy + dy, 24 * k, '#f4e8d0');
    const pressed = new Set([...this.btn.values()].map(b => b.id));
    for (const b of this.buttons()) {
      g.globalAlpha = pressed.has(b.id) ? 0.95 : 0.6;
      circle(b.x, b.y, b.r, pressed.has(b.id) ? 'rgba(120,70,40,0.9)' : 'rgba(20,12,26,0.7)', '#e8bc64');
      g.fillStyle = '#fff0d8'; g.font = `${b.r * 0.46}px DotGothic16, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.id === 'atk' ? '攻撃' : '回避', b.x, b.y);
    }
    g.globalAlpha = 1;
  }
}
