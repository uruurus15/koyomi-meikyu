// bosses.js — 主 5 体の体と動き。どれもその階の舞台から生まれた姿。+x を向いて組み、update(e, time) で毎こま動かす
import * as THREE from 'three';
import { rimMaterial, group, eye } from './models.js';

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 9),
  cone: new THREE.ConeGeometry(1, 1, 8),
  dome: new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  rock: new THREE.DodecahedronGeometry(1, 0),
  ring: new THREE.TorusGeometry(1, 0.11, 6, 22, Math.PI * 1.5),
  link: new THREE.TorusGeometry(1, 0.3, 5, 10),
};
function part(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(G[geo], mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = Math.max(sx, sy, sz) > 0.12; parent.add(m); return m;
}
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const glowMat = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x100808, emissive: c, emissiveIntensity: k });

// いまの状態を、どの体でも使える数にする
function phase(e, introDur) {
  const A = e.atk, s = e.state;
  return {
    s, kind: A?.kind, A,
    intro: s === 'intro' ? clamp(e.t / introDur) : 1,
    wind: s === 'tele' ? smooth(e.t / A.dur) : 0, // 溜め 0→1
    hit: s === 'smash' ? smooth(e.t / 0.14) : 0, // 打ち込み 0→1
    back: s === 'recover' ? smooth(e.t / 0.8) : 0, // 戻り 0→1
    roar: s === 'roar' ? smooth(e.t / 0.3) * (1 - smooth((e.t - 0.9) / 0.3)) : 0,
    down: s === 'down' ? smooth(e.t / 1.2) : 0,
    walk: s === 'walk' ? 1 : 0,
  };
}
// 溜め → 打ち込み → 戻り の 3 つの姿勢をつなぐ値
const swing = (p, rest, windup, struck) => p.s === 'tele' ? lerp(rest, windup, p.wind) : p.s === 'smash' ? lerp(windup, struck, p.hit) : p.s === 'recover' ? lerp(struck, rest, p.back) : rest;

