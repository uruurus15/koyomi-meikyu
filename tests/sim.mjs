// 早回し試験: 自動操作で何階も下る。詰まり・壁へのめり込み・階の秒数・戦いの割合・死亡を測る
import { Game, DT } from '../src/sim.js';

const SEEDS = +(process.env.SEEDS || 12), FROM = +(process.env.FROM || 0), MINUTES = +(process.env.MIN || 12);
let bad = 0, eo = 0;
const seen = {};
const floors = [], deaths = [], hurtBy = {}, clears = [], yoko = [], bossT = {}, econ = {};
const ONE = !!process.env.ONE; // ONE=1: 踏破か死亡まで 1 周だけ
let fightFrames = 0, frames = 0, stuck = 0, buys = 0, kills = {}, unlocks = 0;
for (let s = 1; s <= SEEDS; s++) {
  const g = new Game((s + FROM) * 7919);
  let floorStart = 0, t = 0, idleT = 0, lx = 0, lz = 0, mark = '', maxDepth = 1;
  let over = false, bossAt = 0;
  for (let i = 0; i < MINUTES * 3600 && !over; i++) {
    g.step({}); t += DT; frames++;
    const h = g.hero;
    if (!g.free(h.x, h.z, h.r - 0.02)) { bad++; if (bad < 4) console.log('wall overlap', s, h.x, h.z, g.depth); }
    for (const e of g.enemies) if (!g.free(e.x, e.z, e.r - 0.02)) { bad++; if (++eo < 4) console.log('enemy in wall', s, e.type, e.x.toFixed(2), e.z.toFixed(2), g.depth); }
    if (g.enemies.some(e => e.awake && Math.hypot(e.x - h.x, e.z - h.z) < 7)) fightFrames++;
    // 6秒以上、場所も戦いも変わらなければ詰まり
    const sig = [g.slain, g.gold, g.depth, g.enemies.reduce((a, e) => a + e.hp, 0), h.hp].join();
    if (Math.hypot(h.x - lx, h.z - lz) > 1.2 || sig !== mark || h.state === 'dead') { lx = h.x; lz = h.z; mark = sig; idleT = 0; } else idleT += DT;
    if (idleT > 6) { stuck++; idleT = 0; console.log('stuck seed', s, 'depth', g.depth, 'pos', h.x.toFixed(1), h.z.toFixed(1), g.bot.label, g.bot.goal?.key); }
    for (const ev of g.events) {
      seen[ev.type] = (seen[ev.type] || 0) + 1;
      if (ev.type === 'newfloor' && ev.depth > 1) { floors.push({ d: ev.depth - 1, sec: t - floorStart, seed: s }); floorStart = t; maxDepth = Math.max(maxDepth, ev.depth); }
      if (ev.type === 'newrun') floorStart = t;
      if (ev.type === 'alert' && ev.kind === 'boss') bossAt = t;
      if (ev.type === 'bossdead') { (bossT[g.depth] ||= []).push(t - bossAt); }
      if (ev.type === 'clear') { clears.push(g.clearTime); if (ONE) over = true; }
      if (ev.type === 'death' && ONE) over = true;
      if (ev.type === 'buy') { const h2 = g.hero; (econ[g.depth] ||= []).push([g.gold, h2.hearts, h2.sword, h2.torch]); }
      if (g.depth > 15) { console.log('BELOW 15'); bad++; over = true; }
      if (ev.type === 'death') deaths.push(g.depth);
      if (ev.type === 'hurt') hurtBy[ev.cause] = (hurtBy[ev.cause] || 0) + ev.dmg;
      if (ev.type === 'buy') buys += ev.bought.length;
      if (ev.type === 'kill') kills[ev.kind] = (kills[ev.kind] || 0) + 1;
    }
    g.events.length = 0;
    if (t - floorStart > 300) { console.log('floor too long seed', s, 'depth', g.depth, g.bot.label, g.bot.goal?.key, 'enemies', g.enemies.length, 'key', g.hasKey); floorStart = t; bad++; }
  }
  process.stdout.write(`seed ${s}: maxDepth ${maxDepth}\n`);
}
const secs = floors.map(f => f.sec).sort((a, b) => a - b);
console.log('floors', floors.length, 'median', secs[secs.length >> 1]?.toFixed(1), 'p10', secs[Math.floor(secs.length * 0.1)]?.toFixed(1), 'p90', secs[Math.floor(secs.length * 0.9)]?.toFixed(1));
console.log('floor1 median', floors.filter(f => f.d === 1).map(f => f.sec).sort((a, b) => a - b)[Math.floor(floors.filter(f => f.d === 1).length / 2)]?.toFixed(1));
console.log('deaths', deaths.length, deaths.sort((a, b) => a - b).join(' '));
console.log('fight ratio', (fightFrames / frames).toFixed(2), 'stuck', stuck, 'overlap/toolong', bad, 'buys', buys);
console.log('telegraph', seen.telegraph, 'eswing', seen.eswing, 'block', seen.block);
console.log('kills', kills, 'hurt', hurtBy);
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
console.log('clears', clears.length, '/', SEEDS, 'clear min', clears.length ? (med(clears) / 60).toFixed(1) : '-');
for (const d in bossT) console.log('boss', d, 'n', bossT[d].length, 'sec', med(bossT[d]).toFixed(0), 'max', Math.max(...bossT[d]).toFixed(0));
for (const d in econ) console.log('shop', d, 'gold left', med(econ[d].map(a => a[0])), 'hearts', med(econ[d].map(a => a[1])), 'sword', med(econ[d].map(a => a[2])), 'torch', med(econ[d].map(a => a[3])));
process.exit(stuck || bad ? 1 : 0);
