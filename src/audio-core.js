// audio.js — 効果音（WebAudio で前もって合成。音程が滑る音は使わない）。場所ごとの音の束を切りかえて鳴らす
export const SR = 44100;
let ctx = null, born = 0, master = null, finalNode = null, on = true, vol = 0.55, mus = 6;
const banks = {}, last = {}; let cur = 'ui';
try { const sv = JSON.parse(localStorage.getItem('torchlight-koyomi.audio') || 'null'); if (sv) { on = sv.on; vol = sv.vol ?? vol; mus = sv.mus ?? (sv.on ? 6 : 0); } } catch (e) { /* 無視 */ }
function save() { try { localStorage.setItem('torchlight-koyomi.audio', JSON.stringify({ on, vol, mus })); } catch (e) { /* 無視 */ } }

// ---- 合成の道具 ----
export function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1; }; }
export function mk(sec) { return new Float32Array(Math.floor(sec * SR)); }
export function noise(d, seed = 1, amp = 1) { const r = rng(seed); for (let i = 0; i < d.length; i++) d[i] += r() * amp; return d; }
export function env(d, a, dcy, curve = 3) { // a/dcy は秒
  const A = a * SR, n = d.length;
  for (let i = 0; i < n; i++) { const e = i < A ? i / A : Math.pow(Math.max(0, 1 - (i - A) / (dcy * SR)), curve); d[i] *= e; }
  return d;
}
export function lp(d, fc) { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * k; d[i] = y; } return d; }
export function hp(d, fc) { const k = Math.exp(-2 * Math.PI * fc / SR); let y = 0, x0 = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = k * (y + x - x0); x0 = x; d[i] = y; } return d; }
export function bp(d, f, q) { // 双二次の帯域通過
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
  return d;
}
export function sine(d, f, amp, start = 0, decay = 0.2, ph = 0) { // 減衰するサイン（音程は一定）
  const s0 = Math.floor(start * SR);
  for (let i = s0; i < d.length; i++) { const t = (i - s0) / SR; d[i] += Math.sin(2 * Math.PI * f * t + ph) * amp * Math.exp(-t / decay) * Math.min(1, t * 2000); }
  return d;
}
export function ring(d, f, parts, amp, start = 0, decay = 0.3) { // 金属・木の響き（倍音は非整数）
  for (const [m, a, dk] of parts) sine(d, f * m, amp * a, start, decay * dk);
  return d;
}
export function norm(d, peak) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return taper(d); }
export function taper(d) { const n = Math.min(400, d.length >> 2); for (let i = 0; i < n; i++) { d[d.length - 1 - i] *= i / n; } return d; }
export function mix(...arrs) { const n = Math.max(...arrs.map(a => a.length)); const o = new Float32Array(n); for (const a of arrs) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }

export const BELL = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.25, 0.3], [8.93, 0.12, 0.18]];
export const METAL = [[1, 1, 1], [2.32, 0.7, 0.6], [4.25, 0.5, 0.4], [6.63, 0.3, 0.25]];
export const WOOD = [[1, 1, 1], [2.57, 0.4, 0.4], [4.9, 0.15, 0.2]];
export const GLASS = [[1, 1, 1], [2.1, 0.6, 0.6], [3.6, 0.4, 0.4], [5.3, 0.2, 0.3]];


// 束を登録する。中身は鳴らす前に少しずつ作る（場所に入るとき画面が止まらないように）
export const peek = name => banks[name];
export function bank(name, make) { if (!banks[name]) banks[name] = { make, buf: {} }; }
export function use(name) { cur = name; const b = banks[name]; if (!ctx || !b || b.done) return; const ks = Object.keys(b.make); let i = 0; const go = () => { const t = performance.now(); while (i < ks.length && performance.now() - t < 6) buf(b, ks[i++]); if (i < ks.length) setTimeout(go, 8); else b.done = true; }; go(); }
function buf(b, k) { if (b.buf[k] || !b.make[k]) return b.buf[k]; const d = b.make[k](), q = ctx.createBuffer(1, d.length, SR); q.getChannelData(0).set(d); return b.buf[k] = q; }
// 仕上げ: 0.7 まではそのまま、その上はなだらかに丸める。音楽と効果音が重なっても割れない
function lastStage(c) { const a = c.createGain(), s = c.createWaveShaper(), n = 4097, C = new Float32Array(n), W = 2.5; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * W, v = Math.abs(x); C[i] = Math.sign(x) * (v < 0.7 ? v : 0.7 + 0.29 * Math.tanh((v - 0.7) / 0.29)); } a.gain.value = 1 / W; s.curve = C; a.connect(s); s.connect(c.destination); return a; }
export const output = () => finalNode;
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); born = performance.now(); master = ctx.createGain(); master.gain.value = on ? vol : 0; const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; master.connect(c); c.connect(finalNode = lastStage(ctx)); use('ui'); } catch (e) { ctx = null; }
}
export function play(n, v = 1, from, pitch = 1) {
  if (!ctx || !on || (ctx.state !== 'running' && performance.now() - born > 300)) return; // 止まっているあいだの音はためない（動きだしたときに、まとめて鳴ってしまう）
  const b = banks[from || cur] || {}, q = (b.make && b.make[n] && buf(b, n)) || (banks.ui.make[n] && buf(banks.ui, n)); if (!q) return;
  const now = ctx.currentTime, id = n; if (last[id] && now - last[id] < 0.035) return; last[id] = now;
  const src = ctx.createBufferSource(); src.buffer = q; src.playbackRate.value = (0.96 + Math.random() * 0.08) * pitch; const g = ctx.createGain(); g.gain.value = v; src.connect(g); g.connect(master); src.start();
}
export const ui = (n, v) => play(n, v, 'ui');
export function isOn() { return on; }
export function setOn(v) { on = v; if (master) master.gain.value = on ? vol : 0; save(); }
export function getVol() { return vol; }
// 音楽の大きさ 0〜10（鳴らすのは music/player.js）
export const context = () => ctx, getMus = () => mus; export function setMus(v) { mus = v; save(); }
// 効果音の目盛り 0〜10。6 がもとの大きさ
export const getLevel = () => (on ? Math.max(0, Math.min(10, Math.round(vol / 0.55 * 6))) : 0);
export function setLevel(v) { on = v > 0; if (v) vol = v / 6 * 0.55; if (master) master.gain.value = on ? vol : 0; save(); }
export function setVol(v) { vol = v; if (master) master.gain.value = on ? vol : 0; save(); }

