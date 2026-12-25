// hero.js — 小狐の巫女「こよみ」。どの場所でも、里でも、大きな立ち絵でも、この一つの絵を使う
// 単位: 足もと (0,0)、背の高さ約 28（耳の先まで）。cx = 左右の向き（-1〜1）、sy = 手前(1)〜奥(-1)
// 描き方: 画面の画素と同じ細かさの小さな紙 (H.cv) に全身を描き、光・影・ふちどりをまとめてつけてから、等倍で貼る。
//   部品はすべて「右向き」で描き、左向きは紙ごと裏返す。t = 0 正面 〜 1 斜め横。形は正面と斜めの二つを決めておき、t で混ぜる
//   細かさ D: 0 = 遊ぶとき（約3px/単位）、1 = 里・HUD（約4〜6px）、2 = 表紙などの大きな絵（10px〜）
import { css, mix, glow, clamp01 } from './art.js';

export const C = {
  hair: '#f8993f', hairD: '#dc6a2a', hairDD: '#ad4519', hairL: '#ffc06c', hairLL: '#ffe7b4', cream: '#fff4de', creamD: '#efcba8', ear: '#532110', earL: '#87411d',
  skin: '#fff0e2', skinD: '#fbcdb2', skinDD: '#ee9f86', white: '#fffdf8', whiteD: '#d9cfe8', whiteDD: '#a99cc6', red: '#e8383a', redL: '#ff6a55', redD: '#b01c30', redDD: '#74102a', gold: '#ffd25a', goldD: '#c98118', fire: '#7fd0ff',
  obi: '#3d3a78', obiL: '#6664b0', obiD: '#25214f',
  lnHair: '#7c2c10', lnSkin: '#a9543a', lnWhite: '#84719f', lnRed: '#5a0b1f', ln: '#34100f', lash: '#3a0e18',
};
// 衣の色を替える（緋の部分と帯だけ。髪・肌・顔はそのまま）
const C0 = { ...C }; export function setWear(c) { Object.assign(C, C0, c || {}); }
const TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, atan2, PI, sign, sqrt, floor, round } = Math;
const lerp = (a, b, k) => a + (b - a) * k, mixS = (A, B, t) => { const R = new Array(A.length); for (let i = 0; i < A.length; i++) R[i] = A[i] + (B[i] - A[i]) * t; return R; };

// ---------- 気持ち ----------
// 場所のできごとに合わせて、しばらく顔を変える。画面にいるどのこよみ（遊ぶ場所・計器の顔）にも同じ気持ちが伝わる
let FEEL = { m: '', n: 0, at: -1e9, id: 0 };
export function feel(m, n = 50) { FEEL = { m, n, at: performance.now(), id: FEEL.id + 1 }; }
export const feelBy = (T, k) => { const q = T[k]; if (q) feel(q[0], q[1]); };

// ---------- 揺れるもの ----------
const chain = (n, seg) => Array.from({ length: n }, (_, i) => ({ x: 0, y: (i + 1) * seg, vx: 0, vy: 0 }));
export function newHero() {
  return { f: null, x: 0, y: 0, tail: chain(6, 3), rib: [chain(3, 2), chain(3, 2)], pap: chain(3, 2), lock: [{ x: 0, v: 0 }, { x: 0, v: 0 }], sl: { x: 0, y: 0, vx: 0, vy: 0 }, aho: { x: 0, v: 0 }, ph: 0, cx: 1, sy: 0.4, lean: 0, sq: 1, blink: 80, ear: 0, gx: 0, gy: 0, hd: 0, tk: 0, idle: 0, act: 0, actT: 0, actN: 0, pk: '', pt: 0, tip: null, cv: null, gh: null, ghf: -1, df: -99, key: '', gl: [], fid: 0, fm: '', ft: 0 };
}

// しっぽの曲がり（節ごとに足す仰角）: 横向き / 正面 / うしろ姿
const TS = [-0.04, 0.2, 0.36, 0.42, 0.16, -0.2], TF = [0.56, 0.2, 0.28, 0.2, -0.04, -0.22], TB = [-0.42, 0.34, 0.44, 0.44, 0.2, -0.2];
// 1/60 秒ぶん揺れを進める
function tick(H, o, dx, dy, f) {
  const S = 0.9; dx = max(-7, min(7, dx)); dy = max(-7, min(7, dy));
  if (H.fid !== FEEL.id) { H.fid = FEEL.id; if (performance.now() - FEEL.at < 400) { H.fm = FEEL.m; H.ft = FEEL.n; } } if (H.ft > 0) H.ft--;
  const tcx = o.cx ?? 1, tsy = o.sy ?? 0.4, tk = o.snapTurn ? 1 : 0.34; H.cx += (tcx - H.cx) * tk; H.sy += (tsy - H.sy) * tk;
  const cx = H.cx, side = abs(cx), sp = hypot(dx, dy);
  H.ph += (o.run ? 0.16 + sp * 0.075 : 0) * (o.pace || 1); if (!o.run) H.ph = round(H.ph / PI) * PI * 0.12 + H.ph * 0.88;
  const st = o.pose; H.lean += (((st === 'dash' ? 0.42 : st === 'slash' ? 0.13 * (o.aim === undefined ? 1 : abs(cos(o.aim))) : o.run && side > 0.5 ? min(0.2, sp * 0.07) : 0) * sign(cx || 1)) + (o.lean || 0) - H.lean) * 0.25;
  const sq = o.air ? 1 + max(-0.08, min(0.12, abs(dy) * 0.022)) : o.land > 0 ? 1 - 0.18 * o.land : 1; H.sq += (sq - H.sq) * 0.4;
  // しっぽ: 腰から後ろ上へ反る。体の動きの逆に流れる
  const back = -(sign(cx) || 1) * max(0.25, side), wag = o.happy || (H.ft > 0 && (H.fm === 'joy' || H.fm === 'happy')) || H.act === 3 || (H.act === 1 && H.actT < 84) ? sin(f * 0.34) * 0.5 : sin(f * 0.055) * 0.16 + (o.run ? sin(H.ph) * 0.12 : 0);
  let px = 0, py = 0, pa = 0, e = o.air ? max(-0.5, min(0.7, dy * 0.13)) : 0; const bk = H.sy < -0.5, tq = (bk && side < 0.35 ? 1 : back) < 0 ? -1 : 1;
  for (let i = 0; i < 6; i++) {
    const n = H.tail[i]; n.x -= dx * S * 0.62; n.y -= dy * S * (dy < 0 ? 0.4 : 0.55);
    e += bk ? TB[i] : TS[i] * side + TF[i] * (1 - side); const an = e + wag * (0.3 + i * 0.26), L = 3.1, tx = px + tq * cos(an) * L, ty = py - sin(an) * L;
    n.vx = (n.vx + (tx - n.x) * (0.3 - i * 0.028)) * 0.66; n.vy = (n.vy + (ty - n.y) * (0.3 - i * 0.028)) * 0.66; n.x += n.vx; n.y += n.vy;
    let g = atan2(n.y - py, n.x - px); const ref = i ? pa : atan2(-sin(an), tq * cos(an)), df = atan2(sin(g - ref), cos(g - ref)), lim = i ? 0.56 : 1.5; if (abs(df) > lim) { g = ref + sign(df) * lim; n.vx *= 0.5; n.vy *= 0.5; }
    n.x = px + cos(g) * L; n.y = py + sin(g) * L; px = n.x; py = n.y; pa = g;
  }
  for (const q of [0, 1]) { let rx = 0, ry = 0; H.rib[q].forEach((n, i) => {
    n.x -= dx * 0.7; n.y -= dy * 0.7; n.vx = (n.vx + (rx + back * 1.1 + (q ? 0.7 : -0.4) + sin(f * 0.09 + i + q) * 0.35 - n.x) * 0.2) * 0.76; n.vy = (n.vy + (ry + 1.7 - n.y) * 0.2) * 0.76; n.x += n.vx; n.y += n.vy;
    const d = hypot(n.x - rx, n.y - ry) || 1, L = 2.1; n.x = rx + (n.x - rx) / d * L; n.y = ry + (n.y - ry) / d * L; rx = n.x; ry = n.y; }); }
  H.lock.forEach((l, i) => { l.x -= dx * 0.26; l.v = (l.v + (sin(f * 0.05 + i * 2) * 0.12 - l.x) * 0.22) * 0.78; l.x = max(-2.6, min(2.6, l.x + l.v)); });
  const s = H.sl; s.x -= dx * 0.4; s.y -= dy * 0.4; s.vx = (s.vx - s.x * 0.2) * 0.76; s.vy = (s.vy - s.y * 0.2) * 0.76; s.x = max(-3, min(3, s.x + s.vx)); s.y = max(-3.4, min(3, s.y + s.vy));
  const h = H.aho; h.x -= dx * 0.12 + dy * 0.05; h.v = (h.v - h.x * 0.24) * 0.84; h.x = max(-1.2, min(1.2, h.x + h.v));
  // 紙垂: 杖の先から重さで垂れ、動きに遅れてなびく（先の位置は前の絵のもの）
  { let rx = 0, ry = 0; const q = H.tip, mx = q ? q[2] : 0, my = q ? q[3] : 0; H.pap.forEach((n, i) => { n.x -= dx * 0.5 + mx * 0.5; n.y -= dy * 0.5 + my * 0.5; n.vx = (n.vx + (rx + sin(f * 0.07 + i * 0.8) * 0.3 - n.x) * 0.16) * 0.8; n.vy = (n.vy + (ry + 2 - n.y) * 0.18) * 0.78; n.x += n.vx; n.y += n.vy; const d = hypot(n.x - rx, n.y - ry) || 1, L = 1.9; n.x = rx + (n.x - rx) / d * L; n.y = ry + (n.y - ry) / d * L; rx = n.x; ry = n.y; }); if (q) { q[2] *= 0.5; q[3] *= 0.5; } }
  // 姿勢がはじまってからの時間と、待っているときのしぐさ（1 こちらを見てにっこり / 2 きょろきょろ / 3 耳としっぽ / 4 あくび）
  if (o.pose !== H.pk) { H.pk = o.pose; H.pt = 0; } else H.pt++;
  const calm = !o.pose && !o.run && !o.air && !o.mood && !o.happy && !o.low && !H.ft && sp < 0.05 && H.sy > -0.5;
  if (!calm) { H.idle = 0; H.act = 0; } else { H.idle++; if (H.act) { if (--H.actT <= 0) H.act = 0; } else if (H.idle >= 170 && (H.idle - 170) % 230 === 0) { H.act = [1, 3, 2, 1, 4][H.actN++ % 5]; H.actT = [0, 110, 120, 60, 100][H.act]; if (H.act === 3) H.ear = 40; } }
  const u = H.act ? H.actT : 0, hd = H.act === 1 ? (u > 14 ? 1 : 0) : H.act === 2 ? (u > 70 ? 0.8 : u > 24 ? 0.1 : 0) : 0; H.hd += (hd - H.hd) * 0.16; H.tk += ((o.talk ? 1 : 0) - H.tk) * 0.14;
  let gx = 0, gy = 0; if (H.act === 2) gx = u > 84 ? -1.1 * sign(cx || 1) : u > 24 ? 1.1 * sign(cx || 1) : 0; else if (o.aim !== undefined && o.pose) { gx = cos(o.aim) * 0.7; gy = sin(o.aim) * 0.8; } else if (o.air) gy = max(-0.8, min(0.9, (o.vy || 0) * 0.2)); H.gx += (gx - H.gx) * 0.22; H.gy += (gy - H.gy) * 0.22;
  if (--H.blink < 0) H.blink = (f * 31) % 5 === 0 && H.idle > 60 ? 15 : 90 + ((f * 7919) % 160); if (H.ear > 0) H.ear--; else if ((f * 31) % 257 === 0) H.ear = 14;
}

// ---------- 道具 ----------
// S = [x,y, (c1x,c1y,c2x,c2y,x,y)…] の三次曲線
function bz(a, S) { a.beginPath(); a.moveTo(S[0], S[1]); for (let i = 2; i < S.length; i += 6) a.bezierCurveTo(S[i], S[i + 1], S[i + 2], S[i + 3], S[i + 4], S[i + 5]); a.closePath(); }
const sway = (S, y0, y1, dx, dy = 0) => { const R = S.slice(); for (let i = 0; i < R.length; i += 2) { const k = clamp01((R[i + 1] - y0) / (y1 - y0)); R[i] += dx * k * k; R[i + 1] += dy * k * k; } return R; };
const flipX = S => S.map((v, i) => (i % 2 ? v : -v));
const fill = (a, c) => { a.fillStyle = c; a.fill(); };
const line = (a, c, w) => { a.strokeStyle = c; a.lineWidth = w; a.lineCap = 'round'; a.lineJoin = 'round'; a.stroke(); };
const grad = (a, x0, y0, x1, y1, ...s) => { const q = a.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < s.length; i += 2) q.addColorStop(s[i], s[i + 1]); return q; };
const oval = (a, x, y, rx, ry = rx, r = 0) => { a.beginPath(); a.ellipse(x, y, max(0.01, rx), max(0.01, ry), r, 0, TAU); };
// 一筋: wisp は根もとが太く先が細い、leaf は両はしが細い
function wisp(a, x0, y0, qx, qy, x1, y1, w) { let nx = -(qy - y0), ny = qx - x0; const l = hypot(nx, ny) || 1; nx *= w / 2 / l; ny *= w / 2 / l; a.moveTo(x0 - nx, y0 - ny); a.quadraticCurveTo(qx - nx * 0.8, qy - ny * 0.8, x1, y1); a.quadraticCurveTo(qx + nx * 0.8, qy + ny * 0.8, x0 + nx, y0 + ny); a.closePath(); }
function leaf(a, x0, y0, qx, qy, x1, y1, w) { let nx = -(y1 - y0), ny = x1 - x0; const l = hypot(nx, ny) || 1; nx *= w / l; ny *= w / l; a.moveTo(x0, y0); a.quadraticCurveTo(qx + nx, qy + ny, x1, y1); a.quadraticCurveTo(qx - nx, qy - ny, x0, y0); a.closePath(); }

