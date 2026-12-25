// intro.js — はじめの一回だけの導入。里に地下迷宮の入口が生えてきて、こよみが潜ると決めるまで(480×270 の絵を画面いっぱいに描く)
import { h2, glow, oval, poly, clamp01, smooth } from './art.js';
import { newHero, drawHero } from './hero.js';
import { drawSky } from './sky.js';
import { BUILD, tree, bush, flowers } from './satoart.js';

const VW = 480, VH = 270, GY = 196, EX = 306, TAU = Math.PI * 2, S = Math.sin;
const FONT = 'DotGothic16, monospace', SEEN = 'torchlight-koyomi.intro';
// at 始まる秒 / mood こよみの顔 / text 下の札の文
const BEATS = [
  { at: 0, text: 'ここは月隠れの里。こよみの住む、静かな里。' },
  { at: 4.2, text: '' },
  { at: 8.2, text: '「わわっ、なに!?　里のまんなかに、地下への入口が生えてきた！」' },
  { at: 12.2, text: '「……下のほうから、妖気がする。」' },
  { at: 16.2, text: '「ほうっておけないね。ちょっと潜ってくる！」' },
  { at: 20 },
];
const END = 23.6;
export const introSeen = () => { try { return !!localStorage.getItem(SEEN); } catch { return false; } };