// 里と帳面の音
bank('ui', {
  click: () => norm(ring(mk(0.08), 1400, WOOD, 1, 0, 0.03), 0.22),
  move: () => norm(ring(mk(0.06), 900, WOOD, 1, 0, 0.02), 0.14),
  ok: () => norm(mix(ring(mk(0.5), 784, BELL, 0.6, 0, 0.2), ring(mk(0.5), 1175, BELL, 0.5, 0.06, 0.25)), 0.3),
  back: () => norm(ring(mk(0.12), 520, WOOD, 1, 0, 0.05), 0.2),
  no: () => norm(mix(ring(mk(0.2), 220, WOOD, 1, 0, 0.06), ring(mk(0.2), 196, WOOD, 0.8, 0.08, 0.06)), 0.28),
  step: () => norm(mix(sine(mk(0.1), 95, 1, 0, 0.03), env(lp(noise(mk(0.08), 5), 1100), 0.002, 0.045)), 0.12),
  page: () => norm(env(bp(noise(mk(0.35), 9), 3200, 0.6), 0.05, 0.28, 1.6), 0.2),
  tear: () => { const d = env(bp(noise(mk(0.7), 12), 2600, 0.7), 0.02, 0.62, 1.2); for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sign(Math.sin(i / SR * 6.283 * 46)); return norm(d, 0.3); },
  fruit: () => norm(mix(ring(mk(1.2), 1047, BELL, 0.6, 0, 0.35), ring(mk(1.2), 1319, BELL, 0.5, 0.07, 0.35), ring(mk(1.2), 1568, BELL, 0.5, 0.14, 0.5)), 0.34),
  art: () => norm(mix(ring(mk(2.4), 392, BELL, 0.6, 0, 0.9), ring(mk(2.4), 587, BELL, 0.5, 0.14, 0.9), ring(mk(2.4), 784, BELL, 0.5, 0.28, 0.9), ring(mk(2.4), 1175, BELL, 0.45, 0.42, 1.1)), 0.42),
  lamp: () => norm(mix(env(lp(noise(mk(1.2), 30), 900), 0.12, 0.9, 1.6), ring(mk(2.6), 262, BELL, 0.8, 0.1, 1.2), ring(mk(2.6), 523, BELL, 0.4, 0.3, 1.1)), 0.45),
  bell: () => norm(ring(mk(3), 146, BELL, 1, 0, 1.5), 0.45),
  lose: () => norm(mix(ring(mk(1.6), 196, BELL, 0.8, 0, 0.7), ring(mk(1.6), 147, BELL, 0.8, 0.28, 0.8)), 0.4),
  tongue: () => { const n = Math.floor(SR * 0.14), d = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / n; p += 6.283 * (300 + 900 * Math.sin(t * 3.1)) / SR; d[i] = Math.sin(p) * Math.sin(t * 3.14) ** 1.5; } return norm(d, 0.2); },
  eat: () => norm(mix(env(bp(noise(mk(0.12), 3), 1400, 1), 0.004, 0.09), ring(mk(0.7), 880, BELL, 0.4, 0.12, 0.3)), 0.3),
  hush: () => norm(mix(env(bp(noise(mk(0.7), 41), 480, 0.6), 0.42, 0.24, 1), sine(mk(0.7), 62, 0.7, 0.1, 0.3)), 0.34),
  slam: () => norm(mix(sine(mk(1.6), 58, 1, 0, 0.42), sine(mk(1.6), 87, 0.6, 0, 0.26), env(lp(noise(mk(0.5), 42), 1500), 0.002, 0.3, 2), ring(mk(1.6), 131, BELL, 0.5, 0.02, 0.7), ring(mk(1.6), 330, WOOD, 0.6, 0.0, 0.06)), 0.6),
  whoosh: () => norm(env(bp(noise(mk(0.4), 43), 1500, 0.6), 0.14, 0.24, 1.4), 0.26),
  stamp: () => norm(mix(sine(mk(0.7), 74, 1, 0, 0.12), env(lp(noise(mk(0.2), 44), 1900), 0.001, 0.09, 2), ring(mk(2), 294, BELL, 0.42, 0.06, 0.8), ring(mk(2), 441, BELL, 0.3, 0.16, 0.8)), 0.55),
  roar: () => { const a = bp(noise(mk(1.4), 26), 320, 0.7), b = bp(noise(mk(1.4), 27), 760, 1.2); const d = mix(a, b); for (let i = 0; i < d.length; i++) d[i] *= (0.65 + 0.35 * Math.sin(i / SR * 2 * Math.PI * 19)); env(d, 0.15, 1.2, 1.4); return norm(lp(d, 1400), 0.6); },
  rewind: () => norm(mix(env(bp(noise(mk(2.2), 15), 700, 0.5), 1.4, 0.8, 1), ring(mk(3), 98, BELL, 0.9, 1.3, 1.2)), 0.5),
});
