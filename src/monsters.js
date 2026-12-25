// monsters.js — 中ボスを倒すごとに入れかわる敵の体。動き方の型は 3 つ(大きいの・群れ・跳ねるの)で、組ごとに姿が違う
// 石のダンジョンに住む西洋の怪物でそろえる: オーク・よろい・ミノタウロス・魔人 / こうもり・蜘蛛・火の髑髏・地獄犬 / ミミック・茸人・目玉・ガーゴイル
import * as THREE from 'three';
import { rimMaterial, part, group, eye } from './models.js';

const rig = () => { const root = new THREE.Group(); return { root, body: group(root) }; };
const SIDES = [-1, 1], HALF = Math.PI / 2;
const iron = (c = 0x6a707e) => rimMaterial(c, 0x7a9ad8, { metalness: 0.55, roughness: 0.42 });
const ember = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x180804, emissive: c, emissiveIntensity: k });

// ---- 大きいの: 二本脚の骨組み。wide は肩幅、skin は手足の色 ----
function biped(skin, { wide = 1, thick = 1, foot }) {
  const { root, body } = rig(), z = 0.29 * wide;
  const legs = SIDES.map(s => { const l = group(body, 0, 0.62, s * 0.15 * wide); part(l, 'taper', skin, 0, -0.16, 0, 0.11 * thick, 0.36, 0.11 * thick, Math.PI); part(l, 'cyl', skin, 0, -0.45, 0, 0.07 * thick, 0.28, 0.07 * thick); part(l, 'box', foot, 0.06, -0.59, 0, 0.23, 0.08, 0.14 * thick); return l; });
  const arm = group(body, 0, 1.1, z); part(arm, 'sph', skin, 0, -0.02, 0, 0.1 * thick, 0.11 * thick, 0.1 * thick); part(arm, 'cyl', skin, 0, -0.18, 0, 0.07 * thick, 0.32, 0.07 * thick);
  const fore = group(arm, 0, -0.34, 0); part(fore, 'taper', skin, 0.13, 0, 0, 0.075 * thick, 0.28, 0.075 * thick, 0, 0, HALF); part(fore, 'sph', skin, 0.28, 0, 0, 0.07 * thick, 0.07 * thick, 0.07 * thick);
  const sarm = group(body, 0, 1.08, -z); part(sarm, 'sph', skin, 0, 0, 0, 0.1 * thick, 0.11 * thick, 0.1 * thick); part(sarm, 'cyl', skin, 0.08, -0.15, 0, 0.07 * thick, 0.33, 0.07 * thick, 0, 0, 0.6);
  return { root, body, legs, arm, fore, sarm, z };
}

function orc() { // 緑の肌に、さびた肩当てと棍棒
  const S = rimMaterial(0x5f7a3c, 0x90b070), D = rimMaterial(0x3a2a20), L = rimMaterial(0x6a4426), I = iron(0x6c6460), T = rimMaterial(0xe0d4b0);
  const m = biped(S, { wide: 1.25, thick: 1.25, foot: D }), b = m.body;
  part(b, 'sph', S, 0.02, 0.84, 0, 0.26, 0.24, 0.31); part(b, 'sph', S, -0.02, 1.06, 0, 0.23, 0.2, 0.35);
  part(b, 'cyl', D, 0.01, 0.7, 0, 0.27, 0.09, 0.31); part(b, 'box', I, 0.28, 0.7, 0, 0.04, 0.12, 0.13);
  for (let i = -2; i <= 2; i++) part(b, 'box', L, 0.2 - Math.abs(i) * 0.05, 0.54, i * 0.1, 0.05, 0.26, 0.09, i * 0.08);
  part(b, 'box', L, 0.17, 0.98, 0, 0.06, 0.62, 0.09, 0.75); // 斜めの革帯
  part(b, 'dome', I, 0, 1.12, 0.38, 0.19, 0.17, 0.19, 0.5); for (let i = -1; i <= 1; i++) part(b, 'cone', I, i * 0.1, 1.3, 0.42, 0.035, 0.14, 0.035, 0.3);
  const head = group(b, 0.13, 1.33, 0);
  part(head, 'sph', S, 0, 0, 0, 0.17, 0.16, 0.165); part(head, 'box', S, 0.1, -0.09, 0, 0.17, 0.11, 0.22); part(head, 'box', S, 0.13, 0.055, 0, 0.09, 0.05, 0.24); part(head, 'sph', S, 0.19, -0.015, 0, 0.045, 0.04, 0.055);
  for (const s of SIDES) { part(head, 'cone', S, -0.02, 0.02, s * 0.23, 0.05, 0.2, 0.04, s * 1.25); part(head, 'cone', T, 0.19, -0.04, s * 0.075, 0.022, 0.11, 0.022); }
  for (let i = 0; i < 4; i++) part(head, 'cone', D, 0.07 - i * 0.07, 0.19 - i * 0.015, 0, 0.035, 0.15, 0.035, 0, 0, 0.3 + i * 0.25);
  part(m.fore, 'taper', L, 0.7, 0, 0, 0.12, 0.62, 0.12, 0, 0, HALF); part(m.fore, 'cyl', D, 0.36, 0, 0, 0.04, 0.3, 0.04, 0, 0, HALF); part(m.fore, 'cyl', I, 0.86, 0, 0, 0.115, 0.07, 0.115, 0, 0, HALF);
  for (let i = 0; i < 9; i++) { const a = i * 2.4; part(m.fore, 'cone', I, 0.66 + (i % 4) * 0.09, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.026, 0.1, 0.026, a); }
  return { ...m, head, eyes: SIDES.map(s => eye(head, 0xffb030, 0.168, 0.015, s * 0.07, 0.028)), mats: [S, L, I, T], chip: 0x5f7a3c };
}

