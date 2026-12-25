// altar.mjs — 手で遊ぶときの祭壇: 選ぶ・買う・足りない・上限・閉じる・自動に戻る
import { Game } from '../src/sim.js';
let ng = 0; const ok = (n, c) => { if (!c) { ng++; console.log('NG', n); } };
const run = (g, n = 1) => { for (let i = 0; i < n; i++) g.step({ mx: 0, mz: 0, attack: false, dodge: false }); };
const fresh = seed => { const g = new Game(seed); g.auto = false; g.enemies.length = 0; const S = g.F.shrine; g.hero.x = S.x; g.hero.z = S.z; return g; };
for (let s = 1; s <= 20; s++) {
  const g = fresh(s * 31); if (!g.F.shrine) continue;
  g.gold = 100; g.hero.hp = 1; g.hero.potions = 0; run(g); ok('open', g.menu); ok('heal', g.hero.hp === 7);
  g.menuAct('buy'); ok('guard', g.gold === 100); // 開いた直後は買わない
  const t = g.time; run(g, 30); ok('time stops', g.time === t);
  g.menuAct('buy'); ok('buy sword', g.hero.sword === 1 && g.gold === 60);
  g.menuAct('buy'); ok('too poor', g.hero.sword === 1 && g.gold === 60);
  const hp = g.hero.maxHp; g.menuAct('pick', 1); ok('buy heart', g.hero.maxHp === hp + 2 && g.gold === 30);
  g.menuAct('left'); g.menuAct('left'); ok('wrap', g.menu.sel === 2);
  g.gold = 1e6; for (let i = 0; i < 30; i++) for (let k = 0; k < 3; k++) g.menuAct('pick', k);
  ok('max', g.upgrades().every(o => o.lv === o.max && o.cost === undefined));
  g.menuAct('close'); run(g, 5); ok('closed stays closed', !g.menu);
  const x = g.hero.x; g.hero.x = x + 9; run(g); g.hero.x = x; g.hero.hp = 1; g.hero.state = 'idle'; run(g); ok('reopen', g.menu); ok('heal once', g.hero.hp === 1);
  g.auto = true; run(g); ok('auto closes', !g.menu);
  const a = new Game(s * 31); a.enemies.length = 0; a.gold = 100; a.hero.x = a.F.shrine.x; a.hero.z = a.F.shrine.z; run(a); ok('auto buys', !a.menu && a.gold < 100 && a.F.shrine.used);
}
console.log('altar NG', ng); process.exit(ng ? 1 : 0);
