// dungeon.js — 地下の一階ぶんを作る。DOM も three も使わない(node の試験でも動く)
export const W = 72, H = 72;
export const WALL = 0, FLOOR = 1;
export const THEMES = [
  { id: 'halls', name: '古い大広間' },
  { id: 'cells', name: '水に沈んだ牢' },
  { id: 'crypt', name: '骨の納骨堂' },
  { id: 'forge', name: '残り火の鍛冶場' },
];

export const FINAL_DEPTH = 15; // 奈落のヒュドラがいる、終わりの階
const FINAL = { id: 'moon', name: '奈落の竜穴' };

export function makeRng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.range = (a, b) => a + r() * (b - a);
  return r;
}

export const idx = (x, z) => x + z * W;
export const inMap = (x, z) => x >= 0 && z >= 0 && x < W && z < H;

// 手前(カメラ側)の壁は低く切る
export function lowWall(grid, x, z) { return [[-1, 0], [0, -1], [-1, -1], [-2, -2], [-2, -1], [-1, -2], [-2, 0], [0, -2], [-3, -2], [-2, -3], [-3, -3]].some(([a, b]) => inMap(x + a, z + b) && grid[idx(x + a, z + b)] === FLOOR); }

export function generate(depth, rng) {
  if (depth === FINAL_DEPTH) return finalHall(depth, rng);
  for (let tries = 0; tries < 60; tries++) {
    const F = build(depth, rng);
    if (F && validate(F)) return F;
  }
  throw new Error('dungeon generation failed');
}

// 15 階は主の間ひとつだけ。手前の隅から入り、奥の隅のかがり火が終点
function finalHall(depth, rng) {
  const grid = new Uint8Array(W * H), block = new Uint8Array(W * H), roomAt = new Int8Array(W * H).fill(-1);
  const R = { n: 0, x0: 26, z0: 26, w: 16, h: 15, main: true, type: 'boss', links: [] }; R.cx = R.x0 + R.w / 2; R.cz = R.z0 + R.h / 2;
  for (let z = R.z0; z < R.z0 + R.h; z++) for (let x = R.x0; x < R.x0 + R.w; x++) { grid[idx(x, z)] = FLOOR; roomAt[idx(x, z)] = 0; }
  const F = { depth, theme: FINAL, boss: true, final: true, grid, block, roomAt, rooms: [R], corridors: [], props: [], torches: [], traps: [], kegs: [], doors: [], chests: [], cold: [], puddles: [], decals: [], spawns: [], keyItem: null, shrine: null,
    stairs: { x: R.x0 + 2, z: R.z0 + 2, tx: R.x0 + 1, tz: R.z0 + 1 }, lock: { tiles: [], open: false, x: -50, z: -50, alongX: true }, start: { x: R.x0 + R.w - 2.5, z: R.z0 + R.h - 2.5 } };
  const put = (type, tx, tz, extra = {}) => { const p = { type, x: tx + 0.5, z: tz + 0.5, tx, tz, room: 0, rot: rng() * 6.283, ...extra }; F.props.push(p); if (type !== 'rubble' && type !== 'bones') block[idx(tx, tz)] = 1; return p; };
  const x1 = R.x0 + R.w - 1, z1 = R.z0 + R.h - 1;
  for (const [x, z] of [[x1, R.z0], [R.x0, z1], [R.x0 + 6, R.z0], [R.x0, R.z0 + 6], [x1, R.z0 + 7], [R.x0 + 7, z1]]) { put('brazier', x, z); F.torches.push({ x: x + 0.5, z: z + 0.5, y: 0.85, room: 0, kind: 'brazier' }); }
  for (const x of [R.x0 + 4, R.x0 + 9, R.x0 + 13]) F.torches.push({ x: x + 0.5, z: R.z0 + 0.12, nx: 0, nz: 1, y: 1.45, room: 0, kind: 'wall' });
  for (const z of [R.z0 + 4, R.z0 + 10]) F.torches.push({ x: R.x0 + 0.12, z: z + 0.5, nx: 1, nz: 0, y: 1.45, room: 0, kind: 'wall' });
  for (const [x, z, broken] of [[R.x0 + 8, R.z0 + 1, false], [R.x0 + 1, R.z0 + 8, false], [x1 - 1, R.z0 + 3, true], [R.x0 + 3, z1 - 1, true]]) put('pillar', x, z, { broken });
  for (const [t, x, z] of [['bones', R.x0 + 3, R.z0 + 4], ['bones', R.x0 + 11, R.z0 + 2], ['rubble', x1, R.z0 + 2], ['rubble', R.x0 + 2, z1], ['bones', x1 - 1, z1 - 4], ['rubble', R.x0 + 12, R.z0]]) put(t, x, z);
  for (const [x, z] of [[R.x0 + 5, R.z0 + 5], [R.x0 + 11, R.z0 + 9]]) F.cold.push({ x, z, room: 0, kind: 'rune' });
  F.cold.push({ x: R.x0 + 12, z: R.z0 + 3, room: 0, kind: 'moon' });
  for (let i = 0; i < 6; i++) F.puddles.push({ x: R.x0 + 1.5 + rng() * (R.w - 3), z: R.z0 + 4 + rng() * (R.h - 6), r: 0.5 + rng() * 0.8, rot: rng() * 6.283, room: 0 });
  for (const x of [R.x0 + 2, R.x0 + 7, R.x0 + 11]) F.decals.push({ type: 'banner', x: x + 0.5, z: R.z0 + 0.06, room: 0 });
  F.decals.push({ type: 'web', x: R.x0 + 0.02, z: R.z0 + 0.02, room: 0 });
  F.spawns.push({ type: 'boss', x: R.cx - 1.5, z: R.cz - 1.5, room: 0 });
  return F;
}

