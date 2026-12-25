// jitter.mjs — 自動操作のこよみが、同じ場所で毎こま行ったり来たりしていないか(画面が震えて見える)を数える
import { Game, DT } from '../src/sim.js';
let total = 0, frames = 0; const by = new Map(), afterChest = [];
for (let s = 1; s <= +(process.env.SEEDS || 6); s++) {
  const g = new Game(s * 7919); let run = 0, chestT = -9, a = null, b = null;
  for (let i = 0; i < 60 * 60 * +(process.env.MIN || 8); i++) {
    g.step(null); if (g.events.some(e => e.type === 'chest')) chestT = i * DT; g.events.length = 0;
    const h = g.hero, c = { x: h.x, z: h.z }; frames++;
    // 2 こま前とほぼ同じ所、1 こま前とは違う所
    if (a && b && h.state === 'idle' && Math.hypot(c.x - b.x, c.z - b.z) > 0.02 && Math.hypot(c.x - a.x, c.z - a.z) < 0.02) { if (++run >= 3) { total++; const k = (g.bot.label || '-'); by.set(k, (by.get(k) || 0) + 1); if (i * DT - chestT < 1) afterChest.push(k); } } else run = 0;
    a = b; b = c;
  }
}
console.log('frames', frames, 'jitter', total, 'after chest', afterChest.length, [...by].sort((x, y) => y[1] - x[1]).map(q => q.join(' ')).join(' / '));
