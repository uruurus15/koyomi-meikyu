// main.js — 回す・操作を受ける・自動と手動を切りかえる
import { Game, DT } from './sim.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import * as sound from './sound.js';
import { Intro, introSeen } from './intro.js';

const RETURN_AFTER = 4; // 入力がこの秒数なければ、こよみは自分で動く
const gl = document.getElementById('gl'), ui = document.getElementById('ui');
const params = new URLSearchParams(location.search);
const game = new Game(+params.get('seed') || (Date.now() & 0x7fffffff));
const view = new View(gl), hud = new Hud(ui);
// 導入は、はじめの一回だけ(?intro=1 でもう一度)。流れているあいだ、地下は止めておく
let intro = params.get('intro') === '1' || (params.get('intro') !== '0' && !introSeen()) ? new Intro() : null;
function endIntro() { intro = null; hud.title = 0; lastInput = -1e9; game.auto = true; pressAtk = pressDodge = false; }

function resize() { const w = window.innerWidth || 1280, h = window.innerHeight || 720, dpr = Math.min(2, window.devicePixelRatio || 1); view.resize(w, h, dpr); hud.resize(w, h, dpr); }
window.addEventListener('resize', resize); resize();

const keys = new Set(), swallow = new Set();
let lastInput = -1e9, clock = 0, pressAtk = false, pressDodge = false, padPrev = [], scripted = null;
const CODES = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'atk', ShiftLeft: 'dodge', ShiftRight: 'dodge' };
function takeOver() {
  const was = game.auto;
  game.auto = false; lastInput = clock;
  return was; // 切りかえたその入力は、動作を起こさない
}
window.addEventListener('keydown', e => {
  sound.enable();
  if (intro) { if (e.code === 'Escape') intro.skip(); else if (!e.repeat) intro.next(); e.preventDefault(); if (CODES[e.code]) swallow.add(e.code); return; }
  const k = CODES[e.code]; hud.pad = null;
  if (k) e.preventDefault();
  if (e.repeat) { if (k && !game.auto) lastInput = clock; return; }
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
window.addEventListener('keyup', e => { keys.delete(e.code); swallow.delete(e.code); if (!game.auto) lastInput = clock; });
window.addEventListener('blur', () => { keys.clear(); swallow.clear(); });
window.addEventListener('pointerdown', e => {
  sound.enable();
  if (intro) { intro.next(); return; }
  const r = hud.hint;
  if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) return; // 音の案内は操作を奪わない
  const first = takeOver();
  if (game.menu && !first) { const i = hud.menuHit(e.clientX, e.clientY); if (i === 'close') game.menuAct('close'); else if (i !== null) game.menuAct('pick', i); }
});

function held(name) { for (const c of keys) if (CODES[c] === name && !swallow.has(c)) return true; return false; }
function readPad() {
  const pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected);
  if (!pad) return null;
  const dead = v => Math.abs(v) < 0.25 ? 0 : v;
  const b = i => !!pad.buttons[i]?.pressed;
  const x = dead(pad.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = dead(pad.axes[1] || 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
  const atk = b(0) || b(2), dodge = b(1) || b(5);
  const any = x || y || atk || dodge || b(9);
  const res = { x, y, atk, dodge, any, start: b(9), atkEdge: atk && !padPrev[0], dodgeEdge: dodge && !padPrev[1], names: /057e|nintendo/i.test(pad.id) ? ['B', 'A'] : ['A', 'B'], side: x > 0.5 ? 1 : x < -0.5 ? -1 : 0 };
  res.sideEdge = res.side !== padPrev[2] ? res.side : 0;
  padPrev = [atk, dodge, res.side];
  return res;
}
function manualInput(pad) {
  // 画面の向きで動かす(上 = 画面の奥)
  let sx = (held('r') ? 1 : 0) - (held('l') ? 1 : 0), sy = (held('d') ? 1 : 0) - (held('u') ? 1 : 0);
  if (pad) { sx += pad.x; sy += pad.y; }
  const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; }
  return { mx: (sx + sy) * Math.SQRT1_2, mz: (-sx + sy) * Math.SQRT1_2, attack: pressAtk || held('atk') || !!pad?.atk, dodge: pressDodge || !!pad?.dodgeEdge };
}

let padSwallow = false, padMenu = false; // padMenu: 祭壇で押したボタンを、閉じたあとの攻撃にしない
function drain() {
  for (const ev of game.events) { view.event(ev, game); hud.event(ev); ev.theme = game.F.theme.id; sound.event(ev); }
  game.events.length = 0;
}
function update(dt) {
  const pad = readPad();
  if (intro) {
    // ゲームパッドは A / B で次へ、START でとばす
    if (pad) { if (pad.atkEdge || pad.dodgeEdge) intro.next(); if (pad.start) intro.skip(); if (pad.any) padSwallow = true; }
    intro.update(dt, sound.cue);
    if (intro.done) endIntro();
    return;
  }
  if (pad?.any) { hud.pad = pad.names; if (takeOver()) padSwallow = true; }
  if (!pad?.any) padSwallow = false;
  if (padSwallow && pad) { pad.atk = false; pad.dodgeEdge = false; }
  if (keys.size && !game.auto) lastInput = clock;
  if (game.menu && pad && !padSwallow && !game.auto) { if (pad.sideEdge) game.menuAct(pad.sideEdge < 0 ? 'left' : 'right'); if (pad.atkEdge) game.menuAct('buy'); else if (pad.dodgeEdge) game.menuAct('close'); padMenu = true; }
  if (padMenu && pad) { pad.dodgeEdge = false; if (!game.menu && !pad.atk) padMenu = false; pad.atk = false; }
  if (!game.auto && clock - lastInput > (game.menu ? 20 : RETURN_AFTER)) { game.auto = true; game.bot.path = null; game.bot.goal = null; game.progressT = 0; }
  const input = scripted || manualInput(pad);
  game.step(input);
  pressAtk = pressDodge = false;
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
  else { view.frame(game, dt); hud.draw(game, dt, view, { sound: sound.ready() }); }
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
    else if (name === 'input') { takeOver(); scripted = args.input || null; lastInput = clock + (args.hold || 0); }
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
  game, view, sound, get intro() { return intro; },
};

async function start() {
  try { await Promise.race([document.fonts.load('24px DotGothic16', '地下階倒した数'), new Promise(r => setTimeout(r, 800))]); } catch { /* 字がなくても動く */ }
  requestAnimationFrame(t => { last = t; loop(t); });
}
start();