// ---------- しっぽ ----------
const TW = [1.5, 3.2, 5, 6.2, 5.6, 3.3, 0];
function drawTail(a, H, d, rx, ry, D, k = 1) {
  const P = [[rx, ry]]; for (const n of H.tail) P.push([rx + n.x * d * k, ry + n.y * k]);
  const at = u => { // 背骨の上の点・向き・太さ（Catmull-Rom）
    u = max(0, min(5.999, u)); const i = floor(u), t = u - i, q = j => P[max(0, min(6, j))], p0 = q(i - 1), p1 = q(i), p2 = q(i + 1), p3 = q(i + 2), t2 = t * t, t3 = t2 * t, r = [];
    for (const c of [0, 1]) { r[c] = 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3); r[c + 2] = 0.5 * (p2[c] - p0[c] + 2 * (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t + 3 * (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t2); }
    const l = hypot(r[2], r[3]) || 1, w0 = TW[i], w1 = TW[i + 1], s = t * t * (3 - 2 * t); return [r[0], r[1], r[2] / l, r[3] / l, (i === 5 ? w0 * (1 - t ** 1.5) : lerp(w0, w1, s)) * k];
  };
  const pt = (u, v) => { const q = at(u); return [q[0] - q[3] * q[4] * v, q[1] + q[2] * q[4] * v]; }; // v: -1〜1 = 幅の中の位置
  const mid = at(3), up = mid[2] > 0 ? -1 : 1; // 上になる側
  const uA = D ? [0.9, 1.7, 2.5, 3.3, 4.1, 4.8] : [1.4, 2.7, 3.9, 4.8], uB = D ? [1.2, 2.1, 2.9, 3.7, 4.45] : [2, 3.3, 4.4];
  const path = () => { // 毛束でぎざぎざになった輪郭
    a.beginPath(); a.moveTo(...pt(0, 1)); let pu = 0;
    for (const u of uA) { a.quadraticCurveTo(...pt((pu + u) / 2 + 0.1, 1.15), ...pt(u + 0.42, 1.13)); a.quadraticCurveTo(...pt(u + 0.26, 1.02), ...pt(u + 0.2, 0.95)); pu = u + 0.2; }
    const e = at(5.999); a.bezierCurveTo(...pt((pu + 6) / 2 - 0.15, up > 0 ? 1.3 : 1.12), ...pt(5.8, up > 0 ? 0.5 : 0.7), e[0] + (e[2] * 3.3 + e[3] * up * 0.9) * k, e[1] + (e[3] * 3.3 - e[2] * up * 0.9) * k); const B = uB.slice().reverse(); let lu = 6;
    for (const u of B) { if (lu === 6) a.bezierCurveTo(...pt(5.8, up > 0 ? -0.7 : -0.5), ...pt(5.25, up > 0 ? -1.12 : -1.3), ...pt(u + 0.2, -0.95)); else a.quadraticCurveTo(...pt((lu + u) / 2 + 0.25, -1.13), ...pt(u + 0.2, -0.95)); a.quadraticCurveTo(...pt(u + 0.28, -1.02), ...pt(u + 0.42, -1.13)); lu = u; }
    a.quadraticCurveTo(...pt(lu * 0.6, -1.12), ...pt(0, -1)); a.closePath();
  };
  const tp = pt(3, up * 1), bt = pt(3, -up * 1);
  path(); fill(a, grad(a, tp[0], tp[1], bt[0], bt[1], 0, C.hairL, 0.3, C.hair, 0.72, C.hairD, 1, C.hairDD)); a.save(); path(); a.clip();
  // 影（下側）と、つやの筋（上側）
  a.beginPath(); a.moveTo(...pt(0, -up)); for (const u of [1, 2, 3, 4, 5, 6]) a.lineTo(...pt(u, -up * 1.4)); for (const u of [5.6, 4.6, 3.7, 2.8, 1.8]) { a.quadraticCurveTo(...pt(u + 0.5, -up * 0.75), ...pt(u + 0.25, -up * 0.18)); a.lineTo(...pt(u, -up * 0.5)); } a.closePath(); fill(a, 'rgba(170,62,22,0.38)');
  a.beginPath(); for (const [u, v, l] of D ? [[1, 0.55, 1.3], [1.6, 0.75, 1.2], [2.3, 0.5, 1.4], [2.9, 0.78, 1.1], [3.2, 0.3, 1]] : [[1.2, 0.6, 1.6], [2.4, 0.62, 1.5]]) { const p0 = pt(u, up * v), p1 = pt(u + l / 2, up * (v + 0.07)), p2 = pt(u + l, up * v); leaf(a, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], (D ? 0.5 : 0.75) * k); } fill(a, 'rgba(255,232,180,0.72)');
  if (D) { a.beginPath(); for (const [u, v, l] of [[0.8, 0.1, 1], [1.3, -0.35, 1.1], [1.9, 0.12, 1.1], [2.2, -0.5, 1], [2.7, -0.1, 1.1], [3, -0.62, 0.9], [3.4, 0.05, 0.8]]) { const p0 = pt(u, up * v), p1 = pt(u + l * 0.6, up * (v - 0.06)), p2 = pt(u + l, up * (v + 0.02)); leaf(a, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], 0.24 * k); } fill(a, 'rgba(150,54,18,0.5)'); }
  // 白い先: 毛先の形に食いこむ境
  const N = D ? 6 : 4; a.beginPath(); a.moveTo(...pt(4.25, 1.4)); for (let i = 0; i < N; i++) { const v0 = 1.25 - i / N * 2.5, v1 = 1.25 - (i + 1) / N * 2.5, z = i % 2 ? 0.75 : 0.5; a.quadraticCurveTo(...pt(4 - z * 0.3, lerp(v0, v1, 0.25)), ...pt(4 - z, lerp(v0, v1, 0.5))); a.quadraticCurveTo(...pt(4 + 0.12, lerp(v0, v1, 0.6)), ...pt(4.25, v1)); }
  { const e = at(5.999), n = [-e[3], e[2]], r = 9 * k; a.lineTo(e[0] - n[0] * r, e[1] - n[1] * r); a.lineTo(e[0] + e[2] * 5 * k - n[0] * r, e[1] + e[3] * 5 * k - n[1] * r); a.lineTo(e[0] + e[2] * 5 * k + n[0] * r, e[1] + e[3] * 5 * k + n[1] * r); a.lineTo(e[0] + n[0] * r, e[1] + n[1] * r); } a.closePath();
  const q0 = pt(4.8, up), q1 = pt(4.8, -up); fill(a, grad(a, q0[0], q0[1], q1[0], q1[1], 0, '#ffffff', 0.45, C.cream, 1, C.creamD));
  if (D) { a.beginPath(); for (const [u, v, l] of [[4.3, -0.4, 0.9], [4.6, 0.15, 0.9], [4.8, -0.65, 0.7], [5, -0.2, 0.7]]) { const p0 = pt(u, up * v), p1 = pt(u + l * 0.6, up * (v * 0.9)), p2 = pt(u + l, up * v * 0.8); leaf(a, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], 0.26 * k); } fill(a, 'rgba(205,150,120,0.55)'); }
  a.restore(); path(); line(a, C.lnHair, (D ? 0.3 : 0.4) * k);
}

// ---------- 頭 ----------
// 形の原点は頭のまん中。0 = 正面、1 = 右向きの斜め
const FACE0 = [-5.7, -2, -6, 0.6, -5.9, 2.6, -4.7, 4, -3.6, 5.2, -1.6, 6, 0, 6, 1.6, 6, 3.6, 5.2, 4.7, 4, 5.9, 2.6, 6, 0.6, 5.7, -2, 5.2, -6, -5.2, -6, -5.7, -2];
const FACE1 = [-4.6, -2, -5, 0.6, -4.8, 2.4, -3.4, 3.9, -2, 5.2, 0.3, 6.1, 2.2, 6.1, 3.9, 6.1, 5.6, 5, 6.1, 3.4, 6.5, 2, 5.9, 0.8, 6, -1.6, 6.2, -6, -4.4, -6, -4.6, -2];
const CAP0 = [-6.9, 0.9, -7.9, -3.9, -4.7, -7.6, 0, -7.6, 4.7, -7.6, 7.9, -3.9, 6.9, 0.9], CAP1 = [-6.7, 1, -8.2, -3.6, -5.3, -7.6, -0.3, -7.6, 4.5, -7.6, 7.7, -4.2, 6.7, 0.2];
// 前髪: 右から左へ、先 (x,y) と切れこみ (x,y) を交互に。最後は左のこめかみの先
const BNG0 = [6.2, 3, 5.2, -0.6, 4.55, 0.5, 3.1, -2.1, 1.55, 0.2, 0.35, -3, -1.25, 0.5, -2.5, -2.05, -4.5, 0.6, -5.25, -0.4, -6.3, 3.1];
const BNG1 = [6.4, 1.3, 6, -1.4, 5.75, -0.4, 4.5, -2.3, 3.3, 0.1, 2.25, -3, 0.95, 0.6, -0.8, -2.05, -3.2, 0.9, -4, -0.3, -5.2, 3];
const BANGDIR = [-1, -1, -1, 1, 1, 1]; // 流れる向き（分け目の右は右へ、左は左へ）
const HB0 = [-6.2, -4, -8.6, -0.5, -8.5, 3.6, -9, 5.8, -9.3, 6.8, -9.8, 7.7, -10.5, 8.3, -9.2, 8.6, -8, 8.3, -7.2, 7.6, -7.3, 8.7, -7.2, 9.7, -6.8, 10.4, -5.6, 10, -4.6, 9.3, -4, 8.4, -3.6, 9.4, -2.6, 10.4, -1.4, 11, -0.6, 10.2, 0.6, 10.2, 1.4, 11, 2.6, 10.4, 3.6, 9.4, 4, 8.4, 4.6, 9.3, 5.6, 10, 6.8, 10.4, 7.2, 9.7, 7.3, 8.7, 7.2, 7.6, 8, 8.3, 9.2, 8.6, 10.5, 8.3, 9.8, 7.7, 9.3, 6.8, 9, 5.8, 8.5, 3.6, 8.6, -0.5, 6.2, -4, 4, -7, -4, -7, -6.2, -4];
const HB1 = [-6.4, -4.2, -9.5, -0.8, -9, 3.2, -9.8, 5.6, -10.2, 6.6, -10.8, 7.4, -11.6, 7.9, -10.2, 8.4, -8.9, 8.1, -8, 7.4, -8.1, 8.6, -8.1, 9.7, -7.8, 10.6, -6.5, 10.2, -5.3, 9.4, -4.7, 8.5, -4.4, 9.5, -3.5, 10.5, -2.4, 11.1, -1.5, 10.3, -0.5, 10, 0.2, 9.8, 1.2, 9.4, 2.2, 8.4, 2.8, 7.4, 3.6, 8, 4.6, 8.4, 5.6, 8.4, 5.9, 7.6, 6, 6.8, 5.9, 6, 6.5, 6.2, 7.1, 6.1, 7.7, 5.7, 7.4, 5, 7.2, 4.2, 7.1, 3.4, 7.3, 1, 7.3, -1.5, 5.6, -4.2, 3.6, -7, -4, -7, -6.4, -4.2];
const LK0 = [-7.1, -2, -8.4, 0.6, -8.3, 3.6, -7.5, 5.9, -7.1, 6.3, -6.3, 6.3, -5.9, 5.9, -5.3, 4, -5.2, 1.6, -5.4, -1.2, -5.6, -2.6, -6.4, -2.8, -7.1, -2], LT0 = [-7.5, 5.9, -8.5, 7.2, -8.3, 9, -7.1, 10.8, -6.1, 9.6, -5.1, 7.8, -5.9, 5.9, -6.3, 6.3, -7.1, 6.3, -7.5, 5.9];
const LK1 = [-6.2, -2, -7.7, 0.6, -7.6, 3.6, -6.6, 6.1, -6.2, 6.5, -5.2, 6.5, -4.8, 6.1, -4, 4.2, -3.8, 1.6, -4.1, -1.2, -4.4, -2.6, -5.4, -2.8, -6.2, -2], LT1 = [-6.6, 6.1, -7.8, 7.5, -7.6, 9.5, -6.2, 11.3, -5, 10, -3.9, 8, -4.8, 6.1, -5.2, 6.5, -6.2, 6.5, -6.6, 6.1];
const RK1 = [5.9, -2, 7.2, 0.4, 7.4, 3, 6.9, 5.2, 6.6, 5.5, 6.1, 5.5, 5.8, 5.2, 5.4, 3.4, 5.2, 1.6, 5, -1.2, 5, -2.4, 5.4, -2.6, 5.9, -2], RT1 = [6.9, 5.2, 7.5, 6.3, 7.4, 7.8, 6.5, 9.2, 5.8, 8.2, 5.2, 6.8, 5.8, 5.2, 6.1, 5.5, 6.6, 5.5, 6.9, 5.2];
const BK = [-6.9, -1, -7.9, -4.8, -4.7, -7.6, 0, -7.6, 4.7, -7.6, 7.9, -4.8, 6.9, -1, 8.5, 1.6, 8.3, 4.2, 9, 6.2, 9.3, 7.2, 9.8, 7.9, 10.4, 8.4, 9.1, 8.7, 8, 8.4, 7.2, 7.8, 7.2, 8.8, 6.9, 9.8, 6.3, 10.6, 5.1, 10.1, 4.3, 9.3, 3.8, 8.5, 3.4, 9.7, 2.4, 10.7, 1, 11.2, 0.2, 10.5, -0.6, 9.8, -1.2, 8.9, -1.8, 10.1, -2.8, 10.9, -4.2, 11.3, -4.8, 10.3, -5, 9.5, -5.1, 8.7, -5.8, 9.7, -6.8, 10.2, -7.9, 10.4, -7.9, 9.4, -7.8, 8.5, -7.6, 7.7, -8.6, 8.2, -9.5, 8.4, -10.6, 8.2, -9.7, 7.4, -9.3, 6.4, -9, 5.6, -8.4, 3.4, -8.6, 1.4, -6.9, -1];

