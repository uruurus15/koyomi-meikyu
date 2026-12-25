// main.js — 回す・操作を受ける・タイトルと結び。自動操作は試験用(?auto=1)
import { Game, DT } from './sim.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import * as sound from './sound.js';
import { Options, opt } from './options.js';
import * as records from './records.js';
import { Touch } from './touch.js';
import { Intro, introSeen } from './intro.js';

const gl = document.getElementById('gl'), ui = document.getElementById('ui');
const params = new URLSearchParams(location.search);
const game = new Game(+params.get('seed') || (Date.now() & 0x7fffffff));
const view = new View(gl), hud = new Hud(ui);
const startAuto = params.get('auto') === '1';
game.auto = startAuto;
// 開くとタイトル。押して始める(導入が流れるのは、はじめの一回と ?intro=1)。?intro=0 は試験用にすぐ地下へ
let intro = params.get('intro') === '0' ? null : new Intro(), record = null;
if (intro && params.get('intro') === '1') intro.replay = true;
function endIntro() { intro = null; hud.title = 0; pressAtk = pressDodge = false; }
// 踏破の記録が出たあと、押すとタイトルへ
const canTitle = () => game.hero.state === 'clear' && game.clearT > 4.3;
function toTitle() {
  game.newRun(); game.auto = startAuto; record = null; drain(); keys.clear(); touch.clear();
  intro = new Intro(); intro.touch = touch.on; hud.msgs = [];
}

function resize() { const w = window.innerWidth || 1280, h = window.innerHeight || 720, dpr = Math.min(2, window.devicePixelRatio || 1); view.resize(w, h, dpr); hud.resize(w, h, dpr); touch.resize(w, h); }
const touch = new Touch();
window.addEventListener('resize', resize); resize();

const keys = new Set(), swallow = new Set();
let clock = 0, pressAtk = false, pressDodge = false, padPrev = [], scripted = null;
const CODES = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'atk', ShiftLeft: 'dodge', ShiftRight: 'dodge' };
const menu = new Options({
  intro() { intro = new Intro(); intro.waiting = false; intro.replay = true; intro.touch = touch.on; },
  restart() { game.newRun(); record = null; drain(); },
});
function openMenu() { keys.clear(); swallow.clear(); touch.clear(); menu.show(); }
// メニューのボタンは右上の「倒した数」の下
const menuTop = () => 20 * hud.u + (opt.time ? 132 : 100) * hud.u + touch.safe.t;
const inBox = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
function takeOver() {
  const was = game.auto;
  game.auto = false;
  return was; // 切りかえたその入力は、動作を起こさない
}
window.addEventListener('keydown', e => {
  sound.enable();
  if (intro) { if (e.code === 'Escape' && !intro.waiting) intro.skip(); else if (e.code === 'KeyR' && intro.waiting && !e.repeat) intro.showRec = !intro.showRec; else if (intro.waiting && !intro.showRec && ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) intro.move(); else if (intro.waiting && !intro.showRec && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) intro.confirm(); else if (!e.repeat && (e.code !== 'Escape' || intro.showRec)) intro.next(); e.preventDefault(); if (CODES[e.code]) swallow.add(e.code); return; }
  const k = CODES[e.code]; hud.pad = null;
  if (menu.open) {
    e.preventDefault();
    const a = e.code === 'Escape' || e.code === 'KeyM' || k === 'dodge' ? 'back' : k === 'u' ? 'up' : k === 'd' ? 'down' : k === 'l' ? 'left' : k === 'r' ? 'right' : k === 'atk' || e.code === 'Enter' ? 'ok' : null;
    if (a && (!e.repeat || a === 'left' || a === 'right' || a === 'up' || a === 'down')) menu.act(a);
    if (k === 'atk' || k === 'dodge') swallow.add(e.code);
    sound.setAmbient();
    return;
  }
  if ((e.code === 'KeyM' || (e.code === 'Escape' && !game.menu)) && !e.repeat) { e.preventDefault(); openMenu(); return; }
  if (k) e.preventDefault();
  if (e.repeat) return;
  if (game.hero.state === 'clear') { if (canTitle()) { toTitle(); if (k) swallow.add(e.code); } return; }
  const first = takeOver();
  if (game.menu && !first) {
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (k === 'l' || k === 'r') game.menuAct(k === 'l' ? 'left' : 'right'); else if (k === 'atk' || e.code === 'Enter') game.menuAct('buy'); else if (k === 'dodge' || e.code === 'Escape') game.menuAct('close'); else if (n >= 0) game.menuAct('pick', n);
    if (k) { keys.add(e.code); if (k === 'atk' || k === 'dodge') swallow.add(e.code); }
    return;
  }
  if (!k) return;
  keys.add(e.code);
  if (first && (k === 'atk' || k === 'dodge')) swallow.add(e.code);
  else { if (k === 'atk') pressAtk = true; if (k === 'dodge') pressDodge = true; }
});
window.addEventListener('keyup', e => { keys.delete(e.code); swallow.delete(e.code); });
window.addEventListener('blur', () => { keys.clear(); swallow.clear(); });
window.addEventListener('pointerdown', e => {
  sound.enable();
  touch.on = e.pointerType === 'touch';
  if (intro) {
    intro.touch = touch.on;
    if (touch.on && !intro.waiting && e.clientY < 70 && e.clientX > window.innerWidth * 0.4) intro.skip(); else if (intro.waiting && !intro.showRec && inBox(intro.recBtn, e.clientX, e.clientY)) intro.showRec = true; else intro.next();
    return;
  }
  const x = e.clientX, y = e.clientY;
  if (menu.open) { menu.down(x, y); sound.setAmbient(); return; }
  if (inBox(touch.menuButton(menuTop()), x, y)) { openMenu(); return; }
  if (game.hero.state === 'clear') { if (canTitle()) toTitle(); return; }
  if (inBox(hud.hint, x, y)) return; // 音の案内は操作を奪わない
  const first = takeOver();
  if (game.menu) { if (!first) { const i = hud.menuHit(x, y); if (i === 'close') game.menuAct('close'); else if (i !== null) game.menuAct('pick', i); } return; }
  if (touch.on) touch.down(e.pointerId, x, y, first);
});
window.addEventListener('pointermove', e => { if (menu.open) { menu.move(e.clientX); sound.setAmbient(); } else touch.move(e.pointerId, e.clientX, e.clientY); });
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => { menu.up(); touch.up(e.pointerId); });
// iPhone は指を離したときでないと音を出せないことがある。長押しや拡大の動きも止める
window.addEventListener('touchend', () => sound.enable(), { passive: true });
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) window.addEventListener(t, e => e.preventDefault());