// ---------- 3 階: 墓所の骸骨王(骨の納骨堂) ----------
function boneking() {
  const root = new THREE.Group(), body = group(root);
  const bone = rimMaterial(0xb0a68c, 0x4a3878), old = rimMaterial(0x756a5a, 0x3c2e60), dark = new THREE.MeshBasicMaterial({ color: 0x0a0510 }), soul = glowMat(0xa050ff, 1.6), iron = rimMaterial(0x50505c, 0x7a6ac0, { metalness: 0.6, roughness: 0.4 }), gold = rimMaterial(0xa07c34, 0xd0b070, { metalness: 0.65, roughness: 0.4 }), robe = rimMaterial(0x4a1a2c, 0x804058), fur = rimMaterial(0x8a8078);
  // 骨の山
  const heap = group(root);
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.35 + (i % 7) * 0.13; part(heap, i % 4 ? 'cyl' : 'sph', i % 2 ? old : bone, Math.cos(a) * r, 0.05 + (i % 3) * 0.04, Math.sin(a) * r, i % 4 ? 0.04 : 0.11, i % 4 ? 0.4 : 0.1, i % 4 ? 0.04 : 0.11, i % 4 ? 1.4 : 0, a, i % 4 ? a * 2 : 0); }
  // 背骨と肋
  const torso = group(body, 0, 0.35, 0);
  for (let i = 0; i < 7; i++) { part(torso, 'rock', old, -0.18 - Math.sin(i * 0.45) * 0.14, i * 0.2, 0, 0.14, 0.09, 0.15, 0, i, 0); part(torso, 'cone', bone, -0.36 - Math.sin(i * 0.45) * 0.14, i * 0.2, 0, 0.05, 0.22, 0.05, 0, 0, 1.9); }
  for (let i = 0; i < 4; i++) { const y = 0.45 + i * 0.22, r = 0.42 + i * 0.07; part(torso, 'ring', bone, -0.02, y, 0, r, r, 0.7, Math.PI / 2 + 0.12, 0, -Math.PI * 0.75); }
  const heart = part(torso, 'rock', soul, 0, 0.85, 0, 0.17, 0.2, 0.17);
  part(torso, 'box', bone, 0.3, 0.8, 0, 0.07, 0.6, 0.1);
  // 頭
  const neck = group(torso, -0.05, 1.45, 0), head = group(neck, 0.22, 0.34, 0);
  part(head, 'sph', bone, -0.08, 0.08, 0, 0.45, 0.4, 0.43);
  part(head, 'box', bone, 0.26, -0.17, 0, 0.34, 0.22, 0.56);
  part(head, 'box', bone, 0.38, 0.2, 0, 0.14, 0.1, 0.72, 0, 0, -0.2);
  for (const s of [-1, 1]) { part(head, 'sph', dark, 0.34, 0.04, s * 0.22, 0.17, 0.18, 0.17); part(head, 'box', old, 0.42, 0.22, s * 0.22, 0.14, 0.07, 0.3, s * 0.3); part(head, 'rock', bone, 0.27, -0.12, s * 0.33, 0.13, 0.09, 0.11); }
  // さびた王冠と、ちぎれた王のマント
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = -0.08 + Math.cos(a) * 0.36, z = Math.sin(a) * 0.35; part(head, 'box', gold, x, 0.37, z, 0.06, 0.13, 0.2, 0, -a); if (i % 2 === 0) { part(head, 'cone', gold, x, 0.56, z, 0.065, 0.28, 0.065); part(head, 'rock', soul, x + Math.cos(a) * 0.04, 0.38, z + Math.sin(a) * 0.04, 0.04); } }
  for (let i = -3; i <= 3; i++) part(torso, 'box', robe, -0.46 + Math.abs(i) * 0.05, 0.62 - (i & 1) * 0.12, i * 0.17, 0.05, 1.35, 0.19, 0, i * 0.12, -0.12);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) part(torso, 'rock', fur, -0.22 + i * 0.05, 1.32 - i * 0.02, s * (0.12 + i * 0.12), 0.16, 0.12, 0.13);
  part(head, 'cone', dark, 0.44, -0.11, 0, 0.06, 0.13, 0.08, 0, 0, Math.PI);
  const eyes = [-1, 1].map(s => eye(head, 0xd090ff, 0.48, 0.03, s * 0.23, 0.075));
  const flames = [-1, 1].map(s => part(head, 'cone', soul, 0.42, 0.16, s * 0.19, 0.05, 0.22, 0.05));
  for (let i = -3; i <= 3; i++) part(head, 'cone', bone, 0.41 - Math.abs(i) * 0.015, -0.3, i * 0.075, 0.035, 0.12, 0.035, Math.PI);
  const jaw = group(head, -0.05, -0.28, 0);
  part(jaw, 'box', old, 0.24, -0.16, 0, 0.5, 0.1, 0.46);
  for (const s of [-1, 1]) part(jaw, 'box', old, -0.02, -0.03, s * 0.26, 0.14, 0.3, 0.09, 0, 0, -0.3);
  for (let i = -3; i <= 3; i++) part(jaw, 'cone', bone, 0.45 - Math.abs(i) * 0.02, -0.07, i * 0.065, 0.03, 0.11, 0.03);
  // 腕
  const arms = [-1, 1].map(s => {
    const sh = group(torso, -0.05, 1.18, s * 0.55);
    part(sh, 'rock', old, 0, 0.04, s * 0.05, 0.22, 0.17, 0.2); part(sh, 'cone', bone, -0.05, 0.26, s * 0.1, 0.07, 0.34, 0.07, s * 0.6);
    part(sh, 'taper', bone, 0, -0.34, 0, 0.1, 0.66, 0.1, Math.PI);
    const el = group(sh, 0, -0.68, 0); part(el, 'sph', old, 0, 0, 0, 0.12);
    for (const q of [-0.05, 0.05]) part(el, 'cyl', bone, 0.3, -0.04, q, 0.042, 0.62, 0.042, 0, 0, Math.PI / 2 + 0.1);
    part(el, 'link', iron, 0.42, -0.06, 0, 0.11, 0.11, 0.16, 0, Math.PI / 2);
    const hand = group(el, 0.66, -0.1, 0); part(hand, 'rock', old, 0.05, 0, 0, 0.14, 0.09, 0.17);
    for (let i = -2; i <= 2; i++) { const f = group(hand, 0.14, 0, i * 0.065); part(f, 'cyl', bone, 0.13, 0, i * 0.02, 0.028, 0.26, 0.028, 0, -i * 0.15, Math.PI / 2); part(f, 'cone', bone, 0.32, -0.07, i * 0.045, 0.035, 0.22, 0.035, 0, 0, -2.0); }
    return { sh, el, s };
  });
  const wisps = [0, 1, 2, 3].map(() => part(root, 'rock', soul, 0, 1, 0, 0.07, 0.11, 0.07));
  return {
    root, mats: [bone, old, iron, gold, robe], light: 0x8a70b8, height: 3,
    update(e, t) {
      const p = phase(e, 2.6), rise = p.s === 'intro' ? smooth(p.intro / 0.8) : 1, br = Math.sin(t * 2.2) * 0.04;
      body.position.y = lerp(-2.6, 0, rise) - p.down * 0.75 + br + (p.kind === 'slam' ? swing(p, 0, 0.3, -0.25) : 0);
      heart.scale.setScalar((0.17 + Math.sin(t * 6) * 0.025 + p.roar * 0.08) * (1 - p.down));
      let lean = 0.14 + p.walk * Math.sin(e.walk * 3) * 0.06, nod = Math.sin(t * 1.4) * 0.05, open = 0.12 + Math.abs(Math.sin(t * 1.7)) * 0.08;
      if (p.kind === 'volley') { lean = swing(p, lean, -0.3, 0.4); nod = swing(p, nod, 0.45, -0.2); open = swing(p, open, 0.35, 1.0); }
      if (p.kind === 'slam') lean = swing(p, lean, -0.35, 0.75);
      if (p.roar) { lean = -0.25 * p.roar; nod = 0.4 * p.roar; open = 0.9 * p.roar; }
      if (p.s === 'intro') { open = p.intro > 0.7 ? 0.9 : 0.1; nod = p.intro > 0.7 ? 0.35 : -0.5; }
      torso.rotation.z = -lean - p.down * 0.9; neck.rotation.z = nod + (p.down ? 0 : Math.max(0, lean) * 0.85) - p.down * 0.5; // 前のめりでも顔は起こす
      jaw.rotation.z = -open; neck.rotation.y = Math.sin(t * 0.9) * 0.12 * (1 - p.wind);
      for (const { sh, el, s } of arms) {
        const pull = p.walk * Math.sin(e.walk * 3 + (s > 0 ? 0 : Math.PI));
        let ax = -s * 0.35, az = 0.55 + pull * 0.45 + br, ay = 0, ez = 0.35;
        if (p.kind === 'slam') { az = swing(p, az, 2.9, 0.9); ez = swing(p, ez, 0.7, -0.1); ax = swing(p, ax, -s * 0.15, -s * 0.2); }
        if (p.kind === 'sweep' && s > 0) { az = swing(p, az, 1.4, 1.35); ay = swing(p, 0, -1.7, 1.6); ax = swing(p, ax, -1.1, -0.2); ez = swing(p, ez, 0.5, 0.1); }
        if (p.kind === 'volley') az = swing(p, az, -0.3, 1.0);
        if (p.roar) { ax = lerp(ax, -s * 1.35, p.roar); az = lerp(az, 1.5, p.roar); }
        if (p.s === 'intro') { az = lerp(2.8, 0.55, smooth((p.intro - 0.5) * 2)); ax = -s * lerp(0.9, 0.35, p.intro); }
        if (p.down) { ax = lerp(ax, -s * 1.2, p.down); az = lerp(az, 0.2, p.down); ez = lerp(ez, 0, p.down); }
        sh.rotation.set(ax, ay, az); el.rotation.z = ez;
      }
      for (const ey of eyes) ey.scale.setScalar((p.wind > 0.3 || e.phase >= 2 ? 0.1 : 0.075) * (1 - p.down));
      flames.forEach((f, i) => { f.scale.set(0.05, (0.2 + Math.sin(t * 17 + i) * 0.07 + (e.phase >= 2 ? 0.16 : 0)) * (1 - p.down), 0.05); });
      wisps.forEach((w, i) => { const a = t * 1.3 + i * TAU / 4; w.position.set(Math.cos(a) * 1.15, (1.1 + Math.sin(t * 2 + i * 2) * 0.35) * rise, Math.sin(a) * 1.15); w.visible = !p.down; w.rotation.y = t * 3; });
      root.scale.setScalar(1.12);
    },
  };
}

