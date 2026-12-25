// sound.js — 音はぜんぶ計算で作る(こよみの audio.js の道具を流用)
import { bank, use, play, unlock, context, output, getMus, getLevel, mk, noise, env, lp, hp, bp, sine, ring, norm, mix, SR, BELL, METAL, WOOD, GLASS } from './audio-core.js';
import * as music from './music/player.js';

// 音の高さがすべる音(水滴・舌・鳴き声)
function glide(sec, f0, f1, dec, vib = 0, vf = 0) { const d = mk(sec); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; p += 6.283 * (f0 + (f1 - f0) * Math.min(1, t / sec) + vib * Math.sin(t * 6.283 * vf)) / SR; d[i] = Math.sin(p) * Math.min(1, t * 300) * Math.exp(-t / dec); } return d; }
const am = (d, f, depth = 0.5) => { for (let i = 0; i < d.length; i++) d[i] *= 1 - depth + depth * Math.sin(i / SR * 6.283 * f); return d; };
const grains = (sec, n, make, seed) => { const d = mk(sec); for (let i = 0; i < n; i++) { const t = ((i * 0.618 + seed * 0.13) % 1) * sec * 0.85, q = make(i); const o = Math.floor(t * SR); for (let j = 0; j < q.length && o + j < d.length; j++) d[o + j] += q[j] * (1 - t / sec); } return d; };