function held(name) { for (const c of keys) if (CODES[c] === name && !swallow.has(c)) return true; return false; }
function readPad() {
  const pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected);
  if (!pad) return null;
  const dead = v => Math.abs(v) < 0.25 ? 0 : v;
  const b = i => !!pad.buttons[i]?.pressed;
  const x = dead(pad.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = dead(pad.axes[1] || 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
  const rec = b(3) || b(8), atk = b(0) || b(2), dodge = b(1) || b(5);
  const any = x || y || atk || dodge;
  const res = { recEdge: rec && !padPrev[5], x, y, atk, dodge, any, start: b(9) && !padPrev[3], vert: y > 0.5 ? 1 : y < -0.5 ? -1 : 0, atkEdge: atk && !padPrev[0], dodgeEdge: dodge && !padPrev[1], names: /057e|nintendo/i.test(pad.id) ? ['B', 'A'] : ['A', 'B'], side: x > 0.5 ? 1 : x < -0.5 ? -1 : 0 };
  res.sideEdge = res.side !== padPrev[2] ? res.side : 0;
  res.vertEdge = res.vert !== padPrev[4] ? res.vert : 0;
  padPrev = [atk, dodge, res.side, b(9), res.vert, rec];
  return res;
}
function manualInput(pad) {
  // 画面の向きで動かす(上 = 画面の奥)
  let sx = (held('r') ? 1 : 0) - (held('l') ? 1 : 0), sy = (held('d') ? 1 : 0) - (held('u') ? 1 : 0);
  if (pad) { sx += pad.x; sy += pad.y; }
  const t = touch.input(); sx += t.x; sy += t.y;
  const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; }
  return { mx: (sx + sy) * Math.SQRT1_2, mz: (-sx + sy) * Math.SQRT1_2, attack: pressAtk || held('atk') || !!pad?.atk || t.atk, dodge: pressDodge || !!pad?.dodgeEdge || t.dodge };
}