const BKS = BK.map((v, i) => { const y = i % 2 ? v : BK[i + 1], k = clamp01(y / 6); return i % 2 ? (v > 0 ? v * 0.8 : v) : v * (1 - 0.1 * k); });

// 前髪の下のふち（右のこめかみから左へ）
function bangs(a, x, y, B, dy = 0) {
  let px = x, py = y + dy;
  for (let i = 0, n = 0; i < B.length; i += 4, n++) {
    const tx = B[i], ty = B[i + 1] + dy, s = BANGDIR[n], ex = B[i + 2], ey = B[i + 3] + dy;
    if (s > 0) a.bezierCurveTo(px + (tx - px) * 0.02, py + (ty - py) * 0.5, tx + (px - tx) * 0.42, ty - (ty - py) * 0.26, tx, ty); else a.bezierCurveTo(px + (tx - px) * 0.2, py + (ty - py) * 0.4, tx + (px - tx) * 0.02, ty - (ty - py) * 0.5, tx, ty);
    if (i + 2 < B.length) { if (s > 0) a.bezierCurveTo(tx + (ex - tx) * 0.04, ty + (ey - ty) * 0.42, ex + (tx - ex) * 0.2, ey + (ty - ey) * 0.4, ex, ey); else a.bezierCurveTo(tx + (ex - tx) * 0.42, ty + (ey - ty) * 0.26, ex + (tx - ex) * 0.02, ey + (ty - ey) * 0.5, ex, ey); px = ex; py = ey; }
  }
}
function drawEar(a, q, x, y, rot, sc, D, back, t) { // q = 外の向き
  a.save(); a.translate(x, y); a.rotate(rot); a.scale(sc, 1);
  const E = [-2.9, 1.6, -3.2, -1.7, -1.9, -5.1, q * 0.6, -7.1, 2, -5.2, 3.2, -1.8, 2.9, 1.6]; bz(a, E); fill(a, grad(a, 0, -7, 0, 1.5, 0, C.hair, 0.5, C.hair, 1, C.hairD)); a.save(); bz(a, E); a.clip();
  a.beginPath(); a.moveTo(-4, -3.4); a.lineTo(-2, -4.1); a.lineTo(-1.3, -3); a.lineTo(-0.3, -4.2); a.lineTo(0.6, -3.1); a.lineTo(1.4, -4.2); a.lineTo(4, -3.3); a.lineTo(4, -9); a.lineTo(-4, -9); a.closePath(); fill(a, grad(a, 0, -7.4, 0, -3, 0, '#3d150b', 1, C.ear));
  a.beginPath(); a.moveTo(q * -3.4, 2); a.quadraticCurveTo(q * -2.2, -3, q * 0.4, -7.4); a.quadraticCurveTo(q * -1, -3, q * -1.6, 2); a.closePath(); fill(a, 'rgba(120,40,16,0.28)'); a.restore();
  if (!back) {
    const k = lerp(-q * 0.15, 0.35, t), I = [-1.75 + k, 1.4, -1.9 + k, -1.4, -1.05 + k, -3.8, q * 0.4 + k * 0.5, -5.3, 1.15 + k, -3.9, 1.95 + k, -1.5, 1.75 + k, 1.4]; bz(a, I); fill(a, grad(a, 0, -5.3, 0, 1.4, 0, '#e08a72', 0.5, '#ffb9a2', 1, '#ffd9c4'));
    a.beginPath(); for (const [x0, xq, yq, x1, y1, w] of [[-1.5, -1.7, -0.8, -0.9, -3, 1.3], [1.5, 1.6, -0.6, 0.95, -2.7, 1.3], [-0.5, -0.7, -0.4, -0.2, -2.2, 1.4], [0.6, 0.7, -0.2, 0.45, -1.7, 1.3]]) wisp(a, x0 + k, 1.7, xq + k, yq, x1 + k, y1, w); fill(a, C.cream);
  }
  bz(a, E); line(a, C.lnHair, D ? 0.28 : 0.4); a.restore();
}
function moonPin(a, x, y, r, D) { // 三日月の髪かざり
  a.save(); a.translate(x, y); a.rotate(-0.35); a.beginPath(); a.arc(0, 0, r, 0.7, TAU - 0.95); a.quadraticCurveTo(-r * 0.55, 0.1, r * 0.76, r * 0.64); a.closePath(); fill(a, grad(a, -r, -r, r, r, 0, '#fff6c8', 0.45, C.gold, 1, C.goldD)); line(a, '#7a3f0a', D ? 0.22 : 0.36);
  if (D) { oval(a, r * 0.36, -0.05, r * 0.3); fill(a, C.red); line(a, C.lnRed, 0.16); oval(a, r * 0.28, -r * 0.14, r * 0.09); fill(a, '#fff'); } a.restore();
}
function bell(a, x, y, r, D) { oval(a, x, y, r); fill(a, grad(a, x - r, y - r, x + r * 0.6, y + r, 0, '#fff3b8', 0.5, C.gold, 1, C.goldD)); line(a, '#7a3f0a', D ? 0.18 : 0.3); if (D) { a.beginPath(); a.moveTo(x - r * 0.75, y + r * 0.12); a.lineTo(x + r * 0.75, y + r * 0.12); a.moveTo(x, y + r * 0.25); a.lineTo(x, y + r * 0.8); line(a, '#8a4a0c', 0.16); } }
function drawLock(a, U, L, D, s0, s1) { // 横の髪: 上の束、赤い紐、毛先
  U = sway(U, -1, 6.3, s0); L = sway(L, 5, 11, s1 * 0.8).map((v, i) => (i % 2 ? v : v + s0));
  bz(a, L); fill(a, grad(a, 0, 6, 0, 11, 0, C.hairD, 0.25, C.hair, 0.55, C.hairL, 1, C.cream)); line(a, C.lnHair, D ? 0.26 : 0.36);
  bz(a, U); fill(a, grad(a, 0, -2, 0, 6.4, 0, C.hair, 0.4, C.hair, 1, C.hairD)); line(a, C.lnHair, D ? 0.26 : 0.36);
  const x0 = U[6], x1 = U[12], y = U[7], xm = (x0 + x1) / 2, w = (x1 - x0) / 2;
  if (D) { a.beginPath(); leaf(a, lerp(x0, x1, 0.3) - 0.3, -0.4, x0 - 0.1, 2.6, xm - 0.2, 5.4, 0.22); leaf(a, xm + 0.3, 1, xm + 0.1, 3.2, xm + 0.15, 5.2, 0.16); fill(a, 'rgba(160,60,20,0.5)'); a.beginPath(); leaf(a, x0 + 0.2, 0, x0 - 0.55, 2.4, x0 + 0.35, 4.6, 0.32); fill(a, 'rgba(255,228,170,0.8)'); a.beginPath(); leaf(a, xm + s1 * 0.2, 7, xm - 0.3 + s1 * 0.4, 8.4, xm + s1 * 0.7, 10, 0.2); fill(a, 'rgba(190,96,40,0.45)'); }
  a.beginPath(); a.moveTo(x0 - 0.15, y - 0.35); a.quadraticCurveTo(xm, y + 0.35, x1 + 0.15, y - 0.35); a.lineTo(x1 + 0.12, y + 0.55); a.quadraticCurveTo(xm, y + 1.2, x0 - 0.12, y + 0.55); a.closePath(); fill(a, C.red); line(a, C.lnRed, D ? 0.2 : 0.3); bell(a, xm, y + 0.95, D ? 0.62 : 0.72, D);
}
// 頭のうしろの大きな蝶結び
function drawBow(a, H, d, x, y, sx, D) {
  for (const q of [0, 1]) { const R = H.rib[q].map(n => [n.x * d, n.y]), z = q ? 1 : -1, u = R.map((n, i) => { const m = i ? R[i - 1] : [0, 0], l = hypot(n[0] - m[0], n[1] - m[1]) || 1; return [(n[0] - m[0]) / l, (n[1] - m[1]) / l]; }), P = (i, w, l = 0) => [x + R[i][0] + u[i][1] * w * z + u[i][0] * l, y + R[i][1] - u[i][0] * w * z + u[i][1] * l]; // w: 帯の幅の向き、l: 帯の流れる向き
    a.beginPath(); a.moveTo(x + z * 0.3, y); a.quadraticCurveTo(...P(0, 0.6), ...P(1, 0.7)); a.lineTo(...P(2, 1.3, 0.5)); a.lineTo(...P(2, 0.4, -0.3)); a.lineTo(...P(2, -0.5, 0.9)); a.lineTo(...P(1, -0.9)); a.quadraticCurveTo(...P(0, -0.6), x - z * 0.3, y); a.closePath(); fill(a, grad(a, x, y, x, y + 6, 0, C.redD, 0.4, C.red, 1, C.redL)); line(a, C.lnRed, D ? 0.24 : 0.34); }
  for (const q of [-1, 1]) { const w = q * sx, S = [x, y, x + w * 0.9, y - 3.2, x + w * 3.4, y - 4, x + w * 4.5, y - 2.4, x + w * 5, y - 0.8, x + w * 4.8, y + 1.2, x + w * 3.9, y + 2.1, x + w * 2.6, y + 2.3, x + w * 1, y + 1, x, y]; bz(a, S); fill(a, grad(a, x, y - 3.5, x, y + 2.2, 0, C.redL, 0.4, C.red, 1, C.redD)); a.beginPath(); leaf(a, x + w * 0.5, y - 0.2, x + w * 2, y - 1.2, x + w * 3.3, y - 1.5, 0.5); leaf(a, x + w * 0.5, y + 0.2, x + w * 1.9, y + 0.5, x + w * 3, y + 0.8, 0.35); fill(a, 'rgba(110,10,36,0.5)'); if (D) { a.beginPath(); a.moveTo(x + w * 4.1, y - 2.2); a.quadraticCurveTo(x + w * 4.5, y - 0.4, x + w * 3.6, y + 1.5); line(a, 'rgba(255,214,110,0.85)', 0.2); } bz(a, S); line(a, C.lnRed, D ? 0.26 : 0.36); }
  bell(a, x, y, 1.15, D);
}

