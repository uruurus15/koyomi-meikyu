// player.js — 曲を鳴らす。譜の時刻を 0.3 秒ぶん先読みして WebAudio へわたす（画面の動きが重くても拍はゆれない）
// want({ id, lv, lead, lamps, sec, fast, up, fade }) を何度呼んでもよい。変わった所だけを、つぎの小節の頭で変える
import { INST, SR, room, makeZone } from './inst.js';
import { SONGS } from './songs.js';
import { compile, voice, zoneKeys, TPQ } from './score.js';
const AHEAD = 0.3, BASE = 0.5, WET = 0.3, LEADS = { fue: { i: 'fue', oct: 1, g: 0.38 }, shami: { i: 'shami', g: 0.46 }, koto: { i: 'koto', g: 0.5 }, shaku: { i: 'shaku', g: 0.52 } };
let ctx = null, bus = null, dip = null, wet = null, vol = 0, cur = null, wish = null, jing = null, worker = null, dead = false, timer = 0; const bufs = new Map(), asked = new Set(), queue = [], live = [];
const now = () => ctx.currentTime, swapOf = lead => (lead && LEADS[lead] ? { lead: LEADS[lead] } : {});

export function init(c, level, output) {
  if (ctx) return; ctx = c; bus = ctx.createGain(); bus.gain.value = 0; dip = ctx.createGain(); bus.connect(dip); dip.connect(output || ctx.destination);
  const conv = ctx.createConvolver(), R = room(ctx.sampleRate), b = ctx.createBuffer(2, R[0].length, ctx.sampleRate); b.copyToChannel(R[0], 0); b.copyToChannel(R[1], 1); conv.normalize = false; conv.buffer = b; wet = ctx.createGain(); wet.gain.value = WET; wet.connect(conv); conv.connect(bus);
  try { worker = new Worker(URL.createObjectURL(new Blob([__INST__], { type: 'text/javascript' }))); // 1 枚の HTML なので、楽器の合成は中の文字列から別の働き手にする
     worker.onmessage = e => got(e.data.id, e.data.d); worker.onerror = () => { worker = null; for (const k of asked) queue.push(k); slice(); }; } catch (e) { worker = null; }
  setLevel(level); timer = setInterval(tick, 60);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ramp(bus.gain, 0, 0.03); setTimeout(() => { if (document.hidden && ctx.state === 'running') { ctx.suspend(); dead = true; } }, 140); } else { if (dead) { dead = false; ctx.resume(); } setLevel(vol); } });
}
const ramp = (p, v, tc = 0.08) => { p.cancelScheduledValues(now()); p.setTargetAtTime(v, now(), tc); };
export function setLevel(v) { vol = v; if (!ctx) return; ramp(bus.gain, v ? BASE * (v / 6) ** 1.4 : 0, 0.05); if (!v) { for (const s of live) fade(s, 0.2); cur = jing = null; } }

// ---- 録り音（別の働き手に作らせる。使えない所では、こちらで一つずつ） ----
function got(k, d) { asked.delete(k); if (!d) { bufs.set(k, null); return; } const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); bufs.set(k, b); }
let slicing = false; function slice() { if (slicing || !queue.length) return; slicing = true; setTimeout(() => { slicing = false; const k = queue.shift(); if (k && !bufs.has(k)) { const [i, m] = k.split(' '); let d = null; try { d = makeZone(i, +m); } catch (e) { /* 鳴らさない */ } got(k, d); } slice(); }, 24); }
function ask(keys) { for (const k of keys) { if (bufs.has(k) || asked.has(k)) continue; asked.add(k); if (worker) { const [i, m] = k.split(' '); worker.postMessage({ id: k, k: i, m: +m }); } else { queue.push(k); slice(); } } }
const keysOf = (id, lead) => zoneKeys(id, SONGS, swapOf(lead));
export function prep(id, lead) { if (ctx && vol) ask(keysOf(id, lead)); }
function tidy() { let n = 0; for (const b of bufs.values()) n += b ? b.length : 0; if (n < 11e6) return; const keep = new Set(); for (const s of live) for (const k of s.keys) keep.add(k); if (wish && wish.id) for (const k of keysOf(wish.id, wish.lead)) keep.add(k); for (const k of prepped) keep.add(k); for (const k of [...bufs.keys()]) if (!keep.has(k)) bufs.delete(k); }
let prepped = []; export function keep(list) { prepped = []; for (const [id, lead] of list) { const K = keysOf(id, lead); prepped.push(...K); if (ctx && vol) ask(K); } }