// ---------- 6 階: 沈み牢の大ガエル(水に沈んだ牢) ----------
function toad() {
  const root = new THREE.Group(), body = group(root);
  const skin = rimMaterial(0x3a6258, 0x60c8d0, { roughness: 0.35 }), dark = rimMaterial(0x24423e, 0x4aa0b0, { roughness: 0.35 }), belly = rimMaterial(0xb8a878, 0x70c0b0, { roughness: 0.5 }), wart = rimMaterial(0x6a7a3c, 0x90d0a0), iron = rimMaterial(0x5c5450, 0x6a90b0, { metalness: 0.65, roughness: 0.45 }), mouth = rimMaterial(0x8a2c48, 0xd07090), moss = rimMaterial(0x4c7a30, 0x90e0a0);
  const trunk = group(body, 0, 0.55, 0);
  part(trunk, 'sph', skin, -0.2, 0.14, 0, 1.0, 0.62, 0.9, 0, 0, 0.14);
  part(trunk, 'sph', belly, 0.14, -0.08, 0, 0.82, 0.45, 0.76);
  part(trunk, 'sph', dark, -0.72, 0.1, 0, 0.55, 0.48, 0.7);
  // 背のいぼと苔
  for (let i = 0; i < 46; i++) { const u = (i * 0.618) % 1, v = (i * 0.381) % 1, a = lerp(-1.25, 1.25, v), x = lerp(-1.05, 0.35, u), r = Math.sqrt(Math.max(0, 1 - ((x + 0.2) / 1.0) ** 2)); part(trunk, 'sph', i % 5 ? wart : moss, x, 0.14 + Math.cos(a) * 0.62 * r + 0.14 * (x + 0.2), Math.sin(a) * 0.9 * r, 0.05 + (i % 4) * 0.025, 0.04 + (i % 3) * 0.02, 0.05 + (i % 4) * 0.025); }
  for (let i = 0; i < 6; i++) part(trunk, 'cone', moss, -0.75 + i * 0.2, 0.72 - Math.abs(i - 2) * 0.04, (i % 2 ? 0.1 : -0.1), 0.07, 0.3 + (i % 3) * 0.08, 0.07, (i % 2 ? 0.3 : -0.3), 0, 0.4);
  const head = group(trunk, 0.62, 0.22, 0);
  part(head, 'dome', skin, 0.05, -0.06, 0, 0.52, 0.42, 0.66);
  part(head, 'sph', mouth, 0.12, -0.1, 0, 0.42, 0.06, 0.56);
  const jaw = group(head, -0.18, -0.1, 0);
  part(jaw, 'dome', belly, 0.3, 0, 0, 0.5, 0.26, 0.62, Math.PI);
  part(jaw, 'sph', mouth, 0.3, -0.03, 0, 0.4, 0.05, 0.52);
  const sac = part(jaw, 'sph', belly, 0.3, -0.22, 0, 0.3, 0.2, 0.38);
  const eyes = [], lids = [];
  for (const s of [-1, 1]) {
    part(head, 'sph', dark, 0.06, 0.3, s * 0.36, 0.24, 0.22, 0.23);
    const ball = eye(head, 0xffc830, 0.17, 0.36, s * 0.4, 0.17); eyes.push(ball);
    part(head, 'box', new THREE.MeshBasicMaterial({ color: 0x140804 }), 0.335, 0.36, s * 0.41, 0.02, 0.06, 0.2);
    lids.push(part(head, 'dome', dark, 0.17, 0.37, s * 0.4, 0.19, 0.19, 0.19, 0, 0, 0.35));
    part(head, 'sph', dark, 0.5, 0.06, s * 0.12, 0.05, 0.03, 0.05);
    part(head, 'cone', belly, 0.46, -0.13, s * 0.3, 0.045, 0.14, 0.045, Math.PI);
  }
  const tongue = group(head, 0.3, -0.12, 0); const tg = part(tongue, 'cyl', mouth, 0.5, 0, 0, 0.09, 1, 0.14, 0, 0, Math.PI / 2), tip = part(tongue, 'sph', mouth, 1, 0, 0, 0.2, 0.12, 0.26);
  // 牢の首かせと、ちぎれた鎖
  for (let i = 0; i < 18; i++) { // ゆるく斜めにかかる
    const a = i / 18 * TAU, y = Math.cos(a), z = Math.sin(a), x = 0.3 - y * 0.16;
    part(trunk, 'box', iron, x, 0.1 + y * 0.56, z * 0.74, 0.2, 0.09, 0.27, a, 0, 0.25);
    if (i % 2 === 0) part(trunk, 'cone', iron, x, 0.1 + y * 0.66, z * 0.86, 0.06, 0.18, 0.06, a);
  }
  const chains = [-1, 1].map(s => { let p = group(trunk, 0.42, -0.1, s * 0.66); const links = []; for (let i = 0; i < 6; i++) { const l = group(p, 0, i ? -0.13 : 0, 0); part(l, 'link', iron, 0, -0.07, 0, 0.065, 0.085, 0.065, 0, i % 2 ? Math.PI / 2 : 0); links.push(l); p = l; } part(p, 'rock', iron, 0, -0.2, 0, 0.11); return links; });
  // 脚
  const legs = [];
  for (const [front, s] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
    const hip = group(body, front ? 0.42 : -0.62, front ? 0.55 : 0.52, s * (front ? 0.66 : 0.72));
    part(hip, 'sph', skin, 0, -0.06, 0, front ? 0.2 : 0.38, front ? 0.24 : 0.3, front ? 0.18 : 0.22);
    const knee = group(hip, front ? 0.06 : -0.3, front ? -0.3 : -0.14, s * 0.1);
    part(knee, 'taper', dark, front ? 0.05 : 0.22, -0.12, s * 0.02, 0.12, front ? 0.34 : 0.56, 0.12, 0, 0, front ? 0.35 : -1.2);
    const foot = group(knee, front ? 0.16 : 0.45, front ? -0.27 : -0.34, s * 0.04);
    for (let i = -2; i <= 2; i++) { part(foot, 'cyl', skin, 0.14, 0, i * 0.075, 0.035, 0.28, 0.035, 0, -i * 0.3, Math.PI / 2); part(foot, 'sph', belly, 0.28, 0, i * 0.11, 0.055, 0.035, 0.055); }
    legs.push({ hip, knee, front, s });
  }
  const drops = [0, 1, 2, 3, 4, 5].map(i => part(root, 'sph', glowMat(0x2870a0, 0.8), 0, 0, 0, 0.035, 0.07, 0.035));
  return {
    root, mats: [skin, dark, belly, wart, iron], light: 0x40b0d0, height: 2.2,
    update(e, t) {
      const p = phase(e, 2.6), rise = p.s === 'intro' ? smooth(p.intro / 0.6) : 1;
      const br = Math.sin(t * 2.4);
      let open = 0.06 + Math.max(0, br) * 0.04, puff = 1 + br * 0.14, pitch = 0, squash = 0, len = 0.001;
      if (p.kind === 'line') { pitch = swing(p, 0, 0.22, -0.16); open = swing(p, open, 0.1, 0.75); len = p.s === 'smash' ? lerp(0.1, p.A.len - 1.1, p.hit) : p.s === 'recover' ? Math.max(0.001, (p.A.len - 1.1) * (1 - p.back * 2)) : 0.001; puff = swing(p, puff, 1.7, 1); }
      if (p.kind === 'volley') { puff = swing(p, puff, 2.2, 0.8); open = swing(p, open, 0.15, 0.7); pitch = swing(p, 0, 0.3, -0.1); }
      if (p.kind === 'leap') { squash = p.s === 'tele' ? p.wind * 0.3 : p.s === 'smash' ? 0.34 * (1 - p.hit * 0.3) : p.s === 'recover' ? 0.24 * (1 - p.back) : 0; }
      const air = p.s === 'leap' ? clamp(e.hop / 1.2) : 0;
      if (p.roar) { open = 0.8 * p.roar; puff = 1 + 1.2 * p.roar; pitch = 0.35 * p.roar; }
      if (p.s === 'intro' && p.intro > 0.65) { open = 0.7; puff = 2; pitch = 0.3; }
      body.position.y = lerp(-1.9, 0, rise) - squash * 0.3 - p.down * 0.22;
      trunk.scale.set(1 + squash * 0.2, 1 - squash * 0.4 + br * 0.015 - p.down * 0.25, 1 + squash * 0.2);
      trunk.rotation.z = pitch - air * 0.2 + p.walk * Math.abs(Math.sin(e.walk * 4)) * 0.1;
      jaw.rotation.z = -open; sac.scale.set(0.3 * puff, 0.2 * puff, 0.38 * puff);
      tg.scale.y = len; tg.position.x = len / 2; tip.position.x = len; tongue.visible = len > 0.05; tongue.rotation.z = -trunk.rotation.z - (len > 0.05 ? 0.12 : 0);
      for (const { hip, knee, front, s } of legs) {
        const step = p.walk * Math.sin(e.walk * 4 + (front === (s > 0 ? 1 : 0) ? 0 : Math.PI));
        hip.rotation.set(-s * (squash * 0.35 + p.down * 0.5), 0, step * 0.3 + (front ? air * 0.8 : -air * 0.9));
        knee.rotation.z = -step * 0.3 + (front ? air * 0.4 : air * 1.3);
      }
      for (const c of chains) c.forEach((l, i) => { l.rotation.x = Math.sin(t * 2 - i * 0.6) * 0.07; l.rotation.z = Math.sin(t * 1.6 - i * 0.5) * 0.06 + air * 0.25; });
      const blink = (t % 3.4) < 0.12 || p.down > 0.5 || (p.s === 'intro' && p.intro < 0.5);
      for (const l of lids) { l.rotation.z = blink ? -1.35 : 0.35; l.position.x = blink ? 0.2 : 0.14; }
      for (const ey of eyes) ey.material.color.setHex(e.phase >= 2 ? 0xff5830 : 0xffc830);
      drops.forEach((d, i) => { const k = (t * 0.9 + i * 0.17) % 1; d.position.set(Math.cos(i * 2.1) * 0.9, (1.2 - k * k * 1.2) * rise, Math.sin(i * 2.1) * 0.9); d.visible = !p.down; });
      root.scale.setScalar(1.18);
    },
  };
}