bank('depth', {
  // 御幣の杖: 紙垂のしゃらり
  shide: () => norm(grains(0.2, 14, i => env(hp(noise(mk(0.025), 100 + i), 3800), 0.002, 0.02), 1), 0.2),
  suzuhit: () => norm(mix(ring(mk(0.5), 3150, GLASS, 0.6, 0, 0.09), ring(mk(0.5), 4200, GLASS, 0.4, 0.02, 0.12)), 0.16),
  drip: () => norm(mix(glide(0.25, 700, 1500, 0.05), mix(mk(0.11), glide(0.2, 900, 1800, 0.03))), 0.2),
  splash: () => norm(mix(env(bp(noise(mk(0.35), 40), 1400, 0.6), 0.005, 0.3, 2), grains(0.35, 7, i => glide(0.06, 600 + i * 90, 1500 + i * 90, 0.02), 3)), 0.3),
  wind: () => { const d = bp(noise(mk(3.4), 41), 340, 2.2); am(d, 0.45, 0.4); return norm(env(d, 1.2, 2.2, 1.4), 0.3); },
  rumble: () => { const d = lp(noise(mk(3.6), 42), 130); am(d, 9, 0.35); return norm(env(mix(d, sine(mk(3.6), 38, 0.25, 0, 2.5)), 0.5, 3.1, 1.3), 0.7); },
  crack: () => norm(mix(env(bp(noise(mk(0.5), 43), 1700, 0.6), 0.001, 0.12), grains(0.5, 16, i => ring(mk(0.08), 240 + (i * 173) % 900, WOOD, 1, 0, 0.012), 5), sine(mk(0.5), 70, 1, 0, 0.1)), 0.62),
  stones: () => norm(grains(2.2, 46, i => env(lp(noise(mk(0.09), 200 + i), 500 + (i % 5) * 260), 0.002, 0.07), 7), 0.45),
  youki: () => norm(env(mix(glide(2.6, 110, 164, 3, 3, 5), glide(2.6, 116.5, 174, 3, 4, 6.3), am(bp(noise(mk(2.6), 44), 900, 5), 7, 0.6)), 0.9, 1.7, 1.2), 0.42),
  // 主の技
  rattlebig: () => norm(grains(0.8, 24, i => ring(mk(0.1), 190 + (i * 97) % 520, WOOD, 1, 0, 0.02), 9), 0.45),
  croak: () => norm(env(am(mix(glide(0.7, 96, 70, 0.6), glide(0.7, 192, 141, 0.4), lp(noise(mk(0.7), 45), 300)), 27, 0.9), 0.04, 0.66, 1.3), 0.55),
  tongue: () => norm(mix(glide(0.22, 250, 1300, 0.1), env(bp(noise(mk(0.22), 46), 900, 1), 0.01, 0.18)), 0.4),
  grind: () => norm(env(am(mix(lp(noise(mk(0.9), 47), 420), ring(mk(0.9), 118, WOOD, 0.5, 0, 0.4)), 31, 0.6), 0.15, 0.7, 1.2), 0.5),
  bigblade: () => norm(mix(env(bp(noise(mk(0.5), 48), 800, 0.8), 0.16, 0.3, 1.5), ring(mk(0.7), 520, METAL, 0.3, 0.18, 0.12)), 0.45),
  chitter: () => norm(grains(0.7, 34, i => env(bp(noise(mk(0.02), 300 + i), 2600 + (i % 7) * 300, 3), 0.001, 0.015), 11), 0.3),
  fire: () => norm(mix(env(lp(noise(mk(0.7), 49), 1100), 0.05, 0.6, 1.6), grains(0.7, 18, i => env(hp(noise(mk(0.015), 400 + i), 2800), 0.001, 0.012), 13)), 0.42),
  hiss: () => norm(env(am(hp(noise(mk(1.1), 50), 3200), 19, 0.25), 0.25, 0.85, 1.5), 0.3),
  spit: () => norm(mix(env(bp(noise(mk(0.2), 51), 1500, 1.2), 0.004, 0.16), glide(0.2, 420, 160, 0.06)), 0.34),
  hydra: () => { const a = lp(bp(noise(mk(2.2), 52), 240, 0.8), 1200); am(a, 17, 0.45); return norm(env(mix(a, glide(2.2, 92, 58, 2, 5, 9), glide(2.2, 138, 80, 1.4, 8, 13), hp(noise(mk(2.2), 53, 0.12), 4000)), 0.18, 2, 1.3), 0.7); },
  fall: () => norm(mix(env(lp(noise(mk(1.8), 54), 380), 0.01, 1.7, 1.6), sine(mk(1.8), 44, 1.2, 0, 0.5), grains(1.8, 20, i => ring(mk(0.1), 150 + (i * 61) % 300, WOOD, 0.4, 0, 0.03), 15)), 0.72),
  heart: () => norm(mix(sine(mk(0.6), 56, 1, 0, 0.07), sine(mk(0.6), 52, 0.7, 0.19, 0.07)), 0.4),
  appear: () => norm(mix(ring(mk(2.4), 110, BELL, 1, 0, 0.9), ring(mk(2.4), 116.5, BELL, 0.7, 0, 0.8), env(lp(noise(mk(0.8), 55), 600), 0.3, 0.5, 1.4)), 0.55),
  eat: () => norm(mix(env(bp(noise(mk(0.1), 56), 1500, 1), 0.003, 0.07), mix(mk(0.16), env(bp(noise(mk(0.26), 57), 1200, 1), 0.16, 0.08))), 0.3),
  hop: () => norm(glide(0.2, 320, 760, 0.09), 0.2),
  step: () => norm(mix(sine(mk(0.12), 82, 1, 0, 0.025), env(bp(noise(mk(0.1), 5), 900, 0.8), 0.002, 0.06)), 0.16),
  swing: () => norm(env(bp(noise(mk(0.22), 7), 1800, 0.9), 0.05, 0.15, 1.6), 0.26),
  swing3: () => norm(mix(env(bp(noise(mk(0.34), 8), 1100, 0.8), 0.08, 0.24, 1.5), sine(mk(0.34), 110, 0.3, 0.06, 0.12)), 0.34),
  dart: () => norm(mix(env(bp(noise(mk(0.2), 81), 2600, 1.1), 0.004, 0.14, 1.5), env(sine(mk(0.12), 190, 0.8, 0, 0.04), 0.001, 0.09)), 0.4),
  fuse: () => norm(env(hp(noise(mk(0.9), 82), 3200), 0.03, 0.85, 1.1), 0.2),
  boom: () => norm(mix(sine(mk(1.4), 44, 1.3, 0, 0.4), env(lp(noise(mk(1.2), 83), 1300), 0.002, 1.0, 2), env(hp(noise(mk(0.3), 84), 1800), 0.001, 0.12)), 0.8),
  foxfire: () => norm(mix(env(lp(noise(mk(0.42), 71), 2100), 0.02, 0.36, 1.5), env(sine(mk(0.42), 520, 0.35, 0, 0.3), 0.01, 0.3, 1.6)), 0.34),
  flare: () => norm(env(lp(noise(mk(0.4), 17), 1400), 0.1, 0.28, 1.4), 0.34),
  hit: () => norm(mix(env(bp(noise(mk(0.12), 9), 2200, 0.7), 0.001, 0.07), sine(mk(0.16), 150, 1.1, 0, 0.04)), 0.45),
  heavy: () => norm(mix(env(lp(noise(mk(0.3), 10), 1600), 0.001, 0.18), sine(mk(0.4), 76, 1.3, 0, 0.11), ring(mk(0.4), 320, WOOD, 0.5, 0, 0.05)), 0.62),
  block: () => norm(mix(ring(mk(0.5), 640, METAL, 1, 0, 0.16), env(hp(noise(mk(0.05), 11), 3000), 0.001, 0.03)), 0.4),
  bones: () => { const d = mk(0.6); for (let i = 0; i < 9; i++) ring(d, 380 + (i * 137) % 700, WOOD, 0.7 - i * 0.05, i * 0.045 + (i % 3) * 0.012, 0.03); return norm(d, 0.42); },
  squeak: () => norm(mix(ring(mk(0.14), 2400, [[1, 1, 1], [1.52, 0.6, 0.6]], 1, 0, 0.03), ring(mk(0.14), 2900, [[1, 1, 1]], 0.7, 0.05, 0.03)), 0.18),
  ratdie: () => norm(mix(ring(mk(0.25), 1700, [[1, 1, 1], [1.43, 0.7, 0.7]], 1, 0, 0.05), env(lp(noise(mk(0.2), 12), 900), 0.002, 0.14)), 0.3),
  splat: () => norm(mix(env(lp(noise(mk(0.2), 13), 700), 0.005, 0.15), sine(mk(0.2), 190, 0.5, 0.02, 0.04)), 0.3),
  rattle: () => { const d = mk(0.4); for (let i = 0; i < 6; i++) ring(d, 700 + i * 50, WOOD, 0.6, i * 0.055, 0.015); return norm(d, 0.2); },
  growl: () => { const d = lp(bp(noise(mk(1), 19), 180, 1.1), 900); for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sin(i / 44100 * 6.283 * 23); return norm(env(d, 0.12, 0.85, 1.4), 0.5); },
  slam: () => norm(mix(sine(mk(1.2), 52, 1, 0, 0.3), env(lp(noise(mk(0.6), 20), 900), 0.002, 0.45), sine(mk(1.2), 81, 0.6, 0, 0.18)), 0.7),
  hurt: () => norm(mix(env(bp(noise(mk(0.2), 21), 600, 0.8), 0.001, 0.14), ring(mk(0.35), 233, WOOD, 0.9, 0, 0.09), ring(mk(0.35), 175, WOOD, 0.8, 0.06, 0.09)), 0.55),
  dodge: () => norm(env(lp(noise(mk(0.3), 22), 1100), 0.09, 0.2, 1.5), 0.24),
  coin: () => norm(mix(ring(mk(0.3), 1976, BELL, 0.8, 0, 0.07), ring(mk(0.3), 2637, BELL, 0.7, 0.05, 0.1)), 0.18),
  chest: () => norm(mix(env(bp(noise(mk(0.3), 23), 420, 2), 0.04, 0.22), ring(mk(0.9), 659, BELL, 0.6, 0.2, 0.3), ring(mk(0.9), 988, BELL, 0.5, 0.3, 0.3)), 0.34),
  potion: () => norm(mix(ring(mk(0.9), 523, BELL, 0.6, 0, 0.25), ring(mk(0.9), 659, BELL, 0.5, 0.09, 0.25), ring(mk(0.9), 784, BELL, 0.5, 0.18, 0.35)), 0.36),
  key: () => norm(mix(ring(mk(1.4), 1175, BELL, 0.7, 0, 0.4), ring(mk(1.4), 1568, BELL, 0.6, 0.1, 0.4), ring(mk(1.4), 2349, BELL, 0.4, 0.2, 0.5)), 0.38),
  unlock: () => norm(mix(ring(mk(1.4), 210, METAL, 1, 0, 0.12), ring(mk(1.4), 160, METAL, 0.9, 0.18, 0.2), env(lp(noise(mk(1.4), 24), 500), 0.3, 1, 1.4)), 0.55),
  stairs: () => { const d = mk(1.8); for (let i = 0; i < 6; i++) { const t = i * 0.24, k = 1 - i * 0.13; sine(d, 90 - i * 6, k, t, 0.05); ring(d, 190 - i * 12, WOOD, k * 0.5, t, 0.06); } return norm(d, 0.4); },
  buy: () => norm(mix(ring(mk(2.2), 587, BELL, 0.6, 0, 0.8), ring(mk(2.2), 784, BELL, 0.5, 0.15, 0.8), ring(mk(2.2), 1175, BELL, 0.45, 0.3, 1)), 0.42),
  death: () => norm(mix(ring(mk(2.6), 147, BELL, 0.9, 0, 1), ring(mk(2.6), 110, BELL, 0.9, 0.4, 1.1)), 0.5),
  crackle: () => norm(env(hp(noise(mk(0.03), 31), 2500), 0.001, 0.02), 0.2),
});