// ---- 曲ひとつ ----
function open(o, from) {
  const C = compile(o.id, SONGS), S = C.song, sw = swapOf(o.lead), out = ctx.createGain(), send = ctx.createGain(); out.gain.value = 0; send.gain.value = 0; out.connect(bus); send.connect(wet);
  const s = { id: o.id, C, S, out, send, sw, lead: o.lead || '', keys: keysOf(o.id, o.lead), parts: {}, on: false, from, name: C.form[0], fi: 0, ei: 0, base: 0, spt: 60 / (S.bpm * (o.fast || 1)) / TPQ, fast: o.fast || 1, up: o.up || 0, form: o.tour && S.tour ? S.tour.split(' ') : C.form, tour: !!o.tour, lv: o.lv || 0, lamps: o.lamps || null, sec: o.sec || null, cue: null, g: S.g ?? 1, fadeIn: o.fadeIn ?? 0.05, once: !!S.once };
  for (const p in S.parts) { const P = { ...S.parts[p], ...(sw[p] || {}) }, g = ctx.createGain(), a = ctx.createGain(); let q = g; if (P.pan && ctx.createStereoPanner) { q = ctx.createStereoPanner(); q.pan.value = P.pan; g.connect(q); } q.connect(out); a.gain.value = P.rev ?? 0.3; g.connect(a); a.connect(send); g.gain.value = 0; s.parts[p] = { P, g, on: false }; }
  ask(s.keys); gate(s, true); live.push(s); return s;
}
function gate(s, first) { for (const p in s.parts) { const q = s.parts[p], P = q.P, on = (P.lv || 0) <= s.lv && (!s.lamps || P.lamp === undefined || !!s.lamps[P.lamp]); if (on === q.on && !first) continue; q.on = on; if (first) q.g.gain.value = on ? 1 : 0; else ramp(q.g.gain, on ? 1 : 0, on ? 0.05 : 0.22); } }
function fade(s, sec = 0.8) { if (s.fading) return; s.fading = true; s.end = now() + sec + 0.4; for (const g of [s.out.gain, s.send.gain]) { g.cancelScheduledValues(now()); g.setValueAtTime(g.value, now()); g.linearRampToValueAtTime(0, now() + sec); } }
function shut(s) { live.splice(live.indexOf(s), 1); try { s.out.disconnect(); s.send.disconnect(); } catch (e) { /* 済み */ } if (jing === s) jing = null; if (cur === s) cur = null; }
function note(s, e, when) {
  const q = s.parts[e.p]; if (!q || !q.on) return; const w = s.sw[e.p], V = voice(w ? { ...e, i: w.i } : e, q.P, { spt: s.spt, up: s.up }), b = bufs.get(V.k + ' ' + V.z); if (!b) return;
  const at = Math.max(when + (e.s || 0), now() + 0.004); if (e.gr) { const r = voice({ ...e, m: e.gr, i: w ? w.i : e.i, v: e.v * 0.8 }, q.P, { spt: s.spt, up: s.up }), c = bufs.get(r.k + ' ' + r.z); if (c) blow(c, r, Math.max(now() + 0.002, at - 0.058), 0.05, q.g); }
  blow(b, V, at, V.hold, q.g);
}
function blow(b, V, t, hold, to) {
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.playbackRate.value = V.rate; src.loop = !!V.loop; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(V.g, t + V.att);
  if (V.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = V.cut; f.Q.value = 0.3; src.connect(f); f.connect(g); } else src.connect(g); g.connect(to); src.start(t, V.off); if (V.loop || hold < 8) { const h = t + Math.max(V.att, hold); g.gain.setValueAtTime(V.g, h); g.gain.setTargetAtTime(0, h, V.rel / 3.2); src.stop(h + V.rel * 1.6 + 0.02); }
}
function tick() {
  if (!ctx || ctx.state !== 'running') return; const T = now(); follow(T);
  for (const s of live.slice()) {
    if (s.end && T > s.end) { shut(s); continue; } if (s.fading) continue;
    if (!s.on) { if (T < s.from - 0.1 || s.keys.some(k => !bufs.has(k))) continue; s.on = true; s.base = Math.max(T + 0.03, s.from); for (const g of [s.out.gain, s.send.gain]) { g.setValueAtTime(0, s.base - 0.02); g.linearRampToValueAtTime(s.g, s.base + s.fadeIn); } }
    for (let n = 0; n < 600; n++) {
      const X = s.C.secs[s.name], e = X.evs[s.ei], tk = e ? e.t : X.len; let when = s.base + tk * s.spt; if (when > T + AHEAD) break; if (when < T - 0.06) { s.base += T + 0.02 - when; when = T + 0.02; } // 止まっていたぶんは、まとめて鳴らさずに後ろへずらす
      if (!e) { if (s.once && s.fi >= s.form.length - 1) { s.end = when + 2.6; s.fading = true; break; } const S = s.S; s.base = when; s.ei = 0; if (s.cue) { s.name = s.cue; s.cue = null; } else if (!s.tour && S.hold && S.hold[s.name]) { /* 同じ段をくり返す */ } else if (!s.tour && S.next && S.next[s.name]) { s.name = S.next[s.name]; s.fi = Math.max(0, s.form.indexOf(s.name)); } else { s.fi = s.fi + 1 < s.form.length ? s.fi + 1 : s.C.loop; s.name = s.form[s.fi]; } continue; }
      if (e.bar !== undefined) { const spt = 60 / (s.S.bpm * s.fast) / TPQ; if (spt !== s.spt) { s.base = when - tk * spt; s.spt = spt; } if (s.upTo !== undefined) { s.up = s.upTo; s.upTo = undefined; } if (s.cue) { s.name = s.cue; s.cue = null; s.base = when; s.ei = 0; continue; } s.ei++; continue; }
      s.ei++; note(s, e, when);
    }
  }
}
// 願いに合わせる
function follow(T) {
  const w = wish; if (!vol) return; if (jing && T > jing.from + jing.len - 0.7) jing = null; if (!w) return;
  if (!w.id) { if (cur) { fade(cur, w.fade ?? 0.6); cur = null; } return; }
  if (!cur || cur.id !== w.id || cur.lead !== (w.lead || '') || cur.tour !== !!w.tour) { const old = cur; if (old) fade(old, w.fade ?? 0.9); tidy(); cur = open(w, Math.max(T + (old && !w.hard ? (w.fade ?? 0.9) * 0.55 : 0), jing ? jing.from + jing.len - 0.5 : 0)); return; }
  const s = cur, lk = w.lamps ? w.lamps.map(Number).join('') : ''; if ((w.lv || 0) !== s.lv || lk !== (s.lk || '')) { s.lv = w.lv || 0; s.lamps = w.lamps || null; s.lk = lk; gate(s); } s.fast = w.fast || 1; if ((w.up || 0) !== s.up && s.upTo === undefined) s.upTo = w.up || 0;
  if ((w.sec || null) !== s.sec) { const was = s.sec; s.sec = w.sec || null; s.cue = s.sec || (s.S.after && s.S.after[was]) || null; }
}
export const want = w => { if (w !== null) wish = w; };
// 合図の音のあいだだけ、5dB 下がってもどる
export function duck() { if (!ctx || !vol || ctx.state !== 'running') return; const t = now(), g = dip.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.56, t, 0.012); g.setTargetAtTime(1, t + 0.26, 0.12); }
export const kick = () => tick(); // いますぐ合わせる（主の名が叩きつけられる瞬間に、曲の頭をそろえる）
// ひと節の合図。鳴るあいだ、曲は待つか、うしろへ下がる
export function jingle(id) { if (!ctx || !vol || ctx.state !== 'running') return; const C = compile(id, SONGS), S = C.song, len = C.form.reduce((a, n) => a + C.secs[n].len, 0) / TPQ * 60 / S.bpm; if (jing) fade(jing.s, 0.15); const s = open({ id }, now() + 0.03); jing = { s, from: now() + 0.05, len }; if (cur && !cur.fading) { const c = cur, G = [c.out.gain, c.send.gain]; for (const g of G) { g.cancelScheduledValues(now()); g.setTargetAtTime(c.g * 0.12, now(), 0.08); g.setTargetAtTime(c.g, now() + len - 0.3, 0.5); } } }
export const state = () => ({ ctx: ctx && ctx.state, id: cur && cur.id, on: !!(cur && cur.on), sec: cur && cur.name, lv: cur && cur.lv, wait: cur ? cur.keys.filter(k => !bufs.has(k)).length : 0, bufs: bufs.size, mb: Math.round([...bufs.values()].reduce((a, b) => a + (b ? b.length : 0), 0) * 4 / 1048576), live: live.length, worker: !!worker, wish });
void INST; void timer;