export class Intro {
  constructor() {
    this.t = 0; this.f = 0; this.card = 0; this.waiting = true; this.done = false; this.H = newHero(); this.fired = new Set(); this.back = null;
  }
  skip() { this.done = true; try { localStorage.setItem(SEEN, '1'); } catch { /* 覚えられなくても遊べる */ } }
  // 押すたびに次の場面へ。はじめの札では、始める
  next() {
    if (this.waiting) { this.waiting = false; return; }
    const b = BEATS.find(q => q.at > this.t + 0.1);
    if (b) { this.t = b.at; for (const [k, at] of CUES) if (at < b.at) this.fired.add(k + at); } else this.skip();
  }
  music() { return this.waiting || this.t < 4 ? 'sato' : 'kizashi'; }
  update(dt, cue) {
    this.f += dt * 60;
    if (this.waiting) { this.card += dt; if (this.card > 9) this.waiting = false; return; }
    this.t += dt;
    for (const [k, at, v, p] of CUES) if (this.t >= at && !this.fired.has(k + at)) { this.fired.add(k + at); cue(k, v, p); }
    if (this.t >= END) this.skip();
  }
  draw(g, w, h, dpr) {
    const k = Math.max(w / VW, h / VH), fit = w / h < 1.3 ? w / 340 : k; // 縦長の画面は、入口のまわりを大きく
    const scale = Math.min(k, fit), t = this.waiting ? 0 : this.t, shake = t > 4.2 && t < 8 ? (1 - Math.abs(t - 5.8) / 2.2) * 4 : 0;
    const vw = w / scale, ox = vw >= VW ? (vw - VW) / 2 : -clamp01((235 - vw / 2) / (VW - vw)) * (VW - vw), oy = (h / scale - VH) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = '#0a0612'; g.fillRect(0, 0, w, h);
    g.save(); g.scale(scale, scale); g.translate(ox + (shake > 0 ? S(this.f * 1.9) * shake : 0), oy + (shake > 0 ? S(this.f * 2.7) * shake * 0.6 : 0));
    this.scene(g, t);
    g.restore();
    // 下の札の文と、右上の案内
    const u = Math.min(w / 1280, h / 720), us = Math.max(u, Math.min(1, w / 760));
    if (!this.waiting) {
      let b = null; for (const q of BEATS) if (q.at <= t) b = q;
      if (b?.text) this.panel(g, w, h, us, b.text, clamp01((t - b.at) * 4));
      this.label(g, '押すと次へ　Esc でとばす', w - 20 * us, 28 * us, 18 * us, '#e8e0f0', 'right', 0.75);
      const fade = clamp01((t - 22) / 1.4); if (fade > 0) { g.globalAlpha = fade; g.fillStyle = '#05050a'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    } else {
      this.label(g, 'こよみの地下迷宮探検', w / 2, h * 0.2, Math.min(56 * us, w / 11.5), '#ffd28a', 'center', 1);
      this.label(g, 'クリックかキーで始める', w / 2, h * 0.86, 26 * us, '#ffffff', 'center', 0.65 + 0.35 * S(this.f * 0.08));
    }
  }
  label(g, s, x, y, size, color, align, a) {
    g.save(); g.globalAlpha = a; g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size / 5; g.strokeStyle = '#140a18'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); g.restore();
  }
  panel(g, w, h, us, text, a) {
    const size = 26 * us; g.font = `${size}px ${FONT}`;
    const max = Math.min(w - 40 * us, 940 * us), lines = []; let s = '';
    for (const c of text) { if (s && g.measureText(s + c).width > max - 44 * us && !'、。！？」…'.includes(c)) { lines.push(s); s = ''; } s += c; }
    lines.push(s);
    const ht = lines.length * size * 1.45 + 30 * us, x = (w - max) / 2, y = h - ht - 24 * us;
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(16,10,26,0.88)'; g.fillRect(x, y, max, ht); g.strokeStyle = '#8a6a48'; g.lineWidth = 3 * us; g.strokeRect(x + 6 * us, y + 6 * us, max - 12 * us, ht - 12 * us); g.restore();
    lines.forEach((q, i) => this.label(g, q, w / 2, y + 15 * us + size * 1.45 * (i + 0.5), size, '#fff0d8', 'center', a));
  }
  village() { // 動かない所は一度だけ描く
    const c = document.createElement('canvas'), SS = 3; c.width = 720 * SS; c.height = 460 * SS;
    const g = c.getContext('2d'); g.scale(SS, SS); g.translate(120, 90);
    // 遠くの山
    for (const [y, col, k] of [[150, '#8a86b4', 0], [168, '#6a7a98', 2.1]]) { g.beginPath(); g.moveTo(-120, GY); for (let x = -120; x <= 600; x += 12) g.lineTo(x, y + S(x * 0.017 + k) * 16 + S(x * 0.047 + k) * 5); g.lineTo(600, GY); g.closePath(); g.fillStyle = col; g.fill(); }
    for (let i = 0; i < 30; i++) tree(g, -110 + i * 24 + h2(i, 1, 5) * 12, GY - 6, 0.55 + h2(i, 2, 5) * 0.4, '#5c8a50', i, i % 3 === 0 ? 1 : 0);
    for (const [name, x, s] of [['shokudo', 74, 0.82], ['niwa', 436, 0.8]]) { g.save(); g.translate(x, GY); g.scale(s, s); BUILD[name](g); g.restore(); }
    // 地面と石畳
    const q = g.createLinearGradient(0, GY, 0, VH + 30); q.addColorStop(0, '#86b456'); q.addColorStop(1, '#3e6a38'); g.fillStyle = q; g.fillRect(-120, GY, 720, 180);
    g.fillStyle = '#bca98a'; g.fillRect(-120, 214, 720, 24);
    for (let r = 0; r < 3; r++) for (let x = -120 + (r % 2) * 13; x < 600; x += 26) { g.fillStyle = h2(x, r, 2) > 0.5 ? '#c9b796' : '#ac997c'; g.fillRect(x + 1, 215 + r * 8, 24, 6.4); }
    for (let i = 0; i < 90; i++) bush(g, -120 + i * 8, GY + 3 + h2(i, 3, 4) * 3, 4 + h2(i, 4, 4) * 4, h2(i, 5, 4) > 0.5 ? '#5a9648' : '#70a850', i);
    for (let i = 0; i < 14; i++) flowers(g, -110 + i * 52, 250 + h2(i, 6, 4) * 16, 6, 28, ['#ffffff', '#ffd85a', '#ff9ab0'], i);
    return c;
  }
  scene(g, t) {
    const f = this.f, gloom = smooth(0, 1, clamp01((t - 4.5) / 6));
    g.save(); g.translate(-120, -100); drawSky(g, 720, GY + 100, 120, 3, f, { mx: 470, my: 62 }); g.restore();
    this.back ||= this.village(); g.drawImage(this.back, -120, -90, 720, 460);
    if (gloom > 0) { g.fillStyle = `rgba(26,8,52,${0.55 * gloom})`; g.fillRect(-120, -100, 720, 480); }
    const rise = smooth(0, 1, clamp01((t - 4.8) / 2.8));
    if (t > 4.2) this.cracks(g, clamp01((t - 4.2) / 1.2));
    if (rise > 0) this.gate(g, rise, t);
    if (t > 4.4 && t < 9) this.dust(g, t);
    this.koyomi(g, t);
    if (t > 11.4) for (let i = 0; i < 46; i++) { // 立ちのぼる妖気
      const u = (f * (0.004 + h2(i, 1, 8) * 0.004) + h2(i, 2, 8)) % 1, x = EX + (h2(i, 3, 8) - 0.5) * 66 + S(u * 7 + i) * 9;
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, 214 - u * 130, 3 + h2(i, 4, 8) * 7 * (1 - u), i % 4 ? '#a058ff' : '#58e0ff', S(u * Math.PI) * 0.65 * clamp01((t - 11.4) / 1.5)); g.restore();
    }
  }
  cracks(g, k) {
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#2a1830';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.3; let x = EX, y = 222; g.beginPath(); g.moveTo(x, y);
      for (let j = 1; j <= 5 * k; j++) { x += Math.cos(a) * 16 + (h2(i, j, 3) - 0.5) * 12; y += S(a) * 4 + (h2(i, j, 4) - 0.5) * 4; g.lineTo(x, y); }
      g.lineWidth = 1.8; g.stroke();
    }
    g.restore();
  }
  // 地面から生える石の入口。下りの段の奥で紫の火がゆれる
  gate(g, rise, t) {
    const f = this.f, down = (1 - rise) * 112;
    g.save(); g.beginPath(); g.rect(-120, -60, 720, 282); g.clip(); g.translate(EX, 222 + down);
    const stone = (x, y, w, h, i) => { g.fillStyle = ['#7a7488', '#6a6478', '#857f92', '#5e586c'][i % 4]; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y, w, 1.4); g.strokeStyle = '#2a2234'; g.lineWidth = 0.9; g.strokeRect(x, y, w, h); };
    // 外がわの岩と屋根石
    poly(g, [-58, 0, -52, -54, -34, -78, 0, -90, 34, -78, 52, -54, 58, 0]); g.fillStyle = '#4a4458'; g.fill(); g.strokeStyle = '#201a2c'; g.lineWidth = 1.6; g.stroke();
    for (let r = 0; r < 6; r++) for (const s of [-1, 1]) stone(s < 0 ? -46 : 28, -12 - r * 11, 18, 11, r + (s > 0));
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI, x = Math.cos(a) * 37, y = -66 + S(a) * 17; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); stone(-8.5, -7, 17, 14, i); g.restore(); }
    // 穴と段
    g.beginPath(); g.moveTo(-28, 0); g.lineTo(-28, -52); g.quadraticCurveTo(0, -78, 28, -52); g.lineTo(28, 0); g.closePath();
    const q = g.createLinearGradient(0, -70, 0, 0); q.addColorStop(0, '#05030a'); q.addColorStop(0.55, '#1a0a30'); q.addColorStop(1, '#3a2450'); g.fillStyle = q; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 6; i++) { const w = 27 - i * 3, y = -i * 6.4; g.fillStyle = `rgba(150,130,170,${0.75 - i * 0.12})`; g.fillRect(-w, y - 2.4, w * 2, 2.4); g.fillStyle = `rgba(40,28,56,${0.9})`; g.fillRect(-w, y - 6.4, w * 2, 4); }
    g.globalCompositeOperation = 'lighter'; glow(g, 0, -34, 30 + S(f * 0.07) * 4, '#8a40ff', 0.55);
    for (const s of [-1, 1]) if (t > 11) glow(g, s * 6, -40, 3.4, '#ff5a70', clamp01(t - 11) * (f % 190 < 9 ? 0.1 : 0.85));
    g.restore();
    // かなめ石の紋と、両脇の火
    oval(g, 0, -80, 8, 8); g.fillStyle = '#2a2238'; g.fill(); g.strokeStyle = '#c89830'; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(-6, -80); g.quadraticCurveTo(0, -86, 6, -80); g.quadraticCurveTo(0, -74, -6, -80); g.fillStyle = '#c89830'; g.fill(); oval(g, 0, -80, 1.3, 2.6); g.fillStyle = '#2a1238'; g.fill();
    for (const s of [-1, 1]) {
      const x = s * 52; g.fillStyle = '#3a3448'; g.fillRect(x - 3, -30, 6, 30); g.fillRect(x - 7, -34, 14, 5);
      if (rise > 0.99 && t > 7.8) { const fl = 1 + S(f * 0.3 + s) * 0.14; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, -40, 22 * fl, '#9050ff', 0.6); poly(g, [x - 4, -34, x, -34 - 15 * fl, x + 4, -34]); g.fillStyle = '#d0a0ff'; g.fill(); g.restore(); }
    }
    g.restore();
    // 根もとのがれき
    for (let i = 0; i < 24; i++) { const x = EX + (h2(i, 1, 9) - 0.5) * 150, y = 222 + h2(i, 2, 9) * 8 - 2, r = (1.5 + h2(i, 3, 9) * 4) * rise; poly(g, [x - r, y, x - r * 0.3, y - r, x + r * 0.8, y - r * 0.6, x + r, y]); g.fillStyle = i % 2 ? '#6a6478' : '#4e4860'; g.fill(); }
  }
  dust(g, t) {
    const a = clamp01((t - 4.4) * 2) * clamp01((9 - t) / 1.4);
    for (let i = 0; i < 40; i++) {
      const u = (this.f * 0.008 + h2(i, 1, 7)) % 1, x = EX + (h2(i, 2, 7) - 0.5) * 130 + (h2(i, 2, 7) - 0.5) * u * 70, y = 224 - u * 34 - h2(i, 3, 7) * 8;
      oval(g, x, y, 3 + u * 11, 3 + u * 8); g.fillStyle = `rgba(196,180,160,${(1 - u) * 0.42 * a})`; g.fill();
    }
  }
  koyomi(g, t) {
    let x, y = 226, run = false, cx = 1, sy = 0.5, mood = '', pose, hop = 0, clip = false, scale = 2.1;
    if (t < 4.2) { x = 92 + Math.min(1, t / 3.8) * 112; run = t < 3.8; mood = 'happy'; }
    else if (t < 8.2) { const k = clamp01((t - 4.4) / 0.6); x = 204 - smooth(0, 1, k) * 26; hop = S(k * Math.PI) * 22; mood = 'wow'; sy = 0.4; }
    else if (t < 12.2) { x = 178; mood = 'wow'; hop = Math.abs(S(clamp01((t - 8.2) / 0.7) * Math.PI * 2)) * 6; sy = 0.3; }
    else if (t < 16.2) { const k = smooth(0, 1, clamp01((t - 12.6) / 1.6)); x = 178 + k * 26; run = k > 0 && k < 1; mood = 'worry'; sy = -0.1; }
    else if (t < 20) { x = 204; mood = 'fierce'; sy = 0.9; cx = 0.3; if (t > 18.2) { pose = 'up'; mood = 'happy'; } }
    else { // 入口へ歩いて、段を下りていく
      const a = clamp01((t - 20) / 1.1), b = clamp01((t - 21.1) / 1.6); run = true;
      x = 204 + a * (EX - 204); y = 226 - smooth(0, 1, a) * 7 + b * 40; sy = a < 1 ? 0.2 : -1; cx = a < 1 ? 1 : 0.1; scale = 2.1 - b * 0.7; clip = b > 0;
    }
    if (!clip) { oval(g, x, y, 15, 3.4); g.fillStyle = 'rgba(20,8,30,0.4)'; g.fill(); }
    g.save(); if (clip) { g.beginPath(); g.rect(-120, -60, 720, 282); g.clip(); }
    drawHero(g, this.H, { x, y: y - hop, scale, f: this.f, cx, sy, run, mood, pose, hop: false, air: hop > 2, vy: 0 });
    g.restore();
    if (t > 12.6 && t < 16.2) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x + 14, y - 22, 16, '#3c9cff', 0.25 + S(this.f * 0.12) * 0.1); g.restore(); }
  }
}
// 場面の音 [名, 秒, 大きさ, 高さ]
const CUES = [['wind', 0.1, 0.5], ['rumble', 4.2, 1.3], ['crack', 4.4, 1], ['hop', 4.5, 1.2], ['stones', 4.9, 1.1], ['crack', 5.6, 0.8, 0.7], ['rumble', 6.2, 0.9, 0.8], ['fall', 7.6, 0.9], ['fire', 7.9, 0.8], ['youki', 11.6, 1.2], ['youki', 13.6, 0.8, 0.8], ['shide', 18.2, 1.3], ['suzuhit', 18.3, 1.4], ['step', 20.1, 1], ['step', 20.4, 1], ['step', 20.7, 1], ['step', 21, 1], ['stairs', 21.3, 0.9]];