function build(depth, rng) {
  const final = depth === FINAL_DEPTH;
  const theme = final ? FINAL : THEMES[(depth - 1) % THEMES.length];
  const boss = depth % 3 === 0;
  const grid = new Uint8Array(W * H), block = new Uint8Array(W * H), roomAt = new Int8Array(W * H).fill(-1);
  const F = { depth, theme, boss, final, grid, block, roomAt, rooms: [], corridors: [], props: [], torches: [], traps: [], kegs: [], doors: [], chests: [], cold: [], puddles: [], decals: [], spawns: [], keyItem: null, shrine: null, stairs: null, lock: null };

  // 粗いマス(15×13)の上をさまようて部屋の並びを作る
  const CW = 15, CH = 13, NX = 4, NZ = 5;
  const used = new Map(), key = (i, j) => i + ',' + j;
  const main = [];
  const nMain = depth === 1 ? 5 : Math.min(7, 4 + Math.floor(depth / 2));
  let ci = rng.int(0, NX - 1), cj = rng.int(0, NZ - 1);
  main.push([ci, cj]); used.set(key(ci, cj), 0);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (main.length < nMain) {
    const opts = DIRS.map(([a, b]) => [ci + a, cj + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < NX && b < NZ && !used.has(key(a, b)));
    if (!opts.length) return null;
    [ci, cj] = rng.pick(opts);
    used.set(key(ci, cj), main.length); main.push([ci, cj]);
  }
  const links = [];
  for (let i = 1; i < main.length; i++) links.push([i - 1, i]);
  // 脇道(鍵・宝箱)
  const cells = main.slice();
  const nSide = depth === 1 ? 1 : rng.int(1, 2);
  for (let s = 0; s < nSide; s++) {
    const cands = [];
    for (let i = 0; i < main.length - 1; i++) for (const [a, b] of DIRS) {
      const x = main[i][0] + a, y = main[i][1] + b;
      if (x >= 0 && y >= 0 && x < NX && y < NZ && !used.has(key(x, y))) cands.push([i, x, y]);
    }
    if (!cands.length) break;
    const [from, x, y] = rng.pick(cands);
    used.set(key(x, y), cells.length); links.push([from, cells.length]); cells.push([x, y]);
  }
  const last = main.length - 1;

  cells.forEach(([i, j], n) => {
    const big = boss && n === last - 1;
    const w = n === last ? 8 : big ? 12 : rng.int(8, 11);
    const h = n === last ? 7 : big ? 10 : rng.int(7, 9);
    const x0 = i * CW + 3 + Math.floor((CW - 3 - w) / 2), z0 = j * CH + 3 + Math.floor((CH - 3 - h) / 2);
    const R = { n, x0, z0, w, h, cx: x0 + w / 2, cz: z0 + h / 2, main: n < main.length, type: 'fight', links: [] };
    F.rooms.push(R);
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) { grid[idx(x, z)] = FLOOR; roomAt[idx(x, z)] = n; }
  });
  F.rooms[0].type = 'start';
  F.rooms[last].type = 'stairs';
  if (boss) F.rooms[last - 1].type = 'boss';
  const sides = F.rooms.filter(r => !r.main);
  if (!sides.length) return null;
  if (!boss) sides[0].type = 'key';
  for (const r of sides) if (r.type !== 'key') r.type = 'treasure';

  // 通路(幅2)。まず横、次に縦
  for (const [a, b] of links) {
    const A = F.rooms[a], B = F.rooms[b];
    A.links.push(b); B.links.push(a);
    const ax = Math.floor(A.cx) - 1, az = Math.floor(A.cz) - 1, bx = Math.floor(B.cx) - 1, bz = Math.floor(B.cz) - 1;
    const tiles = [];
    const carve = (x, z) => { for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) { const k = idx(x + dx, z + dz); if (grid[k] !== FLOOR) { grid[k] = FLOOR; tiles.push([x + dx, z + dz]); } } };
    for (let x = ax; x !== bx; x += Math.sign(bx - ax)) carve(x, az);
    for (let z = az; z !== bz; z += Math.sign(bz - az)) carve(bx, z);
    carve(bx, bz);
    F.corridors.push({ a, b, tiles });
  }

  // 錠の扉: 階段の部屋へ入る通路を全部ふさぐ
  const S = F.rooms[last];
  const lockTiles = [];
  for (let z = S.z0 - 1; z <= S.z0 + S.h; z++) for (let x = S.x0 - 1; x <= S.x0 + S.w; x++) {
    const onRing = x === S.x0 - 1 || x === S.x0 + S.w || z === S.z0 - 1 || z === S.z0 + S.h;
    if (onRing && grid[idx(x, z)] === FLOOR) lockTiles.push([x, z]);
  }
  if (!lockTiles.length || lockTiles.length > 4) return null;
  F.lock = { tiles: lockTiles, open: false, x: lockTiles.reduce((s, t) => s + t[0] + 0.5, 0) / lockTiles.length, z: lockTiles.reduce((s, t) => s + t[1] + 0.5, 0) / lockTiles.length, alongX: lockTiles.every(t => t[1] === lockTiles[0][1]) };
  for (const [x, z] of lockTiles) block[idx(x, z)] = 2;

  // ---- 飾りと小物 ----
  const free = (x, z) => inMap(x, z) && grid[idx(x, z)] === FLOOR && !block[idx(x, z)];
  const nearDoor = (x, z, r) => { // 通路の口の近くには物を置かない
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Z = z + dz; if (inMap(X, Z) && grid[idx(X, Z)] === FLOOR && roomAt[idx(X, Z)] !== r.n) return true; }
    return false;
  };
  const put = (type, x, z, solid = true, extra = {}) => { const p = { type, x: x + 0.5, z: z + 0.5, tx: x, tz: z, room: roomAt[idx(x, z)], rot: rng() * 6.283, ...extra }; F.props.push(p); if (solid) block[idx(x, z)] = 1; return p; };
  const spot = (r, edge, tries = 40) => {
    while (tries--) {
      let x, z;
      if (edge) { const side = rng.int(0, 3); x = side === 0 ? r.x0 : side === 1 ? r.x0 + r.w - 1 : rng.int(r.x0, r.x0 + r.w - 1); z = side === 2 ? r.z0 : side === 3 ? r.z0 + r.h - 1 : rng.int(r.z0, r.z0 + r.h - 1); }
      else { x = rng.int(r.x0 + 2, r.x0 + r.w - 3); z = rng.int(r.z0 + 2, r.z0 + r.h - 3); }
      if (free(x, z) && !nearDoor(x, z, r) && !F.props.some(p => p.tx === x && p.tz === z)) return [x, z];
    }
    return null;
  };

  for (const r of F.rooms) {
    const arena = r.type === 'boss'; // 主の間は、隅の火のほかに何も置かない
    // 壁の松明(奥の壁 = 北と西、床の手前側には置かない)
    const wallSpots = [];
    for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x++) if (grid[idx(x, r.z0 - 1)] === WALL && !lowWall(grid, x, r.z0 - 1)) wallSpots.push({ x: x + 0.5, z: r.z0 + 0.12, nx: 0, nz: 1 });
    for (let z = r.z0 + 1; z < r.z0 + r.h - 1; z++) if (grid[idx(r.x0 - 1, z)] === WALL && !lowWall(grid, r.x0 - 1, z)) wallSpots.push({ x: r.x0 + 0.12, z: z + 0.5, nx: 1, nz: 0 });
    const want = rng.int(2, 3);
    const chosen = [];
    for (let k = 0; k < 80 && chosen.length < want && wallSpots.length; k++) { const s = rng.pick(wallSpots); if (chosen.every(c => Math.hypot(c.x - s.x, c.z - s.z) > 3.6)) chosen.push(s); }
    for (const s of chosen) F.torches.push({ ...s, y: 1.45, room: r.n, kind: 'wall' });
    // 火鉢
    if (arena) for (const [x, z] of [[r.x0, r.z0], [r.x0 + r.w - 1, r.z0], [r.x0, r.z0 + r.h - 1], [r.x0 + r.w - 1, r.z0 + r.h - 1]]) { if (free(x, z) && !nearDoor(x, z, r)) { put('brazier', x, z); F.torches.push({ x: x + 0.5, z: z + 0.5, y: 0.85, room: r.n, kind: 'brazier' }); } }
    const nb = arena ? 0 : chosen.length < 2 ? 2 : (theme.id === 'forge' || r.type === 'boss') ? 2 : rng() < 0.4 ? 1 : 0;
    for (let k = 0; k < nb; k++) { const s = spot(r, false); if (s) { put('brazier', s[0], s[1]); F.torches.push({ x: s[0] + 0.5, z: s[1] + 0.5, y: 0.85, room: r.n, kind: 'brazier' }); } }
    // 冷たい光
    if (arena) F.cold.push({ x: r.cx - 2.5, z: r.cz - 2.5, room: r.n, kind: 'moon' }, { x: r.cx + 2.5, z: r.cz + 1.5, room: r.n, kind: 'moon' });
    else if (rng() < 0.65 || r.type === 'start') {
      const s = spot(r, false);
      if (s) F.cold.push({ x: s[0] + 0.5, z: s[1] + 0.5, room: r.n, kind: rng() < 0.55 ? 'rune' : 'moon' });
    }
    // 柱
    if (r.w >= 9 && r.h >= 7 && r.type !== 'stairs' && !arena) {
      for (const [x, z] of [[r.x0 + 2, r.z0 + 2], [r.x0 + r.w - 3, r.z0 + 2], [r.x0 + 2, r.z0 + r.h - 3], [r.x0 + r.w - 3, r.z0 + r.h - 3]]) if (free(x, z) && !nearDoor(x, z, r) && rng() < (r.type === 'boss' ? 0.9 : 0.6)) put('pillar', x, z, true, { broken: rng() < 0.2 });
    }
    // 隅の樽・木箱・瓦礫
    const nProps = arena ? 0 : rng.int(4, 8);
    const kinds = theme.id === 'crypt' ? ['bones', 'bones', 'crate', 'rubble', 'coffin'] : theme.id === 'cells' ? ['barrel', 'crate', 'rubble', 'bones'] : theme.id === 'forge' ? ['barrel', 'crate', 'anvil', 'rubble'] : ['barrel', 'crate', 'rubble', 'barrel', 'bones'];
    for (let k = 0; k < nProps; k++) {
      const s = spot(r, true); if (!s) continue;
      const t = rng.pick(kinds);
      put(t, s[0], s[1], t !== 'rubble' && t !== 'bones');
    }
    // 鉄格子の牢(北の壁ぞい)
    if (!arena && (theme.id === 'cells' && rng() < 0.7) || (!arena && rng() < 0.18 && r.w >= 9)) {
      const x0 = r.x0 + (rng() < 0.5 ? 0 : r.w - 3), z0 = r.z0;
      const tiles = []; for (let x = x0; x < x0 + 3; x++) for (let z = z0; z < z0 + 2; z++) tiles.push([x, z]);
      if (tiles.every(([x, z]) => free(x, z) && !nearDoor(x, z, r) && !F.props.some(p => p.tx === x && p.tz === z))) {
        for (const [x, z] of tiles) block[idx(x, z)] = 1;
        F.props.push({ type: 'cell', x: x0 + 1.5, z: z0 + 1, tx: x0, tz: z0, room: r.n, rot: 0 });
      }
    }
    // 旗・蜘蛛の巣
    for (let k = 0; k < 2; k++) { const x = rng.int(r.x0 + 1, r.x0 + r.w - 2); if (grid[idx(x, r.z0 - 1)] === WALL && !lowWall(grid, x, r.z0 - 1) && !F.torches.some(t => t.room === r.n && Math.abs(t.x - x - 0.5) < 1.1 && t.nz)) F.decals.push({ type: 'banner', x: x + 0.5, z: r.z0 + 0.06, room: r.n }); }
    F.decals.push({ type: 'web', x: r.x0 + 0.02, z: r.z0 + 0.02, room: r.n });
    // 水たまり
    const np = theme.id === 'cells' ? rng.int(4, 7) : rng.int(1, 3);
    for (let k = 0; k < np; k++) F.puddles.push({ x: rng.range(r.x0 + 1, r.x0 + r.w - 1), z: rng.range(r.z0 + 1, r.z0 + r.h - 1), r: rng.range(0.45, 1.25), rot: rng() * 6.283, room: r.n });
  }

  // 罠
  const trapRooms = F.rooms.filter(r => r.type === 'fight');
  trapRooms.forEach((r, i) => {
    if (i % 2 === 0 || rng() < 0.65) {
      if (rng() < 0.55) {
        const s = spot(r, false);
        if (s) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (free(s[0] + dx, s[1] + dz)) F.traps.push({ type: 'spike', x: s[0] + dx + 0.5, z: s[1] + dz + 0.5, tx: s[0] + dx, tz: s[1] + dz, room: r.n, phase: 0 });
      } else {
        const s = spot(r, false);
        if (s) F.traps.push({ type: 'blade', x: s[0] + 0.5, z: s[1] + 0.5, tx: s[0], tz: s[1], room: r.n, phase: rng() * 6.283, alongX: rng() < 0.5 });
      }
    }
  });

  // 宝箱
  for (const r of F.rooms) {
    const n = r.type === 'treasure' ? 2 : r.type === 'key' ? 1 : r.type === 'start' ? (depth === 1 ? 1 : 0) : r.type === 'fight' && rng() < 0.35 ? 1 : 0;
    for (let k = 0; k < n; k++) { const s = spot(r, true) || spot(r, false); if (s) { block[idx(s[0], s[1])] = 1; F.chests.push({ x: s[0] + 0.5, z: s[1] + 0.5, tx: s[0], tz: s[1], room: r.n, open: false }); } }
  }

  // 階段と祭壇
  const sx = S.x0 + S.w - 3, sz = S.z0 + 1;
  F.stairs = { x: sx + 1, z: sz + 1, tx: sx, tz: sz };
  F.puddles = F.puddles.filter(p => Math.hypot(p.x - sx - 1, p.z - sz - 1) > p.r + 1.2); // 吹き抜けの上に水は張らない
  for (let z = sz; z < sz + 2; z++) for (let x = sx; x < sx + 2; x++) { F.props = F.props.filter(p => !(p.tx === x && p.tz === z)); block[idx(x, z)] = 0; }
  const hx = S.x0 + 1, hz = S.z0 + 1;
  F.props = F.props.filter(p => !(p.tx === hx && p.tz === hz));
  F.shrine = { x: hx + 0.5, z: hz + 0.5, tx: hx, tz: hz, used: final };
  block[idx(hx, hz)] = 1;
  F.torches.push({ x: hx + 1.55, z: hz + 0.4, y: 0.85, room: last, kind: 'pedestal' });

  F.cold = F.cold.filter(c => Math.max(Math.abs(c.x - F.stairs.x), Math.abs(c.z - F.stairs.z)) > 1.95 && Math.hypot(c.x - F.shrine.x, c.z - F.shrine.z) > 1.4); // 魔法陣は階段の穴や祭壇に重ねない

  // ---- 壁の仕掛けと火薬樽 ----
  const trapped = (x, z) => F.traps.some(t => (t.tiles || [[t.tx, t.tz]]).some(q => q[0] === x && q[1] === z));
  const wallLine = (r, want, max) => { // 奥の壁から、床の上をまっすぐのびる筋
    for (let k = 0; k < 40; k++) {
      const north = rng() < 0.5, x = north ? rng.int(r.x0 + 1, r.x0 + r.w - 2) : r.x0, z = north ? r.z0 : rng.int(r.z0 + 1, r.z0 + r.h - 2), nx = north ? 0 : 1, nz = north ? 1 : 0;
      if (grid[idx(x - nx, z - nz)] !== WALL || lowWall(grid, x - nx, z - nz)) continue;
      if (F.torches.some(t => Math.hypot(t.x - x - 0.5, t.z - z - 0.5) < 1.3)) continue;
      const tiles = [];
      for (let i = 0; i < max; i++) { const X = x + nx * i, Z = z + nz * i; if (!free(X, Z) || trapped(X, Z) || roomAt[idx(X, Z)] !== r.n) break; tiles.push([X, Z]); }
      if (tiles.length < want) continue;
      F.decals = F.decals.filter(d => d.type !== 'banner' || Math.hypot(d.x - x - 0.5, d.z - z) > 1);
      return { wx: north ? x + 0.5 : x, wz: north ? z : z + 0.5, nx, nz, tiles, len: tiles.length, room: r.n };
    }
    return null;
  };
  const addJet = r => { const L = wallLine(r, 3, 4); if (L) F.traps.push({ type: 'jet', ...L, x: L.wx, z: L.wz, tx: L.tiles[0][0], tz: L.tiles[0][1], phase: rng() * 4.4 }); };
  const addPlate = r => { const L = wallLine(r, 5, 9); if (L) { const [tx, tz] = L.tiles[rng.int(2, L.len - 2)]; F.traps.push({ type: 'plate', ...L, tiles: [[tx, tz]], x: tx + 0.5, z: tz + 0.5, tx, tz, cd: 0, shots: 0, wait: 0, down: false }); } };
  const addKegs = (r, n) => { for (let k = 0; k < n; k++) { const s = spot(r, rng() < 0.4); if (s && !trapped(...s) && !F.cold.some(c => Math.hypot(c.x - s[0] - 0.5, c.z - s[1] - 0.5) < 1.2) && !(F.keyItem && F.keyItem.room === r.n)) { block[idx(...s)] = 1; F.kegs.push({ x: s[0] + 0.5, z: s[1] + 0.5, tx: s[0], tz: s[1], room: r.n, lit: 0, gone: false }); } } };
  for (const r of F.rooms) {
    if (r.type === 'fight') { if (depth > 1 && rng() < 0.75) (rng() < 0.5 ? addJet : addPlate)(r); if (rng() < 0.55) addKegs(r, rng.int(1, 2)); }
    else if (r.type === 'key' || r.type === 'treasure') { if (depth > 1 && rng() < 0.7) (rng() < 0.5 ? addJet : addPlate)(r); }
  }
  // 通路いっぱいの突き出る槍(引っこむのを待って渡る)
  if (depth > 2) for (const c of F.corridors) {
    if (rng() > 0.35) continue;
    const at = c.tiles.filter(([x, z]) => roomAt[idx(x, z)] < 0 && free(x, z)), wall = (x, z) => grid[idx(x, z)] === WALL;
    const pairs = [];
    for (const [x, z] of at) { if (free(x + 1, z) && wall(x - 1, z) && wall(x + 2, z)) pairs.push([[x, z], [x + 1, z]]); if (free(x, z + 1) && wall(x, z - 1) && wall(x, z + 2)) pairs.push([[x, z], [x, z + 1]]); }
    if (pairs.length) for (const [x, z] of rng.pick(pairs)) if (!trapped(x, z)) F.traps.push({ type: 'spike', x: x + 0.5, z: z + 0.5, tx: x, tz: z, room: -1, phase: 0 });
  }

  // ---- 敵の置き場 ----
  const base = 3 + Math.min(4, Math.floor(depth * 0.7));
  for (const r of F.rooms) {
    if (r.type === 'stairs' || r.type === 'start') continue;
    let count = r.type === 'boss' ? (final ? 0 : 2) : base + rng.int(-1, 1);
    if (depth === 1) count = r.type === 'fight' ? 3 : 2;
    const roll = rng();
    const mix = depth === 1 ? (r.n === 1 ? ['skeleton', 'rat', 'rat'] : r.n === 2 ? ['slime', 'rat', 'skeleton'] : ['skeleton', 'slime']) : null;
    let placed = 0;
    for (let k = 0; k < 80 && placed < count; k++) {
      const x = rng.int(r.x0 + 1, r.x0 + r.w - 2), z = rng.int(r.z0 + 1, r.z0 + r.h - 2);
      if (!free(x, z)) continue;
      const type = mix ? mix[placed % mix.length] : roll < 0.3 ? (rng() < 0.75 ? 'rat' : 'skeleton') : rng.pick(['skeleton', 'skeleton', 'slime', 'rat']);
      F.spawns.push({ type, x: x + 0.5, z: z + 0.5, room: r.n });
      placed++;
      if (type === 'rat') for (let q = 0; q < (depth === 1 ? 1 : rng.int(1, 2)); q++) F.spawns.push({ type, x: x + 0.3 + q * 0.3, z: z + 0.6, room: r.n });
    }
    if (r.type === 'boss') F.spawns.push({ type: 'boss', x: r.cx, z: r.cz, room: r.n, variant: 0 });
  }
  // 通路にも
  F.corridors.forEach((c, i) => {
    if (depth === 1 && i > 1) return;
    const out = c.tiles.filter(([x, z]) => roomAt[idx(x, z)] < 0 && free(x, z));
    if (out.length > 4 && rng() < 0.75) {
      const [x, z] = out[Math.floor(out.length / 2)];
      F.spawns.push({ type: 'rat', x: x + 0.5, z: z + 0.5, room: -1 });
      if (rng() < 0.5) F.spawns.push({ type: 'rat', x: x + 0.5, z: z + 0.5, room: -1 });
    }
  });
  if (!boss) { const k = sides[0]; const s = spot(k, false) || [Math.floor(k.cx), Math.floor(k.cz)]; F.keyItem = { x: s[0] + 0.5, z: s[1] + 0.5, room: k.n, taken: false }; }
  F.start = { x: F.rooms[0].cx, z: F.rooms[0].cz };
  // 出発点のまわりは空ける
  const zx = Math.floor(F.start.x), zz = Math.floor(F.start.z);
  for (let z = zz - 1; z <= zz + 1; z++) for (let x = zx - 1; x <= zx + 1; x++) { block[idx(x, z)] = 0; F.props = F.props.filter(p => !(p.tx === x && p.tz === z && p.type !== 'cell')); F.traps = F.traps.filter(t => !(t.tx === x && t.tz === z)); }
  if (boss) { // 主の立つ所は空ける
    const r = F.rooms[last - 1], bx = Math.floor(r.cx), bz = Math.floor(r.cz);
    for (let z = bz - 2; z <= bz + 1; z++) for (let x = bx - 2; x <= bx + 1; x++) { if (F.props.some(p => p.tx === x && p.tz === z && p.type !== 'cell')) block[idx(x, z)] = 0; F.props = F.props.filter(p => !(p.tx === x && p.tz === z && p.type !== 'cell')); F.chests = F.chests.filter(c => { const hit = c.tx === x && c.tz === z; if (hit) block[idx(x, z)] = 0; return !hit; }); F.traps = F.traps.filter(t => !(t.tx === x && t.tz === z)); }
  }
  F.torches = F.torches.filter(t => t.kind !== 'brazier' || F.props.some(p => p.type === 'brazier' && p.x === t.x && p.z === t.z));
  F.traps = F.traps.filter(t => (t.tiles || [[t.tx, t.tz]]).every(q => !block[idx(q[0], q[1])])); // 宝箱などと重なった罠は外す
  // 床の魔法陣と月あかりは、柱・箱・罠・階段と重ならない所へ寄せる(なければ消す)
  const things = [...F.props.filter(p => p.type !== 'rubble' && p.type !== 'bones'), ...F.chests, ...F.kegs, ...F.traps.flatMap(t => (t.tiles || [[t.tx, t.tz]]).map(q => ({ x: q[0] + 0.5, z: q[1] + 0.5 })))];
  const clear = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (grid[idx(Math.floor(x) + i, Math.floor(z) + j)] !== FLOOR || block[idx(Math.floor(x) + i, Math.floor(z) + j)]) return false; return things.every(p => Math.hypot(p.x - x, p.z - z) > 1.25) && Math.max(Math.abs(x - F.stairs.x), Math.abs(z - F.stairs.z)) > 1.95 && Math.hypot(x - F.shrine.x, z - F.shrine.z) > 1.4; };
  F.cold = F.cold.filter(c => {
    if (clear(c.x, c.z)) return true;
    const r = F.rooms[c.room], at = [];
    for (let z = r.z0 + 1; z < r.z0 + r.h - 1; z++) for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x++) if (clear(x + 0.5, z + 0.5) && F.cold.every(o => o === c || Math.hypot(o.x - x - 0.5, o.z - z - 0.5) > 1.6)) at.push([Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z), x + 0.5, z + 0.5]);
    if (!at.length) return false;
    [, c.x, c.z] = at.sort((p, q) => p[0] - q[0])[0]; return true;
  });
  return F;
}

