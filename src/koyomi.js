// koyomi.js — 小狐こよみの十日めぐりの絵(hero.js)を、地下の立て看板に描く
import { newHero, drawHero } from './hero.js';
import { COMBO } from './sim.js';

export const UNIT = 0.052; // hero.js の 1 単位 = 世界の 0.052(耳の先まで約 28 単位)
export const SHEET = { w: 60, h: 56, ax: 30, ay: 43 };
const P = 5, SIN = Math.sin(38 * Math.PI / 180), S2 = Math.SQRT1_2;

export class KoyomiSprite {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = SHEET.w * P; this.c.height = SHEET.h * P;
    this.g = this.c.getContext('2d');
    this.H = newHero(); this.f = 0; this.cx = 1; this.glow = null;
  }
  // 世界の向きを画面の向きへ
  draw(g, eating) {
    const h = g.hero; this.f++;
    const dx = Math.cos(h.dir), dz = Math.sin(h.dir);
    const sx = (dx - dz) * S2, sy = (dx + dz) * S2;
    if (Math.abs(sx) > 0.2) this.cx = Math.sign(sx);
    const c = h.state === 'attack' ? COMBO[h.combo] : null;
    const o = {
      x: (h.x - h.z) * S2 / UNIT, y: (h.x + h.z) * S2 * SIN / UNIT, f: this.f, fire: 0.9,
      cx: this.cx * Math.min(1, Math.abs(sx) * 1.4), sy, run: h.moving, aim: Math.atan2(sy * SIN, sx),
    };
    if (c) {
      const k = Math.min(1, h.t / (c.dur * 0.75));
      if (c.torch) { o.pose = 'slash'; o.k = k; o.flip = true; o.fire = 1.8; } // 二段目は狐火の返し
      else if (c.heavy) { o.pose = 'spin'; o.k = k; }
      else { o.pose = 'slash'; o.k = k; }
    } else if (h.state === 'dodge') { o.pose = 'dash'; o.run = false; }
    else if (h.state === 'hurt') o.pose = 'hurt';
    else if (h.state === 'dead') { o.pose = 'hurt'; o.mood = 'down'; }
    else if (h.state === 'descend') { o.run = true; }
    else if (h.state === 'clear') { o.run = false; o.happy = true; o.pose = 'up'; }
    if (h.hp <= h.maxHp * 0.3 && !o.pose) o.low = true;
    if (eating && !o.mood && h.state !== 'hurt') o.mood = 'eat';
    const G = this.g;
    G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, this.c.width, this.c.height);
    G.setTransform(P, 0, 0, P, (SHEET.ax - o.x) * P, (SHEET.ay - o.y) * P);
    drawHero(G, this.H, o);
    this.glow = this.H.gl.find(q => q[3] === '#3c9cff') || this.glow; // 御幣の先の狐火
    return this.c;
  }
  // 御幣の先の狐火(看板の上の位置。右が +x、上が +y、世界の長さ)
  torchTip() { const q = this.glow; return q ? { x: q[0] * UNIT, y: -q[1] * UNIT } : { x: -0.3, y: 1.1 }; }
}

// 大きな立ち絵(表紙・倒れたとき)
export function portrait(g, H, f, x, y, scale, mood) {
  drawHero(g, H, { x, y, f, cx: 0, sy: 1, fire: 0.9, mood, scale, happy: mood === 'happy' });
}
export { newHero };