function armor() { // 中身のないよろい。面のすき間だけが青く光る
  const I = iron(0x59606e), K = iron(0x33363f), G = iron(0x9a7a3c), R = rimMaterial(0x6a1a26, 0xb05060), W = rimMaterial(0x3a2418);
  const m = biped(K, { wide: 1.12, thick: 1, foot: I }), b = m.body;
  for (const l of m.legs) { part(l, 'cyl', I, 0.02, -0.44, 0, 0.09, 0.26, 0.09); part(l, 'sph', I, 0.05, -0.29, 0, 0.085, 0.075, 0.085); part(l, 'dome', I, 0.01, -0.14, 0, 0.12, 0.17, 0.12); }
  part(b, 'taper', I, 0, 0.72, 0, 0.27, 0.16, 0.29); part(b, 'cyl', W, 0, 0.8, 0, 0.19, 0.05, 0.22); part(b, 'sph', I, 0.01, 1.0, 0, 0.23, 0.25, 0.29); part(b, 'box', G, 0.225, 1.0, 0, 0.03, 0.34, 0.035);
  part(b, 'box', R, 0.2, 0.58, 0, 0.03, 0.32, 0.2); part(b, 'box', R, -0.23, 0.78, 0, 0.035, 0.82, 0.5, 0, 0, -0.12); part(b, 'box', R, -0.29, 0.38, 0.13, 0.03, 0.16, 0.14, 0.2, 0, -0.12);
  for (const s of SIDES) { part(b, 'dome', I, 0, 1.13, s * 0.33, 0.17, 0.16, 0.17, s * 0.45); part(b, 'dome', K, 0, 1.06, s * 0.37, 0.15, 0.13, 0.15, s * 0.6); }
  const head = group(b, 0.02, 1.38, 0);
  part(head, 'cyl', I, 0, 0, 0, 0.155, 0.27, 0.15); part(head, 'dome', I, 0, 0.12, 0, 0.158, 0.1, 0.153); part(head, 'box', new THREE.MeshBasicMaterial({ color: 0x05060a }), 0.145, 0.035, 0, 0.03, 0.045, 0.21); part(head, 'box', G, 0.16, -0.02, 0, 0.02, 0.24, 0.03); part(head, 'cyl', G, 0, -0.13, 0, 0.165, 0.03, 0.16);
  for (let i = 0; i < 5; i++) part(head, 'sph', R, 0.02 - i * 0.065, 0.29 - i * i * 0.012, 0, 0.055, 0.085, 0.035);
  const f = m.fore; part(f, 'cyl', I, 0.13, 0, 0, 0.085, 0.22, 0.085, 0, 0, HALF); part(f, 'cyl', W, 0.33, 0, 0, 0.026, 0.2, 0.026, 0, 0, HALF); part(f, 'box', G, 0.42, 0, 0, 0.045, 0.3, 0.055); part(f, 'box', I, 0.78, 0, 0, 0.68, 0.095, 0.03); part(f, 'cone', I, 1.18, 0, 0, 0.048, 0.13, 0.016, 0, 0, -HALF); part(f, 'sph', G, 0.21, 0, 0, 0.045, 0.045, 0.045);
  const sh = group(m.sarm, 0.24, -0.22, -0.03); part(sh, 'box', I, 0, 0.1, 0, 0.05, 0.36, 0.42); part(sh, 'cone', I, 0, -0.2, 0, 0.03, 0.3, 0.3, Math.PI); part(sh, 'box', R, 0.03, 0.04, 0, 0.02, 0.44, 0.09); part(sh, 'box', R, 0.03, 0.12, 0, 0.02, 0.09, 0.36);
  return { ...m, head, eyes: SIDES.map(s => eye(head, 0x70d8ff, 0.158, 0.035, s * 0.06, 0.028)), mats: [I, K, G, R], chip: 0x59606e };
}

