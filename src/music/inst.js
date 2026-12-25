// inst.js — 和楽器の音を計算で作る（DOM 非依存。Worker でも node でも動く。ほかを読みこまない一枚きり）
// 弦は遅れの輪（弦の往復）、笛は波の表と息、太鼓は膜のいくつもの揺れ。音の高さは試験（tests/music.mjs）で 5 セント以内に合わせてある
export const SR = 44100;
const { sin, cos, exp, sqrt, min, max, floor, ceil, abs, tanh, round, atan2, PI } = Math, TAU = PI * 2;
export const mtof = m => 440 * 2 ** ((m - 69) / 12);
const rnd = seed => { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }; };
const buf = s => new Float32Array(floor(s * SR));
// 双二次の帯域通過を g 倍して out に足す
function peak(out, d, f, q, g) { const w = TAU * f / SR, al = sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0 * g, a1 = -2 * cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] += y; } return out; }
function lowp(d, fc) { const k = 1 - exp(-TAU * fc / SR); let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * k; d[i] = y; } return d; }
function highp(d, fc) { const k = exp(-TAU * fc / SR); let y = 0, x0 = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; y = k * (y + x - x0); x0 = x; d[i] = y; } return d; }
function tail(d, s) { const n = min(d.length, floor(s * SR)); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; }
// 大きさをそろえる: 頭の 0.3 秒の力で合わせ、てっぺんは 0.95 まで
function level(d, rms = 0.16, sec = 0.3) { const n = min(d.length, floor(sec * SR)); let e = 0, p = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; for (const v of d) p = max(p, abs(v)); const k = min(rms / sqrt(e / n + 1e-12), 0.95 / (p + 1e-9)); for (let i = 0; i < d.length; i++) d[i] *= k; return d; }