// ---------- 9 階: 苔岩のゴーレム(古い大広間) ----------
function golem() {
  const root = new THREE.Group(), body = group(root);
  const stone = rimMaterial(0x86806f, 0x808890), deep = rimMaterial(0x57524c, 0x606878), moss = rimMaterial(0x57752e, 0xa0d080), rust = rimMaterial(0x5c4438, 0xd09060, { metalness: 0.4, roughness: 0.6 }), rune = glowMat(0x30d8c0, 1.5), wood = rimMaterial(0x4a3424);
  const pieces = []; // 登場で組み上がり、倒れると崩れる
  const rock = (parent, mat, x, y, z, sx, sy, sz, geo = 'rock') => { const m = part(parent, geo, mat, x, y, z, sx, sy, sz, (x * 7) % 0.4, (y * 5) % 0.5, 0); if (geo !== 'rock') m.rotation.set(0, 0, 0); pieces.push({ m, home: m.position.clone(), i: pieces.length }); return m; };
  const legs = [-1, 1].map(s => { const hip = group(body, 0, 1.05, s * 0.34); rock(hip, stone, 0, -0.24, 0, 0.23, 0.34, 0.23); const knee = group(hip, 0, -0.52, 0); rock(knee, deep, 0.02, -0.02, 0, 0.19, 0.16, 0.19); rock(knee, stone, 0, -0.25, 0, 0.2, 0.3, 0.2); rock(knee, deep, 0.11, -0.47, 0, 0.32, 0.12, 0.24, 'box'); rock(knee, rust, 0.17, -0.2, 0, 0.06, 0.4, 0.28, 'box'); return { hip, knee, s }; });
  const waist = group(body, 0, 1.1, 0);
  rock(waist, deep, 0, 0.05, 0, 0.36, 0.24, 0.45);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rock(waist, i % 2 ? stone : deep, Math.cos(a) * 0.3, -0.1, Math.sin(a) * 0.38, 0.14, 0.15, 0.15); }
  rock(waist, rust, 0, 0.12, 0, 0.4, 0.08, 0.48, 'cyl');
  const chest = group(waist, 0, 0.2, 0);
  rock(chest, stone, 0, 0.42, 0, 0.5, 0.5, 0.66);
  rock(chest, deep, -0.2, 0.55, 0, 0.4, 0.42, 0.55);
  for (const [y, z, r] of [[0.62, 0.34, 0.24], [0.62, -0.34, 0.24], [0.2, 0.22, 0.18], [0.2, -0.22, 0.18]]) rock(chest, y > 0.5 ? stone : deep, 0.3, y, z, 0.2, r, r);
  rock(chest, rust, 0.02, 0.42, 0, 0.52, 0.05, 0.68, 'cyl');
  const core = part(chest, 'rock', rune, 0.5, 0.45, 0, 0.11, 0.15, 0.11);
  for (const [y, z, r] of [[0.64, 0.25, 0.7], [0.3, -0.28, -0.5], [0.7, -0.2, 0.3], [0.2, 0.18, -0.9]]) part(chest, 'box', rune, 0.5, y, z, 0.025, 0.22, 0.03, r);
  for (let i = 0; i < 12; i++) part(chest, 'sph', moss, -0.15 + Math.cos(i * 2.3) * 0.3, 0.86 - (i % 3) * 0.05, Math.sin(i * 1.7) * 0.5, 0.11, 0.05, 0.13);
  const head = group(chest, 0.08, 1.02, 0);
  rock(head, stone, -0.04, 0.08, 0, 0.44, 0.42, 0.44, 'box'); rock(head, deep, 0.14, 0.2, 0, 0.2, 0.12, 0.5, 'box'); rock(head, deep, 0.17, 0.03, 0, 0.1, 0.2, 0.1, 'box'); rock(head, stone, 0.08, -0.13, 0, 0.32, 0.14, 0.36, 'box');
  rock(head, stone, -0.1, 0.3, 0.06, 0.2, 0.1, 0.22); for (const s of [-1, 1]) rock(head, deep, -0.06, 0.1, s * 0.25, 0.14, 0.18, 0.08);
  for (let i = 0; i < 4; i++) part(head, 'sph', moss, -0.16 + i * 0.08, 0.32, 0.12 - i * 0.1, 0.1, 0.05, 0.1);
  const eyes = [-1, 1].map(s => eye(head, 0x60ffe0, 0.23, 0.06, s * 0.1, 0.05));
  const arms = [-1, 1].map(s => {
    const sh = group(chest, 0, 0.72, s * 0.78);
    rock(sh, stone, 0, 0.1, s * 0.12, 0.36, 0.3, 0.32); rock(sh, deep, -0.06, 0.32, s * 0.06, 0.2, 0.16, 0.2); rock(sh, stone, 0.12, 0.24, s * 0.26, 0.15, 0.14, 0.14); part(sh, 'sph', moss, -0.02, 0.4, s * 0.12, 0.2, 0.06, 0.18); part(sh, 'box', rune, 0.33, 0.1, s * 0.14, 0.02, 0.2, 0.03, s * 0.5);
    rock(sh, stone, 0, -0.25, 0, 0.17, 0.27, 0.17);
    const el = group(sh, 0, -0.52, 0); rock(el, stone, 0.22, -0.02, 0, 0.3, 0.18, 0.18); rock(el, rust, 0.24, 0.02, s * 0.14, 0.34, 0.22, 0.07, 'box');
    const hand = group(el, 0.55, -0.02, 0); rock(hand, deep, 0, 0, 0, 0.14, 0.13, 0.14);
    return { sh, el, hand, s };
  });
  // 柱を折って作った大槌
  const maul = group(arms[1].hand, 0.02, 0, -0.04);
  part(maul, 'cyl', wood, 0.62, 0, 0, 0.06, 1.9, 0.06, 0, 0, Math.PI / 2); for (const x of [0.2, 0.9]) rock(maul, rust, x, 0, 0, 0.1, 0.17, 0.17, 'box');
  rock(maul, stone, 1.66, 0, 0, 0.5, 0.95, 0.5, 'box'); for (const y of [-0.3, 0.3]) rock(maul, rust, 1.66, y, 0, 0.55, 0.1, 0.55, 'box'); for (const y of [-0.52, 0.52]) rock(maul, deep, 1.66, y, 0, 0.42, 0.14, 0.42, 'box');
  for (const z of [-0.26, 0.26]) part(maul, 'box', rune, 1.66, 0, z, 0.06, 0.34, 0.02, 0, 0, 0.5);
  return {
    root, mats: [stone, deep, moss, rust], light: 0xa0d0c4, height: 3.2,
    update(e, t) {
      const p = phase(e, 2.6), br = Math.sin(t * 1.8) * 0.02;
      for (const q of pieces) { // 散らばった岩が集まって組み上がる
        const k = p.s === 'intro' ? smooth((p.intro - 0.05 - (q.i % 17) * 0.022) / 0.3) : p.down ? 1 - p.down : 1, a = q.i * 2.39;
        const off = (1 - k) * (1.2 + (q.i % 5) * 0.3);
        q.m.position.set(q.home.x + Math.cos(a) * off, q.home.y - (1 - k) * (p.down ? (q.i % 4) * 0.35 : 1.6), q.home.z + Math.sin(a) * off);
      }
      const w = e.walk * 3.2;
      for (const { hip, knee, s } of legs) { const st = p.walk * Math.sin(w + (s > 0 ? 0 : Math.PI)); hip.rotation.z = st * 0.5 + (p.s === 'charge' ? s * 0.55 : 0) - p.down * 0.7; knee.rotation.z = -Math.max(0, p.walk * Math.cos(w + (s > 0 ? 0 : Math.PI))) * 0.5 + p.down * 1.1; }
      body.position.y = p.walk * Math.abs(Math.cos(w)) * 0.07 + br - p.down * 0.5;
      let lean = 0.05, twist = 0, spin = 0, a0 = 0.45, a1 = 0.05, x0 = -0.35, x1 = 0.3, e1 = 0.1, y1 = 0, blade = -0.75;
      if (p.kind === 'line') { a1 = swing(p, a1, 3.1, 0.55); e1 = swing(p, e1, 0.5, 0); x1 = swing(p, x1, -0.1, -0.35); a0 = swing(p, a0, 2.7, 0.5); x0 = swing(p, x0, 0.55, 0.5); lean = swing(p, lean, -0.3, 0.55); blade = swing(p, blade, 0.3, -0.25); }
      if (p.kind === 'sweep') { a1 = swing(p, a1, 1.45, 1.45); y1 = swing(p, y1, -1.5, 1.2); e1 = swing(p, e1, 0.2, 0); twist = swing(p, 0, -1.1, 0.4); spin = p.s === 'smash' ? p.hit * TAU : 0; blade = swing(p, blade, 0, 0); x0 = swing(p, x0, -1.3, -1.1); }
      if (p.kind === 'charge') { lean = p.s === 'charge' ? 0.6 : p.s === 'tele' ? p.wind * 0.35 : 0.05; if (p.s === 'charge' || p.s === 'tele') { a1 = 1.3; e1 = 0.15; blade = -0.05; } }
      if (p.roar) { a1 = lerp(a1, 3.0, p.roar); a0 = lerp(a0, 1.5, p.roar); x0 = lerp(x0, 1.3, p.roar); lean = -0.2 * p.roar; blade = 0.1; }
      if (p.s === 'intro') { const q = smooth((p.intro - 0.7) / 0.15); a1 = lerp(0.05, 3.0, q); blade = lerp(-0.75, 0.1, q); x0 = lerp(-0.35, -1.0, q); lean = -0.12 * q; }
      if (p.down) { lean = 0.75 * p.down; a1 = 0.2; a0 = 0.2; }
      waist.rotation.y = twist; body.rotation.y = -spin; chest.rotation.z = -lean; head.rotation.z = p.roar * 0.3 - p.down * 0.5; head.rotation.y = Math.sin(t * 0.7) * 0.1 - twist * 0.7;
      arms[0].sh.rotation.set(-x0, 0, a0 + p.walk * Math.sin(w) * 0.2 + br); arms[0].el.rotation.z = 0.4;
      arms[1].sh.rotation.set(x1 * -1, y1, a1 + br); arms[1].el.rotation.z = e1; maul.rotation.z = blade;
      const hot = e.phase >= 2;
      rune.emissive.setHex(hot ? 0xff5028 : 0x30d8c0); rune.emissiveIntensity = (p.down ? 1.5 * (1 - p.down) : p.s === 'intro' ? (p.intro > 0.65 ? 2 : 0.1) : 1.1 + p.wind * 1.4 + Math.sin(t * 3) * 0.3);
      for (const ey of eyes) { ey.material.color.setHex(hot ? 0xff7040 : 0x60ffe0); ey.scale.setScalar(p.down > 0.4 || (p.s === 'intro' && p.intro < 0.65) ? 0 : 0.05 + p.wind * 0.02); }
      core.rotation.y = t * 2;
      root.scale.setScalar(1.05);
    },
  };
}