function minotaur() { // 牛の頭と両刃の大斧
  const F = rimMaterial(0x5a3826, 0xb08060), M = rimMaterial(0x3a2218, 0x907050), H = rimMaterial(0xd8c8a0), D = rimMaterial(0x1e1614), I = iron(0x767c8a), W = rimMaterial(0x4a3020);
  const m = biped(F, { wide: 1.3, thick: 1.3, foot: D }), b = m.body;
  part(b, 'sph', F, 0, 0.82, 0, 0.23, 0.24, 0.28); part(b, 'sph', F, 0.0, 1.06, 0, 0.26, 0.24, 0.38); part(b, 'sph', M, -0.12, 1.2, 0, 0.22, 0.2, 0.3); part(b, 'cyl', W, 0, 0.68, 0, 0.23, 0.1, 0.28); part(b, 'box', W, 0.17, 0.52, 0, 0.05, 0.3, 0.24); part(b, 'box', W, -0.17, 0.52, 0, 0.05, 0.3, 0.28); part(b, 'cyl', I, 0.23, 0.69, 0, 0.07, 0.03, 0.07, 0, 0, HALF);
  const head = group(b, 0.2, 1.36, 0);
  part(head, 'sph', F, 0, 0, 0, 0.17, 0.16, 0.16); part(head, 'taper', F, 0.17, -0.06, 0, 0.12, 0.22, 0.115, 0, 0, -HALF - 0.25); part(head, 'sph', M, 0.28, -0.1, 0, 0.07, 0.075, 0.1); part(head, 'ring', I, 0.34, -0.15, 0, 0.045, 0.045, 0.045, 0, HALF); part(head, 'sph', M, -0.02, 0.13, 0, 0.12, 0.08, 0.11);
  for (const s of SIDES) { part(head, 'taper', H, -0.01, 0.1, s * 0.22, 0.06, 0.2, 0.06, s * 1.35); part(head, 'cone', H, 0.05, 0.23, s * 0.34, 0.045, 0.26, 0.045, s * 0.2, 0, -0.35); part(head, 'cone', F, -0.05, 0, s * 0.21, 0.045, 0.14, 0.03, s * 1.8); }
  const f = m.fore; part(f, 'cyl', W, 0.52, 0, 0, 0.036, 0.95, 0.036, 0, 0, HALF); part(f, 'cone', I, 1.05, 0, 0, 0.045, 0.16, 0.045, 0, 0, -HALF);
  for (const s of SIDES) { part(f, 'cyl', I, 0.86, s * 0.12, 0, 0.17, 0.035, 0.17, HALF); part(f, 'box', I, 0.86, s * 0.05, 0, 0.14, 0.14, 0.05); }
  part(b, 'cyl', M, -0.27, 0.62, 0, 0.025, 0.34, 0.025, 0, 0, -0.4); part(b, 'sph', M, -0.34, 0.45, 0, 0.05, 0.08, 0.05);
  return { ...m, head, eyes: SIDES.map(s => eye(head, 0xff4020, 0.13, 0.05, s * 0.095, 0.028)), mats: [F, M, H, I], chip: 0x5a3826 };
}