// ---------- 顔 ----------
function eye(a, x, y, rx, ry, q, m, lx, ly, cl, D, d) { // q: +1 = 右の目。cl: 0 開 〜 1 閉
  const sl = m === 'fierce' ? 0.36 : m === 'sad' || m === 'worry' ? -0.3 : 0, op = m === 'fierce' ? 0.86 : m === 'sad' ? 0.86 : m === 'wow' ? (D > 1 ? 0.98 : 1.12) : m === 'joy' ? 1 : 0.93, top = lerp(op, -0.66, cl), th = 1 - cl * 0.5;
  const ix = x - q * rx * 0.95, iy = lerp(y - ry * (0.46 - sl * 0.75), y + ry * 0.2, cl), ox = x + q * rx * 1.04, oy = lerp(y - ry * (0.14 + sl * 0.7), y + ry * 0.16, cl), c1 = y - ry * (1.04 * top - sl * 0.5), c2 = y - ry * (1.2 * top + sl * 0.3);
  if (cl < 0.9) {
    const E = [ix, iy, ix + q * rx * 0.12, c1, x + q * rx * 0.56, c2, ox, oy, ox, y + ry * 0.58, x + q * rx * 0.62, y + ry, x, y + ry, x - q * rx * 0.62, y + ry, ix - q * rx * 0.05, y + ry * 0.5, ix, iy];
    bz(a, E); fill(a, grad(a, 0, y - ry, 0, y + ry, 0, '#cdb4cc', 0.42, '#fffaf6', 1, '#ffffff')); a.save(); bz(a, E); a.clip();
    const k = m === 'wow' ? 0.8 : 1, cxx = x + lx, cy = y + ry * 0.1 + ly, irx = rx * 0.83 * k, iry = ry * 0.92 * k;
    oval(a, cxx, cy, irx, iry); fill(a, grad(a, 0, cy - iry, 0, cy + iry, 0, '#571322', 0.3, '#a02c20', 0.58, '#ee6f20', 0.82, '#ffb53c', 1, '#ffe78a')); if (D) line(a, '#3d0c1a', rx * 0.13);
    if (D) { a.save(); oval(a, cxx, cy, irx * 0.94, iry * 0.95); a.clip(); oval(a, cxx, cy + iry * 0.78, irx * 0.72, iry * 0.42); fill(a, 'rgba(255,244,170,0.6)'); if (D > 1) { a.beginPath(); for (let i = 0; i < 9; i++) { const n = PI * (0.08 + i / 8 * 0.84); a.moveTo(cxx + cos(n) * irx * 0.45, cy + sin(n) * iry * 0.5); a.lineTo(cxx + cos(n) * irx * 0.86, cy + sin(n) * iry * 0.88); } line(a, 'rgba(160,40,20,0.4)', rx * 0.05); } a.restore(); }
    oval(a, cxx, cy - iry * 0.06, irx * 0.36, iry * 0.4); fill(a, '#2e0816');
    a.beginPath(); a.moveTo(ix - q, iy + ry * 0.12); a.bezierCurveTo(ix + q * rx * 0.12, c1 + ry * 0.42, x + q * rx * 0.56, c2 + ry * 0.42, ox + q, oy + ry * 0.2); a.lineTo(ox + q, y - ry * 1.6); a.lineTo(ix - q, y - ry * 1.6); a.closePath(); fill(a, 'rgba(52,8,40,0.34)');
    // ひかり
    a.fillStyle = '#ffffff'; oval(a, x - d * rx * 0.34 + lx * 0.5, y - ry * 0.36 * min(1, top + 0.1), rx * 0.44, ry * 0.31, -0.35 * d); a.fill(); oval(a, x + d * rx * 0.4 + lx * 0.5, y + ry * 0.46, rx * (D ? 0.2 : 0.24), ry * (D ? 0.14 : 0.16)); a.fill(); if (D > 1) { oval(a, x + d * rx * 0.16, y - ry * 0.62, rx * 0.1); a.fill(); oval(a, x - d * rx * 0.5, y + ry * 0.26, rx * 0.08); a.fill(); }
    if (m === 'joy') { a.beginPath(); for (let i = 0; i < 8; i++) { const n = i * PI / 4 - PI / 2, r = i % 2 ? 0.16 : 0.62; a.lineTo(x + cos(n) * rx * r, y - ry * 0.05 + sin(n) * ry * r * 0.8); } a.closePath(); a.fill(); }
    a.restore();
    if (D) { a.beginPath(); leaf(a, x - q * rx * 0.2, y + ry * 1.05, x + q * rx * 0.6, y + ry * 1.06, x + q * rx * 1.02, y + ry * 0.5, 0.13); fill(a, 'rgba(150,60,50,0.75)'); }
  }
  // うわまつげ（外へ向かって太く、はねる）
  a.beginPath(); a.moveTo(ix - q * rx * 0.08, iy + ry * 0.03); a.bezierCurveTo(ix + q * rx * 0.02, c1 - ry * 0.3 * th, x + q * rx * 0.62, c2 - ry * 0.44 * th, ox + q * rx * 0.16, oy - ry * 0.2 * th); a.lineTo(ox + q * rx * 0.46, oy - ry * 0.13); a.quadraticCurveTo(ox + q * rx * 0.24, oy + ry * 0.05, ox + q * rx * 0.02, oy + ry * 0.12); a.bezierCurveTo(x + q * rx * 0.52, c2 + ry * 0.05, ix + q * rx * 0.24, c1 + ry * 0.05, ix - q * rx * 0.08, iy + ry * 0.03); a.closePath(); fill(a, C.lash);
  if (D) { a.beginPath(); wisp(a, ox + q * rx * 0.02, oy + ry * 0.12, ox + q * rx * 0.22, oy + ry * 0.2, ox + q * rx * 0.38, oy + ry * 0.12, 0.22); if (cl < 0.5) leaf(a, ix + q * rx * 0.35, c1 - ry * 0.2, x + q * rx * 0.5, c2 - ry * 0.46, ox + q * rx * 0.02, oy - ry * 0.6, 0.09); fill(a, '#7c2c22'); }
}
const EK = [0.86, 0.79, 0.74]; // 目の大きさ: 小さく映るときは見やすく、大きな絵では控えめに
function drawFace(a, H, o, t, f, D, d, m) {
  const ek = EK[D], ex = [lerp(-3.12, -0.98, t), lerp(3.12, 4.32, t)], rx = [lerp(1.82, 1.92, t) * lerp(1, ek, 0.68), lerp(1.82, 1.36, t) * lerp(1, ek, 0.68)], ry = 2.5 * ek, y = 1.72 + (1 - ek) * 1.5, b = H.blink, cl = m ? 0 : b < 9 ? [0.3, 0.7, 1, 1, 1, 1, 0.8, 0.5, 0.2][b] : 0, mx = lerp(0, 2.05, t), my = 4.62;
  // ほお
  for (const i of [0, 1]) { const bx = i ? lerp(4.2, 5, t) : lerp(-4.2, -2.3, t), w = i ? lerp(1.35, 0.85, t) : 1.35, hot = m === 'happy' || m === 'joy' || m === 'eat' ? 0.62 : m === 'sad' ? 0.3 : 0.46; oval(a, bx, 3.95, w, 0.82); fill(a, `rgba(255,112,104,${hot})`); if (D) { a.beginPath(); for (const j of [-0.5, 0, 0.5]) { a.moveTo(bx + j * w + 0.16, 3.62); a.lineTo(bx + j * w - 0.16, 4.2); } line(a, 'rgba(232,76,80,0.6)', 0.15); oval(a, bx - d * w * 0.45, 3.55, 0.24, 0.15, -0.4 * d); fill(a, 'rgba(255,255,255,0.85)'); } }
  for (const i of [0, 1]) {
    const q = i ? 1 : -1, x = ex[i], w = rx[i];
    if (m === 'happy' || m === 'eat' || (m === 'wink' && !i)) { a.beginPath(); a.moveTo(x - w * 1.08, y + 0.9); a.quadraticCurveTo(x, y - 2.35, x + w * 1.08, y + 0.9); a.quadraticCurveTo(x, y - 1.15, x - w * 1.08, y + 0.9); a.closePath(); fill(a, C.lash); a.beginPath(); wisp(a, x + q * w * 0.98, y + 0.5, x + q * w * 1.2, y + 0.3, x + q * w * 1.4, y - 0.1, 0.4); fill(a, C.lash); continue; }
    if (m === 'down') { a.beginPath(); const n = 26, R = min(w * 1.02, ry * 0.86); for (let j = 0; j <= n; j++) { const k = j / n, g2 = q * (k * TAU * 2.1 - f * 0.05), r = R * (0.08 + 0.92 * k); a[j ? 'lineTo' : 'moveTo'](x + cos(g2) * r, y + 0.1 + sin(g2) * r * 1.06); } line(a, C.lash, D ? 0.42 : 0.52); oval(a, x + q * w * 0.92, y + 2.1 + (D ? sin(f * 0.07 + i) * 0.12 : 0), 0.46, 0.62, q * 0.2); fill(a, 'rgba(176,228,255,0.96)'); if (D) line(a, '#5a9ad0', 0.14); continue; }
    if (m === 'hurt') { a.beginPath(); a.moveTo(x + q * w * 0.8, y - 1.25); a.lineTo(x - q * w * 0.75, y + 0.15); a.lineTo(x + q * w * 0.8, y + 1.25); line(a, C.lash, D ? 0.62 : 0.72); if (D) { oval(a, x + q * w * 1.05, y + 1.3, 0.42, 0.56, q * 0.3); fill(a, 'rgba(170,226,255,0.95)'); line(a, '#5a9ad0', 0.14); } continue; }
    eye(a, x, y, w, ry, q, m, H.gx * d * 0.5 + t * 0.12, H.gy * 0.4, m === 'sleep' || m === 'yawn' ? 1 : cl, D, d);
  }
  // 鼻と口
  if (D) { oval(a, lerp(0, 2.45, t), 3.55, 0.2, 0.13); fill(a, '#dd8468'); }
  const mouth = '#8c2430', tk = o.talk ? abs(sin(f * 0.21)) * (0.6 + 0.4 * sin(f * 0.057)) : 0, open = (w, h) => { a.beginPath(); a.moveTo(mx - w, my - 0.25); a.quadraticCurveTo(mx, my + 0.1, mx + w, my - 0.25); a.bezierCurveTo(mx + w * 0.9, my + h, mx - w * 0.9, my + h, mx - w, my - 0.25); a.closePath(); fill(a, '#a3263a'); if (D) { a.save(); a.clip(); oval(a, mx, my + h * 0.86, w * 0.75, h * 0.42); fill(a, '#ff8a8a'); a.beginPath(); a.moveTo(mx + w * 0.4, my - 0.3); a.lineTo(mx + w * 0.62, my + 0.42); a.lineTo(mx + w * 0.84, my - 0.3); a.closePath(); fill(a, '#fff'); a.restore(); } };
  if (o.talk && m !== 'hurt' && m !== 'yawn') { const w = m === 'happy' || m === 'joy' ? 1.2 : 0.95; open(w, 0.25 + tk * (w + 0.35)); a.beginPath(); a.moveTo(mx - w * 1.1, my - 0.33); a.quadraticCurveTo(mx, my + 0.12, mx + w * 1.1, my - 0.33); line(a, mouth, D ? 0.2 : 0.34); }
  else if (m === 'happy' || m === 'joy' || m === 'wink' || o.open) { open(1.25, 1.75); a.beginPath(); a.moveTo(mx - 1.45, my - 0.35); a.quadraticCurveTo(mx, my + 0.14, mx + 1.45, my - 0.35); line(a, mouth, D ? 0.2 : 0.34); }
  else if (m === 'down') { a.beginPath(); for (let j = 0; j <= 12; j++) { const k = j / 12; a[j ? 'lineTo' : 'moveTo'](mx - 1.35 + 2.7 * k, my + 0.42 + sin(k * PI * 5) * 0.3); } line(a, mouth, D ? 0.27 : 0.4); }
  else if (m === 'hurt') { oval(a, mx, my + 0.3, 0.85, 0.72); fill(a, '#a3263a'); line(a, mouth, 0.2); }
  else if (m === 'yawn') { oval(a, mx, my + 0.35, 0.95, 1.15); fill(a, '#a3263a'); line(a, mouth, 0.2); if (D) { oval(a, mx, my + 0.95, 0.6, 0.45); fill(a, '#ff8a8a'); } oval(a, ex[1] + rx[1] * 1.05, y + 1.1, 0.36, 0.48); fill(a, 'rgba(176,228,255,0.95)'); }
  else if (m === 'wow') { oval(a, mx, my + 0.35, 0.6, 0.78); fill(a, '#a3263a'); line(a, mouth, 0.2); }
  else if (m === 'sad' || m === 'worry') { a.beginPath(); a.moveTo(mx - 0.95, my + 0.55); a.quadraticCurveTo(mx - 0.45, my - 0.15, mx, my + 0.2); a.quadraticCurveTo(mx + 0.45, my + 0.5, mx + 0.95, my + 0.35); line(a, mouth, D ? 0.24 : 0.38); }
  else if (m === 'fierce') { a.beginPath(); a.moveTo(mx - 0.9, my + 0.28); a.quadraticCurveTo(mx, my + 0.42, mx + 1, my - 0.25); line(a, mouth, D ? 0.26 : 0.4); a.beginPath(); a.moveTo(mx + 0.3, my + 0.2); a.lineTo(mx + 0.55, my + 0.8); a.lineTo(mx + 0.78, my); a.closePath(); fill(a, '#fff'); if (D) line(a, mouth, 0.12); }
  else if (m === 'eat') { const c = sin(f * 0.4) * 0.3; oval(a, mx, my + 0.2, 0.75 + c * 0.4, 0.4 - c * 0.3); fill(a, '#a3263a'); line(a, mouth, 0.2); }
  else if (!D) { a.beginPath(); a.moveTo(mx - 0.95, my - 0.12); a.quadraticCurveTo(mx, my + 0.85, mx + 0.95, my - 0.12); line(a, mouth, 0.4); }
  else { a.beginPath(); a.moveTo(mx - 1.05, my - 0.22); a.quadraticCurveTo(mx - 0.55, my + 0.62, mx, my); a.quadraticCurveTo(mx + 0.55, my + 0.62, mx + 1.05, my - 0.22); line(a, mouth, D ? 0.24 : 0.38); }
  // なみだ
  if (m === 'sad') { oval(a, ex[1] + rx[1] * 0.7, y + 2.2, 0.42, 0.55); fill(a, 'rgba(176,228,255,0.95)'); if (D) line(a, '#6aa6d8', 0.12); }
}
function drawBrows(a, t, m, D) {
  if (!D && !m) return; const ek = EK[D], ex = [lerp(-2.9, -0.78, t), lerp(2.9, 4.2, t)];
  for (const i of [0, 1]) { const q = i ? 1 : -1, x = ex[i], w = i ? lerp(1, 0.78, t) : 1, y = -2.7 + (1 - ek) * 2.6 - (m === 'wow' || m === 'joy' ? 0.7 : m === 'happy' ? 0.45 : 0), s = m === 'fierce' ? 0.85 : m === 'sad' || m === 'worry' || m === 'down' ? -0.75 : m === 'hurt' ? 0.5 : -0.05; a.beginPath(); const x0 = x - q * 0.95 * w, x1 = x + q * 1.25 * w, y0 = y + s * 0.75, y1 = y - s * 0.35 + 0.3; leaf(a, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 - 0.6, x1, y1, D ? 0.26 : 0.42); fill(a, m ? '#7d2c0e' : 'rgba(150,60,20,0.8)'); }
}
function drawHead(a, H, o, t, f, D, d, m, back) {
  const l0 = H.lock[0].x * d, l1 = H.lock[1].x * d, lw = D ? 0.28 : 0.4, droop = m === 'down' ? 0.95 : m === 'hurt' || m === 'sad' || m === 'worry' ? 0.62 : o.pose === 'dash' ? 0.4 : m === 'fierce' ? -0.06 : 0, tw = H.ear > 0 ? sin(H.ear * 0.9) * 0.16 : 0;
  // 耳
  const ear = q => { const x = lerp(q * 4.7, q > 0 ? 3.6 : -5, t), r = lerp(q * 0.26, q > 0 ? 0.2 : -0.3, t); drawEar(a, q, x, -4.9, r + q * droop + (q < 0 ? tw : tw * 0.4) - H.sl.x * d * 0.03 + (o.run && !o.air ? q * (0.5 + 0.5 * cos(H.ph * 2)) * 0.11 : 0), q > 0 ? lerp(0.96, 0.84, t) : lerp(0.96, 1, t), D, back, t); };
  if (back) {
    ear(1); ear(-1); const S = sway(BKS, 1, 9, (l0 + l1) / 2), bx = -t * 3.8;
    bz(a, S); fill(a, grad(a, 0, -7.6, 0, 11, 0, C.hairL, 0.22, C.hair, 0.62, C.hair, 0.8, C.hairL, 1, C.cream)); a.save(); bz(a, S); a.clip();
    a.beginPath(); a.moveTo(4.5 + bx * 0.3, -9); a.bezierCurveTo(6.6, -3, 5.4, 4, 6.4, 12); a.lineTo(12, 12); a.lineTo(12, -9); a.closePath(); fill(a, 'rgba(176,66,24,0.3)');
    a.beginPath(); for (const [x0, xq, x1, y1, w] of [[-0.6, -5.2, -5, 6.6, 0.5], [-0.2, -2.6, -2.7, 8, 0.42], [0.2, 0.6, 0.4, 7.4, 0.4], [0.6, 3.4, 3.6, 7.6, 0.5], [0.8, 5.8, 6.4, 5.8, 0.42]]) leaf(a, x0 + bx * 0.5, -6.6, xq + bx * 0.5, -1.4, x1, y1, w * (D ? 0.55 : 0.8)); fill(a, 'rgba(158,58,20,0.55)');
    ringLight(a, bx * 0.25, D); a.restore();
    bz(a, S); line(a, C.lnHair, lw); drawBow(a, H, d, bx, 1.6, lerp(1, 0.72, t), D);
    return;
  }
  ear(1); ear(-1);
  // 向こう側の横の髪（斜めのときは顔のうしろ）
  const far = () => drawLock(a, mixS(flipX(LK0), RK1, t), mixS(flipX(LT0), RT1, t), D, l1 * 0.6, l1 * 0.9), near = () => drawLock(a, mixS(LK0, LK1, t), mixS(LT0, LT1, t), D, l0 * 0.6, l0 * 0.9);
  if (t > 0.35) far();
  // 顔の肌
  const F = mixS(FACE0, FACE1, t), B = mixS(BNG0, BNG1, t), K = mixS(CAP0, CAP1, t); bz(a, F); fill(a, C.skin); a.save(); bz(a, F); a.clip();
  a.beginPath(); a.moveTo(K[12], K[13] - 6); a.lineTo(K[12], K[13] + 0.9); bangs(a, K[12], K[13], B, 0.95); a.lineTo(-9, -8); a.closePath(); fill(a, C.skinD); // 前髪の影
  { const x = lerp(-6.2, -5, t); a.beginPath(); a.moveTo(x, -2); a.bezierCurveTo(x + 1.5, 1.5, x + 1.6, 4, lerp(-1, 1, t), 6.2); a.lineTo(x - 2, 7); a.closePath(); fill(a, 'rgba(248,176,146,0.5)'); }
  a.restore(); bz(a, F); line(a, C.lnSkin, D ? 0.24 : 0.34);
  { const x = lerp(0.14, 2.06, t), y = -0.95; a.beginPath(); a.moveTo(x, y - 0.95); a.quadraticCurveTo(x + 0.62, y + 0.05, x, y + 0.62); a.quadraticCurveTo(x - 0.62, y + 0.05, x, y - 0.95); fill(a, C.red); } // 額の紅
  drawFace(a, H, o, t, f, D, d, m);
  if (t <= 0.35) far(); near();
  { const s = H.aho.x * d, x = lerp(-0.4, 0.7, t); a.beginPath(); wisp(a, x - 0.5, -6.6, x - 2.1 + s * 0.5, -8.4, x - 2.1 + s * 1.3, -9.9, 1.2); wisp(a, x + 0.2, -6.6, x - 0.7 + s * 0.6, -10.7, x + 2.7 + s * 1.7, -10.4 + s * 0.3, 1.7); line(a, C.lnHair, lw * 1.3); fill(a, '#ffae56'); }
  // 前髪と頭のてっぺん
  const cap = () => { bz2(a, K); bangs(a, K[12], K[13], B); a.closePath(); };
  cap(); fill(a, grad(a, 0, -7.6, 0, 2.6, 0, '#ffb45c', 0.36, C.hair, 0.72, '#f08a34', 1, C.hairD)); a.save(); cap(); a.clip();
  const wx = lerp(0.5, 1.6, t); // つむじ
  a.beginPath(); a.moveTo(lerp(-9, -8, t), -4); a.quadraticCurveTo(lerp(-5.2, -4.6, t), -2.4, lerp(-5.6, -4.4, t), 4); a.lineTo(-10, 4); a.closePath(); fill(a, 'rgba(190,76,28,0.34)');
  a.beginPath(); for (let i = 2; i < B.length; i += 4) { const nx = B[i], ny = B[i + 1]; wisp(a, nx, ny, lerp(nx, wx, 0.12) + (nx - wx) * 0.16, ny - 2.3, lerp(nx, wx, 0.55), lerp(ny, -7.4, 0.66), D ? 0.36 : 0.42); } fill(a, 'rgba(160,62,22,0.5)');
  if (D > 1) { a.beginPath(); for (const [x0, y0, xq, yq, x1, y1] of [[-5.9, -0.6, -6.4, -3.6, -3.4, -6.6], [-3.2, -1.4, -3.6, -4, -1.6, -6.8], [-1.6, -1.2, -1.5, -4, -0.2, -6.9], [1.9, -1.8, 2.3, -4.4, 1.2, -6.9], [3.9, -1.9, 4.3, -4.6, 2.4, -6.7], [5.7, -1.2, 6, -4, 3.8, -6.2]]) leaf(a, x0 + t * 0.6, y0, xq + t * 0.6, yq, x1 + t * 0.8, y1, 0.09); fill(a, 'rgba(150,56,18,0.55)'); a.beginPath(); for (const [x0, y0, xq, yq, x1, y1] of [[-4.6, 0, -4.9, -2, -4.2, -3], [-1.3, 0, -1.7, -1.4, -1.5, -2.9], [1.5, -0.4, 1.3, -1.6, 1.4, -2.9], [4.4, -0.2, 4, -1.4, 3.9, -2.7]]) leaf(a, x0 + t * 1.6, y0, xq + t * 1.4, yq, x1 + t * 1.2, y1, 0.14); fill(a, 'rgba(255,214,140,0.75)'); }
  // 天使の輪（束ごとに切れる）
  ringLight(a, lerp(0, 0.7, t), D);
  a.restore(); cap(); line(a, C.lnHair, lw);
  drawBrows(a, t, m, D); moonPin(a, lerp(-5.3, -4.3, t), -1.7, 1.5, D);
  if (m === 'worry') { // 汗（髪の前に）
    const x = lerp(5.3, 5.5, t), y = -2.1 + (f % 90) / 90 * 0.9; a.beginPath(); a.moveTo(x, y - 1.5); a.bezierCurveTo(x + 0.5, y - 0.5, x + 1.15, y + 0.1, x + 0.95, y + 0.8); a.bezierCurveTo(x + 0.7, y + 1.5, x - 0.7, y + 1.5, x - 0.95, y + 0.8); a.bezierCurveTo(x - 1.15, y + 0.1, x - 0.5, y - 0.5, x, y - 1.5); fill(a, grad(a, 0, y - 1.5, 0, y + 1.4, 0, '#ffffff', 0.5, '#c4ecff', 1, '#7cc6f2')); line(a, '#3f7fb8', D ? 0.2 : 0.32); if (D) { oval(a, x - d * 0.35, y + 0.45, 0.22, 0.34); fill(a, '#ffffff'); } }
}
function ringLight(a, s, D) { // 髪のつや: 上はなめらか、下は毛束でぎざぎざの帯が、ところどころ切れる
  const u = x => -5.05 + x * x * 0.066; a.beginPath();
  if (!D) { leaf(a, -5.2 + s, u(5.2) + 0.1, -2.9 + s, u(2.9) - 0.15, -0.5 + s, u(0.5) + 0.15, 0.95); leaf(a, 1.5 + s, u(1.5), 2.8 + s, u(2.8) - 0.1, 4.2 + s, u(4.2), 0.8); fill(a, 'rgba(255,240,200,0.85)'); return; }
  for (const T of [[-6, [-5.5, 0.9, -5, 0.35, -4.4, 1.25, -3.9, 0.5, -3.2, 1]], [-2.9, [-2.4, 1.3, -1.9, 0.55, -1.3, 1.5, -0.8, 0.45, -0.3, 0.9]], [0.9, [1.3, 1, 1.7, 0.4, 2.3, 1.2, 2.8, 0.35, 3.3, 0.7]], [3.9, [4.3, 0.75, 4.7, 0.25, 5.2, 0.6]]]) {
    const x0 = T[0], P = T[1], xe = P[P.length - 2] + 0.35; a.moveTo(x0 + s, u(x0) + 0.1); a.quadraticCurveTo((x0 + xe) / 2 + s, u((x0 + xe) / 2) - 0.28, xe + s, u(xe) + 0.1); for (let i = P.length - 2; i >= 0; i -= 2) { const q = i % 4 === 0; a.quadraticCurveTo(P[i] + 0.28 + s, u(P[i]) + P[i + 1] * (q ? 0.7 : 1), P[i] + s, u(P[i]) + P[i + 1]); } a.closePath(); }
  fill(a, grad(a, 0, -5.4, 0, -2.4, 0, 'rgba(255,250,226,0.95)', 0.5, 'rgba(255,236,180,0.85)', 1, 'rgba(255,214,140,0.25)'));
}
function bz2(a, S) { a.beginPath(); a.moveTo(S[0], S[1]); for (let i = 2; i < S.length; i += 6) a.bezierCurveTo(S[i], S[i + 1], S[i + 2], S[i + 3], S[i + 4], S[i + 5]); }
function drawBackHair(a, H, d, t, D) {
  const l0 = H.lock[0].x * d, S = sway(mixS(HB0, HB1, t), 1, 11, l0); bz(a, S); fill(a, grad(a, 0, -4, 0, 11, 0, C.hairDD, 0.45, C.hairD, 0.72, C.hair, 0.88, C.hairL, 1, C.cream)); a.save(); bz(a, S); a.clip();
  a.beginPath(); for (const [x0, x1, y1] of [[-6.4, -8.4, 7], [-5.4, -6.4, 8.6], [5.6, 6.8, 7]]) leaf(a, x0 - t * 0.6, 0, x0 * 1.2 - t, 4, x1 - t * 0.8 + l0 * 0.4, y1, 0.3); fill(a, 'rgba(120,40,14,0.5)'); a.restore(); bz(a, S); line(a, C.lnHair, D ? 0.28 : 0.4);
}

