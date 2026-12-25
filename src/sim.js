// sim.js — 遊びの中身。固定 1/60 秒。入力は {mx, mz, attack, dodge} だけ(自動も手動も同じ道を通る)
import { generate, makeRng, idx, inMap, W, H, FLOOR, FINAL_DEPTH } from './dungeon.js';
import { Bot } from './ai.js';

export const DT = 1 / 60;
// 主は階の舞台に合わせて 1 体ずつ。moves の near / far はその技を出す間合い
export const BOSSES = {
  boneking: { depth: 3, name: '墓所の骸骨王', hp: 102, r: 0.85, speed: 1.3, dmg: 2, moves: { sweep: { far: 2.9, r: 2.9, arc: 3.0, dur: 0.9 }, slam: { far: 7, r: 1.7, dur: 1.0 }, volley: { far: 9, n: 3, gap: 0.32, v: 4, dur: 0.85, shot: 'bone' } } },
  toad: { depth: 6, name: '沈み牢の大ガエル', hp: 168, r: 0.95, speed: 1.25, dmg: 3, moves: { line: { far: 5.2, len: 5.6, w: 1.1, dur: 0.8 }, leap: { near: 2, far: 9, r: 1.8, dur: 0.7 }, volley: { far: 9, n: 5, gap: 0.4, v: 3.6, dur: 0.85, shot: 'water' } } },
  golem: { depth: 9, name: '苔岩のゴーレム', hp: 215, r: 0.75, speed: 1.9, dmg: 3, moves: { line: { far: 4.4, len: 4.8, w: 1.7, dur: 0.85 }, sweep: { far: 2.6, r: 2.7, arc: 6.3, dur: 0.95 }, charge: { near: 2.4, far: 8, len: 7, dur: 0.9 } } },
  worm: { depth: 12, name: '溶岩の大ワーム', hp: 300, r: 0.8, speed: 2.3, dmg: 4, moves: { charge: { near: 1.8, far: 9, len: 8, dur: 0.8 }, sweep: { far: 2.4, r: 2.5, arc: 6.3, dur: 0.8 }, rain: { far: 10, n: 4, r: 0.95, dur: 1.1, shot: 'fire' } } },
  hydra: { depth: 15, name: '奈落のヒュドラ', hp: 780, r: 1.3, speed: 1.0, dmg: 5, moves: { line: { far: 5.8, len: 6.2, w: 1.3, dur: 0.75 }, sweep: { far: 3.3, r: 3.4, arc: 4.2, dur: 0.95 }, volley: { far: 14, n: 7, gap: 0.3, v: 4.4, dur: 0.85, shot: 'venom' }, rain: { far: 14, n: 6, r: 1.0, dur: 1.15, shot: 'venom' }, ring: { far: 14, n: 14, v: 3.4, dur: 1.1, shot: 'venom', rage: true } } },
};
export const INTRO_SECONDS = 4.6, INTRO_SHORT = 2.6; // 主の登場(15 階 / ほかの階)
export const CLEAR_SECONDS = 15; // 結びの場面のあと、ひとりでに地下1階から
const TAU = Math.PI * 2;
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const COMBO = [
  { dur: 0.3, hit: 0.11, range: 1.45, arc: 2.3, dmg: 1, knock: 3.2 },
  { dur: 0.32, hit: 0.12, range: 1.6, arc: 2.8, dmg: 1, knock: 3.6, torch: true },
  { dur: 0.46, hit: 0.17, range: 1.75, arc: 3.6, dmg: 2, knock: 7, heavy: true },
];
// 2 段目で前へ飛ぶ狐火: 強化の段階ごとに、傷 +1・遠くへ・大きく。敵を貫き、敵の弾も消す
export const foxfire = lv => ({ dmg: 1 + lv, reach: 3 + lv * 0.9, r: 0.34 + lv * 0.035, v: 9.5 });
export const COSTS = { heart: [30, 55, 85, 125, 175, 235, 300], sword: [40, 75, 120, 175, 245, 330], torch: [25, 50, 85, 135, 200] };

export class Game {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.events = [];
    this.auto = true;
    this.newRun();
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  newRun() {
    this.hero = { x: 0, z: 0, r: 0.3, dir: Math.PI / 4, hp: 10, maxHp: 10, potions: 1, sword: 0, torch: 0, hearts: 0,
      state: 'idle', t: 0, combo: 0, comboT: 0, queued: false, inv: 0, dodgeCd: 0, vx: 0, vz: 0, moving: false, walk: 0, hitDone: false, speed: 3.9 };
    this.gold = 0; this.slain = 0; this.deadT = 0; this.runTime = 0;
    this.loadFloor(1);
    this.emit('newrun');
  }
  loadFloor(depth) {
    this.depth = depth;
    const F = this.F = generate(depth, this.rng);
    const h = this.hero;
    h.x = F.start.x; h.z = F.start.z; h.state = 'idle'; h.t = 0; h.vx = h.vz = 0; h.queued = false; h.combo = 0;
    this.introT = 0; this.menu = null; this.menuHold = false; this.hasKey = false; this.time = 0; this.freeze = 0; this.stairT = 0;
    this.enemies = []; this.coins = []; this.drops = []; this.shots = []; this.fires = []; this.darts = [];
    this.visited = new Uint8Array(F.rooms.length); this.cellSeen = new Uint8Array(W * H);
    let id = 1;
    if (F.final) this.hero.hp = this.hero.maxHp; // 主の間の前で、ひと息つく
    for (const s of F.spawns) this.spawn(s.type, s.x, s.z, s.room, { variant: s.variant }, id++);
    this.nextId = id;
    this.bfs = new Int16Array(W * H); this.bfsT = 0;
    this.bot = new Bot(this);
    this.progressT = 0;
    this.emit('newfloor', { depth });
  }
  spawn(type, x, z, room, extra = {}, id) {
    const d = this.depth, hpK = 1 + (d - 1) * 0.17;
    const base = { skeleton: { hp: 6, r: 0.34, speed: 1.9 }, rat: { hp: 2, r: 0.22, speed: 3.9 }, slime: { hp: 5, r: 0.38, speed: 0 }, boss: { hp: 1, r: 0.8, speed: 1 } }[type];
    const size = extra.size ?? 1;
    const tough = type === 'slime' && d > 3 ? 1.5 : 1; // 割れない跳ねものは、そのぶん固い
    const e = { id: id ?? this.nextId++, type, x, z, room, r: base.r * (size < 1 ? 0.68 : 1), size, variant: extra.variant || 0, tier: Math.floor((d - 1) / 3),
      hp: Math.round((size < 1 ? 2 : base.hp) * hpK * tough), speed: base.speed * (1 + Math.min(0.25, (d - 1) * 0.02)),
      state: 'idle', t: 0, cd: this.rng.range(0.2, 1.2), dir: this.rng() * TAU, kx: 0, kz: 0, flash: 0, awake: false, hop: 0, orbit: this.rng() < 0.5 ? 1 : -1, stun: 0, atk: null, tx: x, tz: z, walk: this.rng() * 6 };
    if (type === 'boss') { const k = Object.keys(BOSSES).find(n => BOSSES[n].depth >= d) || 'hydra', B = BOSSES[k]; Object.assign(e, { kind: k, r: B.r, speed: B.speed, hp: B.hp, phase: 1 }); }
    e.maxHp = e.hp;
    this.enemies.push(e);
    return e;
  }

