// ai.js — こよみの自動操作。出すのは {mx, mz, attack, dodge} だけ。ずるはしない
import { idx, W, FLOOR } from './dungeon.js';
import { angDiff, DT, COMBO, foxfire } from './sim.js';

export class Bot {
  constructor(g) {
    this.g = g; this.goal = null; this.path = null; this.pi = 0; this.repath = 0; this.ban = new Map();
    this.reactT = 0; this.label = 'はじめ'; this.stuckT = 0; this.lx = 0; this.lz = 0; this.strafe = 1; this.backT = 0; this.wander = null; this.lastAttack = 0;
  }
  think() {
    const g = this.g, h = g.hero, F = g.F, rng = g.rng;
    const out = { mx: 0, mz: 0, attack: false, dodge: false };
    if (h.state === 'dead' || h.state === 'descend' || h.state === 'clear') return out;
    for (const [k, t] of this.ban) if (t < g.time) this.ban.delete(k);
    this.repath -= DT; this.backT -= DT; this.reactT -= DT;

    // ---- あぶないものから逃げる ----
    const danger = this.danger();
    if (danger) {
      if (this.seenDanger !== danger.key) { this.seenDanger = danger.key; this.reactT = rng.range(0.1, 0.24); this.skill = rng() < 0.9; }
      if (this.reactT <= 0 && this.skill) {
        const a = this.openDir(Math.atan2(h.z - danger.z, h.x - danger.x));
        out.mx = Math.cos(a); out.mz = Math.sin(a); out.dodge = h.dodgeCd <= 0 && danger.urgent;
        this.label = '避ける';
        return out;
      }
    }

    // ---- 戦う ----
    const foe = this.pickFoe();
    if (foe) {
      const e = foe.e, d = foe.d;
      this.label = e.type === 'boss' ? '大物と戦う' : '戦う';
      const to = Math.atan2(e.z - h.z, e.x - h.x);
      const reach = 1.15 + e.r;
      const crowd = g.enemies.filter(o => o.awake && Math.hypot(o.x - h.x, o.z - h.z) < 1.9).length;
      // 飛びかかるねずみは、横へ外してから迎え斬る
      const dart = g.enemies.find(o => o.type === 'rat' && o.state === 'dart' && !o.bit && o.t < 0.3 && Math.hypot(o.x - h.x, o.z - h.z) < 2.8);
      if (dart) {
        const dd = Math.hypot(dart.x - h.x, dart.z - h.z);
        if (dd < 1.8) { out.mx = (dart.x - h.x) / dd * 0.16; out.mz = (dart.z - h.z) / dd * 0.16; out.attack = true; }
        else { const a = this.openDir(dart.atk + (Math.sin(dart.id * 7) > 0 ? 1.57 : -1.57)); out.mx = Math.cos(a); out.mz = Math.sin(a); }
        return out;
      }
      if (e.type === 'rat' && d > reach && d < 3.2 && e.state !== 'dart') {
        // 出てくるのを待ちかまえる
        out.mx = Math.cos(to) * 0.55; out.mz = Math.sin(to) * 0.55;
        if (e.state === 'ready') { out.mx *= 0.2; out.mz *= 0.2; }
      } else if (d > reach) {
        this.steer(out, e.x, e.z, 'foe' + e.id);
        if (h.combo === 0 && (h.comboT > 0 || h.state === 'attack') && d < foxfire(h.torch).reach && g.los(h.x, h.z, e.x, e.z)) { out.mx = Math.cos(to) * 0.3; out.mz = Math.sin(to) * 0.3; out.attack = true; }
      } else {
        const guard = e.type === 'skeleton' && (e.state === 'walk' || e.state === 'idle' || e.state === 'block') && Math.abs(angDiff(Math.atan2(h.z - e.z, h.x - e.x), e.dir)) < 1.1;
        if (guard && crowd === 1 && h.state === 'idle' && this.backT <= -0.4 && rng() < 0.015) { this.backT = 0.45; this.strafe = rng() < 0.5 ? 1 : -1; }
        if (this.backT > 0) { const a = to + this.strafe * 1.75; out.mx = Math.cos(a); out.mz = Math.sin(a); }
        else { out.mx = Math.cos(to) * 0.16; out.mz = Math.sin(to) * 0.16; out.attack = true; }
      }
      if (crowd >= 4 && h.dodgeCd <= 0 && h.state === 'idle' && rng() < 0.03) { const a = this.openDir(to + Math.PI); out.mx = Math.cos(a); out.mz = Math.sin(a); out.dodge = true; out.attack = false; }
      return out;
    }

    // ---- 目当てを決めて歩く ----
    if (g.progressT > 6) { if (this.goal) this.ban.set(this.goal.key, g.time + 12); this.goal = null; this.wander = this.randomSpot(); g.progressT = 0; }
    if (this.wander) {
      if (Math.hypot(this.wander.x - h.x, this.wander.z - h.z) < 0.7 || rng() < 0.002) this.wander = null;
      else { this.label = '見回る'; this.steer(out, this.wander.x, this.wander.z, 'wander'); return out; }
    }
    const goal = this.pickGoal();
    this.goal = goal;
    if (!goal) { this.wander = this.randomSpot(); return out; }
    this.label = goal.label;
    if (!this.steer(out, goal.x, goal.z, goal.key, goal.near)) this.ban.set(goal.key, g.time + 8);
    // 長い道は、ときどきひと跳び
    if (h.dodgeCd <= 0 && this.path && this.path.length - this.pi > 7 && rng() < 0.004) out.dodge = true;
    return out;
  }