// ---------- 12 階: 溶岩の大ワーム(残り火の鍛冶場) ----------
function worm() {
  const root = new THREE.Group();
  const crust = rimMaterial(0x3a302e, 0xc06840, { roughness: 0.95 }), plate = rimMaterial(0x57402f, 0xd08050, { roughness: 0.9 }), flesh = rimMaterial(0x6a2a20, 0xff8050, { roughness: 0.4 }), tooth = rimMaterial(0xd8c49a, 0xffa860), lava = glowMat(0xff5a10, 1.5);
  const N = 15, GAP = 0.34, segs = [];
  for (let i = 0; i < N; i++) { // 冷えた岩の節。すき間から溶岩がのぞく
    const s = group(root), k = 1.18 - (i / N) ** 1.6 * 0.72, inner = group(s);
    part(inner, 'sph', lava, -0.1, 0, 0, 0.2, 0.31 * k, 0.33 * k);
    part(inner, 'sph', i % 2 ? crust : flesh, 0.04, 0, 0, 0.2, 0.36 * k, 0.4 * k);
    for (let q = 0; q < 7; q++) { const a = (q - 3) * 0.52 + (i % 2) * 0.2, y = Math.cos(a), z = Math.sin(a); part(inner, 'rock', (q + i) % 3 ? crust : plate, 0.03, y * 0.34 * k, z * 0.38 * k, 0.17, 0.11 * k, 0.15 * k, a); if (q % 2 && i % 2) part(inner, 'cone', plate, -0.03, y * 0.48 * k, z * 0.52 * k, 0.06 * k, 0.24 * k, 0.06 * k, a, 0, 0.5); }
    segs.push({ s, inner, legs: [], k });
  }
  part(segs[N - 1].inner, 'cone', crust, -0.3, 0, 0, 0.16, 0.6, 0.16, 0, 0, Math.PI / 2);
  // 頭: まるい口が四つに割れて開く
  const head = group(segs[0].inner, 0.2, 0.04, 0);
  part(head, 'sph', crust, 0, 0, 0, 0.32, 0.46, 0.5); part(head, 'cyl', lava, 0.24, 0, 0, 0.27, 0.1, 0.27, 0, 0, Math.PI / 2); part(head, 'cyl', flesh, 0.22, 0, 0, 0.34, 0.12, 0.36, 0, 0, Math.PI / 2);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; part(head, 'cone', tooth, 0.31, Math.cos(a) * 0.27, Math.sin(a) * 0.28, 0.035, 0.18, 0.035, a + Math.PI); }
  const jaws = [0, 1, 2, 3].map(i => {
    const turn = group(head, 0.12, 0, 0); turn.rotation.x = i * Math.PI / 2 + Math.PI / 4; const j = group(turn, 0, 0.36, 0);
    part(j, 'rock', plate, 0.2, 0.05, 0, 0.3, 0.13, 0.27); part(j, 'rock', crust, 0.42, -0.02, 0, 0.2, 0.1, 0.18, 0, 0, -0.3); part(j, 'sph', flesh, 0.24, -0.05, 0, 0.26, 0.07, 0.2); part(j, 'cone', tooth, 0.62, -0.13, 0, 0.065, 0.3, 0.065, 0, 0, -2.1);
    for (const z of [-1, 1]) for (let q = 0; q < 2; q++) part(j, 'cone', tooth, 0.24 + q * 0.16, -0.14, z * (0.14 - q * 0.04), 0.03, 0.15, 0.03, Math.PI);
    part(j, 'cone', plate, 0.02, 0.18, 0, 0.08, 0.36, 0.08, 0, 0, 0.8); return j;
  });
  const eyes = []; for (const q of [-1, 1]) for (const y of [0, 1]) eyes.push(eye(head, 0xffd040, 0.1 - y * 0.05, 0.36 + y * 0.06, q * (0.26 - y * 0.13), 0.05));
  const trail = []; let last = null;
  return {
    root, world: true, mats: [crust, plate, flesh, tooth], light: 0xff6020, height: 2,
    update(e, t) {
      const p = phase(e, 2.6);
      if (!trail.length) for (let i = 0; i < N + 2; i++) trail.push({ x: e.x - Math.cos(e.dir) * i * GAP, z: e.z - Math.sin(e.dir) * i * GAP });
      if (Math.hypot(e.x - trail[0].x, e.z - trail[0].z) > 0.05) { trail.unshift({ x: e.x, z: e.z }); if (trail.length > 220) trail.pop(); }
      // 通った道の上に、節を等間かくで置く
      let j = 0, acc = 0, ax = e.x, az = e.z, bx = trail[0].x, bz = trail[0].z, ang = e.dir;
      segs.forEach((sg, i) => {
        const want = i * GAP;
        let len = Math.hypot(bx - ax, bz - az);
        while (acc + len < want && j < trail.length - 1) { acc += len; ax = bx; az = bz; j++; bx = trail[j].x; bz = trail[j].z; len = Math.hypot(bx - ax, bz - az); }
        const u = len > 0 ? clamp((want - acc) / len) : 0;
        let x = lerp(ax, bx, u), z = lerp(az, bz, u);
        if (len > 0.001) ang = Math.atan2(az - bz, ax - bx);
        let face = i ? ang : e.dir, y = 0.42 * sg.k + Math.sin(t * 5 - i * 0.7) * 0.025, pitch = 0;
        const front = Math.max(0, 1 - i / 6);
        if (p.kind === 'rain' || p.roar) { const q = p.roar || swing(p, 0, 1, 0.7); y += front * front * 1.5 * q; pitch = front * 1.0 * q; x += Math.cos(e.dir) * -front * 0.3 * q; z += Math.sin(e.dir) * -front * 0.3 * q; }
        if (p.kind === 'charge' && p.s === 'tele') { y += front * 0.5 * p.wind; x -= Math.cos(e.dir) * p.wind * 0.35; z -= Math.sin(e.dir) * p.wind * 0.35; }
        if (p.kind === 'sweep' && i) { // 頭を芯に、とぐろで周りを打つ
          const q = p.s === 'tele' ? p.wind * 0.6 : p.s === 'smash' ? 1 : p.s === 'recover' ? 1 - p.back : 0;
          if (q > 0) { const spin = p.s === 'smash' ? p.hit * 4.5 : p.s === 'recover' ? 4.5 : 0, a = e.dir + Math.PI * 0.6 + i * 0.36 + spin, r = 0.5 + i * 0.14; x = lerp(x, e.x + Math.cos(a) * r, q); z = lerp(z, e.z + Math.sin(a) * r, q); face = a - Math.PI / 2; }
        }
        if (p.s === 'intro') { const q = smooth((p.intro - i * 0.035) / 0.3); y = lerp(-1.2, y, q) + Math.sin(q * Math.PI) * 0.7; if (p.intro > 0.7) { y += front * front * 1.3; pitch = front * 0.9; } }
        if (p.down) y = lerp(y, 0.18 * sg.k, p.down);
        sg.s.position.set(x, y, z); sg.s.rotation.y = -face; sg.inner.rotation.z = pitch; sg.inner.rotation.x = p.down * (i % 2 ? 0.5 : -0.35);
        for (const { l, q } of sg.legs) { const w = e.walk * 7 - i * 0.9 + (q > 0 ? 0 : 1.6), mv = e.state === 'walk' || e.state === 'charge' ? 1 : 0.25; l.rotation.y = Math.sin(mv > 0.5 ? w : t * 3 - i) * 0.45 * mv * (1 - p.down); l.rotation.x = -q * Math.max(0, Math.cos(w)) * 0.25 * mv; }
      });
      const open = p.roar ? p.roar * 0.7 : p.s === 'tele' ? 0.2 + p.wind * 0.5 : p.s === 'smash' ? -0.15 : 0.15 + Math.sin(t * 4) * 0.1;
      for (const j of jaws) j.rotation.z = open;
      segs.forEach((sg, i) => { const w = 1 + Math.sin(t * 6 - i * 0.9) * 0.07 * (1 - p.down); sg.inner.scale.set(1 / w, w, w); }); // 節をちぢめて這う
      lava.emissive.setHex(e.phase >= 2 ? 0xffb020 : 0xff5a10); lava.emissiveIntensity = (1.2 + Math.sin(t * 4) * 0.3 + p.wind * 1.5) * (1 - p.down * 0.9);
      for (const ey of eyes) ey.scale.setScalar(p.down > 0.5 ? 0 : 0.05);
    },
  };
}

