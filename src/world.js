// world.js — 一階ぶんの石造り。動かないものは区画ごとにまとめて描く
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { idx, inMap, W, H, FLOOR, makeRng, lowWall } from './dungeon.js';
import * as TX from './textures.js';
import { puffTextures } from './textures.js';
import { rimMaterial } from './models.js';

export const PAL = {
  halls: { floor: [134, 124, 112], wall: [128, 116, 108], gap: '#1c1a1e', moss: 14, amb: [0x7488b8, 0x1a1c2a], light: 0xffa552, banner: '#7a2430', bg: 0x07080e },
  cells: { floor: [96, 116, 122], wall: [90, 112, 118], gap: '#111a1f', moss: 30, amb: [0x6092b0, 0x101c24], light: 0xffb060, banner: '#24506a', bg: 0x050a10 },
  crypt: { floor: [140, 136, 126], wall: [122, 118, 122], gap: '#1a1820', moss: 5, amb: [0x8484c0, 0x1a1626], light: 0xffc078, banner: '#4a3a6a', bg: 0x08060e },
  forge: { floor: [112, 92, 86], wall: [104, 80, 74], gap: '#1c0e0c', moss: 0, amb: [0x8a6a8a, 0x241010], light: 0xff7a30, banner: '#7a3414', bg: 0x0c0606 },
  moon: { floor: [112, 118, 150], wall: [96, 100, 138], gap: '#10101e', moss: 4, amb: [0x7890e0, 0x141a34], light: 0xffb060, banner: '#d8d0f0', bg: 0x070a1c },
};

const geo = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(),
  taper: new THREE.CylinderGeometry(0.8, 1, 1, 10).toNonIndexed(),
  sph: new THREE.SphereGeometry(1, 10, 7).toNonIndexed(),
  rock: new THREE.DodecahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.09, 5, 16).toNonIndexed(),
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const mtx = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));