let ambient = null, started = false, nextCrackle = 0;
export function enable() {
  unlock(); use('depth');
  const ctx = context(); if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (started) return; started = true;
  const out = output();
  ambient = ctx.createGain(); ambient.gain.value = getLevel() / 6; ambient.connect(out);
  // 地下の低いうなり
  music.init(ctx, getMus(), out);
  const drone = ctx.createGain(); drone.gain.value = 0; drone.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 3); drone.connect(ambient);
  for (const [f, v] of [[46.25, 1], [46.7, 0.8], [69.3, 0.35], [92.5, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(drone); o.start(); }
  // 松明の燃える音
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.value = 0.035;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 7.3; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
  n.connect(f); f.connect(g); g.connect(ambient); n.start();
}
export const setAmbient = () => { if (ambient) ambient.gain.value = getLevel() / 6; };
export const ready = () => context()?.state === 'running';
const s = (n, v = 1, p = 1) => play(n, v, 'depth', p);
const later = (ms, f) => setTimeout(f, ms);
let nextAmb = 0, nextBeat = 0, song = null, wasDead = false;

// いまの場面に合う曲を決める。intro は導入の場面の曲
function wish(game, intro) {
  if (intro !== undefined) return intro ? { id: intro } : { id: null };
  const h = game.hero;
  if (h.state === 'dead') return { id: null, fade: 0.4 };
  if (h.state === 'clear') return { id: 'akatsuki', fade: 1.2 };
  const boss = game.enemies.find(e => e.type === 'boss' && e.awake && e.hp > 0);
  if (boss) return { id: boss.kind === 'hydra' ? 'hydra' : 'nushi', lv: boss.phase >= 2 ? 1 : 0, fade: 0.5 };
  if (game.F.final) return { id: 'kizashi' };
  return { id: game.F.theme.id, fade: 1.2 };
}
// 毎こま呼ぶ: 曲の切りかえと、場所の音
export function tick(game, intro) {
  if (!ready()) return;
  const t = performance.now(), w = wish(game, intro), dead = intro === undefined && game.hero.state === 'dead';
  music.want(w); song = w.id;
  if (dead && !wasDead) later(500, () => music.jingle('kieru'));
  wasDead = dead;
  if (intro !== undefined) return;
  if (t > nextCrackle) { s('crackle', (0.2 + Math.random() * 0.7) * (game.F.theme.id === 'forge' ? 1.5 : 1), 0.6 + Math.random()); nextCrackle = t + 60 + Math.random() * 320; }
  if (t > nextAmb) {
    const id = game.F.theme.id; nextAmb = t + (id === 'cells' ? 900 + Math.random() * 2200 : 6000 + Math.random() * 9000);
    if (id === 'cells') s('drip', 0.4 + Math.random() * 0.6, 0.7 + Math.random() * 0.8);
    else if (id === 'crypt') s(Math.random() < 0.6 ? 'wind' : 'bones', Math.random() < 0.6 ? 0.8 : 0.18, 0.8);
    else if (id === 'forge') s('fire', 0.3, 0.55);
    else if (id === 'halls') s(Math.random() < 0.7 ? 'wind' : 'stones', 0.4, 1);
    else s('youki', 0.45, 0.7);
  }
  const h = game.hero;
  if (h.hp > 0 && h.hp <= 3 && h.state !== 'clear' && t > nextBeat) { s('heart', 1.2); nextBeat = t + 900; }
}
export const state = () => ({ song, music: music.state() });
// 導入の場面の音
export const cue = (n, v, p) => s(n, v, p);
export function event(ev) {
  const cells = ev.theme === 'cells';
  switch (ev.type) {
    case 'step': s(cells ? 'splash' : 'step', cells ? 0.16 : 0.8, cells ? 1.5 : 1); break;
    case 'swing': s(ev.step === 2 ? 'swing3' : 'swing'); s('shide', ev.step === 2 ? 1.3 : 0.9, 1 + ev.step * 0.08); if (ev.step === 1) s('flare'); if (ev.step === 2) s('suzuhit'); break;
    case 'plate': s('block', 0.7, 0.5); break;
    case 'dart': s('dart', 0.9, 0.95 + Math.random() * 0.1); break;
    case 'dartend': s('block', 0.18, 1.6); break;
    case 'jetwarn': s('grind', 0.3, 1.5); break;
    case 'jet': s('fire', 1.1, 0.8); break;
    case 'fuse': s('fuse'); break;
    case 'boom': s('boom', 1.3); s('stones', 0.5, 1.2); break;
    case 'foxfire': s('foxfire', 0.9 + ev.lv * 0.05, 1.12 - ev.lv * 0.05); break;
    case 'fireend': if (ev.wall) s('flare', 0.7, 1.5); break;
    case 'hit': if (ev.fire) { s('flare', 0.9, 1.35); s('hit', 0.45, 1.2); if (ev.kind === 'rat') s('squeak', 0.7, 1.15); break; } s(ev.heavy ? 'heavy' : 'hit'); s('suzuhit', 0.5, ev.heavy ? 0.8 : 1.1); if (ev.kind === 'rat') s('squeak', 0.9, 1.15); if (ev.kind === 'slime') s('splat', 0.8); break;
    case 'block': s('block'); break;
    case 'kill':
      if (ev.kind === 'rat') s('ratdie'); else if (ev.kind === 'slime') s('splat', 1.2, 0.8);
      else if (ev.kind === 'boss') { s('fall', 1.3); later(350, () => s(ev.boss === 'hydra' ? 'hydra' : ev.boss === 'toad' ? 'croak' : ev.boss === 'worm' ? 'chitter' : ev.boss === 'golem' ? 'stones' : 'rattlebig', 1.2, 0.75)); if (ev.boss === 'hydra') { later(1100, () => s('fall', 1.2, 0.8)); later(1800, () => s('stones', 1.2)); } }
      else s('bones');
      break;
    case 'alert': if (ev.kind === 'skeleton') s('rattle'); else if (ev.kind === 'boss') s('growl'); else if (ev.kind === 'rat') s('squeak', 0.6); break;
    case 'squeak': s('squeak'); break;
    case 'telegraph': if (ev.boss) s(...(({ boneking: ['rattlebig', 1, 1], toad: ['croak', 0.9, 1.15], golem: ['grind', 1, 1], worm: ['chitter', 1.2, 1], hydra: ['hiss', 1.2, 1] })[ev.boss] || ['growl', 0.8, 1.2])); else s('rattle', 0.9, 1.3); break;
    case 'eswing': s('swing', 0.7, 0.7); break;
    case 'splat': s('splat', 0.6); break;
    case 'split': s('splat', 1, 1.3); break;
    case 'slam': s('slam'); s('stones', 0.35, 1.3); break;
    case 'sweep': if (ev.boss === 'golem') s('bigblade', 1.3); else s('swing3', 1.2, 0.6); break;
    case 'charge': s('swing3', 1.2, 0.6); s(ev.boss === 'worm' ? 'chitter' : 'grind', 1.2); break;
    case 'line': if (ev.boss === 'toad') s('tongue', 1.3); else { s('slam', 0.9, 1.2); s(ev.boss === 'golem' ? 'bigblade' : 'spit', 1.2, ev.boss === 'golem' ? 0.8 : 0.6); } break;
    case 'volley': if (ev.shot === 'bone') s('rattlebig', 0.9, 1.5); else if (ev.shot === 'water') { s('splash', 1.2); s('croak', 0.5, 1.5); } else if (ev.shot === 'venom') { s('spit', 1.3, 0.8); s('hiss', 0.7, 1.3); } else s('flare', 1.2, 1.3); break;
    case 'impact': if (ev.shot === 'fire') s('fire', 1.2, 1); else { s('splash', 1); s('hiss', 0.45, 1.5); } break;
    case 'recoil': s('flare', 0.6, 1.6); break;
    case 'hurt': s('hurt'); break;
    case 'dodge': s('dodge'); s('shide', 0.5, 0.8); break;
    case 'coin': s('coin', 0.9, 1 + Math.random() * 0.12); break;
    case 'chest': s('chest'); break;
    case 'potion': s('eat', 1.2); later(200, () => s('potion', 0.6)); break;
    case 'getpotion': s('potion'); break;
    case 'spikes': s('block', 0.35, 1.4); break;
    case 'key': s('key'); break;
    case 'unlock': s('unlock'); break;
    case 'stairs': s('stairs'); break;
    case 'buy': if (ev.bought.length) s('buy'); break;
    case 'menu': s('shide', 0.9); break;
    case 'menumove': s('step', 0.8, 1.6); break;
    case 'menuno': s('block', 0.5, 0.6); break;
    case 'menuclose': s('step', 0.8, 1.1); break;
    case 'death': s('death'); break;
    case 'intro': s('appear', 1.2); later(200, () => s(ev.boss === 'hydra' ? 'rumble' : 'stones', 1, ev.boss === 'hydra' ? 1 : 1.3)); later(ev.dur * 600, () => s(({ boneking: 'rattlebig', toad: 'croak', golem: 'grind', worm: 'chitter', hydra: 'hydra' })[ev.boss], 1.4, 0.9)); break;
    case 'roar': s(ev.boss === 'hydra' ? 'hydra' : 'growl', 1.4, 0.9); s('slam'); s(({ boneking: 'rattlebig', toad: 'croak', golem: 'grind', worm: 'chitter' })[ev.boss] || 'hiss', 1.2); break;
    case 'ready': s('unlock'); later(500, () => s('key')); break;
    case 'clear': s('fire', 1.2, 0.8); s('buy'); later(600, () => s('key')); break;
  }
}
