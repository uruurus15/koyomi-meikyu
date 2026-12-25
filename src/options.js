// options.js — メニュー画面(音量・揺れなど)。開いている間は地下の時を止める
import * as core from './audio-core.js';
import * as music from './music/player.js';

const FONT = 'DotGothic16', KEY = 'torchlight-koyomi.opt';
export const opt = { shake: true, time: true };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { opt.shake = s.shake !== false; opt.time = s.time !== false; } } catch { /* 無視 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch { /* 無視 */ } };

const volume = id => (id === 'mus' ? core.getMus() : core.getLevel());
function setVolume(id, v) {
  v = Math.max(0, Math.min(10, v));
  if (id === 'mus') { core.setMus(v); music.setLevel(v); } else core.setLevel(v);
}

export class Options {
  constructor(actions) { this.a = actions; this.open = false; this.sel = 0; this.rects = []; this.confirm = false; this.drag = null; }
  items() {
    const L = [
      { id: 'mus', name: '音楽の音量', vol: true },
      { id: 'sfx', name: '効果音の音量', vol: true },
      { id: 'time', name: '経過時間の表示', value: opt.time ? 'あり' : 'なし' },
      { id: 'shake', name: '画面の揺れ', value: opt.shake ? 'あり' : 'なし' },
    ];
    if (document.fullscreenEnabled) L.push({ id: 'full', name: '全画面', value: document.fullscreenElement ? 'やめる' : 'にする' });
    L.push({ id: 'intro', name: '導入をもう一度見る' }, { id: 'restart', name: this.confirm ? 'もう一度押すと決定' : '地下1階からやり直す' }, { id: 'close', name: 'とじる' });
    return L;
  }
  show() { this.open = true; this.sel = 0; this.confirm = false; this.drag = null; }
  hide() { this.open = false; this.confirm = false; this.drag = null; }
  change(it, d) {
    if (it.vol) setVolume(it.id, volume(it.id) + d);
    else if (it.id === 'shake' || it.id === 'time') { opt[it.id] = !opt[it.id]; save(); }
  }
  // act: up / down / left / right / ok / back
  act(k) {
    const L = this.items(), it = L[this.sel];
    if (k === 'back') return this.hide();
    if (k === 'up' || k === 'down') { this.sel = (this.sel + (k === 'up' ? L.length - 1 : 1)) % L.length; this.confirm = false; return; }
    if (k === 'left' || k === 'right') return this.change(it, k === 'left' ? -1 : 1);
    this.press(it);
  }
  press(it) {
    if (it.id !== 'restart') this.confirm = false;
    if (it.vol) return setVolume(it.id, volume(it.id) >= 10 ? 0 : volume(it.id) + 1);
    if (it.id === 'shake' || it.id === 'time') return this.change(it, 1);
    if (it.id === 'full') { try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p?.catch(() => {}); } catch { /* 使えない */ } return; }
    if (it.id === 'restart' && !this.confirm) { this.confirm = true; return; }
    this.hide();
    this.a[it.id]?.();
  }
  down(x, y) {
    const r = this.rects.findIndex(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    if (r < 0) { if (this.panel && (x < this.panel.x || x > this.panel.x + this.panel.w || y < this.panel.y || y > this.panel.y + this.panel.h)) this.hide(); return; }
    this.sel = r;
    const it = this.items()[r], q = this.rects[r];
    if (!it.vol) return this.press(it);
    if (q.minus && x < q.bar.x) return this.change(it, -1);
    if (x > q.bar.x + q.bar.w) return this.change(it, 1);
    if (x >= q.bar.x - q.minus) { this.drag = { id: it.id, bar: q.bar }; this.move(x); }
  }
  move(x) { const d = this.drag; if (d) setVolume(d.id, Math.round((x - d.bar.x) / d.bar.w * 10)); }
  up() { this.drag = null; }
  draw(g, W, H, dpr) {
    const L = this.items(), u = Math.max(0.5, Math.min(1.25, W / 460, H / (L.length * 46 + 100))), rh = 46 * u, pw = 430 * u, ph = L.length * rh + 86 * u, x0 = (W - pw) / 2, y0 = (H - ph) / 2;
    const text = (s, x, y, size, color, align = 'left') => { g.font = `${size}px ${FONT}, monospace`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y); };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
    g.fillStyle = 'rgba(6,4,14,0.68)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(20,14,28,0.97)'; g.fillRect(x0, y0, pw, ph); g.lineWidth = 2 * u; g.strokeStyle = '#8a6a48'; g.strokeRect(x0 + 6 * u, y0 + 6 * u, pw - 12 * u, ph - 12 * u);
    this.panel = { x: x0, y: y0, w: pw, h: ph };
    text('メニュー', W / 2, y0 + 38 * u, 28 * u, '#ffd28a', 'center');
    this.rects = [];
    L.forEach((it, i) => {
      const y = y0 + 68 * u + i * rh, on = this.sel === i, cy = y + rh / 2, q = { x: x0 + 14 * u, y, w: pw - 28 * u, h: rh };
      if (on) { g.fillStyle = 'rgba(255,210,138,0.16)'; g.fillRect(q.x, q.y + 2 * u, q.w, q.h - 4 * u); g.strokeStyle = '#ffd28a'; g.lineWidth = 2 * u; g.strokeRect(q.x, q.y + 2 * u, q.w, q.h - 4 * u); }
      const act = !it.vol && it.value === undefined;
      text(it.name, act ? W / 2 : q.x + 14 * u, cy, 21 * u, on ? '#fff6e0' : '#d8d0e8', act ? 'center' : 'left');
      if (it.value !== undefined) text(it.value, q.x + q.w - 16 * u, cy, 21 * u, '#ffd860', 'right');
      if (it.vol) {
        const bw = 150 * u, bx = q.x + q.w - bw - 38 * u, v = volume(it.id);
        text('−', bx - 18 * u, cy, 30 * u, '#f4e8d0', 'center'); text('+', bx + bw + 18 * u, cy, 28 * u, '#f4e8d0', 'center');
        for (let k = 0; k < 10; k++) { g.fillStyle = k < v ? '#ffb84a' : '#3a3044'; g.fillRect(bx + k * bw / 10 + 1.5 * u, cy - (5 + k) * u, bw / 10 - 3 * u, (10 + k * 2) * u); }
        q.bar = { x: bx, w: bw }; q.minus = 34 * u;
      }
      this.rects.push(q);
    });
  }
}