export class World {
  constructor(scene) { this.scene = scene; this.root = null; this.tex = {}; }
  dispose() {
    if (!this.root) return;
    this.scene.remove(this.root);
    this.root.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); } });
    for (const m of this.owned) { m.dispose(); }
    for (const t of this.ownedTex) t.dispose();
  }
  build(F) {
    this.dispose();
    const root = this.root = new THREE.Group(); this.scene.add(root);
    const P = this.pal = PAL[F.theme.id], rng = makeRng(F.depth * 991 + 7);
    const floorT = TX.floorTexture(P, 100 + F.depth, P.moss), wallT = TX.wallTexture(P, 200 + F.depth, Math.floor(P.moss / 2));
    this.wood ||= TX.woodTexture(); this.web ||= TX.webTexture(); this.blob ||= TX.blobTexture(); this.glowT ||= TX.glowTexture();
    this.flames ||= TX.flameFrames(false); this.coldFlames ||= TX.flameFrames(true);
    this.runeT ||= TX.runeTexture(false); this.moonT ||= TX.runeTexture(true); this.puddleT ||= [1, 2, 3].map(n => TX.puddleTexture(n)); this.puddleRim ||= [1, 2, 3].map(n => TX.puddleTexture(n, true));
    const banner = TX.bannerTexture(P.banner);
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o });
    const M = {
      floor: std({ map: floorT, roughness: F.theme.id === 'cells' ? 0.62 : 0.85 }),
      wall: std({ map: wallT }),
      cap: std({ map: wallT, color: 0x5c5c68 }),
      stone: std({ map: wallT, color: 0xc8c4c0 }),
      wood: std({ map: this.wood, roughness: 0.8 }),
      iron: std({ color: 0x565a66, metalness: 0.6, roughness: 0.42 }),
      dark: std({ color: 0x18141a }),
      bone: rimMaterial(0xbab29c, 0x2a3450),
      gold: std({ color: 0xc89a34, metalness: 0.7, roughness: 0.34 }),
      cloth: std({ color: 0xa8333c }),
      ember: new THREE.MeshBasicMaterial({ color: 0xff7422 }),
    };
    this.M = M;
    this.owned = [...Object.values(M)]; this.ownedTex = [floorT, wallT, banner];
    const buckets = new Map();
    const add = (g, mat, matrix, uvWorld) => {
      const c = g.clone(); c.applyMatrix4(matrix);
      if (uvWorld) { // 世界の座標で貼る
        const p = c.attributes.position, n = c.attributes.normal, uv = c.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
          if (ay > 0.6) uv.setXY(i, p.getX(i) / uvWorld, p.getZ(i) / uvWorld);
          else uv.setXY(i, (ax > 0.6 ? p.getZ(i) : p.getX(i)) / uvWorld, p.getY(i) / uvWorld);
        }
      }
      const e = matrix.elements, key = mat + '|' + Math.floor(e[12] / 12) + ',' + Math.floor(e[14] / 12);
      (buckets.get(key) || buckets.set(key, []).get(key)).push(c);
    };
    this.add = add;
    const box = (mat, x, y, z, sx, sy, sz, rx, ry, rz, uv) => add(geo.box, mat, mtx(x, y, z, sx, sy, sz, rx, ry, rz), uv);
    const cyl = (mat, x, y, z, r, h, rx, ry, rz) => add(geo.cyl, mat, mtx(x, y, z, r, h, r, rx, ry, rz));
    const floorAt = (x, z) => inMap(x, z) && F.grid[idx(x, z)] === FLOOR;

    // ---- 床と壁 ----
    const plane = new THREE.PlaneGeometry(1, 1).toNonIndexed(); plane.rotateX(-Math.PI / 2);
    this.lowWall = new Set();
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const T0 = F.stairs; if (!F.final && x >= T0.tx && x <= T0.tx + 1 && z >= T0.tz && z <= T0.tz + 1) continue; // 階段の吹き抜け
      if (floorAt(x, z)) { add(plane, 'floor', mtx(x + 0.5, 0, z + 0.5, 1, 1, 1), 4); continue; }
      let adj = false; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (floorAt(x + dx, z + dz)) adj = true;
      if (!adj) continue;
      // 手前(カメラ側)の壁は低く切る
      const low = lowWall(F.grid, x, z);
      const h = low ? 0.42 : 2.15 + rng() * 0.12;
      if (low) this.lowWall.add(idx(x, z));
      box('wall', x + 0.5, h / 2, z + 0.5, 1, h, 1, 0, 0, 0, 2);
      box('cap', x + 0.5, h + 0.07, z + 0.5, 1.04, 0.14, 1.04, 0, 0, 0, 2);
      if (!low && floorAt(x, z + 1) && rng() < 0.16) box('stone', x + 0.5, h / 2, z + 1.06, 0.34, h, 0.18, 0, 0, 0, 2);
      if (!low && floorAt(x + 1, z) && rng() < 0.16) box('stone', x + 1.06, h / 2, z + 0.5, 0.18, h, 0.34, 0, 0, 0, 2);
    }
    plane.dispose();
    // 小石
    for (let i = 0; i < 620; i++) { const x = rng() * W, z = rng() * H; if (floorAt(Math.floor(x), Math.floor(z)) && (Math.abs(x - F.stairs.x) > 1.05 || Math.abs(z - F.stairs.z) > 1.05)) add(geo.rock, 'stone', mtx(x, 0.02, z, 0.03 + rng() * 0.06, 0.03, 0.03 + rng() * 0.06, rng(), rng() * 6, rng()), 2); }

    // ---- 小物 ----
    this.pillars = [];
    for (const p of F.props) {
      const { x, z, rot } = p;
      if (p.type === 'barrel') {
        add(geo.cyl, 'wood', mtx(x, 0.42, z, 0.34, 0.84, 0.34, 0, rot, 0));
        for (const y of [0.16, 0.66]) add(geo.torus, 'iron', mtx(x, y, z, 0.35, 0.35, 0.35, Math.PI / 2));
      } else if (p.type === 'crate') {
        const s = 0.62 + (rot % 1) * 0.14; box('wood', x, s / 2, z, s, s, s, 0, rot * 0.25, 0);
        for (const y of [0.03, s - 0.03]) box('iron', x, y, z, s + 0.03, 0.05, s + 0.03, 0, rot * 0.25, 0);
        if (rot > 4.5) box('wood', x + 0.06, s + 0.2, z, 0.38, 0.38, 0.38, 0, rot, 0);
      } else if (p.type === 'rubble') {
        for (let i = 0; i < 7; i++) { const s = 0.07 + rng() * 0.17; add(geo.rock, 'stone', mtx(x + (rng() - 0.5) * 0.8, s * 0.6, z + (rng() - 0.5) * 0.8, s, s * 0.7, s, rng() * 3, rng() * 3, 0), 2); }
      } else if (p.type === 'bones') {
        for (let i = 0; i < 6; i++) cyl('bone', x + (rng() - 0.5) * 0.7, 0.04, z + (rng() - 0.5) * 0.7, 0.03, 0.24 + rng() * 0.2, Math.PI / 2, 0, rng() * 6);
        add(geo.sph, 'bone', mtx(x + 0.15, 0.11, z - 0.1, 0.12, 0.11, 0.12)); add(geo.sph, 'dark', mtx(x + 0.22, 0.12, z - 0.03, 0.035, 0.035, 0.035));
      } else if (p.type === 'coffin') {
        box('stone', x, 0.25, z, 0.9, 0.5, 0.62, 0, 0, 0, 2); box('stone', x + 0.05, 0.56, z, 0.98, 0.14, 0.7, 0, 0.14, 0, 2); box('gold', x + 0.05, 0.645, z, 0.5, 0.02, 0.07, 0, 0.14, 0); box('gold', x + 0.17, 0.645, z, 0.07, 0.022, 0.28, 0, 0.14, 0);
      } else if (p.type === 'anvil') {
        box('dark', x, 0.18, z, 0.34, 0.36, 0.26); box('iron', x, 0.45, z, 0.7, 0.2, 0.34); add(geo.taper, 'iron', mtx(x + 0.45, 0.45, z, 0.09, 0.32, 0.09, 0, 0, -Math.PI / 2));
      } else if (p.type === 'brazier') {
        cyl('iron', x, 0.3, z, 0.07, 0.6); add(geo.taper, 'iron', mtx(x, 0.66, z, 0.32, 0.22, 0.32, Math.PI)); cyl('ember', x, 0.76, z, 0.22, 0.03);
        for (let i = 0; i < 3; i++) { const a = i * 2.09; cyl('iron', x + Math.cos(a) * 0.17, 0.12, z + Math.sin(a) * 0.17, 0.035, 0.34, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
      } else if (p.type === 'pillar') {
        const g = new THREE.Group(), mat = std({ map: wallT, color: 0xd0ccc8, transparent: true });
        this.owned.push(mat);
        const hh = p.broken ? 1.0 : 1.85;
        const mk = (ge, y, sx, sy, sz) => { const m = new THREE.Mesh(ge, mat); m.position.set(0, y, 0); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; m.userData.shared = true; g.add(m); };
        mk(geo.box, 0.12, 0.92, 0.24, 0.92); mk(geo.cyl, hh / 2, 0.31, hh, 0.31); if (!p.broken) mk(geo.box, hh + 0.08, 0.84, 0.22, 0.84);
        g.position.set(x, 0, z); root.add(g); this.pillars.push({ x, z, mat });
      } else if (p.type === 'cell') { // 鉄格子
        const x0 = p.tx, z0 = p.tz;
        for (let i = 0; i <= 10; i++) box('wood', x0 + i * 0.3, 0.75, z0 + 2 - 0.06, 0.07, 1.5, 0.07);
        for (let i = 0; i <= 6; i++) { box('wood', x0 + 0.04, 0.75, z0 + i * 0.32, 0.07, 1.5, 0.07); box('wood', x0 + 2.96, 0.75, z0 + i * 0.32, 0.07, 1.5, 0.07); }
        for (const y of [0.2, 1.42]) { box('wood', x0 + 1.5, y, z0 + 1.94, 3.08, 0.11, 0.11); box('wood', x0 + 0.04, y, z0 + 1, 0.11, 0.11, 2); box('wood', x0 + 2.96, y, z0 + 1, 0.11, 0.11, 2); }
        add(geo.sph, 'bone', mtx(x0 + 1.1, 0.13, z0 + 0.8, 0.13, 0.12, 0.13)); for (let i = 0; i < 7; i++) cyl('bone', x0 + 0.6 + rng() * 1.8, 0.05, z0 + 0.4 + rng() * 1.2, 0.03, 0.35, Math.PI / 2, 0, rng() * 6);
      }
    }
    // 壁の松明の金具
    for (const t of F.torches) {
      if (t.kind === 'wall') { box('iron', t.x + t.nx * 0.03, 1.12, t.z + t.nz * 0.03, 0.12, 0.3, 0.12); cyl('wood', t.x + t.nx * 0.12, 1.22, t.z + t.nz * 0.12, 0.05, 0.42, t.nz * 0.4, 0, -t.nx * 0.4); cyl('iron', t.x + t.nx * 0.2, 1.42, t.z + t.nz * 0.2, 0.09, 0.08); }
      if (t.kind === 'pedestal') { box('stone', t.x, 0.06, t.z, 0.42, 0.12, 0.42, 0, 0, 0, 2); cyl('stone', t.x, 0.44, t.z, 0.11, 0.66); box('stone', t.x, 0.8, t.z, 0.32, 0.08, 0.32, 0, 0, 0, 2); cyl('dark', t.x, 0.89, t.z, 0.19, 0.12); cyl('ember', t.x, 0.955, t.z, 0.15, 0.02); } // 階段の脇の火皿
    }
    // 旗・蜘蛛の巣
    const bm = std({ map: banner, alphaTest: 0.5, side: THREE.DoubleSide }), wm = new THREE.MeshBasicMaterial({ map: this.web, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    this.owned.push(bm, wm);
    for (const d of F.decals) {
      if (d.type === 'banner') { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.3), bm); m.position.set(d.x, 1.35, d.z); m.receiveShadow = true; root.add(m); }
      else { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), wm); m.rotation.x = -Math.PI / 2; m.position.set(d.x + 0.75, 1.9, d.z + 0.75); const wx = Math.floor(d.x), wz = Math.floor(d.z); if (!floorAt(wx, wz - 1) && !lowWall(F.grid, wx, wz - 1)) root.add(m); }
    }
    // 水たまり(火を映す)
    const pm = this.puddleT.map(t => std({ color: F.theme.id === 'forge' ? 0x2a0e0a : 0x1d4868, emissive: F.theme.id === 'forge' ? 0x0c0402 : 0x04121e, alphaMap: t, transparent: true, opacity: 0.82, roughness: 0.1, metalness: 0.35, depthWrite: false }));
    this.owned.push(...pm);
    const rim = this.puddleRim.map(t => new THREE.MeshBasicMaterial({ map: t, color: F.theme.id === 'forge' ? 0x6a3020 : 0x4a80a8, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.owned.push(...rim); this.reflects = [];
    F.puddles.forEach((p, i) => {
      if (![[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]].every(([a, b]) => floorAt(Math.floor(p.x + a * p.r), Math.floor(p.z + b * p.r)))) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.r * 2, p.r * 2), pm[i % 3]); m.rotation.set(-Math.PI / 2, 0, p.rot); m.position.set(p.x, 0.012 + (i % 5) * 0.001, p.z); m.receiveShadow = true; root.add(m);
      const e = new THREE.Mesh(new THREE.PlaneGeometry(p.r * 2, p.r * 2), rim[i % 3]); e.rotation.copy(m.rotation); e.position.copy(m.position); e.position.y += 0.002; root.add(e);
      // 近い炎が縦に伸びて映る
      if (F.torches.some(t => Math.hypot(t.x - p.x, t.z - p.z) < 4.5)) {
        const rm = new THREE.MeshBasicMaterial({ map: this.glowT, color: 0xff9a40, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }); this.owned.push(rm);
        const q = new THREE.Mesh(new THREE.PlaneGeometry(p.r * 0.45, p.r * 1.5), rm); q.rotation.set(-Math.PI / 2, 0, Math.PI / 4); q.position.set(p.x, 0.022, p.z); root.add(q); this.reflects.push({ q, rm, ph: i });
      }
    });
    // 冷たい光のもと
    this.runes = [];
    for (const c of F.cold) {
      const mat = new THREE.MeshBasicMaterial({ map: c.kind === 'moon' ? this.moonT : this.runeT, transparent: true, opacity: c.kind === 'moon' ? 0.16 : 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
      this.owned.push(mat);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), mat); m.rotation.x = -Math.PI / 2; m.position.set(c.x, 0.025, c.z); root.add(m); this.runes.push({ m, mat, kind: c.kind, base: mat.opacity });
    }

    // まとめる
    for (const [key, list] of buckets) {
      const mat = M[key.split('|')[0]];
      const merged = mergeGeometries(list, false); list.forEach(g => g.dispose());
      const m = new THREE.Mesh(merged, mat); m.receiveShadow = true; m.castShadow = !key.startsWith('floor') && !key.startsWith('ember');
      m.matrixAutoUpdate = false; root.add(m);
    }
    this.buildDynamic(F);
  }
  mesh(ge, mat, x, y, z, sx, sy, sz, parent) { const m = new THREE.Mesh(ge, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; m.userData.shared = true; (parent || this.root).add(m); return m; }
  buildDynamic(F) {
    const M = this.M, root = this.root;
    // 宝箱
    this.chests = F.chests.map(c => {
      const g = new THREE.Group(); g.position.set(c.x, 0, c.z); root.add(g);
      this.mesh(geo.box, M.wood, 0, 0.22, 0, 0.72, 0.44, 0.5, g); this.mesh(geo.box, M.gold, 0, 0.22, 0, 0.1, 0.46, 0.52, g);
      const lid = new THREE.Group(); lid.position.set(0, 0.44, -0.25); g.add(lid);
      this.mesh(geo.box, M.wood, 0, 0.1, 0.25, 0.74, 0.2, 0.52, lid); this.mesh(geo.box, M.gold, 0, 0.11, 0.25, 0.1, 0.22, 0.54, lid); this.mesh(geo.box, M.gold, 0, 0.02, 0.52, 0.14, 0.14, 0.04, lid);
      return { c, lid, a: 0 };
    });
    // 錠の扉(鉄で締めた木の戸)
    const L = F.lock;
    this.gate = new THREE.Group(); root.add(this.gate);
    const gateMat = M.wood;
    for (const [x, z] of L.tiles) {
      const g = new THREE.Group(); g.position.set(x + 0.5, 0, z + 0.5); if (!L.alongX) g.rotation.y = Math.PI / 2; this.gate.add(g);
      this.mesh(geo.box, gateMat, 0, 0.8, 0, 1, 1.6, 0.18, g);
      for (const y of [0.25, 0.85, 1.4]) this.mesh(geo.box, M.iron, 0, y, 0, 1.01, 0.11, 0.22, g);
      for (const xx of [-0.33, 0, 0.33]) this.mesh(geo.cyl, M.iron, xx, 1.72, 0, 0.04, 0.26, 0.04, g);
    }
    this.lockMark = this.mesh(geo.box, M.gold, L.x + (L.alongX ? 0 : -0.16), 0.85, L.z + (L.alongX ? -0.16 : 0), 0.24, 0.3, 0.24, this.gate);
    this.gateY = 0;
    // 通路の木の扉わく
    for (const c of F.corridors) {
      const A = F.rooms[c.a];
      const t = c.tiles.filter(([x, z]) => (x === A.x0 - 1 || x === A.x0 + A.w || z === A.z0 - 1 || z === A.z0 + A.h));
      if (t.length !== 2 || L.tiles.some(l => l[0] === t[0][0] && l[1] === t[0][1])) continue;
      const alongX = t[0][1] === t[1][1];
      const cx = (t[0][0] + t[1][0]) / 2 + 0.5, cz = (t[0][1] + t[1][1]) / 2 + 0.5;
      // 部屋の手前側の出口は、こよみを隠さないように腰の高さにする
      const front = t[0][0] === A.x0 + A.w || t[0][1] === A.z0 + A.h, k = front ? 0.4 : 1;
      for (const s of [-1, 1]) {
        this.mesh(geo.box, M.wood, cx + (alongX ? s * 0.96 : 0), 0.7 * k, cz + (alongX ? 0 : s * 0.96), 0.16, 1.4 * k, 0.16);
        // 開いた戸板
        this.mesh(geo.box, M.wood, cx + (alongX ? s * 0.9 : 0.42), 0.58 * k, cz + (alongX ? 0.42 : s * 0.9), alongX ? 0.1 : 0.72, 1.14 * k, alongX ? 0.72 : 0.1);
      }
    }
    // 階段
    const T = F.stairs, st = new THREE.Group(); st.position.set(T.x, 0, T.z); root.add(st);
    if (F.final) this.buildBonfire(st);
    else {
      // 穴の内がわ: 奥へ行くほど暗い壁と、6 段
      const mats = k => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(k), map: M.stone.map, roughness: 0.95 }); this.owned.push(m); return m; };
      const hole = new THREE.MeshBasicMaterial({ color: 0x010104 }); this.owned.push(hole);
      this.mesh(geo.box, hole, 0, -2.2, 0, 2.2, 0.05, 2.2, st).castShadow = false;
      const side = mats(0.22);
      for (const [x, z, sx, sz] of [[-1.06, 0, 0.12, 2.24], [1.06, 0, 0.12, 2.24], [0, -1.06, 2.24, 0.12], [0, 1.06, 2.24, 0.12]]) this.mesh(geo.box, side, x, -1.12, z, sx, 2.2, sz, st).castShadow = false;
      for (let i = 0; i < 6; i++) { const top = -(i + 1) * 0.26, z = 1 - (i + 0.5) / 3; this.mesh(geo.box, mats(0.75 * Math.pow(0.74, i)), 0, (top - 2.2) / 2, z, 1.98, top + 2.2, 1 / 3, st).castShadow = false; this.mesh(geo.box, mats(0.95 * Math.pow(0.72, i)), 0, top + 0.012, z + 0.14, 1.98, 0.03, 0.06, st).castShadow = false; }
    }
    if (!F.final) for (const [x, z, sx, sz] of [[-0.98, 0, 0.2, 2.1], [0.98, 0, 0.2, 2.1], [0, -0.98, 2.1, 0.2]]) this.mesh(geo.box, M.stone, x, 0.14, z, sx, 0.28, sz, st);
    // 石の祭壇: 段の上の供物台。赤い布とろうそく、宙に浮く青い水晶
    const S = F.shrine || { x: -50, z: -50 }, sh = new THREE.Group(); sh.position.set(S.x, 0, S.z); sh.rotation.y = Math.PI / 4; root.add(sh);
    const std1 = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o }); this.owned.push(m); return m; };
    const cloth = std1(0x7a1c28), gold = std1(0xb08a3c, { metalness: 0.6, roughness: 0.4 }), wax = std1(0xe8dcc0), om = new THREE.MeshBasicMaterial({ color: 0x8adcff }), cm = new THREE.MeshBasicMaterial({ color: 0xffc860 }); this.owned.push(om, cm); this.candleM = cm;
    this.mesh(geo.box, M.stone, 0, 0.07, 0, 1.12, 0.14, 0.92, sh); this.mesh(geo.box, M.stone, 0, 0.19, -0.03, 0.94, 0.12, 0.7, sh);
    this.mesh(geo.box, M.stone, 0, 0.47, -0.05, 0.72, 0.46, 0.44, sh); this.mesh(geo.box, M.stone, 0, 0.76, -0.05, 1.02, 0.13, 0.62, sh);
    for (const s of [-1, 1]) { this.mesh(geo.cyl, M.stone, s * 0.4, 0.47, 0.18, 0.06, 0.46, 0.06, sh); this.mesh(geo.cyl, M.stone, s * 0.4, 0.47, -0.28, 0.06, 0.46, 0.06, sh); }
    this.mesh(geo.box, cloth, 0, 0.832, -0.05, 0.4, 0.02, 0.64, sh); this.mesh(geo.box, cloth, 0, 0.62, 0.275, 0.4, 0.42, 0.025, sh); this.mesh(geo.box, gold, 0, 0.42, 0.28, 0.4, 0.035, 0.03, sh); this.mesh(this.crysGeo ||= new THREE.OctahedronGeometry(1, 0), gold, 0, 0.62, 0.29, 0.07, 0.1, 0.02, sh);
    this.candles = []; for (const [x, z, k] of [[-0.42, 0.08, 0.2], [-0.34, -0.14, 0.13], [-0.45, -0.24, 0.26], [0.42, 0.08, 0.15], [0.35, -0.13, 0.23], [0.45, -0.24, 0.18]]) { this.mesh(geo.cyl, wax, x, 0.825 + k / 2, z, 0.038, k, 0.038, sh); const f = this.mesh(this.crysGeo, cm, x, 0.87 + k, z, 0.022, 0.055, 0.022, sh); f.castShadow = false; this.candles.push(f); }
    this.mesh(geo.taper, gold, 0, 0.88, -0.05, 0.11, 0.08, 0.11, sh);
    this.orb = this.mesh(this.crysGeo, om, 0, 1.15, -0.05, 0.11, 0.19, 0.11, sh); this.orb.castShadow = false;
    // 鍵
    this.key = new THREE.Group(); root.add(this.key);
    const km = new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0x9a6a10, metalness: 0.7, roughness: 0.3 }); this.owned.push(km);
    this.mesh(geo.torus, km, 0, 0.2, 0, 0.14, 0.14, 0.4, this.key); this.mesh(geo.box, km, 0, -0.08, 0, 0.06, 0.34, 0.06, this.key); this.mesh(geo.box, km, 0.09, -0.2, 0, 0.14, 0.06, 0.06, this.key); this.mesh(geo.box, km, 0.07, -0.1, 0, 0.1, 0.05, 0.05, this.key);
    // 罠
    this.spikes = []; this.blades = []; this.jets = []; this.plates = []; this.kegs = [];
    for (const k of F.kegs) this.buildKeg(k, root, std1);
    for (const t of F.traps) {
      if (t.type === 'spike') {
        this.mesh(geo.box, M.iron, t.x, 0.012, t.z, 0.9, 0.024, 0.9).castShadow = false;
        for (let i = 0; i < 9; i++) this.mesh(geo.cyl, M.dark, t.x - 0.26 + (i % 3) * 0.26, 0.027, t.z - 0.26 + Math.floor(i / 3) * 0.26, 0.055, 0.006, 0.055).castShadow = false;
        const g = new THREE.Group(); g.position.set(t.x, -0.5, t.z); root.add(g);
        for (let i = 0; i < 9; i++) this.mesh(this.spikeGeo ||= new THREE.ConeGeometry(0.05, 0.42, 6), M.iron, -0.26 + (i % 3) * 0.26, 0.2, -0.26 + Math.floor(i / 3) * 0.26, 1, 1, 1, g);
        this.spikes.push(g);
      } else if (t.type === 'jet') this.buildJet(t, root, std1);
      else if (t.type === 'plate') this.buildPlate(t, root);
      else {
        const g = new THREE.Group(); root.add(g);
        const bladeGeo = this.bladeGeo ||= new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20, 1, false, -Math.PI / 2, Math.PI);
        const arm = new THREE.Group(); arm.position.y = 2.9; g.add(arm);
        this.mesh(geo.cyl, M.wood, 0, -1.1, 0, 0.045, 2.2, 0.045, arm);
        const b = this.mesh(bladeGeo, M.iron, 0, -2.2, 0, 1, 1, 1, arm); b.rotation.set(Math.PI / 2, 0, 0);
        if (!t.alongX) g.rotation.y = -Math.PI / 2;
        g.position.set(t.x, 0, t.z);
        this.mesh(geo.box, M.dark, t.x, 0.008, t.z, t.alongX ? 2.9 : 0.14, 0.012, t.alongX ? 0.14 : 2.9).castShadow = false;
        this.blades.push({ arm, t });
      }
    }
  }
  buildKeg(k, root, std1) { // 火薬樽: 赤い樽に、火のしるしと導火線
    const M = this.M, g = new THREE.Group(), red = std1(0xa03020, { emissive: 0x000000 }), mark = std1(0xf0c050, { emissive: 0x6a4008 }); g.position.set(k.x, 0, k.z); root.add(g);
    this.mesh(geo.cyl, red, 0, 0.36, 0, 0.29, 0.72, 0.29, g); this.mesh(geo.cyl, red, 0, 0.36, 0, 0.34, 0.36, 0.34, g); this.mesh(geo.cyl, M.dark, 0, 0.725, 0, 0.24, 0.02, 0.24, g);
    for (const y of [0.14, 0.58]) this.mesh(geo.torus, M.iron, 0, y, 0, 0.32, 0.32, 0.4, g).rotation.x = Math.PI / 2;
    const m = this.mesh(this.crysGeo, mark, 0.245, 0.37, 0.245, 0.11, 0.17, 0.03, g); m.rotation.y = Math.PI / 4;
    const f = this.mesh(geo.cyl, M.bone, 0.04, 0.82, 0, 0.018, 0.2, 0.018, g); f.rotation.z = -0.4;
    this.kegs.push({ k, g, red });
  }
  buildJet(t, root, std1) { // 炎を吐く石の顔(角のある魔物)
    const g = new THREE.Group(), M = this.M, pale = std1(0xc9beb0), dim = std1(0x8d8278), bone = std1(0xf0e6cc), eye = new THREE.MeshBasicMaterial({ color: 0x2a1008 }), throat = new THREE.MeshBasicMaterial({ color: 0x120806 }), cone = this.spikeGeo ||= new THREE.ConeGeometry(0.05, 0.42, 6); this.owned.push(eye, throat);
    g.position.set(t.wx, 0.02, t.wz); if (t.nx) g.rotation.y = Math.PI / 2; root.add(g);
    const b = (m, x, y, z, sx, sy, sz, rz = 0, rx = 0) => { const q = this.mesh(geo.box, m, x, y, z, sx, sy, sz, g); q.rotation.z = rz; q.rotation.x = rx; return q; };
    b(dim, 0, 0.92, 0.04, 1.24, 1.36, 0.1); b(M.iron, 0, 0.26, 0.07, 1.3, 0.09, 0.16); b(M.iron, 0, 1.58, 0.07, 1.3, 0.09, 0.16);
    b(pale, 0, 1.12, 0.18, 0.8, 0.62, 0.26); b(pale, 0, 0.78, 0.16, 0.66, 0.4, 0.2);
    for (const s of [-1, 1]) {
      b(pale, s * 0.21, 1.33, 0.36, 0.42, 0.13, 0.2, s * 0.38); b(eye, s * 0.2, 1.17, 0.325, 0.24, 0.12, 0.04, s * 0.3); b(pale, s * 0.36, 0.92, 0.28, 0.14, 0.34, 0.16, s * 0.15);
      const h = this.mesh(cone, bone, s * 0.5, 1.5, 0.22, 2.6, 1.15, 2.6, g); h.rotation.z = -s * 0.6; const f = this.mesh(cone, bone, s * 0.17, 0.83, 0.33, 1.1, 0.42, 1.1, g); f.rotation.x = Math.PI;
    }
    b(pale, 0, 1.07, 0.38, 0.17, 0.24, 0.2); b(throat, 0, 0.77, 0.275, 0.52, 0.3, 0.04); b(pale, 0, 0.55, 0.3, 0.6, 0.15, 0.3, 0, 0.15);
    const sm = new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, opacity: 0.8, depthWrite: false }); this.owned.push(sm);
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(1.25, t.len + 0.6), sm); scorch.rotation.x = -Math.PI / 2; scorch.position.set(0, 0.02, t.len / 2); g.add(scorch);
    this.puffT ||= puffTextures();
    const puffs = Array.from({ length: 22 }, (_, i) => { const m = new THREE.SpriteMaterial({ map: this.puffT[i % 3], transparent: true, depthWrite: false }); this.owned.push(m); const s = new THREE.Sprite(m); s.userData.shared = true; s.visible = false; g.add(s); return s; });
    const hm = new THREE.SpriteMaterial({ map: this.glowT, color: 0xff7a20, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); this.owned.push(hm); const halo = new THREE.Sprite(hm); halo.userData.shared = true; halo.position.set(0, 0.85, 0.5); g.add(halo);
    this.jets.push({ t, eye, throat, puffs, halo });
  }
  buildPlate(t, root) { // 踏む石板と、壁の矢の口
    const M = this.M; this.mesh(geo.box, M.dark, t.x, 0.008, t.z, 0.94, 0.016, 0.94).castShadow = false;
    const p = this.mesh(geo.box, M.stone, t.x, 0.045, t.z, 0.78, 0.09, 0.78), r = this.mesh(geo.box, M.gold || M.iron, t.x, 0.05, t.z, 0.34, 0.092, 0.34); r.rotation.y = Math.PI / 4;
    const g = new THREE.Group(); g.position.set(t.wx, 0, t.wz); if (t.nx) g.rotation.y = Math.PI / 2; root.add(g);
    this.mesh(geo.box, M.iron, 0, 0.72, 0.05, 0.6, 0.6, 0.12, g); for (const [x, y] of [[0, 0.86], [-0.15, 0.62], [0.15, 0.62]]) this.mesh(geo.cyl, M.dark, x, y, 0.115, 0.07, 0.02, 0.07, g).rotation.x = Math.PI / 2;
    this.plates.push({ t, p, r });
  }
  updateTraps(g, time) {
    for (const { t, eye, throat, puffs, halo } of this.jets) {
      const st = g.jetState(t), c = g.jetTime(t), warm = st === 1 ? (c - 2.4) / 0.85 : st === 2 ? 1 : 0, ext = st === 2 ? Math.min(1, (c - 3.25) / 0.2) * Math.min(1, (4.4 - c) / 0.2 + 0.2) : 0;
      const e = warm * (st === 1 ? 0.7 + Math.sin(time * 30) * 0.3 : 1); eye.color.setRGB(0.05 + 2.2 * e, 0.02 + 0.8 * e, 0.01 + 0.1 * e); throat.color.setRGB(0.02 + 1.6 * e * e, 0.01 + 0.35 * e * e, 0.01); halo.material.opacity = 0.5 * e; halo.scale.setScalar(0.6 + warm * 0.7 + ext * 1.2);
      puffs.forEach((s, i) => { // 口から丸くふくらみながら吹き出す火の玉の列
        s.visible = ext > 0; if (!s.visible) return; const u = (time * 1.9 + i / puffs.length) % 1, k = (0.34 + u * 0.95) * (u > 0.82 ? 1 - (u - 0.82) * 2.4 : 1);
        s.material.map = this.puffT[u < 0.3 ? 0 : u < 0.68 ? 1 : 2]; s.material.opacity = u > 0.72 ? (1 - u) * 3.5 : 0.95; s.material.rotation = i * 2.4 + time * (i % 2 ? 5 : -5); s.renderOrder = u < 0.5 ? 2 : 1;
        s.position.set(Math.sin(i * 5.1 + time * 7) * 0.16 * u, 0.77 - u * 0.2 + u * u * 0.15, 0.36 + u * (t.len - 0.55) * ext); s.scale.set(k, k, 1);
      });
    }
    for (const { t, p, r } of this.plates) { const y = t.down ? 0.012 : 0.045; p.position.y += (y - p.position.y) * 0.4; r.position.y = p.position.y + 0.005; }
    for (const { k, g: b, red } of this.kegs) { b.visible = !k.gone; const on = k.lit > 0, w = on ? Math.sin(time * (k.lit < 0.4 ? 50 : 26)) * 0.5 + 0.5 : 0; red.emissive.setRGB(w * 0.9, w * 0.35, w * 0.08); b.scale.setScalar(1 + w * 0.07); b.rotation.z = on ? Math.sin(time * 40) * 0.03 : 0; }
  }
  buildBonfire(at) { // 終わりの階: 階段のかわりに、火の消えた大きなかがり火
    const M = this.M, logM = new THREE.MeshStandardMaterial({ color: 0x3a261a, roughness: 0.95 }), coal = new THREE.MeshStandardMaterial({ color: 0x1a1614, emissive: 0x000000, roughness: 1 }); this.owned.push(logM, coal);
    this.mesh(geo.cyl, M.stone, 0, 0.09, 0, 0.98, 0.18, 0.98, at); this.mesh(geo.cyl, M.stone, 0, 0.25, 0, 0.74, 0.16, 0.74, at); this.mesh(geo.taper, M.stone, 0, 0.5, 0, 0.42, 0.4, 0.42, at);
    const bowl = this.mesh(geo.taper, M.iron, 0, 0.82, 0, 0.72, 0.32, 0.72, at); bowl.rotation.x = Math.PI;
    const rim = this.mesh(geo.torus, M.iron, 0, 0.98, 0, 0.72, 0.72, 0.8, at); rim.rotation.x = Math.PI / 2; this.mesh(geo.cyl, coal, 0, 0.95, 0, 0.66, 0.06, 0.66, at);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; this.mesh(geo.cyl, M.iron, Math.cos(a) * 0.74, 1.05, Math.sin(a) * 0.74, 0.035, 0.34, 0.035, at); this.mesh(this.spikeGeo ||= new THREE.ConeGeometry(0.05, 0.42, 6), M.iron, Math.cos(a) * 0.74, 1.33, Math.sin(a) * 0.74, 1, 0.55, 1, at); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, l = this.mesh(geo.cyl, logM, Math.cos(a) * 0.22, 1.2, Math.sin(a) * 0.22, 0.075, 0.72, 0.075, at); l.rotation.set(-Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62); }
    const flames = [[0, 0, 1.5], [-0.24, 0.14, 1.0], [0.24, 0.1, 1.1]].map(([x, z, k], i) => { const m = new THREE.SpriteMaterial({ map: this.flames[i], transparent: true, depthWrite: false }); this.owned.push(m); const s = new THREE.Sprite(m); s.position.set(x, 1.0, z); s.center.set(0.5, 0.08); s.userData.shared = true; s.visible = false; at.add(s); return { s, k }; });
    const hm = new THREE.SpriteMaterial({ map: this.glowT, color: 0xff8a28, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }); this.owned.push(hm); const halo = new THREE.Sprite(hm); halo.position.set(0, 1.7, 0); halo.visible = false; halo.userData.shared = true; at.add(halo);
    this.fire = { flames, halo, coal, k: 0 };
  }
  update(g, time, dt) {
    if (this.fire && g.F.final) { // 火がつくと、下からひと息に燃え上がる
      const B = this.fire, lit = g.hero.state === 'clear'; B.k = lit ? Math.min(1, B.k + dt * 1.1) : 0; const e = B.k * (2 - B.k) * (1 + Math.sin(B.k * Math.PI) * 0.25);
      B.flames.forEach((f, i) => { f.s.visible = lit; f.s.material.map = this.flames[Math.floor(time * 10 + i * 1.7) % 4]; const h = f.k * e * (1 + Math.sin(time * 9 + i * 2) * 0.06); f.s.scale.set(Math.max(0.01, h * 0.8), Math.max(0.01, h * 1.35), 1); });
      B.halo.visible = lit; B.halo.scale.setScalar(4.2 * e + 0.01); B.coal.emissive.setRGB(0.9 * e, 0.25 * e, 0.03 * e);
    }
    const F = g.F, h = g.hero;
    for (const c of this.chests) { c.a += ((c.c.open ? -1.9 : 0) - c.a) * Math.min(1, dt * 9); c.lid.rotation.x = c.a; }
    if (F.lock.open) { this.gateY = Math.min(1, this.gateY + dt * 1.4); this.gate.position.y = -this.gateY * 1.9; this.gate.visible = this.gateY < 1; }
    this.lockMark.scale.setScalar(g.hasKey ? 0.26 + Math.sin(time * 6) * 0.04 : 0.24);
    this.orb.position.y = 1.17 + Math.sin(time * 2.2) * 0.05; this.orb.rotation.y = time * 1.3; this.orb.visible = !!F.shrine && !F.shrine.used;
    this.candles.forEach((c, i) => { c.visible = this.orb.visible; c.scale.set(0.022, 0.055 + Math.sin(time * 14 + i * 2.1) * 0.012, 0.022); });
    const K = F.keyItem; this.key.visible = !!K && !K.taken;
    if (this.key.visible) { this.key.position.set(K.x, 0.55 + Math.sin(time * 3) * 0.08, K.z); this.key.rotation.y = time * 2.4; }
    const sp = g.spikeState(), sy = sp === 2 ? 0 : sp === 1 ? -0.34 : -0.5;
    for (const s of this.spikes) s.position.y += (sy - s.position.y) * Math.min(1, dt * 30);
    for (const b of this.blades) { const p = g.bladePos(b.t); b.arm.rotation.z = Math.asin(p.s / 2.2) ; b.arm.position.y = 2.75; }
    this.updateTraps(g, time);
    for (const p of this.pillars) { const front = (p.x - h.x) + (p.z - h.z), side = Math.abs((p.x - h.x) - (p.z - h.z)); const o = front > 0.3 && front < 4.8 && side < 1.9 ? 0.24 : 1; p.mat.opacity += (o - p.mat.opacity) * Math.min(1, dt * 8); }
    for (const f of this.reflects) { f.rm.opacity = 0.34 + Math.sin(time * 9 + f.ph) * 0.12 + Math.sin(time * 21 + f.ph * 2) * 0.08; f.q.scale.set(1 + Math.sin(time * 13 + f.ph) * 0.18, 1 + Math.sin(time * 7 + f.ph) * 0.08, 1); }
    for (const r of this.runes) { if (r.kind === 'rune') r.m.rotation.z = time * 0.12; r.mat.opacity = r.base * (r.kind === 'rune' ? 0.75 + Math.sin(time * 1.7 + r.m.position.x) * 0.25 : 1); }
  }
}
