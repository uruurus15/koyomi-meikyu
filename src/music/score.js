// score.js — 譜面の読み手（DOM 非依存）。旋律は文字の譜、伴奏は和音の並びと型から作り、時刻つきの音の列にする
// 旋律: d8 g8 a4. r2 ＝ 音と長さ / o4 > < オクターブ / v7 強さ(1-9) / ! 強く / ' 短く切る / ^8 のばす / (e) 前打音 / {dega}4 等分 / [dga]2 重ね / g2%16 細かく打ちなおす / | 小節の確かめ
import { INST } from './inst.js';
export const TPQ = 48; const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, STEP = 'cdefgab';
export const mel = (s, o = {}) => ({ k: 'mel', s, ...o });
export const arp = (s, base, v = 5, o = {}) => ({ k: 'arp', s, base, v, ...o });
export const bas = (s, base, v = 6, o = {}) => ({ k: 'bas', s, base, v, ...o });
export const pad = (n, lo, hi, v = 5, o = {}) => ({ k: 'pad', n, lo, hi, v, ...o });
export const hit = (s, fill, o = {}) => ({ k: 'hit', s, fill, ...o });
const lenOf = (n, dots) => { let t = TPQ * 4 / n, q = t; for (let i = 0; i < dots; i++) t += (q /= 2); return t; };
function parseMel(src, song, bar, err) {
  const sig = {}; for (const m of (song.sig || '').matchAll(/([a-g])([+-])/g)) sig[m[1]] = m[2] === '+' ? 1 : -1;
  const out = []; let i = 0, t = 0, o = 4, l = 8, v = 6, grace = null, end = -1, lastM = null; const s = src.replace(/\s+/g, '');
  const num = () => { let n = ''; while (/\d/.test(s[i])) n += s[i++]; return n ? +n : 0; }, dots = () => { let n = 0; while (s[i] === '.') { n++; i++; } return n; };
  const len = () => { let d = lenOf(num() || l, 0), q = d; for (let n = dots(); n > 0; n--) d += (q /= 2); while (s[i] === '^') { i++; const n = num() || l; d += lenOf(n, dots()); } return d; };
  const note = () => { const c = s[i++]; let a = sig[c] || 0; if (s[i] === '+') { a = 1; i++; } else if (s[i] === '-') { a = -1; i++; } else if (s[i] === '=') { a = 0; i++; } return 12 * (o + 1) + PC[c] + a; };
  const put = (m, d, x = {}) => { const e = { t, d, m, v: x.v ?? v }; if (end === t && !x.cut && lastM !== m) e.leg = 1; if (grace !== null) { e.gr = grace; grace = null; } if (x.cut) { e.d = d * 0.5; } out.push(e); lastM = m; end = x.cut ? -1 : t + d; };
  while (i < s.length) { const c = s[i];
    if (c === '|') { i++; if (t % bar) err(`小節の長さ: ${t / TPQ}拍め ${s.slice(Math.max(0, i - 24), i)}`); }
    else if (c === '>') { o++; i++; } else if (c === '<') { o--; i++; } else if (c === 'o') { i++; o = num(); } else if (c === 'l') { i++; l = num(); } else if (c === 'v') { i++; v = num(); }
    else if (c === 'r') { i++; t += len(); lastM = null; }
    else if (c === '(') { i++; grace = note(); if (s[i++] !== ')') err('前打音 ' + s.slice(i - 6, i)); }
    else if (c === '{') { i++; const L = []; while (s[i] !== '}' && i < s.length) { if (s[i] === '>') { o++; i++; } else if (s[i] === '<') { o--; i++; } else if (s[i] === 'r') { i++; L.push(null); } else L.push(note()); } i++; const d = len(), w = d / L.length, t0 = t; L.forEach((m, j) => { t = t0 + w * j; if (m !== null) put(m, w, { v: v - 1 + (j === L.length - 1 ? 1 : 0) }); }); t = t0 + d; end = t; }
    else if (c === '[') { i++; const L = []; while (s[i] !== ']' && i < s.length) { if (s[i] === '>') { o++; i++; } else if (s[i] === '<') { o--; i++; } else L.push(note()); } i++; const d = len(); L.forEach((m, j) => out.push({ t, d, m, v, s: j * 0.012 })); lastM = null; t += d; }
    else if (PC[c] !== undefined) { const m = note(), d = len(); let x = {}; for (;;) { if (s[i] === '!') { x.v = Math.min(9, v + 2); i++; } else if (s[i] === "'") { x.cut = 1; i++; } else break; } if (s[i] === '%') { i++; const w = lenOf(num(), 0), t0 = t, n = Math.round(d / w); for (let j = 0; j < n; j++) { t = t0 + j * w; put(m, w, { v: Math.max(1, (x.v ?? v) - (j % 2 ? 2 : 0)) }); } t = t0 + d; } else { put(m, d, x); t += d; } }
    else { err('読めない字 ' + s.slice(i, i + 8)); i++; } }
  return { evs: out, len: t };
}
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 2: [0, 2, 7], 4: [0, 5, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 9: [0, 2, 4, 7], m9: [0, 2, 3, 7], k: [0, 1, 7], q: [0, 5, 10] };
function parseChords(src, song, bar, err) { // 和音名は譜の調号と関係なく、書いたまま読む（Eb, F#m, G/B）
  const out = []; src.split('|').forEach((b, bi) => { const L = b.trim().split(/\s+/), w = bar / L.length; L.forEach((c, j) => { const m = /^([A-G])([b#]?)([a-zM0-9]*)(?:\/([A-G])([b#]?))?$/.exec(c); if (!m || !QUAL[m[3]]) { err('和音 ' + c); return; } const ac = x => (x === 'b' ? -1 : x === '#' ? 1 : 0), r = (PC[m[1].toLowerCase()] + ac(m[2]) + 12) % 12, bs = m[4] ? (PC[m[4].toLowerCase()] + ac(m[5]) + 12) % 12 : r; out.push({ t: bi * bar + j * w, d: w, r, q: QUAL[m[3]], bs, n: c }); }); }); return { list: out, bars: src.split('|').length };
}
const above = (pc, base) => base + ((pc - base) % 12 + 12) % 12;
// 和音の音を、根音から上へ並べたはしご
const ladder = (c, base) => { const r = above(c.r, base), L = []; for (let o = 0; o < 5; o++) for (const q of c.q) L.push(r + q + o * 12); return L; };
function steps(P, bars, bar, fn, err) { const B = P.s.split('|').map(x => x.replace(/\s+/g, '')), F = P.fill ? P.fill.split('|').map(x => x.replace(/\s+/g, '')) : []; for (let b = 0; b < bars; b++) { const fi = b - (bars - F.length), s = fi >= 0 ? F[fi] : B[b % B.length]; if (!s) continue; const w = bar / s.length; if (!Number.isInteger(w)) err('型の細かさ ' + s); for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '.' || c === '-') continue; let n = 1; while (s[i + n] === '-') n++; fn(c, b * bar + i * w, w * n, i * w); } } }
function voicing(ch, n, lo, hi, prev) { // 前の和音からいちばん動きの少ない重ね
  const pool = []; for (let m = lo; m <= hi; m++) if (ch.q.some(q => (ch.r + q) % 12 === m % 12)) pool.push(m); let best = null, bs = 1e9; const need = Math.min(n, ch.q.length);
  const go = (i, pick) => { if (pick.length === n) { const pcs = new Set(pick.map(m => m % 12)); if (pcs.size < need) return; let c = 0; if (prev) pick.forEach((m, j) => (c += Math.abs(m - prev[j]) + (Math.abs(m - prev[j]) > 5 ? 3 : 0))); else c = Math.abs(pick[0] - (lo + 3)) + Math.abs(pick[n - 1] - (lo + 3 + n * 4)); for (let j = 1; j < n; j++) { const g = pick[j] - pick[j - 1]; if (g < 3) c += 6; if (g > 9) c += (g - 9); } if (c < bs) { bs = c; best = pick.slice(); } return; } for (let j = i; j < pool.length; j++) { pick.push(pool[j]); go(j + 1, pick); pick.pop(); } }; go(0, []); return best || pool.slice(0, n);
}
export const instOf = (song, p) => (song.parts[p] && song.parts[p].i) || p.replace(/\d+$/, '');
// 段の声部。like は何段でもさかのぼる
export const partsOf = (song, n) => (song.S[n].like ? { ...partsOf(song, song.S[n].like), ...song.S[n].p } : song.S[n].p);
const cache = {};
export function compile(id, SONGS) {
  if (cache[id]) return cache[id]; const song = SONGS[id], bar = TPQ * 4 / (song.unit || 4) * (song.beats || 4), errs = [], secs = {}; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const sw = song.swing || 0.5, warp = t => { if (sw === 0.5) return t; const b = Math.floor(t / TPQ), u = t / TPQ - b; return (b + (u < 0.5 ? u * 2 * sw : sw + (u - 0.5) * 2 * (1 - sw))) * TPQ; };
  for (const name in song.S) { const S = song.S[name], song1 = S.sig === undefined ? song : { ...song, sig: S.sig, scale: S.scale, all: S.all }, err = m => errs.push(`${id}.${name}: ${m}`), ch = parseChords(S.ch, song, bar, err), bars = ch.bars, len = bars * bar, evs = []; const at = t => { let c = ch.list[0]; for (const q of ch.list) if (q.t <= t) c = q; return c; };
    const P0 = partsOf(song, name);
    for (const p in P0) { const P = P0[p]; if (!P) continue; const inst = instOf(song, p); if (!INST[inst]) { err('楽器 ' + p); continue; } const L = []; const E = m => err(p + ' ' + m), soft = pos => (pos === 0 ? 1.12 : pos % TPQ === 0 ? 1.02 : 0.9);
      if (P.k === 'mel') { const r = parseMel(P.s, song1, bar, E); if (r.len !== len) E(`長さ ${r.len / bar} 小節（${bars} のはず）`); for (const e of r.evs) L.push({ ...e, m: e.m + (P.up || 0), v: e.v * (P.v || 1) * (e.t % bar === 0 ? 1.06 : 1) }); }
      else if (P.k === 'arp') { let last = -99; steps(P, bars, bar, (c, t, d, pos) => { const m = ladder(at(t), P.base)[+c - 1]; if (m === undefined) return; L.push({ t, d, m, v: P.v * soft(pos) }); last = m; }, E); void last; }
      else if (P.k === 'bas') steps(P, bars, bar, (c, t, d, pos) => { const q = at(t), r = above(q.bs, P.base), five = q.q.map(x => above((q.r + x) % 12, r)).filter(m => m - r >= 5 && m - r <= 9)[0] ?? r + 7; let m; if (c === 'n') { const nx = ch.list.find(z => z.t >= t + d) || ch.list[0], g = above(nx.bs, P.base), sc = song1.all || song1.scale; m = g > r ? g - 1 : g + 1; for (let k = 1; k < 4; k++) { const z = g + (g > r ? -k : k); if (sc.includes((z % 12 + 12) % 12)) { m = z; break; } } } else m = [r, five, r + 12, five + 12][+c - 1]; L.push({ t, d, m, v: P.v * soft(pos) }); }, E);
      else if (P.k === 'pad') { let prev = null, hold = null; for (const c of ch.list) { const V = voicing(c, P.n, P.lo, P.hi, prev); if (P.pat) { for (const m of V) steps({ s: P.pat }, 1, bar, (x, t, d) => { if (t >= c.t % bar && t < c.t % bar + c.d) L.push({ t: Math.floor(c.t / bar) * bar + t, d, m, v: P.v * (+x / 7) }); }, E); } else { const nx = []; for (const m of V) { const h = hold && hold.find(e => e.m === m); if (h && P.tie !== 0) { h.d += c.d; nx.push(h); } else { const e = { t: c.t, d: c.d, m, v: P.v, pad: 1 }; L.push(e); nx.push(e); } } hold = nx; } prev = V; } }
      else if (P.k === 'hit') steps(P, bars, bar, (c, t, d) => L.push({ t, d, m: 60, v: +c }), E);
      for (const e of L) evs.push({ ...e, p, k: P.k, i: inst, t: warp(e.t), d: warp(e.t + e.d) - warp(e.t), v: Math.max(0.6, Math.min(9.5, e.v * (1 + rnd() * 0.1))), s: (e.s || 0) + rnd() * (INST[inst].loop ? 0.004 : 0.009) }); }
    // のばす伴奏が、旋律の長い音と半音でぶつかる所は、そこで息をつぐ
    for (const e of evs) if (e.pad) for (const q of evs) { if (q.pad || q.d < TPQ * 0.9 || INST[q.i].hit || q.i === 'bass' || q.i === 'soko' || q.t >= e.t + e.d || q.t + q.d <= e.t) continue; const g = Math.abs(q.m - e.m); if ((g === 1 || g === 11 || g === 13) && Math.min(q.t + q.d, e.t + e.d) - Math.max(q.t, e.t) >= TPQ * 0.8) e.d = Math.max(0, q.t - e.t - 4); }
    for (let i = evs.length - 1; i >= 0; i--) if (evs[i].d < 6) evs.splice(i, 1);
    for (let b = 0; b < bars; b++) evs.push({ t: b * bar, bar: b }); evs.sort((a, b) => a.t - b.t || (a.bar === undefined) - (b.bar === undefined)); secs[name] = { name, len, bars, evs, ch: ch.list }; }
  const form = song.form.split(/\s+/); for (const n of form) if (!secs[n]) errs.push(`${id}: 段 ${n} がない`);
  return (cache[id] = { id, song, bar, secs, form, loop: song.loop ?? 0, errs });
}
// ひとつの音を、どの録り音をどの速さ・大きさ・長さで鳴らすか。o: { up, spt 一刻の秒 }
const near = (I, m) => I.z.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
export function voice(e, part, o) {
  const I = INST[e.i], m = I.hit ? 60 : e.m + (o.up || 0) + (part.oct || 0) * 12, z = near(I, m), vel = e.v / 9, d = e.d * o.spt;
  const V = { k: e.i, z, rate: I.hit ? 1 + (part.tune || 0) : 2 ** ((m - z) / 12), g: (part.g ?? 0.4) * (0.12 + 0.88 * vel ** 1.5), off: 0, att: 0.002, hold: 9, rel: 0.05, loop: 0, cut: 0, m };
  if (I.hit) return V; V.rel = part.rel ?? I.rel;
  if (I.loop) { V.loop = 1; V.att = Math.min(part.att ?? I.att, d * 0.6 + 0.02); V.hold = Math.max(0.02, d - 0.02); V.off = ((e.m * 0.37) % 1) * 1.5; }
  else if (I.wind) { if (e.leg) { V.off = 0.085; V.att = 0.028; } V.hold = Math.max(I.min, d * (e.leg === undefined && d < 0.2 ? 0.9 : 0.985)); }
  else V.hold = Math.max(I.min, d * 1.02);
  if (I.dyn && vel < 0.72) V.cut = 1100 + 7800 * vel ** 1.6; return V;
}
export const zoneKeys = (id, SONGS, swap = {}) => { const C = compile(id, SONGS), set = new Set(); for (const n in C.secs) for (const e of C.secs[n].evs) { if (e.bar !== undefined) continue; const pt = C.song.parts[e.p] || {}, w = swap[e.p], ee = w ? { ...e, i: w.i } : e, V = voice(ee, w ? { ...pt, ...w } : pt, { spt: 0.01, up: 0 }); set.add(V.k + ' ' + V.z); if (e.gr) set.add(V.k + ' ' + V.z); if (C.song.lift) set.add(V.k + ' ' + voice(ee, w ? { ...pt, ...w } : pt, { spt: 0.01, up: C.song.lift }).z); } return [...set]; };