function demon() { // 黒い肌に溶けた割れ目、こうもりの翼
  const S = rimMaterial(0x2c2430, 0xc05838), M = rimMaterial(0x54202a, 0xd06040), H = rimMaterial(0x15101a, 0x9070a0), L = ember(0xff6018, 1.3), I = iron(0x40404c);
  const m = biped(S, { wide: 1.2, thick: 1.12, foot: H }), b = m.body;
  part(b, 'sph', S, 0, 0.8, 0, 0.18, 0.2, 0.24); part(b, 'sph', S, 0.01, 1.05, 0, 0.23, 0.22, 0.34); part(b, 'taper', H, 0, 0.62, 0, 0.23, 0.18, 0.27);
  for (const [y, z, r] of [[1.1, 0.11, 0.6], [1.1, -0.11, -0.6], [0.95, 0.04, -0.4], [0.86, -0.04, 0.4], [0.76, 0.02, -0.3]]) part(b, 'box', L, 0.215 - (1.1 - y) * 0.13, y, z, 0.02, 0.15, 0.025, r);
  const head = group(b, 0.06, 1.37, 0);
  part(head, 'sph', S, 0, 0, 0, 0.145, 0.165, 0.14); part(head, 'taper', S, 0.07, -0.12, 0, 0.08, 0.13, 0.09, Math.PI); part(head, 'box', L, 0.14, -0.08, 0, 0.02, 0.025, 0.1);
  for (const s of SIDES) { part(head, 'taper', H, -0.04, 0.13, s * 0.14, 0.06, 0.2, 0.06, s * 0.9); part(head, 'taper', H, -0.12, 0.21, s * 0.25, 0.045, 0.2, 0.045, s * 0.3, 0, 0.8); part(head, 'cone', H, -0.08, 0.35, s * 0.27, 0.035, 0.22, 0.035, 0, 0, -0.5); part(head, 'cone', S, -0.04, 0.01, s * 0.18, 0.03, 0.14, 0.025, s * 1.2); }
  const flap = SIDES.map(s => { const w = group(b, -0.17, 1.15, s * 0.12); part(w, 'cyl', H, -0.05, 0.16, s * 0.2, 0.028, 0.5, 0.028, s * 0.9); part(w, 'cone', H, -0.06, 0.4, s * 0.43, 0.028, 0.16, 0.028); for (let i = 0; i < 3; i++) part(w, 'box', M, -0.08 - i * 0.02, 0.12 - i * 0.12, s * (0.2 + i * 0.12), 0.018, 0.46 - i * 0.09, 0.17, s * (0.3 + i * 0.1)); w.userData.s = s; return w; });
  const f = m.fore; part(f, 'cyl', H, 0.34, 0, 0, 0.03, 0.22, 0.03, 0, 0, HALF); part(f, 'box', I, 0.44, 0, 0, 0.05, 0.24, 0.06); part(f, 'box', I, 0.8, 0, 0, 0.68, 0.07, 0.03); part(f, 'cone', L, 1.2, 0, 0, 0.055, 0.2, 0.03, 0, 0, -HALF); for (let i = 0; i < 4; i++) for (const s of SIDES) part(f, 'cone', L, 0.58 + i * 0.15, s * 0.06, 0, 0.045, 0.14, 0.025, 0, 0, s > 0 ? -0.6 : -2.5);
  for (const s of SIDES) part(b, 'cone', H, 0, 1.24, s * 0.34, 0.05, 0.18, 0.05, s * 0.5);
  return { ...m, head, flap, lazyFlap: true, eyes: SIDES.map(s => eye(head, 0xffd040, 0.128, 0.03, s * 0.06, 0.028)), mats: [S, M, H, I], chip: 0x2c2430 };
}