// 塗りつぶしで、要るもの全部に歩いて届くかを確かめる
function validate(F) {
  const seen = new Uint8Array(W * H);
  const flood = () => {
    const q = [idx(Math.floor(F.start.x), Math.floor(F.start.z))]; seen.fill(0); seen[q[0]] = 1;
    while (q.length) { const k = q.pop(), x = k % W, z = (k / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = idx(x + a, z + b); if (!seen[n] && F.grid[n] === FLOOR && !F.block[n]) { seen[n] = 1; q.push(n); } } }
  };
  const near = (tx, tz) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen[idx(tx + a, tz + b)]);
  flood();
  if (F.keyItem && !seen[idx(Math.floor(F.keyItem.x), Math.floor(F.keyItem.z))]) return false;
  if (!F.lock.tiles.some(([x, z]) => near(x, z))) return false;
  for (const c of F.chests) if (!near(c.tx, c.tz)) return false;
  for (const s of F.spawns) if (s.room !== F.rooms.length && F.rooms[s.room]?.type !== 'stairs' && !seen[idx(Math.floor(s.x), Math.floor(s.z))]) return false;
  for (const t of F.lock.tiles) F.block[idx(...t)] = 0;
  flood();
  const ok = seen[idx(F.stairs.tx, F.stairs.tz)] && near(F.shrine.tx, F.shrine.tz);
  for (const t of F.lock.tiles) F.block[idx(...t)] = 2;
  return !!ok;
}