// ---------- 装束 ----------
function drawSleeve(a, sx, sy, hx, hy, H, d, D, w = 1) { // 肩から手へ。袂は下へ広がり、遅れて揺れる
  const dx = hx - sx, dy = hy - sy, L = hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; let nx = -uy, ny = ux; if (ny * 1.4 + nx * (sign(sx) || 1) * 0.8 < 0) { nx = -nx; ny = -ny; }
  const lift = clamp01((sy - hy - 1.5) / 3); if (lift > 0) { const k = 1 - lift * 0.42, wx = sx + dx * k, wy = sy + dy * k; a.beginPath(); a.moveTo(wx - ux, wy - uy); a.lineTo(hx, hy); line(a, C.lnSkin, 2); a.beginPath(); a.moveTo(wx - ux, wy - uy); a.lineTo(hx, hy); line(a, C.skin, 1.55); hx = wx; hy = wy; }
  let vx = nx * 0.72 + H.sl.x * d * 0.16, vy = ny * 0.72 + 0.55 + H.sl.y * 0.14; { const l = hypot(vx, vy) || 1; vx /= l; vy /= l; }
  const W = 4 * w, bx = hx - vx * 1.35, by = hy - vy * 1.35, ex = hx + vx * W - ux * 0.5, ey = hy + vy * W - uy * 0.5, ax = sx - nx * 1.45 - ux * 0.2, ay = sy - ny * 1.45 - uy * 0.2, fx = sx + nx * 1.7 - ux * 0.2, fy = sy + ny * 1.7 - uy * 0.2, cxx = hx + ux * 0.9 + vx * 1.1, cyy = hy + uy * 0.9 + vy * 1.1;
  const path = () => { a.beginPath(); a.moveTo(ax, ay); a.quadraticCurveTo((ax + bx) / 2 - nx * 0.7, (ay + by) / 2 - ny * 0.7, bx, by); a.quadraticCurveTo(cxx, cyy, ex, ey); a.quadraticCurveTo(ex - ux * 1.5 + vx * 0.5, ey - uy * 1.5 + vy * 0.5, ex - ux * 2.9 - vx * 0.5, ey - uy * 2.9 - vy * 0.5); a.quadraticCurveTo((fx + ex) / 2 + vx * 0.4, (fy + ey) / 2 + vy * 0.4, fx, fy); a.bezierCurveTo(fx - ux * 1.1, fy - uy * 1.1, ax - ux * 1.2, ay - uy * 1.2, ax, ay); a.closePath(); };
  path(); fill(a, grad(a, bx, by - 1, ex, ey + 0.6, 0, '#ffffff', 0.5, C.white, 1, C.whiteD)); a.save(); path(); a.clip();
  a.beginPath(); a.moveTo(fx, fy); a.quadraticCurveTo((fx + ex) / 2 - vx * 0.2, (fy + ey) / 2 - vy * 0.2, ex - ux * 1.4 - vx * 1.2, ey - uy * 1.4 - vy * 1.2); a.lineTo(ex + vx * 2, ey + vy * 2); a.lineTo(fx + vx * 3, fy + vy * 3); a.closePath(); fill(a, 'rgba(150,132,190,0.42)');
  if (D) { a.beginPath(); leaf(a, lerp(sx, hx, 0.22) + nx * 0.2, lerp(sy, hy, 0.22) + ny * 0.2, lerp(sx, ex, 0.55), lerp(sy, ey, 0.55), ex - ux * 1.9 - vx * 1.6, ey - uy * 1.9 - vy * 1.6, 0.24); leaf(a, lerp(sx, hx, 0.3) - nx * 0.7, lerp(sy, hy, 0.3) - ny * 0.7, lerp(sx, hx, 0.6) + nx * 0.3, lerp(sy, hy, 0.6) + ny * 0.3, hx - ux * 1.7 + vx * 0.5, hy - uy * 1.7 + vy * 0.5, 0.18); fill(a, 'rgba(120,102,164,0.55)'); }
  if (D > 1) { const mx = hx + vx * W * 0.5 - ux * 2.6, my = hy + vy * W * 0.5 - uy * 2.6; for (const [r, w] of [[0.85, 0.16], [0.5, 0.12]]) { oval(a, mx, my, r); line(a, 'rgba(176,156,214,0.7)', w); } a.beginPath(); a.arc(mx, my, 0.3, 0.6, TAU - 0.8); line(a, 'rgba(176,156,214,0.8)', 0.14); }
  // 袖口の赤い紐
  const o1 = -1.05; a.beginPath(); a.moveTo(bx + ux * o1 - vx, by + uy * o1 - vy); a.quadraticCurveTo(cxx + ux * o1, cyy + uy * o1, ex + ux * o1 + vx, ey + uy * o1 + vy); line(a, C.red, D ? 0.42 : 0.62); if (D) { a.beginPath(); for (let i = 0; i < 4; i++) { const k = (i + 0.6) / 4.2, qx = (1 - k) ** 2 * bx + 2 * k * (1 - k) * cxx + k * k * ex, qy = (1 - k) ** 2 * by + 2 * k * (1 - k) * cyy + k * k * ey; oval(a, qx + ux * o1, qy + uy * o1, 0.34); fill(a, C.white); line(a, C.red, 0.2); } }
  a.restore(); path(); line(a, C.lnWhite, D ? 0.26 : 0.38);
  // 袖口の内がわ
  a.beginPath(); a.moveTo(bx, by); a.quadraticCurveTo(cxx, cyy, ex, ey); a.quadraticCurveTo(cxx - ux * 1.5, cyy - uy * 1.5, bx, by); a.closePath(); fill(a, C.redDD); if (D) line(a, C.lnWhite, 0.2);
  if (D) { const kx = ex - ux * 1.2, ky = ey - uy * 1.2, sw = H.sl.x * d * 0.5; a.beginPath(); a.moveTo(kx, ky); a.quadraticCurveTo(kx + sw * 0.5, ky + 1, kx + sw, ky + 1.7); line(a, C.red, 0.3); a.beginPath(); a.moveTo(kx + sw - 0.14, ky + 1.5); a.lineTo(kx + sw - 0.5, ky + 2.9); a.lineTo(kx + sw + 0.5, ky + 2.9); a.lineTo(kx + sw + 0.14, ky + 1.5); a.closePath(); fill(a, C.red); line(a, C.lnRed, 0.16); }
}
function drawHand(a, x, y, claw, ang, D, grip) { // grip: 杖をにぎる
  a.save(); a.translate(x, y); a.rotate(ang); if (cos(ang) < 0) a.scale(1, -1);
  if (D > 1 && !claw) {
    const sk = grad(a, 0, -1.2, 0, 1.3, 0, C.skin, 0.6, C.skin, 1, C.skinD);
    if (grip) { oval(a, 0.75, -0.95, 0.62, 0.38, 0.35); fill(a, C.skin); line(a, C.lnSkin, 0.18); bz(a, [-1.25, -0.5, -1.1, -1.25, 1.1, -1.25, 1.25, -0.5, 1.5, 0.5, 1.15, 1.2, 0.72, 1.1, 0.5, 1.4, 0.05, 1.4, -0.1, 1.12, -0.35, 1.4, -0.85, 1.35, -0.95, 1, -1.45, 0.9, -1.45, 0.1, -1.25, -0.5]); fill(a, sk); line(a, C.lnSkin, 0.2); a.beginPath(); a.moveTo(0.72, 1.1); a.quadraticCurveTo(0.62, 0.8, 0.66, 0.5); a.moveTo(-0.1, 1.12); a.quadraticCurveTo(-0.16, 0.8, -0.1, 0.5); line(a, C.lnSkin, 0.14); }
    else { oval(a, 0.3, -0.92, 0.66, 0.36, -0.55); fill(a, C.skin); line(a, C.lnSkin, 0.18); bz(a, [-1.1, -0.85, -0.3, -1.12, 0.6, -1.05, 1, -0.84, 1.5, -0.8, 1.62, -0.32, 1.32, -0.24, 1.78, -0.12, 1.76, 0.34, 1.36, 0.36, 1.62, 0.52, 1.36, 1, 0.9, 0.92, 0.2, 1.14, -0.6, 1.05, -1.1, 0.8, -1.2, 0.3, -1.2, -0.4, -1.1, -0.85]); fill(a, sk); line(a, C.lnSkin, 0.2); a.beginPath(); a.moveTo(1.32, -0.24); a.quadraticCurveTo(1, -0.26, 0.78, -0.18); a.moveTo(1.36, 0.36); a.quadraticCurveTo(1.05, 0.34, 0.84, 0.36); line(a, C.lnSkin, 0.14); }
    a.restore(); return;
  }
  oval(a, 0.45, -0.95, 0.62, 0.42, -0.5); fill(a, C.skin); line(a, C.lnSkin, D ? 0.2 : 0.32); // 親指
  a.beginPath(); a.moveTo(-1.1, -0.95); a.bezierCurveTo(0.2, -1.35, 1.5, -0.95, 1.55, 0.05); a.bezierCurveTo(1.55, 1.05, 0.2, 1.35, -1.1, 0.95); a.closePath(); fill(a, grad(a, 0, -1.1, 0, 1.2, 0, C.skin, 0.55, C.skin, 1, C.skinD)); line(a, C.lnSkin, D ? 0.2 : 0.32); 
  if (claw) { for (const q of [-0.85, 0, 0.85]) { a.beginPath(); a.moveTo(0.9, q - 0.42); a.quadraticCurveTo(2.7, q * 1.4 - 0.4, 3.7, q * 1.7 + 0.5); a.quadraticCurveTo(2.2, q * 1.3 + 0.5, 0.9, q + 0.42); a.closePath(); fill(a, grad(a, 0.8, 0, 3.6, 0, 0, '#b9c6e2', 1, '#ffffff')); line(a, '#46506a', 0.24); } a.beginPath(); a.moveTo(0.75, -1.3); a.quadraticCurveTo(1, 0, 0.75, 1.3); line(a, '#5a4632', 0.95); a.beginPath(); a.moveTo(0.75, -1.2); a.quadraticCurveTo(1, 0, 0.75, 1.2); line(a, C.gold, 0.5); }
  a.restore();
}
// 御幣の杖。先の紙垂は重さで垂れ、狐火がともる
function drawStaff(a, H, d, x, y, ang, f, fire, D, glows) {
  const ux = cos(ang), uy = sin(ang), nx = -uy, ny = ux, P = (s, v = 0) => [x + ux * s + nx * v, y + uy * s + ny * v], tip = P(9.4);
  a.beginPath(); a.moveTo(...P(-3.6)); a.lineTo(...P(9.6)); line(a, '#5a2a14', D ? 1.25 : 1.35); a.beginPath(); a.moveTo(...P(-3.5)); a.lineTo(...P(9.4)); line(a, '#c98448', 0.8); a.beginPath(); a.moveTo(...P(-3.2, -0.2)); a.lineTo(...P(9, -0.2)); line(a, '#f3c088', 0.26);
  a.beginPath(); a.moveTo(...P(-1.6)); a.lineTo(...P(1.7)); line(a, C.redDD, 1.35); a.beginPath(); a.moveTo(...P(-1.5)); a.lineTo(...P(1.6)); line(a, C.red, 0.9); a.beginPath(); a.moveTo(...P(-3.8)); a.lineTo(...P(-3.3)); line(a, C.goldD, 1.3); a.beginPath(); a.moveTo(...P(-3.8)); a.lineTo(...P(-3.35)); line(a, C.gold, 0.8);
  // 紙垂 二本
  const N = H.pap.map(n => [n.x * d, n.y]);
  const hang = s => { const i = min(2, floor(s / 1.9)), k = s / 1.9 - i, p0 = i ? N[i - 1] : [0, 0], p1 = N[i]; return [lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k)]; }, st = D ? 1.32 : 1.6, hn = D ? 4 : 3;
  for (const q of [-1, 1]) { const b = P(8.8, 0); for (let i = 0; i < hn; i++) { const o = hang(i * st), z = i >> 1, X = b[0] + o[0] + q * (0.45 + z * 1.1 + (i % 2 ? 1.15 : 0)), Y = b[1] + o[1], e = hang((i + 1) * st), sx = e[0] - o[0] + q * (i % 2 ? -0.1 : 0.72), h = st * 1.16; a.beginPath(); a.moveTo(X - 0.68, Y); a.lineTo(X + 0.68, Y); a.lineTo(X + 0.68 + sx, Y + h); a.lineTo(X - 0.68 + sx, Y + h); a.closePath(); fill(a, i % 2 ? '#d3dbf8' : '#ffffff'); line(a, '#7d7ab0', D ? 0.18 : 0.24); } }
  a.beginPath(); a.moveTo(...P(8.5)); a.lineTo(...P(9.5)); line(a, C.goldD, 1.45); a.beginPath(); a.moveTo(...P(8.55)); a.lineTo(...P(9.45)); line(a, C.gold, 0.95);
  // 狐火
  if (fire > 0) { const w = 1 + sin(f * 0.21) * 0.08, X = tip[0] + ux * 1.4, Y = tip[1] + uy * 1.4 - 0.2, s = 0.85 + fire * 0.25, lean = -N[0][0] * 0.35; for (const [k, c] of [[1, '#3f8dff'], [0.68, '#8fdcff'], [0.38, '#ffffff']]) { a.beginPath(); a.moveTo(X, Y + 1.5 * k * s); a.bezierCurveTo(X - 2 * k * s, Y + 1.3 * k * s, X - 1.5 * k * s, Y - 0.6 * k * s, X + lean * k, Y - 3.3 * k * s * w); a.bezierCurveTo(X + 0.7 * k * s, Y - 1 * k * s, X + 2 * k * s, Y + 0.5 * k * s, X, Y + 1.5 * k * s); a.closePath(); fill(a, c); }
    glows.push([X, Y - 0.6, 5.2 + fire * 2.6, '#3c9cff', 0.26 + fire * 0.2]); }
  const v = H.tip; H.tip = [tip[0] * d, tip[1], v ? max(-6, min(6, tip[0] * d - v[0])) : 0, v ? max(-6, min(6, tip[1] - v[1])) : 0];
}
function drawFoot(a, x, y, t, tilt, D) { // 白足袋と、赤い鼻緒のぽっくり
  a.save(); a.translate(x, y); a.rotate(tilt); const k = lerp(0, 0.75, t), w = lerp(1.5, 2.05, t);
  a.beginPath(); a.moveTo(k - w, -0.8); a.lineTo(k + w * 1.02, -0.8); a.lineTo(k + w * 0.88, 0.05); a.lineTo(k - w * 0.86, 0.05); a.closePath(); fill(a, grad(a, 0, -0.8, 0, 0, 0, '#c04a3c', 0.4, '#8a2430', 1, '#5a1220')); line(a, '#4a0f1a', D ? 0.18 : 0.26); if (D) { a.beginPath(); a.moveTo(k - w * 0.95, -0.55); a.lineTo(k + w * 0.98, -0.55); line(a, C.gold, 0.16); }
  a.beginPath(); a.moveTo(k - w * 0.88, -0.75); a.bezierCurveTo(k - w * 1.05, -2.3, k - w * 0.6, -3.3, k - lerp(0, 0.6, t), -3.3); a.bezierCurveTo(k + w * lerp(0.6, 0.2, t), -3.2, k + w * 0.98, -2.4, k + w * 0.94, -0.75); a.closePath(); fill(a, grad(a, 0, -3.2, 0, -0.7, 0, C.whiteD, 0.35, '#ffffff', 0.75, '#ffffff', 1, C.whiteD)); line(a, C.lnWhite, D ? 0.22 : 0.32);
  a.beginPath(); a.moveTo(k - w * 0.78, -0.95); a.quadraticCurveTo(k + w * 0.05, -2.3, k + w * 0.46, -1.15); a.moveTo(k + w * 0.88, -0.95); a.quadraticCurveTo(k + w * 0.66, -1.8, k + w * 0.46, -1.15); line(a, C.red, D ? 0.36 : 0.5); a.restore();
}
function drawPad(a, x, y, sw, D, d, day) { // 帯にさげた日めくり
  a.beginPath(); a.moveTo(x, y); a.lineTo(x + sw * 0.4, y + 1); line(a, C.gold, 0.3); a.save(); a.translate(x + sw * 0.4, y + 0.9); a.rotate(-sw * 0.12); a.scale(0.82, 0.82); a.beginPath(); a.rect(-1.25, 0, 2.5, 3); fill(a, '#fffaf0'); line(a, '#6a4a5a', D ? 0.2 : 0.3); a.beginPath(); a.rect(-1.25, 0, 2.5, 0.8); fill(a, D ? C.red : C.obi); if (D) { a.beginPath(); a.moveTo(-1.1, 2.75); a.lineTo(1.1, 2.75); line(a, '#c9b8a8', 0.14); }
  if (D > 1) { a.save(); a.scale(d, 1); a.fillStyle = '#4a2430'; a.font = '700 1.7px serif'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText(day || '暦', 0, 1.82); a.restore(); } else { a.beginPath(); a.rect(-0.24, 1.2, 0.48, 1.3); fill(a, '#8a3040'); } a.restore();
}
function drawLamp(a, x, y, D, f, glows) { // 腰の灯籠（大灯を覚えてから）
  glows.push([x, y, 8.5, '#ff9a30', 0.42 + 0.06 * sin(f * 0.13)]); a.beginPath(); a.ellipse(x, y, 1.55, 1.75, 0, 0, TAU); fill(a, grad(a, 0, y - 1.7, 0, y + 1.7, 0, '#ff9a3a', 0.5, '#fff0b0', 1, '#ffb04a')); line(a, '#6a2a10', D ? 0.22 : 0.34); if (D) { a.beginPath(); for (const j of [-0.7, 0, 0.7]) { a.moveTo(x - 1.4, y + j); a.quadraticCurveTo(x, y + j + 0.25, x + 1.4, y + j); } line(a, 'rgba(170,70,20,0.6)', 0.14); }
  a.beginPath(); a.moveTo(x - 0.85, y - 1.75); a.lineTo(x + 0.85, y - 1.75); a.moveTo(x - 0.85, y + 1.75); a.lineTo(x + 0.85, y + 1.75); line(a, '#3a2018', 0.6);
}