// ---- 群れ(ねずみの型) ----
const swarmBase = (root, body, mats, chip, eyes, extra = {}) => ({ root, body, legs: [], tail: [], eyes, mats, chip, ...extra });
function bat() {
  const { root, body } = rig(), fur = rimMaterial(0x3e3038, 0x8a78b8), skin = rimMaterial(0x5a2c34, 0xb07078), T = rimMaterial(0xe8e0c8);
  const core = group(body, 0, 0.66, 0);
  part(core, 'sph', fur, -0.04, -0.03, 0, 0.17, 0.15, 0.13); part(core, 'sph', fur, 0.1, 0.06, 0, 0.11, 0.1, 0.105); part(core, 'cone', skin, 0.2, 0.04, 0, 0.04, 0.07, 0.05, 0, 0, -HALF);
  for (const s of SIDES) { part(core, 'cone', fur, 0.06, 0.2, s * 0.075, 0.055, 0.18, 0.03, s * 0.35); part(core, 'cone', T, 0.18, -0.02, s * 0.035, 0.012, 0.055, 0.012, Math.PI); part(core, 'cyl', skin, -0.12, -0.18, s * 0.05, 0.014, 0.1, 0.014); }
  const eyes = SIDES.map(s => eye(core, 0xff5030, 0.185, 0.095, s * 0.05, 0.026));
  const flap = SIDES.map(s => { const w = group(core, -0.02, 0.03, s * 0.1); part(w, 'cyl', fur, 0.06, 0.02, s * 0.2, 0.018, 0.4, 0.018, HALF); part(w, 'box', skin, -0.04, 0, s * 0.15, 0.22, 0.015, 0.24); part(w, 'box', skin, -0.07, 0, s * 0.35, 0.17, 0.014, 0.2, 0, -s * 0.3); for (let i = 0; i < 3; i++) part(w, 'cone', skin, -0.18 + i * 0.01, 0, s * (0.1 + i * 0.14), 0.05, 0.1, 0.012, 0, 0, HALF); w.userData.s = s; return w; });
  return swarmBase(root, body, [fur, skin], 0x3e3038, eyes, { flap });
}
function spider() {
  const { root, body } = rig(), shell = rimMaterial(0x2a2628, 0x8a8098), leg = rimMaterial(0x40322a, 0xa08070), mark = rimMaterial(0xb8a070);
  part(body, 'sph', shell, -0.17, 0.27, 0, 0.24, 0.19, 0.21); part(body, 'sph', shell, 0.12, 0.22, 0, 0.13, 0.1, 0.13);
  for (let i = 0; i < 3; i++) part(body, 'sph', mark, -0.08 - i * 0.1, 0.45 - i * i * 0.02, 0, 0.035, 0.02, 0.07 - i * 0.015);
  const eyes = SIDES.map(s => eye(body, 0xff4040, 0.23, 0.26, s * 0.05, 0.028)); for (const s of SIDES) { eye(body, 0xff4040, 0.2, 0.3, s * 0.03, 0.014); part(body, 'cone', mark, 0.25, 0.14, s * 0.045, 0.022, 0.12, 0.022, Math.PI); }
  const legs = [];
  for (let i = 0; i < 4; i++) for (const s of SIDES) { const l = group(body, 0.15 - i * 0.09, 0.24, s * 0.09); l.rotation.y = s * (i - 1.5) * 0.35; const j = group(l); j.rotation.y = s * (i - 1.5) * 0.35; part(j, 'cyl', leg, 0, 0.07, s * 0.13, 0.024, 0.3, 0.024, s * 1.0); part(j, 'cone', leg, 0, -0.04, s * 0.32, 0.024, 0.4, 0.024, -s * 0.35 + Math.PI); legs.push(l); }
  return { ...swarmBase(root, body, [shell, leg], 0x40322a, eyes), legs };
}
function fireSkull() { // 火に包まれて飛ぶ髑髏
  const { root, body } = rig(), bone = rimMaterial(0xcfc4a4, 0xffa060), dark = new THREE.MeshBasicMaterial({ color: 0x140604 }), fire = new THREE.MeshStandardMaterial({ color: 0x401004, emissive: 0xff6a18, emissiveIntensity: 1.2, transparent: true, opacity: 0.8, depthWrite: false }), core = ember(0xffc040, 1.4);
  const c = group(body, 0, 0.56, 0);
  part(c, 'sph', bone, -0.02, 0.03, 0, 0.18, 0.165, 0.16); part(c, 'box', bone, 0.09, -0.1, 0, 0.13, 0.08, 0.15); part(c, 'box', bone, 0.08, -0.2, 0, 0.14, 0.045, 0.13, 0, 0, -0.25); part(c, 'box', core, 0.06, -0.15, 0, 0.1, 0.04, 0.11);
  for (const s of SIDES) part(c, 'sph', dark, 0.13, 0.02, s * 0.065, 0.045, 0.055, 0.05); part(c, 'cone', dark, 0.16, -0.05, 0, 0.018, 0.045, 0.02);
  for (let i = -2; i <= 2; i++) part(c, 'box', bone, 0.158, -0.145, i * 0.026, 0.012, 0.035, 0.018);
  const eyes = SIDES.map(s => eye(c, 0xffe060, 0.165, 0.02, s * 0.065, 0.026));
  for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI - HALF; part(c, 'cone', i % 2 ? fire : core, -0.08 - Math.cos(a) * 0.06, 0.15 + Math.cos(a) * 0.05, Math.sin(a) * 0.12, 0.055, 0.2 + (i % 3) * 0.05, 0.055, Math.sin(a) * 0.5, 0, 0.7); }
  const tail = []; let p = c;
  for (let i = 0; i < 4; i++) { const t = group(p, i ? -0.12 : -0.15, 0.04, 0); part(t, 'cone', fire, -0.04, 0, 0, 0.15 - i * 0.03, 0.24, 0.15 - i * 0.03, 0, 0, HALF); tail.push(t); p = t; }
  return { ...swarmBase(root, body, [bone], 0xff8030, eyes), tail };
}
function hound() { // 地獄犬。背に火のたてがみ
  const { root, body } = rig(), fur = rimMaterial(0x27201f, 0xa05838), mus = rimMaterial(0x3c2c28, 0xa06040), fire = ember(0xff5a14, 1.3), T = rimMaterial(0xe0d0b0);
  part(body, 'sph', fur, 0.1, 0.38, 0, 0.21, 0.18, 0.15); part(body, 'sph', fur, -0.17, 0.35, 0, 0.21, 0.14, 0.125); for (let i = 0; i < 4; i++) part(body, 'box', mus, 0.12 - i * 0.07, 0.37, 0, 0.022, 0.24, 0.29 - i * 0.015);
  const head = group(body, 0.33, 0.52, 0);
  part(body, 'taper', fur, 0.24, 0.46, 0, 0.12, 0.24, 0.11, 0, 0, -0.9); part(head, 'sph', fur, 0, 0, 0, 0.115, 0.1, 0.1); part(head, 'box', mus, 0.14, -0.02, 0, 0.19, 0.06, 0.095); part(head, 'box', mus, 0.12, -0.09, 0, 0.16, 0.03, 0.08, 0, 0, -0.25); part(head, 'box', fire, 0.1, -0.055, 0, 0.13, 0.025, 0.06);
  for (const s of SIDES) { part(head, 'cone', fur, -0.05, 0.13, s * 0.065, 0.035, 0.14, 0.03, s * 0.2, 0, 0.4); for (let i = 0; i < 2; i++) part(head, 'cone', T, 0.21 - i * 0.07, -0.06, s * 0.035, 0.011, 0.05, 0.011, Math.PI); }
  for (let i = 0; i < 7; i++) part(body, 'cone', fire, 0.26 - i * 0.09, 0.6 - i * 0.022, (i % 2 ? 0.02 : -0.02), 0.05, 0.22 - i * 0.015, 0.035, 0, 0, 0.6);
  const eyes = SIDES.map(s => eye(head, 0xffc030, 0.095, 0.035, s * 0.055, 0.026));
  const legs = [[0.17, 0.11], [0.17, -0.11], [-0.27, 0.1], [-0.27, -0.1]].map(([x, z]) => { const l = group(body, x, 0.32, z); part(l, 'taper', fur, 0, -0.07, 0, 0.06, 0.18, 0.05, Math.PI); part(l, 'cyl', mus, x > 0 ? 0.01 : -0.03, -0.21, 0, 0.028, 0.17, 0.028); part(l, 'box', fur, 0.03, -0.295, 0, 0.1, 0.04, 0.065); return l; });
  const tail = []; let p = body; for (let i = 0; i < 4; i++) { const t = group(p, i ? -0.1 : -0.36, i ? 0.03 : 0.42, 0); part(t, i === 3 ? 'cone' : 'cyl', i === 3 ? fire : fur, -0.05, 0.015, 0, i === 3 ? 0.05 : 0.026, i === 3 ? 0.18 : 0.12, i === 3 ? 0.05 : 0.026, 0, 0, HALF - 0.3); tail.push(t); p = t; }
  return { ...swarmBase(root, body, [fur, mus], 0x27201f, eyes), head, legs, tail };
}

