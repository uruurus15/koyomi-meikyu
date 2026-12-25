// すべての効果音を一度ずつ作り、壊れた値と無音がないかを見る
import '../src/sound.js';
import { peek } from '../src/audio-core.js';
let ng = 0;
for (const [k, make] of Object.entries(peek('depth').make)) {
  const d = make(); let max = 0, nan = false;
  for (const v of d) { if (!Number.isFinite(v)) nan = true; else max = Math.max(max, Math.abs(v)); }
  if (nan || max < 0.05 || max > 1) { ng++; console.log('NG', k, max, nan); }
}
console.log('sounds', Object.keys(peek('depth').make).length, 'NG', ng);
process.exit(ng ? 1 : 0);
