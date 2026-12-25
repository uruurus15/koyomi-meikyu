// hud.js — 画面の上の表示。後がけの外に描くので、いつもくっきり
import { newHero, portrait } from './koyomi.js';
import { drawHero } from './hero.js';
import { BOSSES } from './sim.js';
import { fmt } from './records.js';
import { ink } from './brush.js';
import { rr, stroke, glow, oval, body, blob } from './art.js';

function plate(g, x, y, w, h, r = 3) { rr(g, x, y, w, h, r); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(30,14,26,0.86)'); q.addColorStop(1, 'rgba(12,6,16,0.86)'); g.fillStyle = q; g.fill(); stroke(g, 'rgba(226,180,96,0.85)', 0.6); }
function onigiri(g, x, y, r, on) { g.save(); if (!on) g.globalAlpha *= 0.28; blob(g, [x, y - r * 1.25, x + r * 0.9, y - r * 0.2, x + r * 1.25, y + r, x, y + r * 1.15, x - r * 1.25, y + r, x - r * 0.9, y - r * 0.2]); body(g, '#fffdf6', y - r, y + r, { lo: 0.12, line: 0.7, lw: 0.6 }); rr(g, x - r * 0.42, y + r * 0.1, r * 0.84, r * 0.86, 0.4); g.fillStyle = '#1c2a24'; g.fill(); g.restore(); }

// 強化のしるし: 攻撃(ひと振り)・体力(心)・狐火
const UP = { sword: { name: '攻撃', gain: n => `攻撃 +${n}`, what: ['与える傷', '+1'], col: '#ffb84a' }, heart: { name: '体力', gain: n => `最大体力 +${n * 2}`, what: ['最大体力', '+2'], col: '#ff6a6a' }, torch: { name: '狐火', gain: n => `狐火 +${n}`, what: ['飛ぶ狐火の傷 +1', 'もっと遠くへ'], col: '#6ac8ff' } };
function upIcon(g, kind, x, y, r) {
  g.save(); g.translate(x, y); g.scale(r, r); g.lineJoin = 'round'; g.beginPath();
  if (kind === 'heart') { g.moveTo(0, 0.95); g.bezierCurveTo(-1.5, -0.1, -0.95, -1.15, 0, -0.45); g.bezierCurveTo(0.95, -1.15, 1.5, -0.1, 0, 0.95); }
  else if (kind === 'torch') { g.moveTo(0.05, -1.15); g.bezierCurveTo(0.3, -0.5, 0.95, -0.15, 0.75, 0.45); g.bezierCurveTo(0.6, 1.05, -0.6, 1.05, -0.75, 0.45); g.bezierCurveTo(-0.85, 0, -0.35, -0.2, -0.3, -0.6); g.bezierCurveTo(-0.1, -0.5, 0.05, -0.75, 0.05, -1.15); }
  else { g.moveTo(-0.95, 0.75); g.bezierCurveTo(0.35, 0.65, 0.95, -0.1, 0.85, -1.05); g.bezierCurveTo(1.5, 0.35, 0.4, 1.35, -0.95, 0.75); g.closePath(); g.moveTo(-0.75, 0.05); g.lineTo(-0.15, -0.2); g.lineTo(0.05, -0.85); g.lineTo(0.12, -0.12); g.lineTo(-0.05, 0.1); g.closePath(); }
  g.closePath(); g.lineWidth = 0.42; g.strokeStyle = '#160a14'; g.stroke(); g.fillStyle = UP[kind].col; g.fill();
  if (kind === 'torch') { g.beginPath(); g.ellipse(0, 0.45, 0.32, 0.4, 0, 0, 7); g.fillStyle = '#f0fcff'; g.fill(); }
  if (kind === 'heart') { g.beginPath(); g.ellipse(-0.42, -0.3, 0.17, 0.24, 0.5, 0, 7); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill(); }
  g.restore();
}

const FONT = 'DotGothic16';
export class Hud {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.msgs = []; this.title = 0; this.boss = null; this.f = 0;
    this.hTitle = newHero(); this.hDead = newHero(); this.hFace = newHero(); this.lastHp = null; this.hurtT = 0; this.happyT = 0; this.seen = 1;
    this.pulse = { sword: 0, heart: 0, torch: 0 }; this.noT = 0; this.menuA = 0; this.cards = []; this.best = 0; this.hint = { x: 0, y: 0, w: 0, h: 0 };
  }
  resize(w, h, dpr) { this.W = w; this.H = h; this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); this.dpr = dpr; this.u = Math.max(0.6, Math.min(w / 1280, h / 720)); }
  say(text) { this.msgs.push({ text, t: 0 }); if (this.msgs.length > 2) this.msgs.shift(); }
  event(ev) {
    if (ev.type === 'key') this.say('鍵を見つけた');
    if (ev.type === 'buy' && ev.bought.length) {
      const n = {}; for (const k of ev.bought) { n[k] = (n[k] || 0) + 1; this.pulse[k] = 1; }
      if (!ev.menu) this.say(['sword', 'heart', 'torch'].filter(k => n[k]).map(k => UP[k].gain(n[k])).join('　'));
    }
    if (ev.type === 'menuno') this.noT = 0.35;
    if (ev.type === 'unlock') this.say('扉の錠が外れた');
    if (ev.type === 'intro') { this.introAt = 0; this.introDur = ev.dur; this.bossName = BOSSES[ev.boss].name; }
    if (ev.type === 'ready') this.say('かがり火をともせる');
    if (ev.type === 'newfloor') this.introAt = null;
    if (ev.type === 'newrun') { this.hDead = newHero(); this.msgs = []; this.lastHp = null; this.seen = 1; }
  }
  text(s, x, y, size, color, align = 'left', alpha = 1) {
    const g = this.g; g.globalAlpha = alpha; g.font = `${size}px ${FONT}, monospace`; g.textAlign = align; g.textBaseline = 'middle';
    g.lineWidth = Math.max(3, size * 0.22); g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,5,12,0.92)'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); g.globalAlpha = 1;
  }
  // 左上: こよみの顔・体力の帯・おむすび(十日めぐりの計器と同じ形)
  status(game, dt) {
    const g = this.g, h = game.hero, f = this.f;
    if (this.lastHp !== null && h.hp < this.lastHp) this.hurtT = 26;
    if (this.lastHp !== null && h.hp > this.lastHp) this.happyT = 60;
    this.lastHp = h.hp; this.hurtT = Math.max(0, this.hurtT - dt * 60); this.happyT = Math.max(0, this.happyT - dt * 60);
    const k = Math.max(0, h.hp) / h.maxHp, out = h.state === 'dead', low = k <= 0.3 && !out;
    this.seen = this.seen < k ? k : this.seen + (k - this.seen) * Math.min(1, dt * 4);
    g.save(); g.scale(2.7 * this.u, 2.7 * this.u); g.translate(1, 1);
    // 体力の帯
    const W = Math.min(150, 62 + h.maxHp * 2.6);
    plate(g, 30, 7, W + 8, 12, 4); g.save(); rr(g, 36, 9, W, 8, 2.4); g.clip(); g.fillStyle = '#2c0e18'; g.fillRect(36, 9, W, 8); g.fillStyle = '#ffe0b8'; g.fillRect(36, 9, W * this.seen, 8);
    const q = g.createLinearGradient(0, 9, 0, 17);
    if (low && f % 24 < 12) { q.addColorStop(0, '#ffb098'); q.addColorStop(1, '#d02828'); } else { q.addColorStop(0, '#ff9c5c'); q.addColorStop(0.5, '#f04c30'); q.addColorStop(1, '#a81a20'); }
    g.fillStyle = q; g.fillRect(36, 9, W * k, 8); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(36, 9.6, W * k, 1.5); g.restore();
    g.font = '7.4px ' + FONT + ', monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = '#30080c'; g.lineWidth = 1.8; const n = String(Math.max(0, Math.ceil(h.hp))); g.strokeText(n, 34 + W, 15.8); g.fillStyle = '#fff6e8'; g.fillText(n, 34 + W, 15.8);
    // おむすび(3つまで)
    for (let i = 0; i < 3; i++) onigiri(g, 43 + i * 10.5, 27, 3.8, i < h.potions);
    // 強化の段階
    game.upgrades().forEach((o, i) => { const x = 82 + i * 18, p = this.pulse[o.kind] = Math.max(0, this.pulse[o.kind] - dt * 1.2), r = 3.6 * (1 + Math.sin(p * Math.PI) * 0.7); if (p) glow(g, x, 27, 12, UP[o.kind].col, p * 0.8); g.globalAlpha = o.lv || p ? 1 : 0.4; upIcon(g, o.kind, x, 27, r); g.textAlign = 'left'; g.strokeStyle = '#160a14'; g.strokeText(String(o.lv), x + 5.4, 29.8); g.fillStyle = '#fff6e8'; g.fillText(String(o.lv), x + 5.4, 29.8); g.globalAlpha = 1; });
    // 顔
    if (low) glow(g, 20, 20, 24, '#ff3020', 0.4 + 0.25 * Math.sin(f * 0.2));
    oval(g, 20, 20, 14.6); g.fillStyle = '#160a18'; g.fill();
    const bg = g.createLinearGradient(0, 6, 0, 34); if (out) { bg.addColorStop(0, '#8088a8'); bg.addColorStop(1, '#262a48'); } else if (low) { bg.addColorStop(0, '#c8605a'); bg.addColorStop(1, '#5a1e38'); } else { bg.addColorStop(0, '#8fc4e8'); bg.addColorStop(1, '#3c4a8c'); }
    oval(g, 20, 20, 13.4); g.fillStyle = bg; g.fill();
    const ring = () => { stroke(g, '#5a2c14', 2.2); stroke(g, '#e8bc64', 1.1); }; oval(g, 20, 20, 14); ring();
    g.save(); g.beginPath(); g.arc(20, 20, 13.4, 0, Math.PI); g.bezierCurveTo(6, 15, 3, 10, 2, -4); g.lineTo(38, -4); g.bezierCurveTo(37, 10, 34, 15, 33.4, 20); g.closePath(); g.clip();
    drawHero(g, this.hFace, { x: 20 + (this.hurtT ? Math.sin(f * 1.4) * 1.4 : 0), y: 52.8, scale: 1.8, f, cx: 0.3, sy: 0.9, staff: false, every: 3, low, mood: out ? 'down' : this.hurtT ? 'hurt' : this.happyT ? 'happy' : '' }); g.restore();
    g.beginPath(); g.arc(20, 20, 14, -0.12, Math.PI + 0.12); ring();
    g.restore();
  }
  coin(x, y, r) { // 穴あきの銭
    const g = this.g; g.fillStyle = '#0a0810'; g.beginPath(); g.arc(x, y, r * 1.3, 0, 7); g.fill();
    g.fillStyle = '#ffcc40'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#a87010'; g.lineWidth = r * 0.18; g.beginPath(); g.arc(x, y, r * 0.78, 0, 7); g.stroke();
    g.fillStyle = '#4a2c08'; g.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
  }
  // 祭壇: 3 つから選んで買う
  menuHit(x, y) { for (let i = 0; i < 3; i++) { const c = this.cards[i]; if (c && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return i; } const b = this.closeBox; return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h ? 'close' : null; }
  altar(game, dt) {
    const g = this.g, m = game.menu, W = this.W, H = this.H; if (!m) { this.menuA = 0; this.cards = []; this.closeBox = null; return; }
    this.menuA = Math.min(1, this.menuA + dt * 6); this.noT = Math.max(0, this.noT - dt);
    const a = this.menuA, u = Math.min(W / 760, H / 560, this.u * 1.25), cw = 210 * u, ch = 270 * u, gap = 18 * u, x0 = (W - cw * 3 - gap * 2) / 2, y0 = H * 0.5 - ch / 2 + (1 - a) * 24 * u;
    g.globalAlpha = a; g.fillStyle = 'rgba(6,4,14,0.62)'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    game.upgrades().forEach((o, i) => {
      const I = UP[o.kind], on = m.sel === i, full = o.cost === undefined, can = !full && o.cost <= game.gold, y = y0 - (on ? 10 * u : 0), x = x0 + i * (cw + gap) + (on && this.noT ? Math.sin(this.noT * 60) * 5 * u : 0), cx = x + cw / 2;
      this.cards[i] = { x, y, w: cw, h: ch };
      g.globalAlpha = a; g.fillStyle = on ? 'rgba(44,30,52,0.97)' : 'rgba(20,14,28,0.94)'; g.fillRect(x, y, cw, ch); g.lineWidth = (on ? 4 : 2) * u; g.strokeStyle = on ? '#ffd28a' : '#6a543c'; g.strokeRect(x + 6 * u, y + 6 * u, cw - 12 * u, ch - 12 * u);
      const p = this.pulse[o.kind]; if (on || p) glow(g, cx, y + 62 * u, (60 + p * 40) * u, I.col, 0.3 + p * 0.5); g.globalAlpha = a; upIcon(g, o.kind, cx, y + 62 * u, (26 + Math.sin(p * Math.PI) * 10) * u);
      this.text(I.name, cx, y + 116 * u, 28 * u, '#fff0d8', 'center', a);
      this.text(I.what[0], cx, y + 149 * u, 19 * u, '#c8d0e8', 'center', a); this.text(I.what[1], cx, y + 173 * u, 19 * u, '#c8d0e8', 'center', a);
      const s = 13 * u, pw = o.max * (s + 5 * u) - 5 * u; g.globalAlpha = a; for (let k = 0; k < o.max; k++) { g.fillStyle = '#0a0610'; g.fillRect(cx - pw / 2 + k * (s + 5 * u) - 2 * u, y + 196 * u - 2 * u, s + 4 * u, s + 4 * u); g.fillStyle = k < o.lv ? I.col : '#3a3044'; g.fillRect(cx - pw / 2 + k * (s + 5 * u), y + 196 * u, s, s); }
      if (full) this.text('これ以上なし', cx, y + 238 * u, 20 * u, '#9a90a8', 'center', a);
      else { g.font = `${26 * u}px ${FONT}`; const tw = g.measureText(String(o.cost)).width; g.globalAlpha = a * (can ? 1 : 0.55); this.coin(cx - tw / 2 - 6 * u, y + 238 * u, 10 * u); this.text(String(o.cost), cx - tw / 2 + 12 * u, y + 238 * u, 26 * u, can ? '#ffd860' : '#d06868', 'left', a); }
    });
    // 持っているお金と、操作
    const ty = y0 - 48 * u; g.font = `${30 * u}px ${FONT}`; const gw = g.measureText(String(game.gold)).width; g.globalAlpha = a; this.coin(W / 2 - gw / 2 - 8 * u, ty, 12 * u); this.text(String(game.gold), W / 2 - gw / 2 + 14 * u, ty, 30 * u, '#ffd860', 'left', a);
    const by = y0 + ch + 40 * u; if (this.touchMode) { this.text('札を押すと買う', W / 2 - 70 * u, by, 20 * u, '#e8e0f0', 'center', a); } else this.text(`← → で選ぶ　${this.pad ? this.pad[0] : 'Space'} で買う`, W / 2 - 70 * u, by, 20 * u, '#e8e0f0', 'center', a);
    this.closeBox = { x: W / 2 + 80 * u, y: by - 20 * u, w: 200 * u, h: 40 * u }; const b = this.closeBox; g.globalAlpha = a; g.fillStyle = 'rgba(20,14,28,0.94)'; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = '#6a543c'; g.lineWidth = 2 * u; g.strokeRect(b.x, b.y, b.w, b.h); this.text(this.touchMode ? '閉じる' : `${this.pad ? this.pad[1] : 'Shift'} で閉じる`, b.x + b.w / 2, by, 20 * u, '#e8e0f0', 'center', a);
  }
  draw(game, dt, view, opts) {
    const g = this.g, W = this.W, H = this.H, u = this.u, h = game.hero;
    this.f++;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, W, H);
    const m = 20 * u;
    this.status(game, dt);
    // 金貨・階・倒した数
    const rx = W - m;
    this.text(`地下${game.depth}階`, rx, m + 12 * u, 30 * u, '#f4e8d0', 'right');
    this.text(`${game.gold}`, rx, m + 48 * u, 28 * u, '#ffd860', 'right');
    g.font = `${28 * u}px ${FONT}`; const gw = g.measureText(`${game.gold}`).width;
    this.coin(rx - gw - 18 * u, m + 48 * u, 10 * u);
    this.text(`倒した数 ${game.slain}`, rx, m + 82 * u, 22 * u, '#b8c4dc', 'right');
    if (opts.time && h.state !== 'clear') this.text(`経過時間 ${fmt(game.runTime)}`, rx, m + 112 * u, 22 * u, '#b8c4dc', 'right');
    // 主の体力
    const b = game.enemies.find(e => e.type === 'boss' && e.awake);
    if (b) { const w = Math.min(560 * u, W * 0.5), x = (W - w) / 2, y = opts.touch ? 92 * u + 10 : H - 46 * u; g.fillStyle = 'rgba(6,5,12,0.92)'; g.fillRect(x - 4, y - 4, w + 8, 16 * u + 8); g.fillStyle = '#3a1820'; g.fillRect(x, y, w, 16 * u); g.fillStyle = '#d83038'; g.fillRect(x, y, w * Math.max(0, b.hp / b.maxHp), 16 * u); }
    // 最後の主の名
    if (this.introAt != null) {
      this.introAt += dt; const t = this.introAt, D = this.introDur, a = Math.min(1, Math.max(0, (t - D * 0.45) * 3), Math.max(0, (D + 0.7 - t) * 2));
      if (a > 0) { g.globalAlpha = a; const q = g.createLinearGradient(0, H * 0.7, 0, H * 0.86); q.addColorStop(0, 'rgba(6,5,18,0)'); q.addColorStop(0.5, 'rgba(6,5,18,0.85)'); q.addColorStop(1, 'rgba(6,5,18,0)'); g.fillStyle = q; g.fillRect(0, H * 0.7, W, H * 0.16); g.globalAlpha = 1; this.text(this.bossName, W / 2, H * 0.78, (D > 3 ? 66 : 50) * u, '#f0e8ff', 'center', a); }
    }
    // ひと言
    for (const s of this.msgs) s.t += dt;
    this.msgs = this.msgs.filter(s => s.t < 2.8);
    this.msgs.forEach((s, i) => this.text(s.text, W / 2, H * 0.17 + i * 40 * u, 30 * u, '#ffe6a8', 'center', Math.min(1, s.t * 6, (2.8 - s.t) * 2)));
    // 題(はじめの2秒ほど。画面の上の方で、遊びにかぶらない)
    this.title += dt;
    if (this.title < 2.6) {
      const a = Math.min(1, this.title * 3, (2.6 - this.title) * 2.2);
      this.text('こよみの地下迷宮探検', W / 2, H * 0.12, 46 * u, '#ffd28a', 'center', a);
    }
    this.touchMode = !!opts.touch; this.altar(game, dt);
    // 倒れた
    if (h.state === 'dead' && game.deadT > 1) {
      const a = Math.min(1, (game.deadT - 1) * 2), w = 520 * u, ht = 320 * u, x = (W - w) / 2, y = (H - ht) / 2;
      g.globalAlpha = a; g.fillStyle = 'rgba(12,9,20,0.93)'; g.fillRect(x, y, w, ht); g.strokeStyle = '#8a6a48'; g.lineWidth = 3 * u; g.strokeRect(x + 7 * u, y + 7 * u, w - 14 * u, ht - 14 * u);
      g.save(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); portrait(g, this.hDead, this.f, W / 2, y + 190 * u, 4.2 * u, 'sad'); g.restore(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalAlpha = 1;
      this.text('灯が消えた…', W / 2, y + 42 * u, 34 * u, '#f0d8b8', 'center', a);
      this.text(`地下${game.depth}階まで　倒した数 ${game.slain}`, W / 2, y + ht - 52 * u, 26 * u, '#c8d0e8', 'center', a);
    }
    if (h.state === 'clear') { const t = game.clearT, a = Math.min(1, Math.max(0, (t - 2) * 0.8));
      if (a > 0) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, `rgba(10,6,24,${0.85 * a})`); q.addColorStop(0.32, 'rgba(10,6,24,0)'); q.addColorStop(0.68, 'rgba(10,6,24,0)'); q.addColorStop(1, `rgba(10,6,24,${0.9 * a})`); g.fillStyle = q; g.fillRect(0, 0, W, H); const big = Math.min(58 * u + 8, W / 10);
        ink(g, '地下15階　踏破', W / 2, H * 0.13, big, { fire: true, a }); }
      if (t > 4) {
        const k = Math.min(1, t - 4), rec = opts.record, s = Math.max(16, 30 * u);
        ink(g, `かかった時間 ${fmt(game.clearTime)}　倒した数 ${game.slain}`, W / 2, H * 0.8, s, { a: k, weight: 700 });
        if (rec) {
          const line = rec.isBest ? '自己最速を更新' : `自己最速 ${fmt(rec.best)}`;
          ink(g, line, W / 2, H * 0.8 + s * 1.5, s * 0.85, { color: rec.isBest ? '#ffd860' : '#d8cce0', a: k, weight: 700 });
        }
        ink(g, opts.touch ? 'タップでタイトルへ' : '押すとタイトルへ', W / 2, H * 0.94, s * 0.72, { color: '#ffffff', a: k * (0.65 + 0.35 * Math.sin(this.f * 0.08)), weight: 600 });
      } }
    // 音の案内
    if (!opts.sound) {
      const s = Math.max(12, 17 * u), t = opts.touch ? 'タップで音を出す' : 'クリックで音を出す'; g.font = `${s}px ${FONT}`; const tw = g.measureText(t).width;
      const hx = opts.touch ? W / 2 - tw / 2 : W - m - tw, hy = opts.touch ? H * 0.68 : H - m - s / 2;
      this.hint = { x: hx - 8, y: hy - s / 2 - 6, w: tw + 16, h: s + 14 };
      this.text(t, hx, hy, s, '#9aa4c0', 'left', 0.75);
    } else this.hint = { x: 0, y: 0, w: 0, h: 0 };
  }
}