  danger() {
    const g = this.g, h = g.hero;
    for (const e of g.enemies) {
      const d = Math.hypot(h.x - e.x, h.z - e.z);
      if (e.type === 'boss' && e.atk && (e.state === 'tele' || e.state === 'leap')) {
        const A = e.atk, k = e.state === 'leap' ? 1 : e.t / A.dur, key = 'b' + e.id + A.kind + Math.round((g.time - e.t) * 2);
        if ((A.kind === 'slam' || A.kind === 'leap') && Math.hypot(h.x - A.x, h.z - A.z) < A.r + 0.5) return { key, x: A.x + 0.01, z: A.z + 0.01, urgent: k > 0.4 };
        if (A.kind === 'sweep' && d < A.r + 0.6 && k > 0.2) return { key, x: e.x, z: e.z, urgent: k > 0.45 };
        if (A.kind === 'rain') { const p = A.spots.find(p => Math.hypot(h.x - p.x, h.z - p.z) < A.r + 0.3); if (p && k > 0.25) return { key, x: p.x + 0.01, z: p.z + 0.01, urgent: k > 0.6 }; }
        if (A.kind === 'charge' || A.kind === 'line') {
          const w = A.kind === 'line' ? A.w / 2 + 0.6 : 1.5, rx = h.x - e.x, rz = h.z - e.z, along = rx * Math.cos(A.dir) + rz * Math.sin(A.dir), side = -rx * Math.sin(A.dir) + rz * Math.cos(A.dir);
          if (along > -0.5 && along < A.len + 0.5 && Math.abs(side) < w) { const s = side >= 0 ? 1 : -1; return { key, x: h.x + Math.sin(A.dir) * s, z: h.z - Math.cos(A.dir) * s, urgent: k > 0.55 }; }
        }
      }
      if (e.type === 'skeleton' && e.state === 'windup' && d < 1.75 && e.t > 0.2) {
        // 仕掛けが間に合うなら斬り返す。だめなら避ける
        if (e.hp <= 1 + h.sword) continue;
        return { key: 's' + e.id + Math.round((g.time - e.t) * 4), x: e.x, z: e.z, urgent: e.t > 0.36 };
      }
    }
    for (const k of g.F.kegs) if (k.lit && !k.gone && Math.hypot(h.x - k.x, h.z - k.z) < 2.5) return { key: 'keg' + k.tx + ',' + k.tz, x: k.x, z: k.z, urgent: k.lit < 0.45 };
    for (const t of g.F.traps) { // 炎の筋と矢の筋からは横へ出る
      if (t.type === 'jet' ? !(g.jetState(t) && g.inLane(t, h, 0.68)) : t.type !== 'plate' || !(t.shots > 0 && g.inLane(t, h, 0.6))) continue;
      const side = -(h.x - t.wx) * t.nz + (h.z - t.wz) * t.nx, k = side >= 0 ? 1 : -1;
      return { key: t.type + t.tx + ',' + t.tz + ',' + Math.round(g.time / 4), x: h.x + t.nz * k, z: h.z - t.nx * k, urgent: t.type === 'plate' || g.jetState(t) === 2 };
    }
    for (const s of [...g.shots, ...g.darts]) { // 飛んでくる狐火は横へよける
      const rx = h.x - s.x, rz = h.z - s.z, v = Math.hypot(s.vx, s.vz), along = (rx * s.vx + rz * s.vz) / v, side = (rz * s.vx - rx * s.vz) / v;
      if (along > 0 && along < 2 && Math.abs(side) < 0.6) { const k = side >= 0 ? 1 : -1; return { key: 'f' + Math.round((g.time - s.t) * 3), x: h.x + s.vz / v * k, z: h.z - s.vx / v * k, urgent: along < 1.1 }; }
    }
    for (const t of g.F.traps) if (t.type === 'blade') { const p = g.bladePos(t); if (Math.hypot(h.x - p.x, h.z - p.z) < 1.0) return { key: 'blade' + t.tx + ',' + t.tz + ',' + Math.round(g.time), x: p.x, z: p.z, urgent: false }; }
    if (g.spikeState() > 0) for (const t of g.F.traps) if (t.type === 'spike' && Math.hypot(h.x - t.x, h.z - t.z) < 0.62) return { key: 'sp' + Math.round(g.time / 2.6), x: t.x, z: t.z, urgent: false };
    return null;
  }
  openDir(a) {
    const g = this.g, h = g.hero;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6, Math.PI]) {
      const b = a + off; let ok = true;
      for (let s = 0.4; s <= 1.6; s += 0.4) if (!g.free(h.x + Math.cos(b) * s, h.z + Math.sin(b) * s, h.r)) { ok = false; break; }
      if (ok && !g.F.traps.some(t => Math.hypot(t.x - (h.x + Math.cos(b) * 1.4), t.z - (h.z + Math.sin(b) * 1.4)) < 0.7)) return b;
    }
    return a;
  }
  pickFoe() {
    const g = this.g, h = g.hero;
    let best = null;
    for (const e of g.enemies) {
      if (!e.awake || this.ban.has('foe' + e.id)) continue;
      const d = Math.hypot(e.x - h.x, e.z - h.z);
      if (d > 8.5) continue;
      if (d > 2 && !g.los(h.x, h.z, e.x, e.z)) continue;
      let s = d - (e.type === 'skeleton' ? 0.5 : e.type === 'boss' ? 0.8 : 0) - (e.state === 'dart' || e.state === 'recover' ? 0.8 : 0) - (this.foeId === e.id ? 0.9 : 0) + e.hp * 0.04;
      if (!best || s < best.s) best = { e, d, s };
    }
    if (best) {
      if (this.foeId !== best.e.id) { this.foeId = best.e.id; this.foeT = 0; this.foeHp = best.e.hp; }
      this.foeT += DT;
      if (best.e.hp < this.foeHp) { this.foeT = 0; this.foeHp = best.e.hp; }
      if (this.foeT > 9 && best.e.type !== 'boss') { this.ban.set('foe' + best.e.id, g.time + 4); this.foeId = 0; return null; }
    }
    return best;
  }
  pickGoal() {
    const g = this.g, h = g.hero, F = g.F;
    const ok = k => !this.ban.has(k);
    const dist = o => Math.hypot(o.x - h.x, o.z - h.z);
    const near = list => list.sort((a, b) => dist(a) - dist(b))[0];
    const hereRoom = F.roomAt[idx(Math.floor(h.x), Math.floor(h.z))];
    // 落ちている薬
    const pot = (h.potions < 3 && g.drops.find(p => 'pot' + Math.round(p.x * 9) === this.goal?.key && ok(this.goal.key))) || near(g.drops.filter(p => h.potions < 3 && dist(p) < 9 && ok('pot' + Math.round(p.x * 9))));
    if (pot) return { key: 'pot' + Math.round(pot.x * 9), x: pot.x, z: pot.z, label: 'おむすびを拾う' };
    // 壁の向こうの金貨は追わない(行くか行かないかの境目で迷い続けるため)
    const coin = near(g.coins.filter(c => dist(c) < 7 && c.t > 0.3 && !c.pull && ((hereRoom >= 0 && F.roomAt[idx(Math.floor(c.x), Math.floor(c.z))] === hereRoom) || g.los(h.x, h.z, c.x, c.z))));
    if (coin && ok('coin')) return { key: 'coin', x: coin.x, z: coin.z, label: '金貨を拾う' };
    const chest = near(F.chests.filter(c => !c.open && (c.room === hereRoom || g.visited[c.room]) && ok('chest' + c.tx + ',' + c.tz)));
    if (chest) return { key: 'chest' + chest.tx + ',' + chest.tz, x: chest.x, z: chest.z, near: true, label: '宝箱を開ける' };
    const K = F.keyItem;
    if (K && !K.taken && (g.visited[K.room] || K.room === hereRoom) && ok('key')) return { key: 'key', x: K.x, z: K.z, label: '鍵を拾う' };
    if (g.hasKey && !F.lock.open && ok('lock')) return { key: 'lock', x: F.lock.x, z: F.lock.z, near: true, label: '扉を開ける' };
    if (F.lock.open) {
      if (F.shrine && !F.shrine.used && !F.shrine.seen && ok('shrine')) return { key: 'shrine', x: F.shrine.x, z: F.shrine.z, near: true, label: '祭壇に祈る' };
      return { key: 'stairs', x: F.stairs.x, z: F.stairs.z, label: F.final ? '灯をともす' : '階段を下りる' };
    }
    // まだの部屋(近い順)
    const rooms = F.rooms.filter(r => !g.visited[r.n] && r.type !== 'stairs' && ok('room' + r.n));
    const r = rooms.sort((a, b) => this.roomDist(a) - this.roomDist(b))[0];
    if (r) { const s = this.spotIn(r); return { key: 'room' + r.n, x: s.x, z: s.z, label: '奥へ進む' }; }
    // 残った敵・宝箱
    const c2 = near(F.chests.filter(c => !c.open && ok('chest' + c.tx + ',' + c.tz)));
    if (c2) return { key: 'chest' + c2.tx + ',' + c2.tz, x: c2.x, z: c2.z, near: true, label: '宝箱を開ける' };
    if (K && !K.taken) return { key: 'key', x: K.x, z: K.z, label: '鍵を拾う' };
    const e = near(g.enemies.slice());
    if (e) return { key: 'hunt' + e.id, x: e.x, z: e.z, label: '敵を探す' };
    return null;
  }
  roomDist(r) { // 部屋のつながりをたどった歩数
    const g = this.g, F = g.F, h = g.hero;
    const here = F.roomAt[idx(Math.floor(h.x), Math.floor(h.z))];
    let start = here >= 0 ? here : F.rooms.reduce((b, o) => Math.hypot(o.cx - h.x, o.cz - h.z) < Math.hypot(b.cx - h.x, b.cz - h.z) ? o : b).n;
    const D = new Map([[start, 0]]), q = [start];
    while (q.length) { const n = q.shift(); for (const m of F.rooms[n].links) if (!D.has(m)) { D.set(m, D.get(n) + 1); q.push(m); } }
    return (D.get(r.n) ?? 99) * 20 + Math.hypot(r.cx - h.x, r.cz - h.z) + (r.main ? 0 : -6);
  }
  spotIn(r) {
    const g = this.g;
    for (let rad = 0; rad < 5; rad++) for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
      const x = Math.floor(r.cx) + dx, z = Math.floor(r.cz) + dz;
      if (!g.solid(x, z) && g.F.roomAt[idx(x, z)] === r.n) return { x: x + 0.5, z: z + 0.5 };
    }
    return { x: r.cx, z: r.cz };
  }
  randomSpot() {
    const g = this.g, h = g.hero;
    for (let i = 0; i < 60; i++) { const x = h.x + (g.rng() - 0.5) * 14, z = h.z + (g.rng() - 0.5) * 14; if (g.free(x, z, 0.4) && this.astar(x, z)) return { x, z }; }
    return null;
  }
  // 道をたどる。near = 物そのものは塞がっているので、となりまで
  steer(out, x, z, key, near) {
    const g = this.g, h = g.hero;
    if (this.pkey !== key || this.repath <= 0 || !this.path) {
      this.path = this.astar(x, z, near); this.pi = 0; this.pkey = key; this.repath = 0.35;
      if (!this.path) return false;
    }
    let p = this.path;
    while (this.pi < p.length - 1 && Math.hypot(p[this.pi].x - h.x, p[this.pi].z - h.z) < 0.35) this.pi++;
    // 見通しがきく先まで近道
    let t = this.pi;
    while (t + 1 < p.length && t < this.pi + 5 && g.clearPath(h, p[t + 1]) && !p[t + 1].trap) t++;
    const q = p[t];
    // 着いたら止まる(行きすぎて毎こま往復し、画面が震えるのを防ぐ)。おむすびは手の届く所で待つ
    if (t === p.length - 1 && Math.hypot(q.x - h.x, q.z - h.z) < (key.startsWith('pot') ? 0.45 : 0.08)) return true;
    let a = Math.atan2(q.z - h.z, q.x - h.x);
    // 突き出る罠の手前では待つ
    const ax = h.x + Math.cos(a) * 0.7, az = h.z + Math.sin(a) * 0.7;
    if (g.spikeState() > 0 && g.F.traps.some(tr => tr.type === 'spike' && Math.hypot(tr.x - ax, tr.z - az) < 0.55 && Math.hypot(tr.x - h.x, tr.z - h.z) > 0.6)) return true;
    if (g.F.traps.some(tr => tr.type === 'jet' && g.jetState(tr) && g.inLane(tr, { x: ax, z: az }, 0.75) && !g.inLane(tr, h, 0.68))) return true;
    out.mx = Math.cos(a); out.mz = Math.sin(a);
    // 引っかかったら道を引き直す
    if (Math.hypot(h.x - this.lx, h.z - this.lz) < 0.015) this.stuckT += DT; else this.stuckT = 0;
    this.lx = h.x; this.lz = h.z;
    if (this.stuckT > 0.5) { const b = a + (g.rng() < 0.5 ? 1.6 : -1.6); out.mx = Math.cos(b); out.mz = Math.sin(b); if (this.stuckT > 0.8) { this.stuckT = 0; this.repath = 0; } }
    return true;
  }
  astar(x, z, near) {
    const g = this.g, h = g.hero, F = g.F;
    const sx = Math.floor(h.x), sz = Math.floor(h.z), gx = Math.floor(x), gz = Math.floor(z);
    const goalK = idx(gx, gz), startK = idx(sx, sz);
    const cost = new Map([[startK, 0]]), from = new Map(), open = [[0, startK]];
    const isGoal = k => { const cx = k % W, cz = (k / W) | 0; return near ? Math.abs(cx - gx) + Math.abs(cz - gz) <= 1 : k === goalK; };
    const trapAt = new Set(F.traps.flatMap(t => t.tiles ? t.tiles.map(q => idx(q[0], q[1])) : [idx(t.tx, t.tz)]));
    let found = -1, n = 0;
    while (open.length && n++ < 3000) {
      // 二分ヒープ
      const top = open[0], last = open.pop();
      if (open.length) { let i = 0; open[0] = last; for (;;) { let l = i * 2 + 1, m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (l + 1 < open.length && open[l + 1][0] < open[m][0]) m = l + 1; if (m === i) break; [open[i], open[m]] = [open[m], open[i]]; i = m; } }
      const k = top[1];
      if (isGoal(k)) { found = k; break; }
      const cx = k % W, cz = (k / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (g.solid(nx, nz)) continue;
        if (dx && dz && (g.solid(cx + dx, cz) || g.solid(cx, cz + dz))) continue;
        const nk = idx(nx, nz);
        let step = dx && dz ? 1.414 : 1;
        if (trapAt.has(nk)) step += 6;
        if (g.solid(nx + 1, nz) || g.solid(nx - 1, nz) || g.solid(nx, nz + 1) || g.solid(nx, nz - 1)) step += 0.25;
        const c = cost.get(k) + step;
        if (cost.has(nk) && cost.get(nk) <= c) continue;
        cost.set(nk, c); from.set(nk, k);
        const pri = c + Math.hypot(nx - gx, nz - gz);
        let i = open.length; open.push([pri, nk]);
        while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; }
      }
    }
    if (found < 0) return null;
    const path = [];
    for (let k = found; k !== startK; k = from.get(k)) path.push({ x: k % W + 0.5, z: ((k / W) | 0) + 0.5, trap: trapAt.has(k) });
    path.reverse();
    if (!near) path.push({ x, z });
    return path.length ? path : [{ x, z }];
  }
}