// ---- 弦 ----
// t60 根音が 60dB 下がるまで / hi 3kHz の倍音が下がるまで / pos はじく所（端からの割合） / cut 爪の硬さ
function pluck(out, f, { t60, hi, pos, cut, noise = 0.1, amp = 1, seed = 1 }) {
  const P = SR / f, w = TAU / P, x = 75.6 / (hi * f), d = (2 * x + 1 - sqrt(4 * x + 1)) / (2 * x), g = (1 - d) / sqrt(1 - 2 * d * cos(w) + d * d);
  const D = P - atan2(d * sin(w), 1 - d * cos(w)) / w, N = floor(D - 0.4), tau = D - N, a = sin((1 - tau) * w / 2) / sin((1 + tau) * w / 2), rho = min(0.99995, 10 ** (-3 / (f * t60)) / g); // 小数ぶんの遅れは全域通過で。ここを丸めると高い音ほど狂う
  const n = ceil(P), E = new Float32Array(n), H = floor(min(P / 2.3, 12000 / f)), r = rnd(seed); for (let h = 1; h <= H; h++) { const k = sin(h * PI * pos) / h * exp(-h * f / cut), c = TAU * h / P; for (let i = 0; i < n; i++) E[i] += k * sin(c * i); }
  let m = 0; for (const v of E) m = max(m, abs(v)); let mean = 0; for (let i = 0; i < n; i++) { E[i] = E[i] / m + r() * noise * exp(-3 * i / n); mean += E[i] / n; }
  const line = new Float32Array(N); let ip = 0, lp = 0, ax = 0, ay = 0;
  for (let i = 0; i < out.length; i++) { lp = (1 - d) * line[ip] + d * lp; const y0 = a * lp + ax - a * ay; ax = lp; ay = y0; const y = rho * y0 + (i < n ? E[i] - mean : 0); line[ip] = y; if (++ip === N) ip = 0; out[i] += y * amp; }
  return out;
}
const burst = (sec, dec, fc, seed, amp) => { const d = buf(sec), r = rnd(seed); for (let i = 0; i < d.length; i++) d[i] = r() * amp * exp(-i / SR / dec); return fc ? lowp(d, fc) : d; };
const add = (out, d, at = 0) => { for (let i = 0; i < d.length && i + at < out.length; i++) out[i + at] += d[i]; return out; };
function koto(m) { // 箏: 象牙の爪で、端に近い所をはじく。桐の胴
  const f = mtof(m), k = (293 / f) ** 0.45, out = buf(max(1.3, min(3.4, 2.7 * k))), s = m * 7; pluck(out, f, { t60: 3.6 * k, hi: 0.95, pos: 0.07, cut: 3600, noise: 0.16, amp: 0.8, seed: s }); pluck(out, f * 1.0006, { t60: 1.1 * k, hi: 0.42, pos: 0.19, cut: 2200, noise: 0.05, amp: 0.55, seed: s + 1 });
  const o = Float32Array.from(out, v => v * 0.75); for (const [q, w, g] of [[142, 5, 0.3], [236, 6, 0.42], [410, 6, 0.38], [705, 6, 0.3], [1180, 5, 0.26], [2350, 3, 0.22]]) peak(o, out, q, w, g); add(o, highp(burst(0.02, 0.0035, 7000, s + 2, 0.5), 1800)); return tail(level(o, 0.15), 0.25);
}
function shami(m) { // 三味線: 撥が皮をいっしょに打つ。さわり（高い倍音の尾）を細く
  const f = mtof(m), k = (220 / f) ** 0.5, out = buf(max(0.7, min(1.7, 1.35 * k))), s = m * 11; pluck(out, f, { t60: 1.5 * k, hi: 0.34, pos: 0.12, cut: 3000, noise: 0.22, amp: 0.8, seed: s }); pluck(out, f * 0.9995, { t60: 1.1 * k, hi: 0.8, pos: 0.035, cut: 8000, noise: 0.1, amp: 0.2, seed: s + 1 });
  const o = Float32Array.from(out, v => v * 0.55); for (const [q, w, g] of [[330, 4, 0.6], [610, 4, 0.75], [930, 5, 0.5], [1750, 4, 0.4], [3100, 3, 0.3]]) peak(o, out, q, w, g); highp(o, 150);
  const hit = buf(0.12); for (const [q, a, dk] of [[205, 0.5, 0.028], [342, 0.4, 0.02], [560, 0.28, 0.014], [890, 0.2, 0.01]]) for (let i = 0; i < hit.length; i++) hit[i] += sin(TAU * q * i / SR) * a * exp(-i / SR / dk) * min(1, i / 30); add(hit, burst(0.05, 0.006, 4200, s + 2, 1.1)); for (let i = 0; i < hit.length; i++) hit[i] *= 0.62; add(o, hit); for (let i = 0; i < o.length; i++) o[i] = tanh(o[i] * 1.5) / 1.5; return tail(level(o, 0.15, 0.2), 0.12);
}
function bass(m) { // 十七絃: 低い箏。小さなスピーカーでも聞こえるよう倍音を足す
  const f = mtof(m), k = (98 / f) ** 0.4, out = buf(max(1.6, min(3, 2.5 * k))), s = m * 13; pluck(out, f, { t60: 3.4 * k, hi: 0.55, pos: 0.13, cut: 1500, noise: 0.08, amp: 0.9, seed: s }); pluck(out, f * 1.0005, { t60: 1.2 * k, hi: 0.3, pos: 0.28, cut: 1000, noise: 0.03, amp: 0.5, seed: s + 1 });
  const o = Float32Array.from(out, v => v * 0.8); for (const [q, w, g] of [[96, 3, 0.4], [190, 4, 0.5], [340, 4, 0.35], [820, 4, 0.2]]) peak(o, out, q, w, g); add(o, burst(0.03, 0.005, 2400, s + 2, 0.28)); for (let i = 0; i < o.length; i++) o[i] = tanh(o[i] * 1.3) / 1.3; return tail(level(o, 0.2, 0.35), 0.3);
}

