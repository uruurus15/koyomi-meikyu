// traps.mjs — 仕掛けの置き場と働き(魔法陣と階段の重なり・炎の筋・矢・火薬樽)
import { Game } from '../src/sim.js';
import { generate, makeRng, idx, FLOOR } from '../src/dungeon.js';
let ng = 0; const ok = (n, c) => { if (!c) { ng++; if (ng < 12) console.log('NG', n); } }, count = {};
for (let d = 1; d <= 15; d++) for (let s = 1; s <= 120; s++) {
  const F = generate(d, makeRng(s * 101 + d));
  for (const c of F.cold) ok('rune on stairs ' + d + ' ' + s, Math.max(Math.abs(c.x - F.stairs.x), Math.abs(c.z - F.stairs.z)) > 1.9);
  if (d < 15) for (const c of F.cold) { count.rune = (count.rune || 0) + 1; ok('rune overlap ' + d + ' ' + s, [...F.props.filter(p => p.type === 'pillar' || p.type === 'brazier'), ...F.chests, ...F.kegs].every(p => Math.hypot(p.x - c.x, p.z - c.z) > 1.2)); }
  for (const t of F.traps) { count[t.type] = (count[t.type] || 0) + 1; for (const [x, z] of t.tiles || [[t.tx, t.tz]]) ok('trap tile ' + t.type, F.grid[idx(x, z)] === FLOOR && !F.block[idx(x, z)]); }
  count.keg = (count.keg || 0) + F.kegs.length;
}
const find = type => { for (let s = 1; s < 400; s++) { const g = new Game(s); g.loadFloor(4); const t = type === 'keg' ? g.F.kegs[0] : g.F.traps.find(t => t.type === type); if (t) { g.auto = false; g.enemies.length = 0; return [g, t]; } } };
const run = (g, sec) => { const seen = []; for (let i = 0; i < sec * 60; i++) { g.step({}); seen.push(...g.events.map(e => e.type)); g.events.length = 0; } return seen; };
{ const [g, t] = find('jet'); g.hero.x = t.wx + t.nx * 1.5; g.hero.z = t.wz + t.nz * 1.5; const e = run(g, 5); ok('jet hurts', e.includes('hurt') && e.includes('jetwarn')); }
{ const [g, t] = find('plate'); g.hero.x = t.x; g.hero.z = t.z; const e = run(g, 2); ok('plate fires', e.filter(x => x === 'dart').length === 3 && e.includes('hurt')); }
{ const [g, k] = find('keg'); g.hero.x = g.F.start.x; g.hero.z = g.F.start.z; g.lightKeg(k, 0.5); const e = run(g, 1); ok('keg booms', e.includes('boom') && !g.F.block[idx(k.tx, k.tz)]); }
console.log('traps NG', ng, JSON.stringify(count)); process.exit(ng ? 1 : 0);