// ---------- 全身 ----------
function figure(a, H, o, f, D, d, glows) {
  const t = min(1, abs(H.cx)), sy = H.sy, back = sy < -0.5, side = t > 0.45, A = o.arts || {}, pose = o.pose || '', claw = A.claw && pose !== 'eat' && pose !== 'cry', k = clamp01(o.k ?? 0), ph = H.ph, slx = H.sl.x * d;
  const m = o.mood || (pose === 'hurt' ? 'hurt' : pose === 'eat' ? 'eat' : pose === 'cry' ? 'sad' : H.ft > 0 ? H.fm : pose === 'dash' ? 'fierce' : o.happy ? 'happy' : H.act === 1 && H.actT < 84 && H.actT > 18 ? 'happy' : H.act === 4 && H.actT < 88 && H.actT > 16 ? 'yawn' : o.low ? 'worry' : ''), run = o.run && !o.air, bob = run ? abs(sin(ph)) * 1.55 : sin(f * 0.06) * 0.28, br = sin(f * 0.06) * 0.12;
  const hip = -5.2 - bob, sh = -11 - bob, hy = -16.8 - bob - br, hx = t * 0.7 + (pose === 'dash' ? 1.6 : 0), sw = run ? sin(ph) : 0;
  // 手の位置（前の手 = 杖の手、奥の手）
  const aim = o.aim === undefined ? (back ? -1.2 : side ? 0 : 1.2) : d > 0 ? o.aim : PI - o.aim; let hf, hb, sa, fire = o.fire ?? 0.5;
  hf = [3.9 + t * (1.6 + sw * 2.2), sh + 5.2 - abs(sw) * 0.8]; hb = [-3.7 + t * (0.7 - sw * 2.6), sh + 5.3 - abs(sw) * 0.8];
  if (o.air) { const u = max(-1, min(1, (o.vy ?? 0) / 4)); hf = [5.2 + t, sh + 2.6 - u * 2.6]; hb = [-5.4 + t * 0.4, sh + 3 - u * 3]; }
  sa = run ? lerp(-0.75, -0.34, t) + sw * 0.08 : lerp(-0.92, -0.68, t);
  if (pose === 'slash') { const e = 1 - (1 - k) ** 3, dir = o.flip ? -1 : 1, n = aim + dir * lerp(-1.9, 1.35, e); hf = [cos(n) * 5.4 + t, sh + 2.4 + sin(n) * 4.4]; sa = n; hb = [-cos(aim) * 4 + t * 0.6, sh + 3.4]; fire = 1.2; }
  else if (pose === 'spin') { const n = aim + k * TAU * 1.05; hf = [cos(n) * 6, sh + 2.6 + sin(n) * 3.2]; sa = n; hb = [-cos(n) * 5, sh + 2.6 - sin(n) * 2.6]; fire = 1.4; }
  else if (pose === 'cast') { hf = [cos(aim) * 6.4, sh + 2 + sin(aim) * 5]; sa = aim; hb = [cos(aim) * 2.4 - 2, sh + 3.6]; fire = 1.5; }
  else if (pose === 'dash') { hf = [-4.4, sh + 3.4]; sa = PI - 0.15; hb = [-5.6, sh + 2.2]; }
  else if (pose === 'hurt') { hf = [6.9, sh + 1.2]; hb = [-6.6, sh + 0.8]; sa = -0.45; }
  else if (pose === 'up') { const z = sin(f * 0.32) * 0.35; hf = [8 + z, sh - 3.6]; hb = [-8 + z, sh - 3.4]; sa = -PI / 2 + 0.3; fire = 1.2; }
  else if (pose === 'eat') { const z = sin(f * 0.4) * 0.22; hf = [2.1 + t * 2.6, sh - 0.3 + z]; hb = [-2.1 + t * 2.6, sh - 0.3 + z]; sa = null; }
  else if (pose === 'cry') { const z = sin(f * 0.22) * 0.3; hf = [4 + t * 1.2, sh - 3.1 + z]; hb = [-4 + t * 2, sh - 3.1 - z]; sa = null; }
  else if (pose === 'float') { const z = sin(f * 0.13) * 0.7; hf = [5.6, sh + 2.8 + z]; hb = [-5.4, sh + 2.8 - z]; }
  else if (pose === 'carry') { if (back) { hf = [d > 0 ? -2.6 : 7, sh + (d > 0 ? 4.6 : 5)]; hb = [d > 0 ? -7 : 2.6, sh + (d > 0 ? 5 : 4.6)]; } else { hf = [t * 6.4 + (side ? 0 : 4.2), sh + 4 + sy * 0.8]; hb = [t * 5.6 - (side ? 0 : 4.2), sh + 4.3 + sy * 0.8]; } sa = null; }
  else if (pose === 'chop') { const c = abs(sin(f * 0.42)); hf = [t * 5 + (side ? 0 : 1.8), sh + 4.4 - c * 3.6 + sy]; hb = [t * 4.6 - (side ? 0 : 2.2), sh + 4.6 + sy]; sa = null; }
  else if (pose === 'dig') { const w = sin(f * 0.62), r1 = 4.4 + w * 2.4, r2 = 4.4 - w * 2.4; hf = [cos(aim) * r1 - sin(aim) * 1.9, sh + 3.2 + sin(aim) * r1 + cos(aim) * 1.9]; hb = [cos(aim) * r2 + sin(aim) * 1.9, sh + 3.2 + sin(aim) * r2 - cos(aim) * 1.9]; sa = null; }
  else if (pose === 'climb') { const c = floor(f / 9) % 2; hf = [4.8, sh - 1.4 + c * 2]; hb = [4.6, sh + 1.6 - c * 2]; sa = null; }
  if (H.tk > 0.01 && !pose && !side && !back) { const z = sin(f * 0.09) * 0.3; hb = [lerp(hb[0], -0.6 + t * 1.6, H.tk), lerp(hb[1], sh + 2.9 + z, H.tk)]; } // 話すあいだは片手を胸に
  if (o.staff === false) sa = null; if (pose === 'up' && o.hop !== false) a.translate(0, -abs(sin(H.pt * 0.13)) * 2.6);
  const head = fn => { a.save(); a.translate(hx, hy); a.rotate((o.tilt || 0) * d + (run ? sin(ph * 2) * 0.02 : 0) + H.lean * d * -0.55); fn(); a.restore(); };
  const tail = () => drawTail(a, H, d, -t * 1.6, hip + 0.5, D);
  const armBack = () => { const s = -2.6 + t * 0.4; drawSleeve(a, s, sh + 1.7, hb[0], hb[1], H, d, D, 0.94); drawHand(a, hb[0], hb[1], claw, pose === 'dig' ? aim : atan2(hb[1] - sh, hb[0] - s), D); };
  const armFront = () => { const s = 2.5 - t * 0.3; if (sa !== null) drawStaff(a, H, d, hf[0], hf[1], sa, f, fire, D, glows); drawSleeve(a, s, sh + 1.7, hf[0], hf[1], H, d, D); drawHand(a, hf[0], hf[1], claw, pose === 'dig' ? aim : sa ?? atan2(hf[1] - sh, hf[0] - s), D, sa !== null); };
  // ---- 奥 ----
  if (!back) { tail(); head(() => { drawBackHair(a, H, d, t, D); if (t > 0.3) drawBow(a, H, d, lerp(-3, -7.4, t), 0.4, 0.62, D); }); }
  if (side || back) armBack(); if (back) armFront();
  // 足
  const foot = q => { let x = q * 2 * (side ? 0.72 : 1), y = 0, r = 0; const p = ph + (q > 0 ? PI : 0); if (run) { if (side) { x += cos(p) * 4.3; y = -max(0, sin(p)) * 3.3; r = sin(p) > 0 ? 0.65 * -cos(p) : 0; } else { x += q * -0.25 * max(0, sin(p)); y = -max(0, sin(p)) * 2.9; } } if (o.air) { x += side ? (q > 0 ? 1.8 : -2) : q * 0.3; y = side ? (q > 0 ? -2.3 : -0.4) : q > 0 ? -0.9 : 0; r = side ? (q > 0 ? -0.1 : 0.4) : q * -0.14; } if (pose === 'dash') { x = -(2.6 + (q > 0 ? 2.8 : 0)); y = q > 0 ? -0.8 : -2.2; r = 0.5; } if (pose === 'sit') { x = 3 + q; y = -0.4; } if ((pose === 'slash' || pose === 'cast') && !o.air && !run) { x += q * lerp(0.5, 1.3, t); r = q < 0 ? 0.12 : 0; } if (pose === 'float') { x = q * 1.7 - t * 0.6; y = q > 0 ? -1 : -0.2; r = 0.35 + sin(f * 0.13 + q) * 0.15; }
    a.beginPath(); a.moveTo(q * 1.6, hip + 2); a.lineTo(x, y - 2.4); line(a, C.lnSkin, 2.3); a.beginPath(); a.moveTo(q * 1.6, hip + 2); a.lineTo(x, y - 2.4); line(a, C.skinD, 1.8); drawFoot(a, x, y, back && !side ? 0 : t, r, D); };
  foot(-1); foot(1);
  // 袴
  const fl = -slx * 0.35 + (run && side ? -t * 0.9 : 0), hem = -3.3 - bob * 0.4 - min(0, H.sl.y) * 0.5, ww = lerp(6.2, 5.6, t), N = 6;
  const skirt = dy => { a.beginPath(); a.moveTo(-3, hip - 2.2); a.bezierCurveTo(-3.7, hip - 0.4, -ww + fl * 0.5 + 0.6, hip + 1.1, -ww + fl, hem + dy); for (let i = 0; i < N; i++) { const x0 = lerp(-ww, ww, i / N) + fl, x1 = lerp(-ww, ww, (i + 1) / N) + fl, z = sin(ph * 2 + i) * (run ? 0.35 : 0), y1 = hem + dy + (i === N - 1 ? 0 : 0.25); a.quadraticCurveTo((x0 + x1) / 2, hem + dy + 1.25 + z, x1, y1); if (i < N - 1) a.lineTo(x1 + 0.12, y1 - 0.45); } a.bezierCurveTo(ww + fl * 0.5 - 0.6, hip + 1.1, 3.7, hip - 0.4, 3, hip - 2.2); a.closePath(); };
  skirt(0.62); fill(a, C.white); line(a, C.lnWhite, D ? 0.22 : 0.32); skirt(0); fill(a, grad(a, 0, hip - 2, 0, hem + 1, 0, C.redL, 0.3, C.red, 1, C.redD)); a.save(); skirt(0); a.clip();
  a.beginPath(); for (let i = 0; i < N; i++) { const u = i / N, x0 = lerp(-2.7, 2.7, u), x1 = lerp(-ww, ww, u) + fl; a.moveTo(x0, hip - 2.4); a.quadraticCurveTo(lerp(x0, x1, 0.4), hip + 0.2, x1 - 0.1, hem + 2); a.lineTo(x1 + ww / N * 0.85, hem + 2); a.quadraticCurveTo(lerp(x0, x1, 0.4) + 0.5, hip + 0.2, x0 + 0.25, hip - 2.4); a.closePath(); } fill(a, 'rgba(120,10,40,0.42)');
  a.beginPath(); a.moveTo(-ww + fl - 1, hem - 0.55); for (let i = 0; i < N; i++) { const x0 = lerp(-ww, ww, i / N) + fl, x1 = lerp(-ww, ww, (i + 1) / N) + fl; a.quadraticCurveTo((x0 + x1) / 2, hem + 0.45, x1, hem - 0.5); } line(a, C.gold, D ? 0.3 : 0.42);
  if (D > 1) { for (let i = 0; i < N; i++) { const x = lerp(-ww, ww, (i + 0.62) / N) + fl * 0.8, y = hem - 1.75 + abs(i - 2.5) * -0.12; a.beginPath(); a.arc(x, y, 0.46, 0.5, TAU - 0.75); a.quadraticCurveTo(x - 0.22, y + 0.05, x + 0.4, y + 0.22); a.closePath(); fill(a, 'rgba(255,214,110,0.9)'); } }
  a.restore(); skirt(0); line(a, C.lnRed, D ? 0.26 : 0.4);
  // 白衣
  const tw = lerp(3.3, 3, t), c0 = t * 0.9, T = [-tw + 0.2, hip - 1.6, -tw - 0.5, sh + 2.6, -tw - 0.2, sh + 0.8, -tw + 0.5, sh - 0.1, -tw + 0.5, sh - 0.1, -1.2, sh - 1, 1.2, sh - 1, tw - 0.5, sh - 0.1, tw - 0.5, sh - 0.1, tw + 0.2, sh + 0.8, tw + 0.5, sh + 2.6, tw + 0.3, hip - 2.4, tw - 0.2, hip - 1.6];
  const top = [-tw + 0.2, hip - 1.6, -tw - 0.5, sh + 2.6, -tw - 0.3, sh + 0.5, -tw + 0.7, sh - 0.3, -1.2, sh - 1, 1.2, sh - 1, tw - 0.7, sh - 0.3, tw + 0.3, sh + 0.5, tw + 0.5, sh + 2.6, tw - 0.2, hip - 1.6]; bz(a, top); fill(a, grad(a, -tw, sh, tw, hip, 0, '#ffffff', 0.6, C.white, 1, C.whiteD)); a.save(); bz(a, top); a.clip(); oval(a, hx, sh - 0.6, 5, 2.4); fill(a, 'rgba(150,120,176,0.5)');
  if (!back) { const z = d; // 襟は、着る人の左を上に（右前）
    a.save(); a.translate(c0, 0); a.scale(z, 1); const c = (x0, x1, y1) => { a.beginPath(); a.moveTo(x0, sh - 1); a.lineTo(x1, y1); line(a, C.lnRed, D ? 1.35 : 1.3); a.beginPath(); a.moveTo(x0, sh - 1); a.lineTo(x1, y1); line(a, C.red, D ? 1.05 : 0.95); a.beginPath(); a.moveTo(x0 - sign(x0) * 0.5, sh - 1); a.lineTo(x1 - sign(x0) * 0.5, y1 - 0.4); line(a, '#ffffff', 0.4); }; c(-2, 1.1, hip - 1.6); c(2, -1.5, hip - 1.2); a.restore(); }
  a.restore(); bz(a, top); line(a, C.lnWhite, D ? 0.26 : 0.38);
  // 帯
  a.beginPath(); a.moveTo(-tw, hip - 3); a.quadraticCurveTo(0, hip - 2.5, tw, hip - 3); a.lineTo(tw + 0.15, hip - 0.9); a.quadraticCurveTo(0, hip - 0.3, -tw - 0.15, hip - 0.9); a.closePath(); fill(a, grad(a, 0, hip - 3, 0, hip - 0.5, 0, C.obiL, 0.5, C.obi, 1, C.obiD)); line(a, '#1c1838', D ? 0.24 : 0.36); a.beginPath(); a.moveTo(-tw, hip - 1.9); a.quadraticCurveTo(0, hip - 1.35, tw, hip - 1.9); line(a, C.gold, D ? 0.36 : 0.5);
  if (D > 1) { a.beginPath(); for (let i = 0; i < 7; i++) { const x = lerp(-tw + 0.4, tw - 0.4, i / 6), y = hip - 2.5 + (1 - (x / tw) ** 2) * 0.35; a.moveTo(x, y - 0.24); a.lineTo(x + 0.24, y); a.lineTo(x, y + 0.24); a.lineTo(x - 0.24, y); a.closePath(); } fill(a, 'rgba(178,176,240,0.75)'); }
  if (back) drawObiBow(a, -t * 2, hip - 1.9, D);
  else { drawPad(a, c0 - 1.75, hip - 1.1, slx * 0.6, D, d, o.day); bell(a, c0 + 0.3, hip - 1.6, 0.6, D); }
  if (A.lamp) drawLamp(a, -4.1 + slx * 0.5, hip + 1.9, D, f, glows);
  if (!side && !back) armBack();
  const low = pose === 'eat' || (hf[1] > sh + 2.2 && pose !== 'slash' && pose !== 'spin'); if (!back && low) armFront();
  head(() => drawHead(a, H, o, back ? t : t * (1 - H.hd * 0.72), f, D, d, m, back)); if (pose === 'eat') { drawMusubi(a, (hf[0] + hb[0]) / 2, hf[1] - 1, H.pt, D); drawHand(a, hb[0], hb[1], 0, -0.9, D); a.save(); a.translate(hf[0], 0); a.scale(-1, 1); drawHand(a, 0, hf[1], 0, -0.9, D); a.restore(); }
  // ---- 手前 ----
  if (back) tail(); else if (!low) armFront();
}