// ---------- 15 階: 奈落のヒュドラ。傷を負うほど首が増える(5 → 7 → 9) ----------
function hydra() {
  const root = new THREE.Group();
  const scale = rimMaterial(0x2c4636, 0x70a078, { roughness: 0.72 }), scale2 = rimMaterial(0x3e5434, 0x90a868, { roughness: 0.75 }), belly = rimMaterial(0xa39468, 0xb0a870), horn = rimMaterial(0xcfc2a0, 0xa0a890), fin = rimMaterial(0x7c3428, 0xc06848), maw = glowMat(0x801820, 1), venom = glowMat(0x80ff60, 1.4);
  // 胴: 四つ脚の大きなとかげ
  const trunk = group(root);
  part(trunk, 'sph', scale, -0.35, 0.95, 0, 1.15, 0.68, 0.88); part(trunk, 'sph', scale2, 0.35, 1.05, 0, 0.72, 0.62, 0.9); part(trunk, 'sph', belly, 0.2, 0.75, 0, 0.92, 0.5, 0.72); part(trunk, 'sph', scale, -1.05, 0.8, 0, 0.7, 0.5, 0.65);
  for (let i = 0; i < 5; i++) part(trunk, 'box', belly, 0.98 - Math.abs(i - 2) * 0.05, 0.4 + i * 0.17, 0, 0.1, 0.1, 0.72 - Math.abs(i - 2) * 0.09, 0, 0, 0.15);
  for (let i = 0; i < 40; i++) { const u = (i * 0.618) % 1, v = (i * 0.381) % 1, a = lerp(-1.3, 1.3, v), x = lerp(-1.35, 0.6, u), r = Math.sqrt(Math.max(0.05, 1 - ((x + 0.35) / 1.2) ** 2)); part(trunk, 'rock', i % 2 ? scale : scale2, x, 0.95 + Math.cos(a) * 0.68 * r, Math.sin(a) * 0.88 * r, 0.12, 0.06, 0.12, a); }
  for (let i = 0; i < 8; i++) { part(trunk, 'cone', fin, 0.25 - i * 0.22, 1.72 - i * i * 0.014, 0, 0.13, 0.44 - Math.abs(i - 3) * 0.04, 0.035, 0, 0, 0.45); }
  for (let i = 0; i < 46; i++) { const u = (i + 0.5) / 46, th = Math.acos(1 - u * 1.25), ph = i * 2.4, y = Math.cos(th), x = -Math.abs(Math.sin(th) * Math.cos(ph)), z = Math.sin(th) * Math.sin(ph); const q = part(trunk, 'rock', i % 3 ? scale2 : scale, -1.05 + x * 0.69, 0.8 + y * 0.49, z * 0.64, 0.13, 0.05, 0.14); q.lookAt(q.position.x + x, q.position.y + y, q.position.z + z); q.rotateX(Math.PI / 2); } // 腰のうろこ
  for (let i = 0; i < 9; i++) for (const sd of [-1, 0, 1]) { const x = 0.3 - i * 0.2, top = 1.62 - Math.max(0, i - 3) ** 2 * 0.013; if (sd === 0 || i % 2) part(trunk, 'cone', horn, x, top - Math.abs(sd) * 0.13, sd * 0.36, 0.07, sd ? 0.22 : 0.36 - Math.abs(i - 4) * 0.025, 0.07, sd * 0.5, 0, 0.5); }
  const legs = [[0.45, 1, 1], [0.45, -1, 1], [-0.95, 1, 0], [-0.95, -1, 0]].map(([x, sd, front]) => {
    const hip = group(trunk, x, 0.85, sd * 0.78); part(hip, 'sph', scale2, 0, 0, sd * 0.05, 0.36, 0.42, 0.28); part(hip, 'taper', scale, 0.1, -0.42, sd * 0.16, 0.2, 0.55, 0.2, Math.PI);
    const foot = group(hip, 0.2, -0.74, sd * 0.2); part(foot, 'sph', scale2, 0, 0, 0, 0.26, 0.12, 0.22); for (let i = -1; i <= 1; i++) part(foot, 'cone', horn, 0.27, -0.02, i * 0.13, 0.05, 0.2, 0.05, 0, -i * 0.3, -Math.PI / 2 - 0.25); return { hip, sd, front };
  });
  // 太い尾
  const tail = [...Array(12)].map((_, i) => { const g = group(root), r = 0.42 - i * 0.031; part(g, 'sph', i % 2 ? scale : scale2, 0, 0, 0, r * 1.15, r, r); part(g, 'cone', i > 9 ? horn : fin, 0, r + 0.08, 0, 0.07, 0.28 - i * 0.012, 0.03, 0, 0, 0.5); if (i === 11) for (const q of [-1, 1]) part(g, 'cone', horn, -0.05, 0, q * 0.12, 0.045, 0.34, 0.045, q * 1.2, 0, 0.4); return g; });
  // 九つの首。はじめは五つだけ出ている
  const N = 16, X = new THREE.Vector3(1, 0, 0), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  const necks = [...Array(9)].map((_, k) => {
    const segs = [];
    for (let i = 0; i < N; i++) {
      const g = group(root), r = 0.23 - i * 0.0065;
      part(g, 'sph', k % 2 ? scale : scale2, 0, 0, 0, r * 1.25, r, r);
      part(g, 'sph', belly, 0.02, -r * 0.45, 0, r * 0.95, r * 0.62, r * 0.78);
      if (i % 2 === 1) part(g, 'cone', fin, -0.04, r + 0.05, 0, 0.09, 0.2 - i * 0.004, 0.025, 0, 0, 0.55);
      segs.push(g);
    }
    const head = group(root);
    part(head, 'sph', k % 2 ? scale : scale2, 0.02, 0.02, 0, 0.3, 0.22, 0.25);
    part(head, 'box', k % 2 ? scale2 : scale, 0.34, 0.04, 0, 0.42, 0.13, 0.26, 0, 0, -0.08);
    part(head, 'sph', k % 2 ? scale2 : scale, 0.54, 0.02, 0, 0.11, 0.08, 0.14);
    const eyes = [-1, 1].map(s => eye(head, 0xff3050, 0.22, 0.1, s * 0.18, 0.062));
    for (const s of [-1, 1]) { part(head, 'box', scale, 0.24, 0.18, s * 0.17, 0.24, 0.05, 0.08, 0, s * 0.2, -0.25); part(head, 'taper', horn, -0.2, 0.24, s * 0.16, 0.065, 0.42, 0.065, s * 0.35, 0, 1.0); part(head, 'cone', horn, -0.46, 0.44, s * 0.23, 0.045, 0.3, 0.045, s * 0.2, 0, 1.45); for (let i = 0; i < 3; i++) part(head, 'cone', fin, -0.16 - i * 0.02, 0.08 - i * 0.12, s * (0.26 - i * 0.02), 0.09, 0.34 - i * 0.05, 0.025, s * 0.8, 0, 1.4 + i * 0.25); part(head, 'sph', maw, 0.62, 0.06, s * 0.06, 0.022); part(head, 'cone', horn, 0.48, -0.08, s * 0.09, 0.028, 0.16, 0.028, Math.PI); }
    const jaw = group(head, 0.02, -0.08, 0);
    part(jaw, 'box', belly, 0.28, -0.05, 0, 0.5, 0.08, 0.22); part(jaw, 'box', maw, 0.28, 0, 0, 0.42, 0.02, 0.17);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) part(jaw, 'cone', horn, 0.3 + i * 0.09, 0.04, s * 0.09, 0.022, 0.09, 0.022);
    const side = k - 4, row = k % 2; // 扇のようにひろげる。奥と手前を交互に
    return { segs, head, jaw, eyes, k, side, row, ph: k * 1.7, cur: null, grow: k % 2 ? 0 : 1 };
  });
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  const bez = (u, out) => out.set(0, 0, 0).addScaledVector(P0, (1 - u) * (1 - u)).addScaledVector(P1, 2 * u * (1 - u)).addScaledVector(P2, u * u);
  let prevT = 0;
  return {
    root, mats: [scale, scale2, belly, horn, fin], light: 0x70c880, height: 4,
    update(e, t) {
      const p = phase(e, 4.6), dt = clamp(t - prevT, 0, 0.1); prevT = t;
      // 正面を打つ首
      const biter = 4;
      necks.forEach(n => {
        const want = n.k % 2 === 0 || e.phase >= 2 || ((n.k === 3 || n.k === 5) && e.hp < e.maxHp * 0.75) ? 1 : 0; n.grow += (want - n.grow) * (1 - Math.exp(-dt * 2.2)); // 傷を負うと首が生える
        const a = n.side * 0.42, sway = Math.sin(t * 1.3 + n.ph), sway2 = Math.cos(t * 1.7 + n.ph * 2);
        let ang = a, reach = 1.85 + n.row * 0.85 + sway2 * 0.12, high = 3.2 - Math.abs(n.side) * 0.16 - n.row * 1.35 + sway * 0.16, nose = -0.15, open = 0.08 + Math.max(0, Math.sin(t * 2 + n.ph)) * 0.12;
        const main = n.k === biter || n.k === biter - 1;
        if (p.kind === 'line' && main) { const off = n.k === biter ? 0.05 : -0.05; ang = swing(p, a, off, off * 2); reach = swing(p, reach, 0.5, p.A.len - 0.9 - (n.k === biter ? 0 : 0.7)); high = swing(p, high, 3.3, 0.7); open = swing(p, open, 0.9, 0.15); nose = swing(p, nose, 0.2, -0.1); }
        else if (p.kind === 'line') { reach *= 1 - 0.2 * (p.wind || 0); }
        if (p.kind === 'sweep') { const from = -p.A.arc / 2 + a * 0.3, to = p.A.arc / 2 + a * 0.3; ang = swing(p, a, from, to); reach = swing(p, reach, 2.2, p.A.r - 0.5 - n.row * 0.7); high = swing(p, high, 1.9, 0.75 + n.row * 0.25); open = swing(p, open, 0.5, 0.7); }
        if (p.kind === 'volley') { reach = swing(p, reach, 0.8, 2.5 + n.row * 0.5); high = swing(p, high, high + 0.5, high - 0.7); nose = swing(p, nose, 0.35, -0.3); open = swing(p, open, 0.25, 1.0); }
        if (p.kind === 'rain') { reach = swing(p, reach, 1.6 + n.row * 0.8, 1.8 + n.row * 0.8); high = swing(p, high, 3.8 - n.row * 1.6, 3.2 - n.row * 1.4); nose = swing(p, nose, 1.2, 0.5); open = swing(p, open, 0.9, 0.6); }
        if (p.kind === 'ring') { ang = swing(p, a, n.k / 9 * TAU, n.k / 9 * TAU); reach = swing(p, reach, 0.9, 2.5); high = swing(p, high, 2.8, 1.2); open = swing(p, open, 0.6, 1.0); }
        if (p.roar) { reach = lerp(reach, 1.3 + n.row * 0.5, p.roar); high = lerp(high, high + 0.8, p.roar); nose = lerp(nose, 0.8, p.roar); open = lerp(open, 1.1, p.roar); }
        let up = 1;
        if (p.s === 'intro') { up = smooth((p.intro - 0.12 - Math.abs(n.side) * 0.045 - n.row * 0.03) / 0.34); const cry = smooth((p.intro - 0.7) / 0.08) * (1 - smooth((p.intro - 0.93) / 0.07)); high += cry * 0.7; nose += cry * 1.0; open += cry * 1.0; }
        if (p.down) { reach = lerp(reach, 2.1 + n.row * 0.7, p.down); high = lerp(high, 0.2, p.down); nose = lerp(nose, -0.05, p.down); open = lerp(open, 0.3, p.down); }
        // なめらかに追う
        const c = n.cur ||= { ang, reach, high, nose, open }, sp = p.s === 'smash' ? 1 : 1 - Math.exp(-dt * 10);
        c.ang += Math.atan2(Math.sin(ang - c.ang), Math.cos(ang - c.ang)) * sp; c.reach += (reach - c.reach) * sp; c.high += (high - c.high) * sp; c.nose += (nose - c.nose) * sp; c.open += (open - c.open) * sp;
        const cs = Math.cos(c.ang), sn = Math.sin(c.ang), bend = Math.sin(t * 1.1 + n.ph) * 0.35;
        P0.set(0.35 + Math.cos(a) * 0.4, 1.2 - (1 - up) * 3.4 - p.down * 0.35, Math.sin(a) * 0.72);
        P2.set(cs * c.reach, c.high - (1 - up) * 4.2, sn * c.reach);
        P1.set(cs * c.reach * 0.3 - sn * bend - 0.25, c.high + 0.85 - (1 - up) * 4, sn * c.reach * 0.6 + cs * bend);
        if (p.down) P1.y = lerp(P1.y, 0.35, p.down);
        P2.lerpVectors(P0, P2, n.grow); P1.lerpVectors(P0, P1, n.grow);
        n.segs.forEach((g, i) => {
          const u = i / N;
          bez(u, g.position); bez(u + 0.06, tmp).sub(g.position).normalize(); g.quaternion.setFromUnitVectors(X, tmp);
          g.visible = g.position.y > -0.3 && n.grow > 0.06; g.scale.setScalar(0.4 + 0.6 * n.grow);
        });
        n.head.position.copy(P2); n.head.visible = P2.y > -0.2 && n.grow > 0.06;
        n.head.rotation.order = 'YZX'; n.head.rotation.set(0, -c.ang * (p.kind === 'ring' || p.kind === 'sweep' ? 1 : 0.55) - sway * 0.1, c.nose);
        n.head.scale.setScalar(1.25 * n.grow);
        n.jaw.rotation.z = -c.open * 0.75;
        for (const ey of n.eyes) { ey.material.color.setHex(e.phase >= 2 ? 0xffd030 : 0xff3050); ey.scale.setScalar(p.down > 0.6 ? 0 : 0.062 + p.wind * 0.02); }
      });
      const rise = p.s === 'intro' ? smooth((p.intro - 0.1) / 0.4) : 1, w = e.walk * 3;
      tail.forEach((g, i) => { const bend = Math.sin(t * 1.3 - i * 0.35) * 0.05 * i + (p.kind === 'sweep' ? swing(p, 0, 0.7, -0.7) : 0) * i / 12, a = Math.PI + bend, r = 1.5 + i * 0.29 - i * i * 0.0095; g.position.set(Math.cos(a) * r, Math.max(0.22, 0.75 - i * 0.09) + (i > 8 ? (i - 8) * 0.14 * (1 - p.down) : 0) - (1 - rise) * 2.4, Math.sin(a) * r); g.rotation.y = -bend * 1.6; });
      trunk.position.y = -(1 - rise) * 2.6 - p.down * 0.35 + Math.sin(t * 1.6) * 0.03 + (p.roar || 0) * 0.12; trunk.rotation.z = p.kind === 'line' ? swing(p, 0, 0.1, -0.08) : p.roar * 0.1; trunk.rotation.y = p.kind === 'sweep' ? swing(p, 0, 0.2, -0.2) : 0;
      for (const { hip, sd, front } of legs) hip.rotation.set(-sd * p.down * 0.6, 0, p.walk * Math.sin(w + (front === (sd > 0 ? 1 : 0) ? 0 : Math.PI)) * 0.35);
      venom.emissive.setHex(e.phase >= 2 ? 0xff4060 : 0x80ff60); venom.emissiveIntensity = (1.1 + Math.sin(t * 3) * 0.3 + p.wind * 1.6 + p.roar) * (1 - p.down * 0.9);
      root.scale.setScalar(1.08);
    },
  };
}

const MAKE = { boneking, toad, golem, worm, hydra };
export function makeBoss(kind) { return { ...MAKE[kind](), boss: true }; }