// ---- 笛 ----
const TN = 2048; const table = H => { const t = new Float32Array(TN + 1); for (const [h, a] of H) for (let i = 0; i <= TN; i++) t[i] += a * sin(TAU * h * i / TN); return t; };
const look = (t, p) => { const x = (p - floor(p)) * TN, i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); };
function pipe(m, { dur, soft, hard, breath, chiff, vib, vibHz, vibAt, am, att, scoop, hiss }) {
  const f = mtof(m), d = buf(dur), n = d.length, r = rnd(m * 17), fit = H => H.map((a, i) => [i + 1, a]).filter(([h]) => h * f < 15000), A = table(fit(soft)), B = table(fit(hard)), air = buf(dur), sm = [0, 0]; for (let i = 0; i < n; i++) air[i] = r();
  const near = buf(dur); peak(near, air, f, 14, 1); peak(near, air, f * 2, 16, 0.55); peak(near, air, f * 3, 16, 0.3); const top = highp(Float32Array.from(air), 2600); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = min(1, t / att) ** 1.4, late = min(1, max(0, t - vibAt) / 0.5), v = sin(TAU * vibHz * t - 1.2) * late; sm[0] += (r() - sm[0]) * 0.0009; sm[1] += (r() - sm[1]) * 0.0006;
    p += f * 2 ** ((vib * v + sm[0] * 60 - scoop * exp(-t / 0.035)) / 1200) / SR; const br = min(1, max(0, 0.42 + 0.25 * v * am * 4 + sm[1] * 6 + 0.5 * exp(-t / 0.09))), body = look(A, p) * (1 - br) + look(B, p) * br, puff = 1 + chiff * exp(-t / 0.03);
    d[i] = (body * e * (1 + am * v) + (near[i] * 2.4 + top[i] * hiss) * breath * puff * min(1, t / (att * 0.35))) * 0.5; }
  return tail(level(d, 0.17, 0.8), 0.25);
}
// 尺八: 息が多く、首ふりのゆれは遅く深い
const shaku = m => pipe(m, { dur: 3.9, soft: [1, 0.34, 0.2, 0.07, 0.03], hard: [1, 0.62, 0.46, 0.24, 0.14, 0.08, 0.05], breath: 0.34, chiff: 2.4, vib: 15, vibHz: 4.5, vibAt: 0.42, am: 0.13, att: 0.075, scoop: 34, hiss: 0.16 });
// 篠笛: まっすぐで明るい
const fue = m => pipe(m, { dur: 3.1, soft: [1, 0.2, 0.07, 0.02], hard: [1, 0.4, 0.2, 0.09, 0.045, 0.02], breath: 0.16, chiff: 2, vib: 10, vibHz: 5.4, vibAt: 0.3, am: 0.07, att: 0.032, scoop: 16, hiss: 0.12 });

// ---- のばす音（輪にして好きな長さで鳴らす。中のゆれも輪の長さにそろえるので、つぎ目が出ない） ----
function loop(m, { len = 2, amp, voices, form = () => 1, top = 9000, dust = 0 }) {
  const f = mtof(m), L = floor(len * SR), sec = L / SR, d = new Float32Array(L), H = []; for (let h = 1; h * f < top; h++) H.push([h, amp(h) * form(h * f)]); const T = table(H);
  for (const [cent, vib, vc, ph, g] of voices) { const cyc = max(1, round(f * 2 ** (cent / 1200) * sec)), dep = vib ? f * sec * (2 ** (vib / 1200) - 1) / (TAU * vc) : 0; for (let i = 0; i < L; i++) { const u = i / L; d[i] += look(T, cyc * u + ph + dep * sin(TAU * (vc * u + ph))) * g; } }
  if (dust) { const r = rnd(m * 19), q = new Float32Array(L * 2); for (let i = 0; i < L; i++) q[i] = q[i + L] = r(); const o = new Float32Array(L * 2); peak(o, q, min(3000, f * 6), 1.2, dust); for (let i = 0; i < L; i++) d[i] += o[i + L]; }
  return level(d, 0.17, len);
}
const bump = (x, c, w, g) => g * exp(-(((x - c) / w) ** 2));
// 胡弓の重ね（弦の合奏）: 少しずつ高さとゆれの違う五人
const gen = m => loop(m, { amp: h => 1 / h ** 1.05, top: 7600, form: x => (0.35 + bump(x, 300, 140, 0.7) + bump(x, 620, 220, 0.8) + bump(x, 1250, 420, 0.75) + bump(x, 2700, 900, 0.7)) / (1 + (x / 4200) ** 4), voices: [[-9, 11, 10, 0.13, 1], [-3, 13, 11, 0.57, 1], [0, 9, 9, 0.31, 1.1], [5, 12, 12, 0.79, 1], [10, 10, 10, 0.92, 0.9]], dust: 0.12 });
// 笙: 息で鳴る竹の管。まっすぐで、わずかにうなる
const sho = m => loop(m, { len: 3, amp: h => [0, 1, 0.55, 0.62, 0.3, 0.34, 0.18, 0.2, 0.1, 0.1, 0.05][h] || 0.03 / (h - 9), top: 11000, voices: [[0, 0, 1, 0.1, 1], [2.4, 0, 1, 0.6, 0.55]] });
// 法螺貝: 太くやわらかい角笛
const kai = m => loop(m, { amp: h => [0, 1, 0.92, 0.7, 0.52, 0.36, 0.24, 0.15, 0.09, 0.05][h] || 0.02, top: 3600, voices: [[-4, 6, 9, 0.2, 1], [3, 8, 10, 0.7, 0.9], [0, 4, 8, 0.45, 0.8]], dust: 0.08 });
// 底の持続音
const soko = m => loop(m, { len: 4, amp: h => 0.9 ** h / h ** 0.7, form: x => 1 / (1 + (x / 420) ** 3), top: 1600, voices: [[-5, 3, 2, 0.1, 1], [4, 3, 3, 0.5, 0.9]] });