function drawMusubi(a, x, y, pt, D) { // 食べているおむすび（ひと口ずつ減る）
  const n = min(2, floor(pt / 13)); a.save(); a.translate(x, y); a.beginPath(); a.moveTo(-0.5, -2.1); a.quadraticCurveTo(0, -2.6, 0.5, -2.1); a.quadraticCurveTo(1.7, -0.4, 2.3, 1.1); a.quadraticCurveTo(2.4, 1.9, 1.6, 2); a.lineTo(-1.6, 2); a.quadraticCurveTo(-2.4, 1.9, -2.3, 1.1); a.quadraticCurveTo(-1.7, -0.4, -0.5, -2.1); a.closePath(); fill(a, grad(a, 0, -2.4, 0, 2, 0, '#ffffff', 0.6, '#fffaf0', 1, '#dcd6e8')); line(a, '#7a6a8a', D ? 0.22 : 0.34); a.beginPath(); a.rect(-0.85, 0.3, 1.7, 1.75); fill(a, '#223028');
  for (let i = 0; i < n; i++) { oval(a, 0.9 - i * 1.5, -1.9 + i * 0.1, 1.05); fill(a, C.skin); } a.restore();
}
function drawObiBow(a, x, y, D) { // 帯のうしろの結び
  const ln = D ? 0.24 : 0.36, c = (y0, y1) => grad(a, 0, y0, 0, y1, 0, C.obiL, 0.45, C.obi, 1, C.obiD);
  for (const q of [-1, 1]) { a.beginPath(); a.moveTo(x, y); a.lineTo(x + q * 2.6, y + 3.6); a.lineTo(x + q * 1.4, y + 3.3); a.lineTo(x + q * 0.6, y + 4.1); a.closePath(); fill(a, c(y, y + 4)); line(a, '#1c1838', ln); }
  for (const q of [-1, 1]) { bz(a, [x, y, x + q * 0.8, y - 2.4, x + q * 3.2, y - 2.9, x + q * 3.7, y - 1.4, x + q * 4, y + 0.2, x + q * 3.2, y + 1.6, x + q * 2.3, y + 1.4, x + q * 1.4, y + 1.2, x + q * 0.6, y + 0.6, x, y]); fill(a, c(y - 2.6, y + 1.5)); line(a, '#1c1838', ln); a.beginPath(); leaf(a, x + q * 0.6, y - 0.2, x + q * 1.7, y - 0.8, x + q * 2.8, y - 0.8, 0.3); fill(a, 'rgba(20,16,50,0.5)'); }
  oval(a, x, y, 0.8, 0.95); fill(a, C.gold); line(a, '#7a3f0a', D ? 0.2 : 0.3);
}

