// models.js — 敵の体。どれも目が光り、ふちに薄い明かりが差す
import * as THREE from 'three';
import { HEAVY, SWARM, HOPPER } from './monsters.js';
import { makeBoss } from './bosses.js';

export function rimMaterial(color, rim = 0x4a6ab0, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });
  const u = { uRim: { value: new THREE.Color(rim) } };
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = u.uRim;
    sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.2) * 0.6;`);
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 9),
  rock: new THREE.DodecahedronGeometry(1, 0),
  ring: new THREE.TorusGeometry(1, 0.22, 5, 12),
  dome: new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
};
export function part(parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(G[geo], mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m;
}
export function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
export function eye(parent, color, x, y, z, r = 0.035) { const m = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); m.scale.setScalar(r); parent.add(m); return m; }

// 体はどれも +x を向く
export function skeleton() {
  const root = new THREE.Group(), body = group(root);
  const bone = rimMaterial(0xd8d2bc), dark = rimMaterial(0x2a2430), iron = rimMaterial(0x6a6f7c, 0x7a9ad8, { metalness: 0.5, roughness: 0.45 }), cloth = rimMaterial(0x5a1f28);
  const legs = [];
  for (const s of [-1, 1]) { const l = group(body, 0, 0.62, s * 0.13); part(l, 'cyl', bone, 0, -0.16, 0, 0.045, 0.32, 0.045); part(l, 'cyl', bone, 0, -0.45, 0, 0.038, 0.3, 0.038); part(l, 'box', bone, 0.06, -0.6, 0, 0.18, 0.05, 0.09); legs.push(l); }
  part(body, 'box', bone, 0, 0.64, 0, 0.14, 0.1, 0.34);
  part(body, 'cyl', bone, -0.02, 0.85, 0, 0.04, 0.42, 0.04);
  for (let i = 0; i < 3; i++) part(body, 'box', bone, 0.02, 0.82 + i * 0.11, 0, 0.19 + i * 0.01, 0.045, 0.34 + i * 0.05);
  part(body, 'box', dark, -0.02, 0.92, 0, 0.1, 0.3, 0.22);
  part(body, 'box', cloth, 0.02, 0.55, 0, 0.17, 0.16, 0.3);
  const head = group(body, 0.02, 1.3, 0);
  part(head, 'sph', bone, 0, 0.02, 0, 0.17, 0.17, 0.165);
  part(head, 'box', bone, 0.06, -0.14, 0, 0.14, 0.07, 0.17);
  for (const s of [-1, 1]) { part(head, 'sph', dark, 0.135, 0.02, s * 0.065, 0.04, 0.05, 0.048); }
  const eyes = [-1, 1].map(s => eye(head, 0x6fffd8, 0.172, 0.02, s * 0.065, 0.028));
  part(head, 'dome', iron, -0.01, 0.07, 0, 0.19, 0.17, 0.185); part(head, 'cyl', iron, -0.01, 0.08, 0, 0.235, 0.025, 0.23); part(head, 'box', iron, 0.175, 0.02, 0, 0.025, 0.14, 0.03); // さびた鉄かぶと
  // 右腕(剣)
  const arm = group(body, 0, 1.08, 0.27);
  part(arm, 'cyl', bone, 0, -0.17, 0, 0.038, 0.34, 0.038);
  const fore = group(arm, 0, -0.34, 0); part(fore, 'cyl', bone, 0.13, 0, 0, 0.033, 0.28, 0.033, 0, 0, Math.PI / 2);
  part(fore, 'cyl', cloth, 0.31, 0, 0, 0.024, 0.16, 0.024, 0, 0, Math.PI / 2); part(fore, 'box', iron, 0.39, 0, 0, 0.04, 0.24, 0.05); part(fore, 'box', iron, 0.68, 0, 0, 0.56, 0.075, 0.028); part(fore, 'cone', iron, 1.01, 0, 0, 0.038, 0.11, 0.014, 0, 0, -Math.PI / 2);
  // 左腕(盾)
  const sarm = group(body, 0, 1.06, -0.27);
  part(sarm, 'cyl', bone, 0.08, -0.14, 0, 0.038, 0.32, 0.038, 0, 0, 0.6);
  const shield = group(sarm, 0.22, -0.24, -0.02);
  const plank = rimMaterial(0x7a5030);
  part(shield, 'box', plank, 0, 0, 0, 0.05, 0.56, 0.4);
  for (const y of [-0.19, 0.19]) part(shield, 'box', iron, 0.02, y, 0, 0.04, 0.05, 0.42);
  part(shield, 'cyl', cloth, 0.035, 0, 0, 0.09, 0.02, 0.09, 0, 0, Math.PI / 2);
  return { root, body, legs, arm, fore, sarm, head, eyes, mats: [bone, iron, cloth, shield.children[0].material] };
}

export function rat() {
  const root = new THREE.Group(), body = group(root);
  const fur = rimMaterial(0x6a5448, 0x6a80c8), pink = rimMaterial(0xc88078), dark = rimMaterial(0x241a1c);
  part(body, 'sph', fur, -0.04, 0.22, 0, 0.3, 0.19, 0.19);
  const head = group(body, 0.26, 0.24, 0);
  part(head, 'sph', fur, 0, 0, 0, 0.15, 0.12, 0.13);
  part(head, 'cone', fur, 0.14, -0.02, 0, 0.08, 0.17, 0.08, 0, 0, -Math.PI / 2);
  part(head, 'sph', pink, 0.23, -0.02, 0, 0.028, 0.028, 0.028);
  for (const s of [-1, 1]) { part(head, 'sph', pink, -0.04, 0.12, s * 0.1, 0.03, 0.08, 0.07); part(head, 'cone', dark, 0.13, -0.08, s * 0.03, 0.012, 0.05, 0.012, Math.PI); }
  const eyes = [-1, 1].map(s => eye(head, 0xff3a20, 0.11, 0.045, s * 0.075, 0.028));
  const legs = [];
  for (const [x, z] of [[0.14, 0.13], [0.14, -0.13], [-0.18, 0.15], [-0.18, -0.15]]) { const l = group(body, x, 0.14, z); part(l, 'cyl', pink, 0, -0.06, 0, 0.028, 0.14, 0.028); legs.push(l); }
  const tail = []; let p = body;
  for (let i = 0; i < 5; i++) { const t = group(p, i ? -0.11 : -0.32, i ? 0 : 0.18, 0); part(t, 'cyl', pink, -0.055, 0, 0, 0.028 - i * 0.004, 0.13, 0.028 - i * 0.004, 0, 0, Math.PI / 2); tail.push(t); p = t; }
  root.scale.setScalar(1.12);
  return { root, body, head, legs, tail, eyes, mats: [fur, pink] };
}

export function slime() {
  const root = new THREE.Group(), body = group(root);
  const jelly = rimMaterial(0x3f9a5a, 0x66e0b0, { roughness: 0.18, transparent: true, opacity: 0.9, emissive: 0x16482a });
  const core = rimMaterial(0x1c4a32);
  const skin = part(body, 'dome', jelly, 0, 0.16, 0, 0.44, 0.42, 0.44);
  part(body, 'cyl', jelly, 0, 0.08, 0, 0.43, 0.16, 0.43);
  part(body, 'sph', core, -0.05, 0.2, 0, 0.09, 0.08, 0.09);
  part(body, 'sph', rimMaterial(0xc8ffe0, 0x66e0b0, { emissive: 0x3a7a58 }), -0.08, 0.5, 0.12, 0.07, 0.035, 0.05);
  for (const [x, y, z] of [[0.1, 0.34, 0.2], [-0.2, 0.3, -0.12]]) part(body, 'sph', core, x, y, z, 0.045, 0.045, 0.045);
  const eyes = [-1, 1].map(s => eye(body, 0xeaff7a, 0.34, 0.41, s * 0.14, 0.062));
  return { root, body, skin, eyes, mats: [jelly] };
}

export function monster(e) {
  const t = e.tier || 0;
  let m;
  if (e.type === 'boss') return makeBoss(e.kind);
  if (e.type === 'skeleton') { m = t ? HEAVY[t]() : skeleton(); m.root.scale.setScalar(1.12); }
  else if (e.type === 'rat') m = t ? SWARM[t]() : rat();
  else { m = t ? HOPPER[t]() : slime(); if (e.size < 1) m.root.scale.setScalar(0.68); }
  m.base = m.root.scale.x;
  return m;
}
// 敵の動き。t はなめらかな時間
export function animate(m, e, time, camDir) {
  const r = m.root;
  if (!m.world) { r.position.set(e.x, m.boss ? e.hop || 0 : 0, e.z); r.rotation.y = -e.dir; }
  const flash = e.flash > 0 ? 1 : 0;
  for (const mat of m.mats) { if (mat.userData.e0 === undefined) mat.userData.e0 = mat.emissive.getHex(); mat.emissive.setHex(flash ? 0xffffff : mat.userData.e0); mat.emissiveIntensity = flash ? 1.6 : 1; }
  const k = e.t;
  if (m.lazyFlap) for (const w of m.flap) w.rotation.y = w.userData.s * (e.state === 'hop' || e.state === 'charge' || e.state === 'strike' ? Math.sin(time * 26) * 0.5 : 0.25 + Math.sin(time * 2.2 + e.id) * 0.14); // 背の翼
  if (m.lid) m.lid.rotation.z = e.state === 'squash' ? 0.12 : e.state === 'hop' ? 0.95 : 0.42 + Math.sin(time * 3 + e.id) * 0.14; // 宝箱の口
  if (m.boss) return m.update(e, time);
  if (e.type === 'skeleton') {
    const walking = e.state === 'walk' || e.state === 'charge';
    const w = e.walk * 5.2;
    m.legs[0].rotation.z = walking ? Math.sin(w) * 0.55 : 0; m.legs[1].rotation.z = walking ? -Math.sin(w) * 0.55 : 0;
    m.body.position.y = walking ? Math.abs(Math.cos(w)) * 0.05 : Math.sin(time * 2 + e.id) * 0.012;
    let armZ = 0.25, armX = 0, foreZ = 0, lean = 0, shieldY = 0;
    if (e.state === 'windup') { const q = Math.min(1, k / 0.4); armZ = 0.25 + q * 2.5; lean = q * 0.2; foreZ = q * 0.5 + Math.sin(time * 50) * 0.03; }
    else if (e.state === 'strike') { const q = Math.min(1, k / 0.12); armZ = 2.75 - q * 2.5; lean = 0.2 - q * 0.55; }
    else if (e.state === 'recover') { armZ = 0.15; lean = -0.3 * (1 - k); }
    else if (e.state === 'block') shieldY = -0.9;
    else if (e.state === 'flinch') lean = 0.45;
    else if (e.state === 'tele') {
      const A = e.atk, q = Math.min(1, k / A.dur);
      if (A.kind === 'slam') { armZ = 0.25 + q * 2.9; lean = q * 0.3; m.body.position.y = q * 0.25; }
      else if (A.kind === 'sweep') { armZ = 1.5; armX = q * 1.6; lean = 0.1; }
      else { armZ = 1.3; lean = -q * 0.45; m.body.position.x = -q * 0.15; }
    } else if (e.state === 'smash') { armZ = 0.1; lean = -0.45; armX = e.atk?.kind === 'sweep' ? -1.6 + k * 4 : 0; }
    else if (e.state === 'charge') { lean = -0.5; armZ = 1.5; }
    if (e.state !== 'tele') m.body.position.x = 0;
    m.arm.rotation.set(armX, 0, armZ); m.fore.rotation.z = foreZ; m.body.rotation.z = lean; m.sarm.rotation.y = shieldY;
    for (const ey of m.eyes) ey.scale.setScalar(e.state === 'windup' || e.state === 'tele' ? 0.055 : 0.028);
  } else if (e.type === 'rat') {
    const moving = e.state === 'walk' || e.state === 'flee' || e.state === 'dart';
    const w = time * (e.state === 'dart' ? 30 : 18) + e.id;
    m.legs.forEach((l, i) => l.rotation.z = moving ? Math.sin(w + (i % 3 === 0 ? 0 : Math.PI)) * 0.8 : 0);
    m.tail.forEach((t, i) => t.rotation.y = Math.sin(time * 9 - i * 0.9 + e.id) * 0.28);
    m.body.position.y = e.state === 'dart' ? Math.sin(Math.min(1, k / 0.42) * Math.PI) * 0.22 : moving ? Math.abs(Math.sin(w)) * 0.035 : 0;
    m.body.rotation.z = e.state === 'ready' ? 0.35 : e.state === 'dart' ? 0.25 - k : e.state === 'flinch' || e.state === 'recoil' ? 0.7 : 0;
    if (m.flap) for (const w of m.flap) w.rotation.x = -w.userData.s * Math.sin(time * (moving ? 24 : 9) + e.id) * 0.7;
    m.body.position.x = e.state === 'ready' ? -0.08 + Math.sin(time * 60) * 0.015 : 0;
  } else { // ぬめり(大ぬめりも)
    const base = m.base;
    let sy = 1 + Math.sin(time * 3 + e.id) * 0.07, sx = 1 - Math.sin(time * 3 + e.id) * 0.04, y = 0;
    if (e.state === 'squash') { const q = Math.min(1, k / 0.3); sy = 1 - q * 0.42; sx = 1 + q * 0.3; }
    else if (e.state === 'hop') { y = e.hop; sy = 1 + Math.sin(k / 0.5 * Math.PI) * 0.22; sx = 0.9; }
    else if (e.state === 'flinch' || e.state === 'recoil') { sy = 0.7 + Math.sin(k * 30) * 0.15; sx = 1.2; }
    else if (e.state === 'tele') { const q = Math.min(1, k / e.atk.dur); sy = e.atk.kind === 'slam' ? 1 + q * 0.5 : 1 - q * 0.45; sx = e.atk.kind === 'slam' ? 1 - q * 0.2 : 1 + q * 0.3; if (e.atk.kind === 'charge') m.body.rotation.z = q * 0.25; }
    else if (e.state === 'charge') { sx = 1.15; sy = 0.75; }
    else if (e.state === 'smash') { sy = 0.55; sx = 1.4; }
    if (e.state !== 'tele') m.body.rotation.z = 0;
    r.position.y = y; r.scale.set(base * sx, base * sy, base * sx);
  }
}