// ---- 打ちもの ----
function skin({ f, drop, dropT, modes, dec, dur, nz, nfc, ndec, sat = 1, seed = 1, rms = 0.2 }) { const d = buf(dur), n = d.length; for (const [q, a, k] of modes) { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += TAU * f * q * (1 + drop * exp(-t / dropT)) / SR; d[i] += sin(p) * a * exp(-t / (dec * k)) * min(1, i / 40); } } add(d, burst(min(dur, ndec * 7), ndec, nfc, seed, nz)); if (sat !== 1) for (let i = 0; i < n; i++) d[i] = tanh(d[i] * sat) / sat; return tail(level(d, rms, min(0.3, dur)), 0.05); }
function bars({ parts, dur, nz = 0, nfc = 6000, ndec = 0.004, seed = 1, rms = 0.13, sec = 0.15 }) { const d = buf(dur); for (const [f, a, k] of parts) for (let i = 0; i < d.length; i++) d[i] += sin(TAU * f * i / SR) * a * exp(-i / SR / k) * min(1, i / 12); if (nz) add(d, burst(min(dur, ndec * 8), ndec, nfc, seed, nz)); return tail(level(d, rms, min(sec, dur)), 0.03); }
const DRUM = {
  odaiko: () => skin({ f: 63, drop: 0.42, dropT: 0.05, modes: [[1, 1, 1], [1.51, 0.55, 0.5], [2.07, 0.4, 0.34], [2.62, 0.26, 0.22], [3.4, 0.16, 0.14]], dec: 0.5, dur: 1.9, nz: 1.1, nfc: 900, ndec: 0.035, sat: 1.7, seed: 3, rms: 0.27 }),
  don: () => skin({ f: 98, drop: 0.34, dropT: 0.032, modes: [[1, 1, 1], [1.55, 0.6, 0.55], [2.12, 0.42, 0.38], [2.7, 0.28, 0.25], [3.5, 0.18, 0.16]], dec: 0.23, dur: 0.95, nz: 1, nfc: 1900, ndec: 0.018, sat: 1.5, seed: 5, rms: 0.23 }),
  ka: () => bars({ parts: [[870, 1, 0.026], [1430, 0.8, 0.02], [2310, 0.55, 0.013], [3720, 0.3, 0.008]], dur: 0.16, nz: 0.9, ndec: 0.003, seed: 7, rms: 0.12, sec: 0.06 }),
  shime: () => skin({ f: 372, drop: 0.12, dropT: 0.012, modes: [[1, 1, 1], [1.59, 0.75, 0.75], [2.14, 0.55, 0.6], [2.65, 0.42, 0.5], [3.5, 0.3, 0.35]], dec: 0.052, dur: 0.32, nz: 1.1, nfc: 7000, ndec: 0.011, seed: 9, rms: 0.14 }),
  tsuzu: () => { const d = buf(0.6), n = d.length; for (const [q, a, k] of [[1, 1, 1], [1.62, 0.4, 0.5], [2.3, 0.22, 0.3]]) { let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += TAU * 262 * q * (1 - 0.13 * exp(-t / 0.03)) / SR; d[i] += sin(p) * a * exp(-t / (0.13 * k)) * min(1, i / 40); } } add(d, burst(0.06, 0.008, 3000, 11, 0.7)); return tail(level(d, 0.17, 0.2), 0.05); },
  kane: () => bars({ parts: [[1740, 1, 0.2], [2540, 0.8, 0.17], [3420, 0.7, 0.13], [4180, 0.5, 0.1], [5110, 0.45, 0.08], [6290, 0.3, 0.05], [7650, 0.2, 0.035]], dur: 0.7, nz: 0.5, nfc: 9000, ndec: 0.003, seed: 13, rms: 0.075 }),
  chiki: () => bars({ parts: [[1770, 1, 0.026], [2590, 0.8, 0.022], [3480, 0.7, 0.018], [4260, 0.5, 0.014], [5200, 0.4, 0.01]], dur: 0.14, nz: 0.8, nfc: 9000, ndec: 0.003, seed: 15, rms: 0.06, sec: 0.06 }),
  suzu: () => { const d = buf(0.4), r = rnd(17); for (let j = 0; j < 18; j++) { const at = floor(abs(r()) * 0.13 * SR), f = 5200 + abs(r()) * 3900, a = 0.4 + abs(r()) * 0.6, k = 0.018 + abs(r()) * 0.03; for (let i = at; i < d.length; i++) d[i] += sin(TAU * f * (i - at) / SR) * a * exp(-(i - at) / SR / k); } return tail(level(d, 0.045, 0.2), 0.05); },
  hyoshi: () => bars({ parts: [[1190, 1, 0.045], [2080, 0.8, 0.034], [3150, 0.5, 0.02], [4700, 0.3, 0.012]], dur: 0.35, nz: 1, nfc: 9000, ndec: 0.0025, seed: 19, rms: 0.12, sec: 0.08 }),
  moku: () => bars({ parts: [[412, 1, 0.05], [705, 0.55, 0.03], [1260, 0.3, 0.015]], dur: 0.28, nz: 0.4, nfc: 2200, ndec: 0.004, seed: 21, rms: 0.13, sec: 0.08 }),
  chappa: () => { const d = highp(burst(1.6, 0.3, 0, 23, 1), 3400), r = rnd(24); for (let j = 0; j < 22; j++) { const f = 2600 + abs(r()) * 6800, k = 0.12 + abs(r()) * 0.4; for (let i = 0; i < d.length; i++) d[i] += sin(TAU * f * i / SR) * 0.12 * exp(-i / SR / k); } return tail(level(d, 0.075, 0.4), 0.2); },
  rin: () => bars({ parts: [[783.99, 1, 1.5], [785.2, 0.5, 1.4], [2148, 0.5, 0.7], [4140, 0.25, 0.32], [6500, 0.1, 0.16]], dur: 3.6, nz: 0.12, seed: 25, rms: 0.085, sec: 0.5 }),
  bonsho: () => { const d = bars({ parts: [[98, 1, 2.6], [98.7, 0.8, 2.4], [197, 0.6, 1.5], [262, 0.55, 1.1], [331, 0.35, 0.8], [415, 0.28, 0.5], [566, 0.18, 0.3], [812, 0.1, 0.16]], dur: 5.5, nz: 0.6, nfc: 900, ndec: 0.03, seed: 27, rms: 0.2, sec: 0.8 }); return tail(d, 0.8); },
};
const span = (a, b, s) => { const L = []; for (let m = a; m <= b; m += s) L.push(m); return L; };
// 楽器の一覧。z 作っておく高さ（間は速さで埋める） / loop のばす音 / rel 離したあと / min 短く弾いても残る長さ
export const INST = {
  koto: { z: span(43, 88, 3), make: koto, rel: 0.22, min: 0.7, dyn: 1 }, shami: { z: span(43, 82, 3), make: shami, rel: 0.09, min: 0.24, dyn: 1 }, bass: { z: span(31, 59, 4), make: bass, rel: 0.14, min: 0.2, dyn: 1 },
  shaku: { z: span(56, 83, 3), make: shaku, rel: 0.13, min: 0.1, wind: 1 }, fue: { z: span(68, 92, 3), make: fue, rel: 0.08, min: 0.07, wind: 1 },
  gen: { z: span(38, 86, 4), make: gen, loop: 1, att: 0.16, rel: 0.3 }, sho: { z: span(62, 90, 4), make: sho, loop: 1, att: 0.9, rel: 1.1 }, kai: { z: span(38, 74, 4), make: kai, loop: 1, att: 0.07, rel: 0.22 }, soko: { z: span(26, 50, 6), make: soko, loop: 1, att: 1.2, rel: 1.4 },
};
for (const k in DRUM) INST[k] = { hit: 1, z: [60], make: DRUM[k] };
export const makeZone = (k, m) => INST[k].make(m);
// 部屋の響き（左右で違う、だんだん暗くなる雑音）
export function room(sr, sec = 2.3) { const n = floor(sr * sec), out = [0, 1].map(c => { const r = rnd(101 + c * 37), d = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.62 * exp(-t * 1.5) + 0.06; y += (r() - y) * k; d[i] = y * exp(-t * 6.9 / sec) * min(1, t / 0.012); } for (const [ms, g] of [[11, 0.5], [19, -0.4], [29, 0.34], [41, -0.26], [57, 0.2]]) d[floor(sr * (ms + c * 3.3) / 1000)] += g; return d; }); let e = 0; for (const d of out) for (const v of d) e += v * v; const g = 1 / sqrt(e / 2); for (const d of out) for (let i = 0; i < n; i++) d[i] *= g; return out; }

// Worker として動くとき: { id, k, m } を受けて音を返す
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { const { id, k, m } = e.data; let d = null; try { d = makeZone(k, m); } catch (x) { /* 返せなければ、その音は鳴らさない */ } self.postMessage({ id, d }, d ? [d.buffer] : []); };