// 紙の大きさ（単位）: 足もとから左右 BX、上 BU、下 BD
const BX = 30, BU = 42, BD = 13, tmp = [null, null]; // 作業用の紙（遊ぶとき用と、大きな絵用）
const sheet = () => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d') }; };
function paint(H, o, f, p, d) {
  const W = Math.ceil(BX * 2 * p), Hh = Math.ceil((BU + BD) * p), cv = H.cv || (H.cv = sheet()), a = cv.g; if (cv.c.width !== W || cv.c.height !== Hh) { cv.c.width = W; cv.c.height = Hh; } else { a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1; a.clearRect(0, 0, W, Hh); }
  const D = p < 3.9 ? 0 : p < 9 ? 1 : 2, ox = round(BX * p), oy = round(BU * p), gl = []; H.ox = ox; H.oy = oy;
  a.save(); a.setTransform(p, 0, 0, p, ox, oy); a.rotate(H.lean + (o.rot || 0)); a.scale(d / sqrt(H.sq), H.sq); figure(a, H, o, f, D, d, gl); const M = a.getTransform(); H.gl = gl.map(q => [(M.a * q[0] + M.c * q[1] + M.e - ox) / p, (M.b * q[0] + M.d * q[1] + M.f - oy) / p, q[2], q[3], q[4]]); a.restore();
  // 光: 左上は暖かく、右下は青むらさきへ
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-atop'; const lg = a.createLinearGradient(ox - 12 * p, oy - 26 * p, ox + 10 * p, oy); lg.addColorStop(0, 'rgba(255,246,214,0.2)'); lg.addColorStop(0.45, 'rgba(255,240,214,0)'); lg.addColorStop(1, 'rgba(70,30,110,0.2)'); a.fillStyle = lg; a.fillRect(0, 0, W, Hh);
  const T = tmp[D > 1 ? 1 : 0] || (tmp[D > 1 ? 1 : 0] = sheet()), b = T.g; if (T.c.width < W || T.c.height < Hh) { T.c.width = max(T.c.width, W); T.c.height = max(T.c.height, Hh); }
  for (const q of H.gl) { const x = ox + q[0] * p, y = oy + q[1] * p, R = q[2] * p * 1.25, rg = a.createRadialGradient(x, y, 0, x, y, R); rg.addColorStop(0, css(q[3], 0.42)); rg.addColorStop(0.5, css(q[3], 0.15)); rg.addColorStop(1, css(q[3], 0)); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'copy'; b.drawImage(cv.c, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = rg; b.fillRect(0, 0, W, Hh); a.globalCompositeOperation = 'screen'; a.drawImage(T.c, 0, 0, W, Hh, 0, 0, W, Hh); }
  // ふちの照り返しと、外がわの一本のふちどり
  const tint = c => { b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'copy'; b.drawImage(cv.c, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = c; b.fillRect(0, 0, W, Hh); };
  const r1 = max(1, p * 0.36); tint('#b98046'); b.globalCompositeOperation = 'destination-out'; b.drawImage(cv.c, 0, 0, W, Hh, -r1 * 0.9, r1 * 0.8, W, Hh); a.globalCompositeOperation = 'screen'; a.globalAlpha = 0.8; a.drawImage(T.c, 0, 0, W, Hh, 0, 0, W, Hh); a.globalAlpha = 1;
  const r = D ? max(1.2, p * 0.2) : 1.15; tint(C.ln); a.globalCompositeOperation = 'destination-over'; const n = D > 1 ? 16 : 8; for (let i = 0; i < n; i++) a.drawImage(T.c, 0, 0, W, Hh, cos(i / n * TAU) * r, sin(i / n * TAU) * r, W, Hh); a.globalCompositeOperation = 'source-over';
}

// 残像: いまの姿を一色に染めて重ねる（a = 濃さ）
export function ghostHero(g, H, x, y, a = 0.5, c = '#6cc0ff') {
  if (!H.cv || a <= 0.01) return; if (!H.gh) H.gh = sheet(); const q = H.gh, W = H.cv.c.width, Hh = H.cv.c.height; if (H.ghf !== H.df && (H.pk === 'dash' || H.ghf < 0)) { if (q.c.width !== W || q.c.height !== Hh) { q.c.width = W; q.c.height = Hh; } q.g.globalCompositeOperation = 'copy'; q.g.drawImage(H.cv.c, 0, 0); q.g.globalCompositeOperation = 'source-atop'; q.g.fillStyle = css(c, 0.78); q.g.fillRect(0, 0, W, Hh); H.ghf = H.df; }
  const M = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha *= a; g.drawImage(q.c, round(M.a * x + M.c * y + M.e) - H.ox, round(M.b * x + M.d * y + M.f) - H.oy); g.restore();
}

// 無敵のふち: 体は透かさず、外側だけを狐火の色で明滅させる（虫や妖の群れの中でも、こよみの居場所が見える）
function fuchi(g, H, X, Y, p, f) {
  if (!H.fu) H.fu = sheet(); const q = H.fu, W = H.cv.c.width, Hh = H.cv.c.height; if (H.fuf !== H.df || H.fuk !== H.key) { if (q.c.width !== W || q.c.height !== Hh) { q.c.width = W; q.c.height = Hh; } q.g.globalCompositeOperation = 'copy'; q.g.drawImage(H.cv.c, 0, 0); q.g.globalCompositeOperation = 'source-in'; q.g.fillStyle = '#c4f0ff'; q.g.fillRect(0, 0, W, Hh); H.fuf = H.df; H.fuk = H.key; }
  const a = g.globalAlpha, r = p * 1.05; g.globalAlpha = a * (0.62 + 0.38 * sin(f * 0.42)); for (let i = 0; i < 8; i++) g.drawImage(q.c, X + cos(i / 8 * TAU) * r, Y + sin(i / 8 * TAU) * r); g.globalAlpha = a;
}

// o: { x, y, f, cx, sy, run, air, vy, pose, k, aim, flip, land, mood, happy, open, arts, staff, scale, alpha, muteki, rot, lean, tilt, pace, fire, snapTurn, day, low, talk, every }
// pose: '' | 'slash' | 'spin' | 'dash' | 'hurt' | 'cast' | 'dig' | 'climb' | 'carry' | 'chop' | 'eat' | 'cry' | 'up' | 'float' | 'sit'
// mood: '' | 'happy' | 'joy' | 'fierce' | 'hurt' | 'sad' | 'worry' | 'sleep' | 'wow' | 'eat' | 'wink' | 'yawn' | 'down'（負けた）
export function drawHero(g, H, o) {
  const f = o.f || 0, S = o.scale || 1;
  if (H.f === null || abs(f - H.f) > 30 || f < H.f) { H.cx = o.cx ?? 1; H.sy = o.sy ?? 0.4; H.x = o.x; H.y = o.y; if (H.f === null) for (let i = 0; i < 60; i++) tick(H, o, 0, 0, f); H.f = f; H.df = -99; }
  const n = min(4, floor(f - H.f)); if (n > 0) { const dx = (o.x - H.x) / n / S, dy = (o.y - H.y) / n / S; for (let i = 0; i < n; i++) tick(H, o, dx, dy, f); H.f = f; H.x = o.x; H.y = o.y; }
  const M = g.getTransform(), p = max(0.5, hypot(M.a, M.b) * S), d = H.cx >= 0 ? 1 : -1, key = [o.pose, o.mood, o.happy, d, p.toFixed(3), o.staff, o.rot].join(), quick = o.pose === 'slash' || o.pose === 'spin';
  if (!H.cv || key !== H.key || (f !== H.df && (quick || f - H.df >= (o.every || 2) || f < H.df))) { paint(H, o, f, p, d); H.key = key; H.df = f; }
  const X = M.a * o.x + M.c * o.y + M.e, Y = M.b * o.x + M.d * o.y + M.f, al = o.alpha ?? 1; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha *= al; if (o.muteki) fuchi(g, H, round(X) - H.ox, round(Y) - H.oy, p, f); g.drawImage(H.cv.c, round(X) - H.ox, round(Y) - H.oy); g.restore();
  if (H.gl.length && al > 0.3) { g.save(); g.globalCompositeOperation = 'lighter'; for (const q of H.gl) glow(g, o.x + q[0] * S, o.y + q[1] * S, q[2] * S, q[3], q[4]); g.restore(); }
}