  // ---- 当たりと道 ----
  solid(tx, tz) { if (!inMap(tx, tz)) return true; const k = idx(tx, tz); return this.F.grid[k] !== FLOOR || this.F.block[k] !== 0; }
  free(x, z, r) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), z0 = Math.floor(z - r), z1 = Math.floor(z + r);
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, tz)) {
      const cx = Math.max(tx, Math.min(x, tx + 1)), cz = Math.max(tz, Math.min(z, tz + 1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r - 1e-9) return false;
    }
    return true;
  }
  move(o, dx, dz) { // 細かく割って、軸ごとに滑らせる
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    let hit = false;
    for (let i = 0; i < n; i++) {
      if (this.free(o.x + dx / n, o.z, o.r)) o.x += dx / n; else hit = true;
      if (this.free(o.x, o.z + dz / n, o.r)) o.z += dz / n; else hit = true;
    }
    return hit;
  }
  los(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) { const tx = Math.floor(x0 + (x1 - x0) * i / n), tz = Math.floor(z0 + (z1 - z0) * i / n); if (!inMap(tx, tz) || this.F.grid[idx(tx, tz)] !== FLOOR || this.F.block[idx(tx, tz)] === 2) return false; }
    return true;
  }
  flow() { // こよみからの距離場(敵が追うのに使う)
    const D = this.bfs; D.fill(-1);
    const s = idx(Math.floor(this.hero.x), Math.floor(this.hero.z)); D[s] = 0;
    const q = [s];
    for (let i = 0; i < q.length; i++) {
      const k = q[i], x = k % W, z = (k / W) | 0; if (D[k] > 22) continue;
      for (const n of [k + 1, k - 1, k + W, k - W]) if (D[n] < 0 && !this.solid(n % W, (n / W) | 0)) { D[n] = D[k] + 1; q.push(n); }
    }
  }
  chaseDir(e) {
    const h = this.hero;
    if (this.los(e.x, e.z, h.x, h.z) && this.clearPath(e, h)) return Math.atan2(h.z - e.z, h.x - e.x);
    const tx = Math.floor(e.x), tz = Math.floor(e.z); let best = null, bd = 1e9;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      if (dx && dz && (this.solid(tx + dx, tz) || this.solid(tx, tz + dz))) continue;
      const v = this.bfs[idx(tx + dx, tz + dz)]; if (v >= 0 && v + (dx && dz ? 0.4 : 0) < bd) { bd = v + (dx && dz ? 0.4 : 0); best = [tx + dx + 0.5, tz + dz + 0.5]; }
    }
    return best ? Math.atan2(best[1] - e.z, best[0] - e.x) : null;
  }
  clearPath(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.3);
    for (let i = 1; i < n; i++) if (!this.free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, a.r * 0.85)) return false;
    return true;
  }

  // ---- 一こま ----
  step(input) {
    if (this.menu) { // 祭壇で選んでいる間は、地下の時を止める
      if (this.auto) this.menu = null;
      else { this.menu.t += DT; this.hero.moving = false; this.hero.bufA = this.hero.bufD = 0; return; }
    }
    // 当たりの止めの間に押しても、取りこぼさない
    if (!this.auto && input) { if (input.attack) this.hero.bufA = 0.16; if (input.dodge) this.hero.bufD = 0.16; }
    if (this.freeze > 0) { this.freeze -= DT; return; }
    const h = this.hero;
    if (this.introT > 0) { // 登場の間は、だれも動かない
      this.introT -= DT; h.bufA = h.bufD = 0; h.moving = false; this.progressT = 0; if (h.state !== 'hurt') h.state = 'idle';
      for (const e of this.enemies) if (e.state === 'intro') { e.t += DT; if (this.introT <= 0) { e.state = 'idle'; e.t = 0; e.cd = 0.7; } }
      return;
    }
    this.runTime += DT; this.time += DT; this.progressT += DT;
    if (h.state === 'dead') { this.deadT += DT; if (this.deadT > 5) this.newRun(); this.stepEnemies(); return; }
    if (h.state === 'clear') {
      this.clearT += DT; const a = !!input?.attack;
      if (this.clearT > CLEAR_SECONDS || (!this.auto && a && !this.prevAtk && this.clearT > 2)) this.newRun();
      this.prevAtk = a; return;
    }
    if (h.state === 'descend') { this.stairT += DT; if (this.stairT > 2.1) this.loadFloor(this.depth + 1); return; }
    if ((this.bfsT -= DT) <= 0) { this.flow(); this.bfsT = 0.2; }
    const inp = this.auto ? this.bot.think() : input;
    this.stepHero(inp);
    this.stepEnemies();
    this.stepWorld();
  }

  stepHero(inp) {
    const h = this.hero;
    h.inv = Math.max(0, h.inv - DT); h.dodgeCd = Math.max(0, h.dodgeCd - DT); h.comboT = Math.max(0, h.comboT - DT);
    h.t += DT; h.moving = false;
    let mx = inp.mx || 0, mz = inp.mz || 0; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const want = ml > 0.15;
    h.bufA = Math.max(0, (h.bufA || 0) - DT); h.bufD = Math.max(0, (h.bufD || 0) - DT);
    if (inp.attack) h.bufA = 0.16; if (inp.dodge) h.bufD = 0.16;
    if (h.bufD > 0 && h.dodgeCd <= 0 && h.state !== 'hurt' && h.state !== 'dodge') {
      h.state = 'dodge'; h.t = 0; h.dodgeCd = 0.75; h.inv = Math.max(h.inv, 0.3); h.queued = false; h.bufD = 0;
      if (want) h.dir = Math.atan2(mz, mx);
      this.emit('dodge', { x: h.x, z: h.z });
    }
    if (h.bufA > 0 && (h.state === 'attack' || h.state === 'idle')) {
      h.bufA = 0;
      if (h.state === 'attack') h.queued = true;
      else this.startAttack(want ? Math.atan2(mz, mx) : null);
    }
    if (h.state === 'dodge') {
      const sp = 9.5 * (1 - (h.t / 0.34) * 0.55);
      this.move(h, Math.cos(h.dir) * sp * DT, Math.sin(h.dir) * sp * DT);
      if (h.t >= 0.34) { h.state = 'idle'; h.t = 0; }
    } else if (h.state === 'attack') {
      const c = COMBO[h.combo];
      if (h.t < c.hit) this.move(h, Math.cos(h.dir) * 1.6 * DT, Math.sin(h.dir) * 1.6 * DT);
      if (!h.hitDone && h.t >= c.hit) { h.hitDone = true; this.swingHit(c); }
      if (h.queued && h.combo < 2 && h.t >= c.dur * 0.78) { h.combo++; h.queued = false; h.t = 0; h.hitDone = false; this.aimAssist(want ? Math.atan2(mz, mx) : null); this.emit('swing', { x: h.x, z: h.z, step: h.combo, dir: h.dir }); }
      else if (h.t >= c.dur) { h.state = 'idle'; h.t = 0; h.comboT = 0.3; h.queued = false; }
    } else if (h.state === 'hurt') {
      this.move(h, h.vx * DT, h.vz * DT); h.vx *= 0.85; h.vz *= 0.85;
      if (h.t > 0.22) { h.state = 'idle'; h.t = 0; }
    } else if (want) {
      h.dir = Math.atan2(mz, mx); h.moving = true;
      const sp = h.speed * Math.min(1, ml);
      const bx = h.x, bz = h.z;
      this.move(h, mx / (Math.min(1, ml) || 1) * sp * DT, mz / (Math.min(1, ml) || 1) * sp * DT);
      const moved = Math.hypot(h.x - bx, h.z - bz);
      h.walk += moved;
      if (h.walk > 0.85) { h.walk = 0; this.emit('step', { x: h.x, z: h.z }); }
    }
    // 敵とは重ならない(回避中はすりぬける)
    if (h.state !== 'dodge') for (const e of this.enemies) {
      if (e.hp <= 0 || e.hop > 0.3) continue;
      const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz), m = h.r + e.r;
      if (d < m && d > 1e-4) { const p = (m - d); const k = e.type === 'boss' ? 0.95 : 0.4; this.move(h, dx / d * p * k, dz / d * p * k); this.move(e, -dx / d * p * (1 - k), -dz / d * p * (1 - k)); }
    }
    // 薬は体力が減ったら自分で飲む
    if (h.potions > 0 && h.hp <= Math.max(4, h.maxHp * 0.4)) { h.potions--; h.hp = Math.min(h.maxHp, h.hp + 8); h.inv = Math.max(h.inv, 0.6); this.emit('potion', { x: h.x, z: h.z }); }
  }
  startAttack(dir) {
    const h = this.hero;
    h.combo = h.comboT > 0 && h.combo < 2 ? h.combo + 1 : 0;
    h.state = 'attack'; h.t = 0; h.hitDone = false; h.queued = false;
    this.aimAssist(dir);
    this.emit('swing', { x: h.x, z: h.z, step: h.combo, dir: h.dir });
  }
  aimAssist(dir) {
    const h = this.hero; const base = dir ?? h.dir;
    let best = null, bs = 1e9;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue; const d = Math.hypot(e.x - h.x, e.z - h.z); if (d > 2.3 + e.r) continue;
      const a = Math.abs(angDiff(Math.atan2(e.z - h.z, e.x - h.x), base)); if (a > 1.9) continue;
      const s = d + a * 0.7; if (s < bs) { bs = s; best = e; }
    }
    if (!best && h.combo === 1) { // 狐火は、向いている先の遠い敵もねらう
      const reach = foxfire(h.torch).reach;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue; const d = Math.hypot(e.x - h.x, e.z - h.z), a = Math.abs(angDiff(Math.atan2(e.z - h.z, e.x - h.x), base));
        if (d > reach + e.r || a > 0.6 || !this.los(h.x, h.z, e.x, e.z)) continue;
        const s = d + a * 3; if (s < bs) { bs = s; best = e; }
      }
    }
    h.dir = best ? Math.atan2(best.z - h.z, best.x - h.x) : base;
  }
  swingHit(c) {
    const h = this.hero;
    let hits = 0;
    if (c.torch) {
      const f = foxfire(h.torch), cs = Math.cos(h.dir), sn = Math.sin(h.dir), o = this.solid(Math.floor(h.x + cs * 0.45), Math.floor(h.z + sn * 0.45)) ? 0 : 0.45;
      this.fires.push({ x: h.x + cs * o, z: h.z + sn * o, vx: cs * f.v, vz: sn * f.v, t: 0, life: f.reach / f.v, dmg: f.dmg, r: f.r, lv: h.torch, hit: new Set() });
      this.emit('foxfire', { x: h.x + cs * o, z: h.z + sn * o, dir: h.dir, lv: h.torch });
    }
    // 2 段目の一振りは、まわりの弾も払う
    if (c.torch) this.shots = this.shots.filter(o => { const hit = Math.hypot(o.x - h.x, o.z - h.z) < 2.1; if (hit) this.emit('recoil', { x: o.x, z: o.z }); return !hit; });
    for (const e of this.enemies.slice()) {
      if (e.hp <= 0) continue;
      const dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz);
      // 松明の一振り: 近くのねずみとぬめりはたじろぐ
      if (c.torch && d < 2.3 && (e.type === 'rat' || e.type === 'slime') && this.los(h.x, h.z, e.x, e.z)) { e.stun = Math.max(e.stun, 0.9); e.state = 'recoil'; e.hop = 0; e.t = 0; e.kx += dx / (d || 1) * 4; e.kz += dz / (d || 1) * 4; this.emit('recoil', { x: e.x, z: e.z }); }
      if (d > c.range + e.r) continue;
      if (e.type === 'boss' && e.hop > 0.5) continue;
      if (Math.abs(angDiff(Math.atan2(dz, dx), h.dir)) > c.arc / 2 && d > e.r + 0.45) continue;
      if (!this.los(h.x, h.z, e.x, e.z)) continue;
      // 骸骨は正面からの刃を盾で受ける(3 段目は崩せる)
      if (e.type === 'skeleton' && !c.heavy && e.state !== 'windup' && e.state !== 'recover' && e.state !== 'strike' && e.stun <= 0 && Math.abs(angDiff(Math.atan2(h.z - e.z, h.x - e.x), e.dir)) < 1.15 && this.rng() < 0.6) {
        e.kx += dx / (d || 1) * 1.6; e.kz += dz / (d || 1) * 1.6; e.awake = true; e.state = 'block'; e.t = 0; e.cd = 0; // 受けたら斬り返す
        this.freeze = 0.04; this.emit('block', { x: e.x - dx / (d || 1) * 0.35, z: e.z - dz / (d || 1) * 0.35 });
        continue;
      }
      this.damage(e, c.dmg + h.sword, dx / (d || 1), dz / (d || 1), c.knock, c.heavy);
      hits++;
    }
    for (const k of this.F.kegs) { const dx = k.x - h.x, dz = k.z - h.z, d = Math.hypot(dx, dz); if (d < c.range + 0.3 && (d < 0.75 || Math.abs(angDiff(Math.atan2(dz, dx), h.dir)) < c.arc / 2)) this.lightKeg(k, 1.0); }
    if (hits) this.freeze = c.heavy ? 0.085 : 0.05;
  }
  damage(e, dmg, nx, nz, knock, heavy, fromTrap, fire) {
    e.hp -= dmg; e.flash = 0.13; e.awake = true; this.progressT = 0;
    const k = e.type === 'boss' ? 0.18 : 1;
    e.kx += nx * knock * k; e.kz += nz * knock * k;
    this.emit('hit', { id: e.id, x: e.x, z: e.z, kind: e.type, nx, nz, heavy, dmg, fire });
    // 溜めに入った骸骨は、重い一撃でないと止まらない
    const steady = e.type === 'skeleton' && !heavy && !fromTrap && (e.state === 'windup' || e.state === 'strike');
    if (e.type !== 'boss' && !steady) { e.state = 'flinch'; e.hop = 0; e.t = 0; e.stun = Math.max(e.stun, heavy ? 0.45 : 0.22); e.atk = null; }
    if (e.hp <= 0) return this.kill(e, nx, nz, fromTrap);
    if (e.type === 'slime' && e.size >= 1 && !e.tier) { // ぬめりは割れる
      e.hp = 0;
      for (const s of [-1, 1]) {
        const c = this.spawn('slime', e.x, e.z, e.room, { size: 0.6 });
        this.move(c, -nz * s * 0.45, nx * s * 0.45); c.kx = -nz * s * 3 + nx * 1.5; c.kz = nx * s * 3 + nz * 1.5; c.awake = true; c.stun = 0.3; c.cd = 0.5 + this.rng() * 0.5;
      }
      this.emit('split', { x: e.x, z: e.z });
    }
  }
  kill(e, nx, nz, fromTrap) {
    this.slain++; this.progressT = 0;
    if (e.type === 'boss') this.shots = [];
    this.emit('kill', { x: e.x, z: e.z, id: e.id, boss: e.kind, r: e.r, variant: e.variant, dir: e.dir, kind: e.type, size: e.size, nx, nz, trap: fromTrap });
    const n = e.type === 'boss' ? 30 : e.type === 'skeleton' ? this.rng.int(2, 4) : e.type === 'rat' ? this.rng.int(0, 2) : this.rng.int(1, 2);
    this.spill(e.x, e.z, n);
    if (e.type === 'boss') { this.drop(e.x, e.z);
      if (this.F.final) { this.F.lock.open = true; this.emit('ready', { x: e.x, z: e.z }); }
      else if (!this.F.keyItem) this.F.keyItem = { x: e.x, z: e.z, room: e.room, taken: false }; this.emit('bossdead', { x: e.x, z: e.z }); this.freeze = 0.25; }
    else if (this.rng() < 0.07) this.drop(e.x, e.z);
  }
  drop(x, z) { const h = this.hero, ok = this.free(x, z, 0.25); this.drops.push({ type: 'potion', x: ok ? x : h.x, z: ok ? z : h.z, t: 0 }); }
  spill(x, z, n) {
    for (let i = 0; i < n; i++) { const a = this.rng() * TAU, s = this.rng.range(1, 3.2); this.coins.push({ x, z, y: 0.5, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: this.rng.range(2.5, 4.5), t: 0 }); }
  }
  hurtHero(dmg, fx, fz, cause) {
    const h = this.hero;
    if (h.inv > 0 || h.state === 'dead' || h.state === 'descend' || h.state === 'clear') return false;
    h.hp -= dmg; h.inv = 0.9;
    const dx = h.x - fx, dz = h.z - fz, d = Math.hypot(dx, dz) || 1;
    h.state = 'hurt'; h.t = 0; h.vx = dx / d * 5; h.vz = dz / d * 5; h.queued = false; h.combo = 0; h.comboT = 0;
    this.freeze = 0.07;
    this.emit('hurt', { x: h.x, z: h.z, dmg, cause });
    if (h.hp <= 0) { h.hp = 0; h.state = 'dead'; this.deadT = 0; this.emit('death', { x: h.x, z: h.z }); }
    return true;
  }

  stepEnemies() {
    const h = this.hero, dead = h.state === 'dead';
    const dmgK = 1 + Math.floor((this.depth - 1) / 5);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.flash = Math.max(0, e.flash - DT); e.t += DT; e.cd = Math.max(0, e.cd - DT);
      if (e.kx || e.kz) { this.move(e, e.kx * DT, e.kz * DT); e.kx *= 0.84; e.kz *= 0.84; if (Math.abs(e.kx) + Math.abs(e.kz) < 0.1) e.kx = e.kz = 0; }
      const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz), to = Math.atan2(dz, dx);
      if (!e.awake) {
        const sameRoom = e.room >= 0 && this.F.roomAt[idx(Math.floor(h.x), Math.floor(h.z))] === e.room;
        const lord = e.type === 'boss';
        if (!dead && (sameRoom || (!lord && d < 6.5 && this.los(e.x, e.z, h.x, h.z)))) {
          e.awake = true; e.cd = Math.max(e.cd, 0.5); this.emit('alert', { x: e.x, z: e.z, kind: e.type });
          if (lord) { e.state = 'intro'; e.t = 0; e.dir = to; this.introT = this.F.final ? INTRO_SECONDS : INTRO_SHORT; this.emit('intro', { x: e.x, z: e.z, boss: e.kind, dur: this.introT }); }
        }
        else continue;
      }
      if (e.stun > 0) { e.stun -= DT; if (e.stun <= 0) { e.state = 'idle'; e.t = 0; } continue; }
      if (dead) { e.state = 'idle'; continue; }
      this[e.type === 'boss' ? 'aiBoss' : e.type === 'rat' ? 'aiRat' : e.type === 'slime' ? 'aiSlime' : 'aiSkeleton'](e, d, to, dmgK);
    }
    // 敵どうしも重ならない
    const L = this.enemies;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.hp <= 0 || b.hp <= 0) continue;
      const dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r; if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
      const d = Math.hypot(dx, dz); if (d >= m) continue;
      const p = (m - d) / 2, nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      if (a.type !== 'boss') this.move(a, -nx * p, -nz * p);
      if (b.type !== 'boss') this.move(b, nx * p, nz * p);
    }
    this.enemies = L.filter(e => e.hp > 0);
  }
  turn(e, to, rate) { const a = angDiff(to, e.dir); e.dir += Math.max(-rate * DT, Math.min(rate * DT, a)); }
  go(e, a, sp) { if (a == null) return; e.walk += sp * DT; this.move(e, Math.cos(a) * sp * DT, Math.sin(a) * sp * DT); }

  aiSkeleton(e, d, to, dmgK) {
    const h = this.hero;
    if (e.state === 'block') { this.turn(e, to, 6); if (e.t > 0.25) { e.state = 'idle'; e.t = 0; e.cd = Math.min(e.cd, 0.25); } return; }
    if (e.state === 'windup') { if (e.t < 0.45) this.turn(e, to, 3); if (e.t > 0.66) { e.state = 'strike'; e.t = 0; this.emit('eswing', { x: e.x, z: e.z }); if (d < 1.55 + h.r && Math.abs(angDiff(to, e.dir)) < 1.0) this.hurtHero(2 + Math.floor((this.depth - 1) / 4), e.x, e.z, 'skeleton'); } return; }
    if (e.state === 'strike') { if (e.t > 0.16) { e.state = 'recover'; e.t = 0; } return; }
    if (e.state === 'recover') { if (e.t > 0.7) { e.state = 'idle'; e.t = 0; e.cd = this.rng.range(0.3, 0.9); } return; }
    if (d < 1.5 && e.cd <= 0) { e.state = 'windup'; e.t = 0; this.emit('telegraph', { x: e.x, z: e.z }); return; }
    e.state = 'walk';
    const path = d < 1.5 ? to : this.chaseDir(e);
    this.turn(e, path ?? to, 5);
    if (d > 1.05) this.go(e, path, e.speed);
  }
  aiRat(e, d, to, dmgK) {
    const h = this.hero;
    if (e.state === 'dart') {
      this.go(e, e.atk, 6.4);
      if (!e.bit && d < h.r + e.r + 0.18) { e.bit = true; this.hurtHero(1 * dmgK, e.x, e.z, 'rat'); e.t = Math.max(e.t, 0.3); }
      if (e.t > 0.42) { e.state = 'flee'; e.t = 0; }
      return;
    }
    if (e.state === 'flee') { e.dir = to + Math.PI + e.orbit * 0.5; this.go(e, e.dir, e.speed); if (e.t > 0.55) { e.state = 'idle'; e.t = 0; e.cd = this.rng.range(0.9, 2.2); } return; }
    if (e.state === 'ready') { e.dir = to; if (e.t > 0.3) { e.state = 'dart'; e.t = 0; e.atk = to; e.bit = false; this.emit('squeak', { x: e.x, z: e.z }); } return; }
    if (e.cd <= 0 && d < 3.2 && this.los(e.x, e.z, h.x, h.z) && this.enemies.filter(o => o.type === 'rat' && (o.state === 'ready' || o.state === 'dart')).length < 2) { e.state = 'ready'; e.t = 0; return; }
    e.state = 'walk';
    let a = d > 2.8 ? this.chaseDir(e) : to + e.orbit * (d < 1.9 ? 2.2 : 1.45);
    if (a == null) return;
    e.dir = a;
    const bx = e.x, bz = e.z; this.go(e, a, e.speed * 0.8);
    if (Math.hypot(e.x - bx, e.z - bz) < e.speed * 0.3 * DT) e.orbit *= -1;
  }
  aiSlime(e, d, to, dmgK) {
    const h = this.hero;
    if (e.state === 'hop') {
      const k = e.t / 0.5; e.hop = Math.sin(Math.min(1, k) * Math.PI) * (e.size < 1 ? 0.55 : 0.75);
      this.go(e, e.atk, e.hopSpeed);
      if (k >= 1) { e.hop = 0; e.state = 'idle'; e.t = 0; e.cd = this.rng.range(0.55, 1.1) * (e.size < 1 ? 0.75 : 1); this.emit('splat', { x: e.x, z: e.z }); if (Math.hypot(h.x - e.x, h.z - e.z) < h.r + e.r + 0.12) this.hurtHero(e.size < 1 ? 1 : 2 * Math.min(1.5, dmgK), e.x, e.z, 'slime'); }
      return;
    }
    if (e.state === 'squash') { if (e.t > 0.32) { e.state = 'hop'; e.t = 0; e.atk = d < 3 ? to : (this.chaseDir(e) ?? to); e.dir = e.atk; e.hopSpeed = Math.min(d < 3 ? d / 0.5 : 2.6, 3.2); } return; }
    e.state = 'idle'; this.turn(e, to, 3);
    if (e.cd <= 0) { e.state = 'squash'; e.t = 0; }
  }
  // 主の動き。技の中身は BOSSES の表。体力が半分で一度吠えて、そのあと手数が増える
  aiBoss(e, d, to) {
    const h = this.hero, B = BOSSES[e.kind], two = e.phase >= 2, rage = two ? 0.78 : 1;
    const R = this.F.rooms[e.room], m = e.r + 0.5, inX = x => Math.max(R.x0 + m, Math.min(R.x0 + R.w - m, x)), inZ = z => Math.max(R.z0 + m, Math.min(R.z0 + R.h - m, z));
    if (!two && e.hp < e.maxHp * 0.5 && e.state !== 'leap') { e.phase = 2; e.state = 'roar'; e.t = 0; e.hop = 0; e.atk = null; this.emit('roar', { x: e.x, z: e.z, boss: e.kind }); return; }
    if (e.state === 'roar') { e.dir = to; if (e.t > 1.2) { e.state = 'idle'; e.t = 0; e.cd = 0.3; } return; }
    if (e.state === 'tele') {
      const A = e.atk;
      if ((A.kind === 'sweep' || A.kind === 'line' || A.kind === 'volley' || A.kind === 'charge') && e.t < A.dur * 0.5) { this.turn(e, to, 2.5); A.dir = e.dir; }
      if (e.t < A.dur) return;
      e.t = 0; e.state = 'smash';
      const hurt = (n, x, z) => this.hurtHero(n, x, z, 'boss'), rx = h.x - e.x, rz = h.z - e.z;
      if (A.kind === 'sweep') { this.emit('sweep', { x: e.x, z: e.z, dir: A.dir, r: A.r, arc: A.arc, boss: e.kind }); if (d < A.r + h.r && Math.abs(angDiff(to, A.dir)) < A.arc / 2) hurt(B.dmg, e.x, e.z); }
      else if (A.kind === 'slam') { this.emit('slam', { x: A.x, z: A.z, r: A.r }); if (Math.hypot(h.x - A.x, h.z - A.z) < A.r + h.r) hurt(B.dmg + 1, A.x, A.z); }
      else if (A.kind === 'line') { const along = rx * Math.cos(A.dir) + rz * Math.sin(A.dir), side = rz * Math.cos(A.dir) - rx * Math.sin(A.dir); this.emit('line', { x: e.x, z: e.z, dir: A.dir, len: A.len, w: A.w, boss: e.kind }); if (along > 0 && along < A.len && Math.abs(side) < A.w / 2 + h.r) hurt(B.dmg, e.x, e.z); }
      else if (A.kind === 'leap') { e.state = 'leap'; A.fx = e.x; A.fz = e.z; }
      else if (A.kind === 'charge') { e.state = 'charge'; this.emit('charge', { x: e.x, z: e.z, boss: e.kind }); }
      else if (A.kind === 'rain') { for (const p of A.spots) { this.emit('impact', { x: p.x, z: p.z, r: A.r, shot: A.shot }); if (Math.hypot(h.x - p.x, h.z - p.z) < A.r + h.r * 0.5) hurt(B.dmg, p.x, p.z); } }
      else {
        const ring = A.kind === 'ring', n = A.n + (two && !ring ? 2 : 0), o = e.r * 0.7;
        for (let i = 0; i < n; i++) { const a = ring ? A.dir + i / n * TAU : A.dir + (i - (n - 1) / 2) * A.gap; this.shots.push({ x: e.x + Math.cos(a) * o, z: e.z + Math.sin(a) * o, vx: Math.cos(a) * A.v, vz: Math.sin(a) * A.v, t: 0, kind: A.shot, dmg: Math.max(2, B.dmg - 1) }); }
        this.emit('volley', { x: e.x, z: e.z, shot: A.shot });
      }
      return;
    }
    if (e.state === 'leap') { // 跳んで、ねらった所へ落ちる
      const A = e.atk, k = Math.min(1, e.t / 0.55), q = k * k * (3 - 2 * k);
      this.move(e, A.fx + (A.x - A.fx) * q - e.x, A.fz + (A.z - A.fz) * q - e.z); e.hop = Math.sin(k * Math.PI) * 1.8;
      if (k >= 1) { e.hop = 0; e.state = 'smash'; e.t = 0; this.emit('slam', { x: e.x, z: e.z, r: A.r }); if (Math.hypot(h.x - e.x, h.z - e.z) < A.r + h.r) this.hurtHero(B.dmg + 1, e.x, e.z, 'boss'); }
      return;
    }
    if (e.state === 'charge') {
      const wall = this.move(e, Math.cos(e.atk.dir) * 9 * DT, Math.sin(e.atk.dir) * 9 * DT);
      if (Math.hypot(h.x - e.x, h.z - e.z) < h.r + e.r + 0.15) this.hurtHero(B.dmg, e.x, e.z, 'boss');
      if (wall || e.t > 0.75) { e.state = 'recover'; e.t = 0; if (wall) this.emit('slam', { x: e.x, z: e.z, r: 1.2 }); }
      return;
    }
    if (e.state === 'smash') { if (e.t > 0.35) { e.state = 'recover'; e.t = 0; } return; }
    if (e.state === 'recover') { if (e.t > 1.05 * rage) { e.state = 'idle'; e.t = 0; e.cd = 0.5 * rage; } return; }
    if (e.cd <= 0) {
      let list = Object.entries(B.moves).filter(([k, v]) => d >= (v.near || 0) && d <= v.far && (!v.rage || two) && (k !== 'charge' || this.clearPath(e, h)));
      if (list.length > 1) list = list.filter(([k]) => k !== e.last || this.rng() < 0.3);
      if (list.length) {
        const [kind, v] = list[Math.floor(this.rng() * list.length)];
        const A = e.atk = { ...v, kind, dir: to, dur: v.dur * rage, x: inX(h.x), z: inZ(h.z) };
        if (kind === 'rain') { const n = v.n + (two ? 2 : 0); A.spots = [{ x: h.x, z: h.z }]; while (A.spots.length < n) A.spots.push({ x: inX(h.x + this.rng.range(-3.5, 3.5)), z: inZ(h.z + this.rng.range(-3.5, 3.5)) }); }
        if (v.len) for (let k = e.r; k < v.len; k += 0.25) if (this.solid(Math.floor(e.x + Math.cos(to) * k), Math.floor(e.z + Math.sin(to) * k))) { A.len = k; break; } // 予告は壁の手前まで
        e.state = 'tele'; e.t = 0; e.dir = to; e.last = kind;
        this.emit('telegraph', { x: e.x, z: e.z, boss: e.kind });
        return;
      }
    }
    e.state = 'walk';
    const path = d < 2.4 ? to : this.chaseDir(e);
    this.turn(e, path ?? to, 3.5);
    if (d > e.r + 1) { this.go(e, path, e.speed * (two ? 1.2 : 1)); e.x = inX(e.x); e.z = inZ(e.z); }
  }
  stepShots() {
    const h = this.hero;
    for (const s of this.shots) {
      s.t += DT; s.x += s.vx * DT; s.z += s.vz * DT;
      if (s.t > 3.2 || this.solid(Math.floor(s.x), Math.floor(s.z))) s.gone = true;
      else if (Math.hypot(h.x - s.x, h.z - s.z) < h.r + 0.18) { if (this.hurtHero(s.dmg, s.x - s.vx * 0.1, s.z - s.vz * 0.1, 'shot')) s.gone = true; }
    }
    this.shots = this.shots.filter(s => !s.gone);
  }

  stepFires() {
    for (const f of this.fires) {
      f.t += DT; f.x += f.vx * DT; f.z += f.vz * DT;
      const keg = this.F.kegs.find(k => !k.gone && Math.hypot(k.x - f.x, k.z - f.z) < f.r + 0.4); if (keg) this.lightKeg(keg, 0.05);
      if (f.t > f.life || this.solid(Math.floor(f.x), Math.floor(f.z))) { f.gone = true; this.emit('fireend', { x: f.x, z: f.z, wall: f.t <= f.life, lv: f.lv }); continue; }
      for (const e of this.enemies.slice()) {
        if (e.hp <= 0 || f.hit.has(e.id) || (e.type === 'boss' && (e.hop > 0.5 || !e.awake))) continue;
        if (Math.hypot(e.x - f.x, e.z - f.z) > e.r + f.r) continue;
        f.hit.add(e.id); const n = Math.hypot(f.vx, f.vz);
        this.damage(e, f.dmg, f.vx / n, f.vz / n, 2.4, false, false, true);
      }
      this.shots = this.shots.filter(o => { const hit = Math.hypot(o.x - f.x, o.z - f.z) < f.r + 0.3; if (hit) this.emit('recoil', { x: o.x, z: o.z }); return !hit; });
    }
    this.fires = this.fires.filter(f => !f.gone);
  }

  // ---- 火薬樽と壁の仕掛け ----
  lightKeg(k, t) { if (k.gone) return; if (!k.lit) { k.lit = t; this.emit('fuse', { x: k.x, z: k.z }); } else k.lit = Math.min(k.lit, t); }
  stepKegs() {
    const h = this.hero;
    for (const k of this.F.kegs) {
      if (k.gone || !k.lit) continue;
      if ((k.lit -= DT) > 0) continue;
      k.gone = true; k.lit = 0; this.F.block[idx(k.tx, k.tz)] = 0; this.emit('boom', { x: k.x, z: k.z, r: 2 });
      const dh = Math.hypot(h.x - k.x, h.z - k.z);
      if (dh < 2 && this.los(k.x, k.z, h.x, h.z)) this.hurtHero(2 + Math.floor(this.depth / 5), k.x, k.z, 'keg');
      for (const e of this.enemies.slice()) {
        const dx = e.x - k.x, dz = e.z - k.z, d = Math.hypot(dx, dz) || 1;
        if (e.hp > 0 && d < 2 + e.r && !(e.type === 'boss' && !e.awake) && this.los(k.x, k.z, e.x, e.z)) this.damage(e, 6 + this.depth, dx / d, dz / d, 8, true, true);
      }
      for (const o of this.F.kegs) if (o !== k && Math.hypot(o.x - k.x, o.z - k.z) < 2.6) this.lightKeg(o, 0.18);
    }
  }
  jetTime(t) { return (this.time + t.phase) % 4.4; }
  jetState(t) { const c = this.jetTime(t); return c < 2.4 ? 0 : c < 3.25 ? 1 : 2; } // 0 休み / 1 目が光る / 2 炎
  inLane(t, o, w = 0.42) { const dx = o.x - t.wx, dz = o.z - t.wz, a = dx * t.nx + dz * t.nz; return a > -0.2 && a < t.len && Math.abs(-dx * t.nz + dz * t.nx) < w; }
  trapHit(e, nx, nz) { if ((e.trapCd || 0) > this.time) return; e.trapCd = this.time + 0.9; this.damage(e, 2 + Math.floor(this.depth / 3), nx, nz, 3, false, true); }
  stepWallTraps(dmg) {
    const h = this.hero, near = t => Math.hypot(t.x - h.x, t.z - h.z) < 9;
    for (const t of this.F.traps) {
      if (t.type === 'jet') {
        const st = this.jetState(t); if (st !== t.was) { t.was = st; if (st && near(t)) this.emit(st === 2 ? 'jet' : 'jetwarn', { x: t.x + t.nx, z: t.z + t.nz }); }
        if (st !== 2 || this.jetTime(t) < 3.4) continue;
        if (this.inLane(t, h, 0.42 + h.r * 0.4)) this.hurtHero(dmg, h.x - t.nx, h.z - t.nz, 'jet');
        for (const e of this.enemies) if (e.hp > 0 && e.hop < 0.4 && !(e.type === 'boss' && !e.awake) && this.inLane(t, e, 0.42 + e.r * 0.4)) this.trapHit(e, t.nx, t.nz);
      } else if (t.type === 'plate') {
        t.cd = Math.max(0, t.cd - DT);
        const on = (h.state !== 'dodge' && Math.hypot(h.x - t.x, h.z - t.z) < 0.55) || (near(t) && this.enemies.some(e => e.hp > 0 && e.awake && e.hop < 0.2 && Math.hypot(e.x - t.x, e.z - t.z) < 0.5));
        if (on && !t.down && t.cd <= 0) { t.cd = 3; t.shots = 3; t.wait = 0.45; this.emit('plate', { x: t.x, z: t.z }); }
        t.down = on;
        if (t.shots > 0 && (t.wait -= DT) <= 0) { t.shots--; t.wait = 0.14; this.darts.push({ x: t.wx + t.nx * 0.2, z: t.wz + t.nz * 0.2, vx: t.nx * 10.5, vz: t.nz * 10.5, t: 0, dmg }); this.emit('dart', { x: t.wx, z: t.wz }); }
      }
    }
    for (const s of this.darts) {
      s.t += DT; s.x += s.vx * DT; s.z += s.vz * DT;
      const keg = this.F.kegs.find(k => !k.gone && Math.hypot(k.x - s.x, k.z - s.z) < 0.5); if (keg) this.lightKeg(keg, 0.3);
      if (s.t > 3 || this.solid(Math.floor(s.x), Math.floor(s.z))) { s.gone = true; this.emit('dartend', { x: s.x, z: s.z }); continue; }
      const e = this.enemies.find(e => e.hp > 0 && e.hop < 0.4 && !(e.type === 'boss' && !e.awake) && Math.hypot(e.x - s.x, e.z - s.z) < e.r + 0.12);
      if (e) { s.gone = true; e.trapCd = 0; this.trapHit(e, s.vx / 10.5, s.vz / 10.5); }
      else if (Math.hypot(h.x - s.x, h.z - s.z) < h.r + 0.14 && this.hurtHero(s.dmg, s.x - s.vx * 0.1, s.z - s.vz * 0.1, 'dart')) s.gone = true;
    }
    this.darts = this.darts.filter(s => !s.gone);
    for (const k of this.F.kegs) if (!k.gone && !k.lit && this.F.traps.some(t => t.type === 'jet' && this.jetState(t) === 2 && this.inLane(t, k, 0.7))) this.lightKeg(k, 0.4);
  }

  bladePos(t) { const s = Math.sin(this.time * 2.1 + t.phase) * 1.35; return { x: t.x + (t.alongX ? s : 0), z: t.z + (t.alongX ? 0 : s), s }; }
  spikeState() { const c = this.time % 2.6; return c > 1.9 ? 2 : c > 1.5 ? 1 : 0; } // 0 引っこみ / 1 予兆 / 2 突き出し

  stepWorld() {
    const F = this.F, h = this.hero;
    // 罠(敵にも当たる)
    const sp = this.spikeState();
    if (sp === 2 && this.prevSpike !== 2 && F.traps.some(t => t.type === 'spike' && Math.hypot(t.x - h.x, t.z - h.z) < 8)) this.emit('spikes', { x: h.x, z: h.z });
    this.prevSpike = sp;
    const td = 1 + Math.floor((this.depth - 1) / 6); // 罠の傷も、下の階ほど重い
    this.stepWallTraps(td); this.stepKegs();
    for (const t of F.traps) {
      if (t.type !== 'spike' && t.type !== 'blade') continue;
      let x = t.x, z = t.z, r = 0.45;
      if (t.type === 'spike') { if (sp !== 2) continue; } else { const p = this.bladePos(t); x = p.x; z = p.z; r = 0.38; }
      if (Math.hypot(h.x - x, h.z - z) < r + h.r * 0.6) this.hurtHero(td, x, z, t.type);
      for (const e of this.enemies) if (e.hp > 0 && e.hop < 0.2 && Math.hypot(e.x - x, e.z - z) < r + e.r * 0.6 && (e.trapCd || 0) <= this.time) { e.trapCd = this.time + 0.9; const d = Math.hypot(e.x - x, e.z - z) || 1; this.damage(e, 2, (e.x - x) / d, (e.z - z) / d, 3, false, true); }
    }
    this.stepShots(); this.stepFires();
    // 金貨
    for (const c of this.coins) {
      c.t += DT;
      const dx = h.x - c.x, dz = h.z - c.z, d = Math.hypot(dx, dz);
      if (c.t > 0.45 && d < 3.6 + h.torch * 0.3) { c.pull = true; }
      if (c.pull) { const s = Math.min(14, 3 + c.t * 8); c.x += dx / (d || 1) * s * DT; c.z += dz / (d || 1) * s * DT; c.y += (0.5 - c.y) * 0.2; if (d < 0.35) { c.got = true; this.gold++; this.emit('coin', { x: h.x, z: h.z }); } }
      else {
        const nx = c.x + c.vx * DT, nz = c.z + c.vz * DT;
        if (!this.solid(Math.floor(nx), Math.floor(c.z))) c.x = nx; else c.vx *= -0.5;
        if (!this.solid(Math.floor(c.x), Math.floor(nz))) c.z = nz; else c.vz *= -0.5;
        c.vy -= 14 * DT; c.y += c.vy * DT; if (c.y < 0.06) { c.y = 0.06; c.vy = -c.vy * 0.4; c.vx *= 0.6; c.vz *= 0.6; }
      }
    }
    this.coins = this.coins.filter(c => !c.got);
    for (const p of this.drops) { p.t += DT; if (p.t > 0.4 && Math.hypot(h.x - p.x, h.z - p.z) < 0.8 && h.potions < 3) { p.got = true; h.potions++; this.progressT = 0; this.emit('getpotion', { x: p.x, z: p.z }); } }
    this.drops = this.drops.filter(p => !p.got);
    // 宝箱
    for (const c of F.chests) if (!c.open && Math.hypot(h.x - c.x, h.z - c.z) < 1.15 && h.state !== 'hurt') {
      c.open = true; this.progressT = 0; this.spill(c.x, c.z, this.rng.int(9, 14) + this.depth);
      if (this.rng() < (this.depth === 1 ? 1 : 0.5)) this.drop(c.x + (h.x - c.x) * 0.6, c.z + (h.z - c.z) * 0.6);
      this.emit('chest', { x: c.x, z: c.z });
    }
    // 鍵と扉
    const K = F.keyItem;
    if (K && !K.taken && Math.hypot(h.x - K.x, h.z - K.z) < 0.7) { K.taken = true; this.hasKey = true; this.progressT = 0; this.emit('key', { x: K.x, z: K.z }); }
    if (this.hasKey && !F.lock.open && F.lock.tiles.some(([x, z]) => Math.hypot(h.x - x - 0.5, h.z - z - 0.5) < 1.5)) {
      F.lock.open = true; this.progressT = 0; for (const [x, z] of F.lock.tiles) F.block[idx(x, z)] = 0; this.flow(); this.emit('unlock', { x: F.lock.x, z: F.lock.z });
    }
    // 祭壇
    const S = F.shrine;
    const ds = S ? Math.hypot(h.x - S.x, h.z - S.z) : 99;
    if (ds > 1.7) this.menuHold = false;
    if (ds < 1.35 && this.auto && !S.used && !S.seen) { S.used = true; this.shop(); this.progressT = 0; }
    // 手で遊ぶときは自分で選ぶ。離れて戻れば、同じ階で何度でも買える。敵がそばにいる間は開かない
    if (ds < 1.35 && !this.auto && !S.used && !this.menuHold && h.state === 'idle' && !this.enemies.some(e => e.hp > 0 && e.awake && Math.hypot(e.x - h.x, e.z - h.z) < 5)) {
      if (!S.seen) h.hp = Math.min(h.maxHp, h.hp + 6);
      S.seen = true; this.menu = { sel: 0, t: 0 }; h.vx = h.vz = 0; this.emit('menu');
    }
    // 階段
    const T = F.stairs;
    if (F.lock.open && Math.abs(h.x - T.x) < 0.7 && Math.abs(h.z - T.z) < 0.7) { this.progressT = 0;
      if (F.final) { h.state = 'clear'; h.x = T.x + 0.95; h.z = T.z + 0.95; h.dir = Math.PI / 4; // かがり火の手前に立って、こちらを向く
        this.clearT = 0; this.clearTime = this.runTime; this.prevAtk = true; this.coins = []; this.emit('clear', { x: T.x, z: T.z }); }
      else { h.state = 'descend'; h.dir = -Math.PI / 2; this.stairT = 0; this.emit('stairs', { x: T.x, z: T.z }); }
    }
    // 通った所
    const tx = Math.floor(h.x), tz = Math.floor(h.z), k = idx(tx, tz);
    if (!this.cellSeen[k]) { this.cellSeen[k] = 1; this.progressT = 0; }
    const rn = F.roomAt[k]; if (rn >= 0 && h.x > F.rooms[rn].x0 + 1.2 && h.z > F.rooms[rn].z0 + 1.2 && h.x < F.rooms[rn].x0 + F.rooms[rn].w - 1.2 && h.z < F.rooms[rn].z0 + F.rooms[rn].h - 1.2) this.visited[rn] = 1;
  }
  // 強化の今の段階と値段(上限なら cost は undefined)
  upgrades() { const h = this.hero; return [['sword', h.sword], ['heart', h.hearts], ['torch', h.torch]].map(([kind, lv]) => ({ kind, lv, max: COSTS[kind].length, cost: COSTS[kind][lv] })); }
  gain(kind, cost) { const h = this.hero; this.gold -= cost; if (kind === 'sword') h.sword++; else if (kind === 'torch') h.torch++; else { h.hearts++; h.maxHp += 2; } }
  menuAct(act, i) { // act: left / right / pick(i) / buy / close
    const m = this.menu; if (!m) return;
    if (act === 'left' || act === 'right') { m.sel = (m.sel + (act === 'left' ? 2 : 1)) % 3; this.emit('menumove'); return; }
    if (act === 'pick') m.sel = i;
    if (m.t < 0.35) return; // 歩いてきた勢いの連打で買わない
    if (act === 'close') { this.menu = null; this.menuHold = true; this.emit('menuclose'); return; }
    const o = this.upgrades()[m.sel];
    if (o.cost === undefined || o.cost > this.gold) { this.emit('menuno'); return; }
    this.gain(o.kind, o.cost); if (o.kind === 'heart') this.hero.hp += 2;
    this.emit('buy', { x: this.F.shrine.x, z: this.F.shrine.z, bought: [o.kind], menu: true });
  }
  shop() {
    const h = this.hero; const bought = [];
    for (let round = 0; round < 6; round++) {
      const opts = [['sword', COSTS.sword[h.sword]], ['heart', COSTS.heart[h.hearts]], ['torch', COSTS.torch[h.torch]]]
        .filter(([, c]) => c !== undefined && c <= this.gold);
      if (!opts.length) break;
      const lv = { sword: h.sword * 1.25, heart: h.hearts, torch: h.torch * 1.1 + 0.3 };
      opts.sort((a, b) => lv[a[0]] - lv[b[0]]);
      const [kind, cost] = opts[0];
      this.gain(kind, cost); bought.push(kind);
    }
    h.hp = Math.min(h.maxHp, h.hp + 6);
    this.emit('buy', { x: this.F.shrine.x, z: this.F.shrine.z, bought });
  }
}