// ---- 跳ねるの(スライムの型) ----
function mimic() { // 宝箱に化けた怪物。ふたが口
  const { root, body } = rig(), wood = rimMaterial(0x6a4426, 0xa08060), I = iron(0x5c5a60), G = iron(0xa8843c), gum = rimMaterial(0x6a1828, 0xc05060), T = rimMaterial(0xe8dcc0), tongue = rimMaterial(0xb03450, 0xe08090);
  part(body, 'box', wood, 0, 0.21, 0, 0.5, 0.36, 0.7); part(body, 'box', gum, 0, 0.385, 0, 0.44, 0.02, 0.64);
  for (const s of SIDES) { part(body, 'box', I, 0, 0.21, s * 0.27, 0.53, 0.38, 0.07); for (const x of SIDES) part(body, 'cone', I, x * 0.2, 0.05, s * 0.32, 0.06, 0.14, 0.06, Math.PI); }
  part(body, 'box', I, 0, 0.05, 0, 0.52, 0.05, 0.72);
  const lid = group(body, -0.25, 0.4, 0); lid.rotation.z = 0.5;
  part(lid, 'box', wood, 0.25, 0.06, 0, 0.5, 0.12, 0.7); part(lid, 'box', wood, 0.25, 0.15, 0, 0.36, 0.09, 0.69); part(lid, 'box', gum, 0.25, -0.005, 0, 0.44, 0.02, 0.64);
  for (const s of SIDES) { part(lid, 'box', I, 0.25, 0.07, s * 0.27, 0.53, 0.14, 0.07); part(lid, 'box', I, 0.25, 0.17, s * 0.27, 0.38, 0.08, 0.07); }
  part(lid, 'box', G, 0.51, 0.03, 0, 0.04, 0.13, 0.12);
  for (let i = -3; i <= 3; i++) { part(body, 'cone', T, 0.22, 0.44, i * 0.09, 0.032, 0.12, 0.032); if (i < 3) part(lid, 'cone', T, 0.46, -0.06, i * 0.09 + 0.045, 0.03, 0.12, 0.03, Math.PI); }
  part(body, 'box', tongue, 0.22, 0.41, 0.06, 0.26, 0.04, 0.17, 0, 0, -0.15); part(body, 'box', tongue, 0.36, 0.3, 0.06, 0.04, 0.22, 0.16, 0, 0, 0.15);
  const eyes = SIDES.map(s => eye(lid, 0xffd040, 0.33, -0.05, s * 0.15, 0.055));
  return { root, body, lid, eyes, mats: [wood, I, gum], chip: 0x6a4426 };
}
function myconid() { // 傘を後ろへかしげ、顔を見せる
  const { root, body } = rig(), stem = rimMaterial(0xb8ac90), cap = rimMaterial(0x6a3a44, 0xb08090), gill = rimMaterial(0x8a7a68), glowS = ember(0x70d8a0, 0.9), black = rimMaterial(0x1c1418);
  part(body, 'taper', stem, 0, 0.29, 0, 0.25, 0.58, 0.25);
  const top = group(body, -0.05, 0.6, 0); top.rotation.z = 0.42;
  part(top, 'cyl', gill, 0, 0, 0, 0.37, 0.05, 0.37); part(top, 'dome', cap, 0, 0, 0, 0.43, 0.32, 0.43); part(top, 'cone', cap, 0, 0.36, 0, 0.17, 0.16, 0.17);
  for (let i = 0; i < 9; i++) { const a = i * 2.4; part(top, 'sph', glowS, Math.cos(a) * 0.31, 0.2 + (i % 2) * 0.05, Math.sin(a) * 0.31, 0.055, 0.035, 0.055); }
  for (const s of SIDES) { part(body, 'cyl', stem, 0.08, 0.3, s * 0.26, 0.045, 0.24, 0.045, s * 0.9); part(body, 'sph', stem, 0.1, 0.22, s * 0.37, 0.07, 0.07, 0.07); part(body, 'sph', stem, 0.08, 0.05, s * 0.15, 0.15, 0.08, 0.11); }
  for (const [x, z, k] of [[-0.3, 0.26, 1], [-0.32, -0.2, 0.7]]) { part(body, 'cyl', stem, x, 0.08 * k, z, 0.03, 0.16 * k, 0.03); part(body, 'dome', cap, x, 0.14 * k, z, 0.1 * k, 0.1 * k, 0.1 * k); }
  part(body, 'box', black, 0.2, 0.24, 0, 0.05, 0.06, 0.16);
  for (const s of SIDES) part(body, 'sph', black, 0.175, 0.39, s * 0.085, 0.04, 0.065, 0.06);
  return { root, body, eyes: SIDES.map(s => eye(body, 0x90ffc0, 0.205, 0.39, s * 0.085, 0.032)), mats: [stem, cap], chip: 0x6a3a44 };
}
function gazer() { // ひとつ目の怪物
  const { root, body } = rig(), flesh = rimMaterial(0x6a3840, 0xc08070, { roughness: 0.4 }), white = rimMaterial(0xd8d0b8, 0xe0b0a0, { roughness: 0.25 }), vein = rimMaterial(0xa03038), T = rimMaterial(0xe0d4b8), stalk = rimMaterial(0x54303c, 0xb07080);
  part(body, 'sph', flesh, -0.04, 0.45, 0, 0.36, 0.36, 0.36); part(body, 'sph', white, 0.13, 0.5, 0, 0.25, 0.25, 0.26);
  part(body, 'dome', flesh, 0.1, 0.53, 0, 0.3, 0.27, 0.31, 0, 0, 0.35); part(body, 'cyl', ember(0xffa020, 1.1), 0.36, 0.48, 0, 0.115, 0.03, 0.115, 0, 0, HALF);
  const eyes = [eye(body, 0x080204, 0.375, 0.48, 0, 0.05)];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; part(body, 'box', vein, 0.33, 0.5 + Math.cos(a) * 0.165, Math.sin(a) * 0.165, 0.012, 0.075, 0.012, a); }
  part(body, 'box', rimMaterial(0x1c080c), 0.24, 0.2, 0, 0.1, 0.07, 0.34); for (let i = -2; i <= 2; i++) part(body, 'cone', T, 0.285, 0.215, i * 0.065, 0.02, 0.07, 0.02, Math.PI);
  for (let i = 0; i < 5; i++) { const s = i - 2; part(body, 'cyl', stalk, -0.12 - (2 - Math.abs(s)) * 0.04, 0.84, s * 0.13, 0.026, 0.22, 0.026, s * 0.35, 0, 0.15); const q = [-0.12 - (2 - Math.abs(s)) * 0.04 - 0.01, 0.95, s * 0.17]; part(body, 'sph', white, ...q, 0.055, 0.055, 0.055); eye(body, 0x600810, q[0] + 0.045, q[1], q[2], 0.022); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; part(body, 'cone', stalk, Math.cos(a) * 0.23 - 0.02, 0.08, Math.sin(a) * 0.23, 0.06, 0.26, 0.06, Math.PI + Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  return { root, body, eyes, mats: [flesh, white, stalk], chip: 0x6a3840 };
}
function gargoyle() { // うずくまった石像。翼で跳ぶ
  const { root, body } = rig(), stone = rimMaterial(0x6c6c74, 0x90a0c8), dark = rimMaterial(0x484850, 0x7888b0), moss = rimMaterial(0x55663a);
  part(body, 'sph', stone, -0.06, 0.38, 0, 0.25, 0.3, 0.26); part(body, 'sph', dark, 0.06, 0.32, 0, 0.18, 0.22, 0.2);
  for (const s of SIDES) {
    part(body, 'sph', stone, 0.04, 0.2, s * 0.25, 0.21, 0.16, 0.11, 0, 0, 0.5); part(body, 'box', dark, 0.17, 0.04, s * 0.25, 0.25, 0.08, 0.14); for (let i = -1; i <= 1; i++) part(body, 'cone', dark, 0.31, 0.03, s * 0.25 + i * 0.045, 0.022, 0.08, 0.022, 0, 0, -HALF);
    part(body, 'taper', stone, 0.16, 0.32, s * 0.13, 0.06, 0.46, 0.06, 0, 0, 0.35); part(body, 'rock', dark, 0.27, 0.08, s * 0.11, 0.07, 0.06, 0.065);
  }
  const head = group(body, 0.17, 0.7, 0);
  part(head, 'sph', stone, 0, 0, 0, 0.16, 0.14, 0.15); part(head, 'box', stone, 0.12, -0.06, 0, 0.14, 0.1, 0.18); part(head, 'box', dark, 0.12, 0.05, 0, 0.09, 0.04, 0.24); part(head, 'box', dark, 0.19, -0.07, 0, 0.02, 0.025, 0.14);
  for (const s of SIDES) { part(head, 'cone', dark, -0.05, 0.19, s * 0.1, 0.045, 0.22, 0.045, s * 0.35, 0, 0.5); part(head, 'cone', stone, -0.03, 0.02, s * 0.2, 0.045, 0.16, 0.03, s * 1.1); part(head, 'cone', stone, 0.19, -0.03, s * 0.055, 0.016, 0.06, 0.016); }
  const flap = SIDES.map(s => { const w = group(body, -0.18, 0.56, s * 0.1); part(w, 'cyl', dark, -0.03, 0.15, s * 0.16, 0.035, 0.42, 0.035, s * 0.8); part(w, 'cone', dark, -0.03, 0.36, s * 0.34, 0.03, 0.14, 0.03); for (let i = 0; i < 3; i++) part(w, 'box', stone, -0.05 - i * 0.015, 0.1 - i * 0.09, s * (0.16 + i * 0.1), 0.03, 0.4 - i * 0.08, 0.14, s * (0.25 + i * 0.1)); w.userData.s = s; return w; });
  part(body, 'sph', moss, -0.16, 0.62, 0.08, 0.1, 0.05, 0.1); part(body, 'sph', moss, 0.02, 0.35, 0.3, 0.08, 0.04, 0.06);
  return { root, body, flap, lazyFlap: true, eyes: SIDES.map(s => eye(head, 0xff6a20, 0.165, 0.005, s * 0.065, 0.026)), mats: [stone, dark, moss], chip: 0x6c6c74 };
}

export const HEAVY = [null, orc, armor, minotaur, demon];
export const SWARM = [null, bat, spider, fireSkull, hound];
export const HOPPER = [null, mimic, myconid, gazer, gargoyle];
