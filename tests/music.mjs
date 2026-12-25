// 曲の譜の間違い(小節の長さ・読めない字)と、すべての録り音が壊れていないかを見る
import { compile, zoneKeys } from '../src/music/score.js';
import { SONGS } from '../src/music/songs.js';
import { makeZone } from '../src/music/inst.js';
let ng = 0; const keys = new Set();
for (const id in SONGS) {
  const C = compile(id, SONGS); for (const e of C.errs) { ng++; console.log('NG', e); }
  for (const k of zoneKeys(id, SONGS)) keys.add(k);
  console.log(id, (C.form.reduce((a, n) => a + C.secs[n].len, 0) / 48 * 60 / C.song.bpm).toFixed(1) + '秒', C.form.reduce((a, n) => a + C.secs[n].evs.length, 0) + '音');
}
for (const k of keys) { const [i, m] = k.split(' '); const d = makeZone(i, +m); let max = 0, nan = false; for (const v of d) { if (!Number.isFinite(v)) nan = true; else max = Math.max(max, Math.abs(v)); } if (nan || max < 0.05 || max > 1) { ng++; console.log('NG', k, max, nan); } }
console.log('songs', Object.keys(SONGS).length, 'zones', keys.size, 'NG', ng);
process.exit(ng ? 1 : 0);