let padSwallow = false, padMenu = false; // padMenu: 祭壇で押したボタンを、閉じたあとの攻撃にしない
function drain() {
  for (const ev of game.events) { if (ev.type === 'clear' && !game.auto) record = records.add(game.clearTime, game.slain); view.event(ev, game); hud.event(ev); ev.theme = game.F.theme.id; sound.event(ev); }
  game.events.length = 0;
}
function update(dt) {
  const pad = readPad();
  if (intro) {
    // ゲームパッドは A / B で次へ、START でとばす
    if (pad) { if (pad.recEdge && intro.waiting) intro.showRec = !intro.showRec; else if (intro.waiting && !intro.showRec && pad.vertEdge) intro.move(); else if (intro.waiting && pad.atkEdge) intro.confirm(); else if (pad.atkEdge || pad.dodgeEdge || (pad.start && intro.waiting)) intro.next(); else if (pad.start) intro.skip(); if (pad.any) padSwallow = true; }
    intro.update(dt, sound.cue);
    if (intro.done) endIntro();
    return;
  }
  if (menu.open) {
    if (pad) {
      if (pad.start || pad.dodgeEdge) menu.hide(); else if (pad.vertEdge) menu.act(pad.vertEdge < 0 ? 'up' : 'down'); else if (pad.sideEdge) menu.act(pad.sideEdge < 0 ? 'left' : 'right'); else if (pad.atkEdge) menu.act('ok');
      padMenu = true; sound.setAmbient();
    }
    return;
  }
  if (canTitle() && pad && (pad.atkEdge || pad.dodgeEdge)) { toTitle(); padSwallow = true; return; }
  if (pad?.start) { openMenu(); return; }
  if (pad?.any) { hud.pad = pad.names; if (takeOver()) padSwallow = true; }
  if (!pad || (!pad.atk && !pad.dodge)) padSwallow = false;
  if (padSwallow && pad) { pad.atk = false; pad.dodgeEdge = false; }
  if (game.menu && pad && !padSwallow && !game.auto) { if (pad.sideEdge) game.menuAct(pad.sideEdge < 0 ? 'left' : 'right'); if (pad.atkEdge) game.menuAct('buy'); else if (pad.dodgeEdge) game.menuAct('close'); padMenu = true; }
  if (padMenu && pad) { pad.dodgeEdge = false; if (!game.menu && !pad.atk) padMenu = false; pad.atk = false; }
  const input = scripted || manualInput(pad);
  game.step(input);
  pressAtk = pressDodge = false; touch.dodgeEdge = false;
  drain();
}

drain();
let acc = 0, last = performance.now(), frames = 0, fps = 60;
function loop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; clock += dt; acc += dt;
  fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.05;
  let n = 0;
  while (acc >= DT && n++ < 6) { update(DT); acc -= DT; }
  if (acc > DT) acc = 0;
  render(dt);
  requestAnimationFrame(loop);
}
function render(dt) {
  if (intro) intro.draw(hud.c.getContext('2d'), hud.W, hud.H, hud.dpr);
  else {
    const step = menu.open ? 0 : dt;
    view.still = !opt.shake || menu.open; view.frame(game, step); hud.draw(game, step, view, { sound: sound.ready(), touch: touch.on, record, time: opt.time });
    const g = hud.g;
    if (menu.open) menu.draw(g, hud.W, hud.H, hud.dpr);
    else {
      if (touch.on && !game.menu && game.hero.state !== 'clear') touch.draw(g, hud.dpr);
      touch.drawMenuButton(g, menuTop(), hud.dpr);
    }
  }
  sound.tick(game, intro ? intro.music() : undefined); frames++;
}

// ---- 試験用 ----
window.__game = {
  state() {
    const h = game.hero;
    return { hero: { x: +h.x.toFixed(2), z: +h.z.toFixed(2), hp: h.hp, maxHp: h.maxHp, potions: h.potions, sword: h.sword, torch: h.torch, state: h.state },
      depth: game.depth, gold: game.gold, slain: game.slain, goal: game.auto ? game.bot.label : '手動', mode: game.auto ? 'attract' : 'player',
      enemies: game.enemies.length, hasKey: game.hasKey, unlocked: game.F.lock.open, theme: game.F.theme.id, fps: Math.round(fps), frames };
  },
  act(name, args = {}) {
    const h = game.hero;
    if (name === 'intro') { intro = new Intro(); intro.waiting = false; intro.t = args.t || 0; return this.state(); }
    if (intro) endIntro();
    if (name === 'menu') { game.menuAct(args.do, args.i); return this.state(); }
    if (name === 'takeover') takeOver();
    else if (name === 'auto') game.auto = true;
    else if (name === 'input') { takeOver(); scripted = args.input || null; }
    else if (name === 'options') { if (args.open === false) menu.hide(); else if (args.do) menu.act(args.do); else openMenu(); }
    else if (name === 'depth') { game.loadFloor(args.depth || game.depth + 1); drain(); }
    else if (name === 'die') { h.inv = 0; game.hurtHero(999, h.x + 1, h.z, 'test'); drain(); }
    else if (name === 'gold') game.gold += args.n ?? 100;
    else if (name === 'win') { game.loadFloor(15); game.F.lock.open = true; game.enemies.length = 0; h.x = game.F.stairs.x; h.z = game.F.stairs.z; game.step({}); drain(); }
    else if (name === 'god') h.hp = h.maxHp = args.hp || 40;
    else if (name === 'seconds') { const k = Math.round((args.s || 1) / DT); for (let i = 0; i < k; i++) { game.step(manualInput(null)); if (i % 6 === 0 || game.events.length) { drain(); } } for (let i = 0; i < 4; i++) render(1 / 30); }
    else if (name === 'frame') render(args.dt || 1 / 60);
    else return false;
    return this.state();
  },
  game, view, sound, menu, touch, get intro() { return intro; },
};

async function start() {
  try { await Promise.race([document.fonts.load('24px DotGothic16', '地下階倒した数'), new Promise(r => setTimeout(r, 800))]); } catch { /* 字がなくても動く */ }
  requestAnimationFrame(t => { last = t; loop(t); });
}
start();
