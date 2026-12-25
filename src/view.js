// view.js — 3D の描画。遊びの状態と出来事を読むだけで、中身は変えない
import * as THREE from 'three';
import { World, PAL } from './world.js';
import { monster, animate } from './models.js';
import { heroMaterial, lightHero } from './herolit.js';
import { KoyomiSprite, SHEET, UNIT } from './koyomi.js';
import { splatTexture, foxfireTextures } from './textures.js';
import { COMBO } from './sim.js';

const ELEV = 38 * Math.PI / 180, AZ = Math.PI / 4;
const VIEW_H = 12.4; // 画面の縦に入る世界の長さ(こよみは約 1.45)
const CAM_DIR = new THREE.Vector3(Math.cos(ELEV) * Math.sin(AZ), Math.sin(ELEV), Math.cos(ELEV) * Math.cos(AZ));
const RIGHT = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ));
const FRONT = new THREE.Vector3(Math.sin(AZ), 0, Math.cos(AZ)); // 看板の表の向き
const UP = new THREE.Vector3().crossVectors(CAM_DIR, RIGHT).normalize();

const POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const POST_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform vec2 uRes;
uniform float uTime, uHeroY, uHeroD, uNear, uFar, uDead, uHurt, uFade;
float depthAt(vec2 uv){ return mix(uNear, uFar, texture2D(tDepth, uv).x); }
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
vec3 film(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  vec2 px = 1.0 / uRes;
  // 傾け写し: こよみのまわりの帯は鋭く、上下の端だけぼける
  float band = smoothstep(0.27, 0.49, abs(vUv.y - uHeroY));
  float dof = smoothstep(2.0, 5.5, abs(depthAt(vUv) - uHeroD));
  float coc = band * dof * 2.6;
  vec3 c = texture2D(tColor, vUv).rgb;
  if (coc > 0.15) {
    vec3 s = c; float n = 1.0;
    for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 12.0) * coc; s += texture2D(tColor, vUv + vec2(cos(a), sin(a)) * r * px).rgb; n += 1.0; }
    c = s / n;
  }
  c *= 1.22;
  c = film(c);
  c = pow(c, vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  // 影は冷たい青灰、火の当たる所は琥珀
  c += vec3(0.008, 0.014, 0.032) * (1.0 - smoothstep(0.0, 0.42, l));
  c = mix(vec3(l), c, mix(0.82, 1.06, smoothstep(0.08, 0.5, l)));
  c = (c - 0.5) * 1.05 + 0.5;
  vec2 q = vUv - 0.5;
  c *= 1.0 - smoothstep(0.34, 0.78, length(q * vec2(1.0, 0.9))) * 0.55;
  c = mix(c, vec3(l) * vec3(0.55, 0.45, 0.6), uDead * 0.75);
  c = mix(c, vec3(0.55, 0.03, 0.05), uHurt * smoothstep(0.2, 0.7, length(q)));
  vec2 pix = floor(vUv * uRes);
  c += (fract(sin(dot(pix + fract(uTime) * 61.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.028;
  c = floor(c * 28.0 + bayer4(pix)) / 28.0;
  gl_FragColor = vec4(c * uFade, 1.0);
}`;

// 穴あきの銭
function coinGeometry() {
  const s = new THREE.Shape(); s.absarc(0, 0, 0.11, 0, Math.PI * 2);
  const h = new THREE.Path(); h.moveTo(-0.033, -0.033); h.lineTo(-0.033, 0.033); h.lineTo(0.033, 0.033); h.lineTo(0.033, -0.033); h.closePath(); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -0.015); g.rotateX(Math.PI / 2); return g;
}
let riceGeo, noriGeo, riceMat, noriMat;
function onigiriModel() {
  if (!riceGeo) {
    const s = new THREE.Shape(); s.moveTo(0, 0.2); s.quadraticCurveTo(0.07, 0.2, 0.16, 0.02); s.quadraticCurveTo(0.24, -0.13, 0.12, -0.14); s.lineTo(-0.12, -0.14); s.quadraticCurveTo(-0.24, -0.13, -0.16, 0.02); s.quadraticCurveTo(-0.07, 0.2, 0, 0.2);
    riceGeo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 }); riceGeo.translate(0, 0, -0.05);
    noriGeo = new THREE.BoxGeometry(0.15, 0.13, 0.175);
    riceMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0x57524a, roughness: 0.8 }); noriMat = new THREE.MeshStandardMaterial({ color: 0x1c2a24, roughness: 0.6 });
  }
  const g = new THREE.Group(), r = new THREE.Mesh(riceGeo, riceMat), n = new THREE.Mesh(noriGeo, noriMat); n.position.y = -0.1; r.castShadow = true; g.add(r, n); g.rotation.order = 'YXZ'; g.rotation.set(-0.35, Math.PI / 4, 0); return g;
}

class Particles {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.p = [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
    for (let k = 0; k < n; k++) { this.p.push({ life: 0 }); this.pos[k * 3 + 1] = -99; }
  }
  add(x, y, z, vx, vy, vz, life, color, grav = 0) {
    const k = this.i = (this.i + 1) % this.n;
    Object.assign(this.p[k], { x, y, z, vx, vy, vz, life, max: life, c: color, grav });
  }
  step(dt) {
    for (let k = 0; k < this.n; k++) {
      const q = this.p[k]; if (q.life <= 0) { this.pos[k * 3 + 1] = -99; continue; }
      q.life -= dt; q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.grav && q.y < 0.03) { q.y = 0.03; q.vy *= -0.4; q.vx *= 0.6; q.vz *= 0.6; }
      const a = Math.min(1, q.life / q.max * 1.6);
      this.pos[k * 3] = q.x; this.pos[k * 3 + 1] = q.y; this.pos[k * 3 + 2] = q.z;
      this.col[k * 3] = q.c.r * a; this.col[k * 3 + 1] = q.c.g * a; this.col[k * 3 + 2] = q.c.b * a;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
}
const C = h => new THREE.Color(h);
const EMBER = C(0xffa030), SPARK = C(0xfff0a0), BONE = C(0xe0d8c0), GOO = C(0x5ae08a), BLOOD = C(0xc02830), DUST = C(0x8a7458), STONE = C(0x9a948c), BLUE = C(0x8ad8ff), GOLD = C(0xffd850);

export class View {
  constructor(canvas) {
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(1);
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90);
    this.cam.position.copy(CAM_DIR).multiplyScalar(40); this.cam.lookAt(0, 0, 0); this.camQ = this.cam.quaternion.clone();
    this.target = new THREE.Vector3(); this.shake = 0; this.time = 0;
    this.world = new World(this.scene);
    this.mon = new Map();
    this.zoom = 1; this.corpses = [];
    // ---- 明かり(数は最後まで変えない) ----
    this.hemi = new THREE.HemisphereLight(0x7488b8, 0x1a1c2a, 0.55); this.scene.add(this.hemi);
    this.torch = new THREE.PointLight(0xff9c48, 14, 13, 1.35);
    this.torch.castShadow = true; this.torch.shadow.mapSize.set(768, 768); this.torch.shadow.bias = -0.006; this.torch.shadow.normalBias = 0.03; this.torch.shadow.camera.near = 0.15; this.torch.shadow.camera.far = 16;
    this.scene.add(this.torch);
    this.wallL = Array.from({ length: 7 }, () => { const l = new THREE.PointLight(0xffa050, 0, 8.5, 1.3); this.scene.add(l); return l; });
    this.coldL = Array.from({ length: 2 }, () => { const l = new THREE.PointLight(0x4a8aff, 0, 6.5, 1.3); this.scene.add(l); return l; });
    this.fx = new THREE.PointLight(0xffc070, 0, 5, 1.4); this.scene.add(this.fx);
    // ---- こよみ ----
    this.koyomi = new KoyomiSprite();
    this.kTex = new THREE.CanvasTexture(this.koyomi.c); this.kTex.colorSpace = THREE.SRGBColorSpace; this.kTex.minFilter = THREE.LinearFilter; this.kTex.generateMipmaps = false;
    const kh = SHEET.h * UNIT / Math.cos(ELEV), kw = SHEET.w * UNIT;
    const kg = new THREE.PlaneGeometry(kw, kh); kg.translate(kw * (0.5 - SHEET.ax / SHEET.w), kh * (SHEET.ay / SHEET.h - 0.5), 0);
    this.kMat = heroMaterial(this.kTex, this.koyomi.c.width, this.koyomi.c.height);
    // 近い炎と反対がわの床に落ちる、こよみの形の影
    this.kShadow = new THREE.Mesh(kg, new THREE.MeshBasicMaterial({ map: this.kTex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); this.kShadow.matrixAutoUpdate = false; this.kShadow.frustumCulled = false; this.kShadow.renderOrder = 1; this.scene.add(this.kShadow); this.sh = { x: 1, z: 0, k: 0 };
    this.kPivot = new THREE.Group(); this.kMesh = new THREE.Mesh(kg, this.kMat); this.kPivot.add(this.kMesh); this.kPivot.rotation.y = AZ; this.scene.add(this.kPivot);
    this.kMesh.renderOrder = 2;
    this.kGhost = new THREE.Mesh(kg, new THREE.MeshBasicMaterial({ map: this.kTex, transparent: true, opacity: 0.35, color: 0x60b0ff, depthWrite: false })); this.kGhost.rotation.y = AZ; this.kGhost.visible = false; this.scene.add(this.kGhost);
    this.blobT = null;
    // ---- 粒 ----
    this.sparks = new Particles(this.scene, 500, true);
    this.chips = new Particles(this.scene, 420, false);
    this.motes = new Particles(this.scene, 160, true); this.motes.mat.size = 1;
    this.flames = []; this.debris = []; this.splats = []; this.arcs = []; this.tele = new Map(); this.rings = [];
    this.splatT = [1, 2, 3].map(splatTexture);
    this.coinMesh = new THREE.InstancedMesh(coinGeometry(), new THREE.MeshStandardMaterial({ color: 0xffcc40, emissive: 0x6a4808, metalness: 0.6, roughness: 0.3 }), 120);
    this.coinMesh.frustumCulled = false; this.scene.add(this.coinMesh);
    this.potions = Array.from({ length: 6 }, () => { const g = onigiriModel(); g.visible = false; this.scene.add(g); return g; });
    this.eatMesh = onigiriModel(); this.eatMesh.visible = false; this.eatMesh.scale.setScalar(1.15); this.scene.add(this.eatMesh); this.eatT = 0;
    this.shotS = []; this.dartM = []; this.foxS = []; this.foxT = foxfireTextures();
    // ---- 後がけ ----
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4);
    this.U = { tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uHeroY: { value: 0.5 }, uHeroD: { value: 40 }, uNear: { value: 1 }, uFar: { value: 90 }, uDead: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 1 } };
    this.post = new THREE.Scene(); this.postCam = new THREE.Camera();
    this.post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false })));
  }
  resize(cssW, cssH, dpr) {
    // 画面の半分ほどの細かさで描く
    const rh = Math.max(360, Math.min(720, Math.round(cssH * dpr / 2)));
    const rw = Math.max(2, Math.round(rh * cssW / cssH));
    this.rw = rw; this.rh = rh;
    this.renderer.setSize(rw, rh, false);
    this.rt.setSize(rw, rh);
    this.U.uRes.value.set(rw, rh);
    const vh = VIEW_H * Math.max(1, 1.25 / (cssW / cssH)) ** 0.6, vw = vh * rw / rh;
    this.vh = vh;
    Object.assign(this.cam, { left: -vw / 2, right: vw / 2, top: vh / 2, bottom: -vh / 2 }); this.cam.updateProjectionMatrix();
  }
  toScreen(x, y, z, out = new THREE.Vector3()) { out.set(x, y, z).project(this.cam); return { x: out.x * 0.5 + 0.5, y: 0.5 - out.y * 0.5 }; }

  drop(o) { this.scene.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); }
  // こよみの絵に、置き終えた明かりを当てる
  shadeHero(tip, h, fire, dt) {
    const U = this.kMat.uniforms, p = this.kPivot.position, S = SHEET;
    const b = lightHero(U, p, [...this.wallL, ...this.coldL, this.fx], RIGHT, FRONT, this.hemi);
    U.uTip.value.set(S.ax / S.w + tip.x / UNIT / S.w, 1 - S.ay / S.h + tip.y / UNIT / S.h, 0); U.uTipCol.value.setRGB(0.12, 0.34, 0.75).multiplyScalar(fire); U.uRot.value = this.kMesh.rotation.z; U.uFoot.value = h.state === 'dodge' || h.state === 'dead' ? 0 : 1;
    const q = this.sh, e = 1 - Math.exp(-dt * 6);
    if (b) { const d = Math.hypot(b.x, b.z) || 1; q.x += (-b.x / d - q.x) * e; q.z += (-b.z / d - q.z) * e; } q.k += ((b && h.state !== 'dodge' && h.state !== 'dead' && h.state !== 'descend' ? b.k : 0) - q.k) * e;
    this.kShadow.visible = q.k > 0.03 && this.kMesh.visible; this.kShadow.material.opacity = 0.55 * q.k;
    const len = 0.72, w = 0.9; this.kShadow.matrix.set(RIGHT.x * w, q.x * len, 0, p.x, 0, 0, 1, 0.035, RIGHT.z * w, q.z * len, 0, p.z, 0, 0, 0, 1);
  }
  removeMon(m) { this.scene.remove(m.root); for (const mat of m.mats) mat.dispose(); }
  newFloor(g) {
    for (const m of this.mon.values()) { this.scene.remove(m.root); for (const mat of m.mats) mat.dispose(); }
    this.mon.clear();
    for (const c of this.corpses) this.removeMon(c.m); this.corpses = [];
    for (const d of this.debris) this.scene.remove(d.m); this.debris = [];
    for (const s of this.splats) this.drop(s.m); this.splats = [];
    for (const t of this.tele.values()) this.drop(t); this.tele.clear();
    for (const a of this.arcs) this.drop(a.m); this.arcs = [];
    for (const r of this.rings) this.drop(r.m); this.rings = [];
    for (const f of this.flames) { this.scene.remove(f.s, f.halo); f.s.material.dispose(); f.halo.material.dispose(); }
    this.flames = [];
    this.world.build(g.F);
    const P = PAL[g.F.theme.id];
    this.scene.background = C(P.bg);
    const dk = Math.max(0.55, 1 - (g.depth - 1) * 0.045);
    this.hemi.color.set(P.amb[0]); this.hemi.groundColor.set(P.amb[1]); this.hemi.intensity = 1.05 * dk;
    this.torch.color.set(P.light).lerp(C(0x9cc8ff), 0.28); // こよみの明かりは狐火
    this.lightColor = C(P.light);
    for (const t of g.F.torches) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.flames[0], transparent: true, depthWrite: false }));
      const scale = t.kind === 'brazier' ? 0.62 : 0.44;
      s.scale.set(scale, scale * 1.5, 1);
      const fx = t.kind === 'wall' ? t.x + t.nx * 0.24 : t.x, fz = t.kind === 'wall' ? t.z + t.nz * 0.24 : t.z, fy = t.y + (t.kind === 'brazier' ? 0.22 : 0.28);
      s.position.set(fx, fy, fz);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glowT, color: 0xff8a28, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.set(1.3, 1.3, 1); halo.position.copy(s.position);
      this.scene.add(s, halo);
      this.flames.push({ s, halo, t, x: fx, y: fy, z: fz, ph: Math.random() * 10 });
    }
    if (!this.blob) {
      this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.world.blob, transparent: true, depthWrite: false }));
      this.blob.rotation.x = -Math.PI / 2; this.scene.add(this.blob);
    }
    this.target.set(g.hero.x, 0.5, g.hero.z);
    this.fadeIn = 0;
  }

  burst(x, y, z, n, color, speed, up, life, grav, sys = this.sparks) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (0.3 + Math.random()); sys.add(x, y, z, Math.cos(a) * s, up * (0.3 + Math.random()), Math.sin(a) * s, life * (0.5 + Math.random() * 0.7), color, grav); }
  }
  splat(x, z, color, size, op = 0.8) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, alphaMap: this.splatT[Math.random() * 3 | 0], transparent: true, opacity: op, depthWrite: false, roughness: 0.4 }));
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.283); m.position.set(x, 0.016 + Math.random() * 0.006, z); m.receiveShadow = true; this.scene.add(m);
    this.splats.push({ m, t: 0, op });
    if (this.splats.length > 46) this.drop(this.splats.shift().m);
  }
  chunk(x, z, color, size, nx, nz, long) {
    this.debrisGeo ||= new THREE.BoxGeometry(1, 1, 1);
    this.debrisMat ||= new Map();
    let mat = this.debrisMat.get(color); if (!mat) this.debrisMat.set(color, mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    const m = new THREE.Mesh(this.debrisGeo, mat); m.scale.set(size * (long ? 2.4 : 1), size * 0.7, size * 0.8); m.position.set(x, 0.4 + Math.random() * 0.5, z); m.castShadow = true; this.scene.add(m);
    const a = Math.atan2(nz, nx) + (Math.random() - 0.5) * 2.4, s = 1 + Math.random() * 3;
    this.debris.push({ m, vx: Math.cos(a) * s, vy: 2 + Math.random() * 3, vz: Math.sin(a) * s, sp: (Math.random() - 0.5) * 14, t: 0 });
    if (this.debris.length > 90) this.scene.remove(this.debris.shift().m);
  }
  arc(x, z, dir, range, width, color, dur, y = 0.72, flip = 1, inner = 0.45) {
    const g = new THREE.RingGeometry(range * inner, range, 26, 1, -width / 2, width);
    g.rotateX(-Math.PI / 2);
    // 先の方ほど明るく
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), a = Math.atan2(-p.getZ(i), p.getX(i)); const k = Math.max(0, (r - range * inner) / (range * (1 - inner))) ** 2 * Math.max(0.05, 0.55 + a / width * flip); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = -dir; this.scene.add(m);
    this.arcs.push({ m, t: 0, dur, dir, flip, follow: true });
  }
  ring(x, z, r, color, dur, y = 0.04) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); this.scene.add(m); this.rings.push({ m, t: 0, dur, r });
  }

  event(ev, g) {
    const h = g.hero;
    switch (ev.type) {
      case 'newfloor': this.newFloor(g); break;
      case 'swing': { const c = COMBO[ev.step]; if (c.torch) this.arc(h.x, h.z, ev.dir, c.range + 0.15, c.arc, 0x3a9cff, 0.3, 0.8, -1); else this.arc(h.x, h.z, ev.dir, c.range + 0.1, c.heavy ? 4.6 : c.arc, c.heavy ? 0x3c6ca8 : 0x8ab8ff, c.heavy ? 0.3 : 0.22, 0.66, 1, c.heavy ? 0.76 : 0.55); break; }
      case 'plate': this.burst(ev.x, 0.05, ev.z, 10, DUST, 1.4, 0.7, 0.4, 2, this.chips); break;
      case 'dartend': this.burst(ev.x, 0.7, ev.z, 7, SPARK, 2, 1.6, 0.25, 8); break;
      case 'fuse': this.flash(ev.x, ev.z, 0xffa040, 8); break;
      case 'boom': this.shake = Math.max(this.shake, 0.5); this.flash(ev.x, ev.z, 0xffa040, 34); this.ring(ev.x, ev.z, ev.r, 0xffa040, 0.4); this.ring(ev.x, ev.z, ev.r * 0.7, 0xfff0c0, 0.28, 0.3); this.burst(ev.x, 0.5, ev.z, 70, SPARK, 5, 5, 0.6, 7); this.burst(ev.x, 0.5, ev.z, 50, C(0xff6a18), 3, 4, 0.7, 3); this.burst(ev.x, 0.2, ev.z, 40, DUST, 3, 2, 1.2, 1, this.chips); for (let i = 0; i < 12; i++) this.chunk(ev.x, ev.z, i % 3 ? 0x8a3020 : 0x3a3a42, 0.1, Math.cos(i * 2.4), Math.sin(i * 2.4), i % 2); this.splat(ev.x, ev.z, 0x120c0a, 3.2, 0.75); break;
      case 'foxfire': this.burst(ev.x, 0.7, ev.z, 14, BLUE, 2.2, 1.4, 0.4, 1); break;
      case 'fireend': this.burst(ev.x, 0.6, ev.z, ev.wall ? 22 : 12, BLUE, ev.wall ? 2.6 : 1.2, 2, 0.5, 1.5); if (ev.wall) this.ring(ev.x, ev.z, 0.7 + ev.lv * 0.08, 0x4aa8ff, 0.3, 0.3); break;
      case 'hit': {
        if (ev.fire) { this.shake = Math.max(this.shake, 0.07); this.burst(ev.x, 0.6, ev.z, 20, BLUE, 3, 3, 0.5, 4); this.ring(ev.x, ev.z, 0.8, 0x4aa8ff, 0.25, 0.4); break; }
        this.shake = Math.max(this.shake, ev.heavy ? 0.2 : 0.09);
        this.burst(ev.x, 0.7, ev.z, ev.heavy ? 22 : 12, SPARK, 4, 3, 0.35, 9);
        const chip = this.mon.get(ev.id)?.chip;
        const col = chip ? C(chip) : ev.kind === 'slime' ? GOO : ev.kind === 'rat' ? BLOOD : BONE;
        this.burst(ev.x, 0.55, ev.z, ev.heavy ? 14 : 8, col, 2.6, 3, 0.7, 11, this.chips);
        this.flash(ev.x, ev.z, 0xffe0a0, 7);
        break;
      }
      case 'block': this.shake = Math.max(this.shake, 0.08); this.burst(ev.x, 0.8, ev.z, 16, SPARK, 4.5, 2.5, 0.3, 8); this.flash(ev.x, ev.z, 0xbfd8ff, 8); break;
      case 'kill': {
        const big = ev.kind === 'boss' ? 3 : 1;
        this.shake = Math.max(this.shake, big > 1 ? 0.45 : 0.12);
        const chip = this.mon.get(ev.id)?.chip;
        if (ev.boss) { // 倒れる姿を見せる(15 階はそのまま残る)
          const mm = this.mon.get(ev.id), src = g.enemies.find(o => o.id === ev.id);
          if (mm && src) { this.mon.delete(ev.id); this.corpses.push({ m: mm, e: { ...src, state: 'down', t: 0, flash: 0, hop: 0, atk: null }, keep: ev.boss === 'hydra' }); }
          this.burst(ev.x, 1.2, ev.z, 90, C(0xfff0d0), 4, 3.5, 1.2, 5); this.burst(ev.x, 0.2, ev.z, 60, STONE, 4, 3, 1, 9, this.chips);
        }
        else if (ev.kind === 'slime') { this.splat(ev.x, ev.z, chip ?? 0x2e8a4a, 1.5 * ev.size, chip ? 0.45 : 0.75); this.burst(ev.x, 0.4, ev.z, 26, chip ? C(chip) : GOO, 2.8, 3.6, 0.8, 11, this.chips); for (let i = 0; i < 5; i++) this.chunk(ev.x, ev.z, chip ?? 0x3f9a5a, 0.09, ev.nx, ev.nz); }
        else if (ev.kind === 'rat') { this.splat(ev.x, ev.z, chip ? 0x1a1418 : 0x5a1418, 0.9, chip ? 0.45 : 0.8); for (let i = 0; i < 6; i++) this.chunk(ev.x, ev.z, chip ?? (i % 2 ? 0x6a5448 : 0x8a2a2a), 0.08, ev.nx, ev.nz); }
        else { for (let i = 0; i < 12 * big; i++) this.chunk(ev.x, ev.z, chip ?? 0xd8d2bc, 0.09 * (big > 1 ? 1.7 : 1), ev.nx, ev.nz, i % 2); this.splat(ev.x, ev.z, 0x1a1418, 0.9 * big, 0.5); }
        this.burst(ev.x, 0.6, ev.z, 20 * big, SPARK, 3.5, 3, 0.5, 8);
        this.burst(ev.x, 0.2, ev.z, 16 * big, DUST, 1.6, 0.8, 0.8, 1, this.chips);
        break;
      }
      case 'split': this.splat(ev.x, ev.z, 0x2e8a4a, 1.1, 0.6); this.burst(ev.x, 0.4, ev.z, 18, GOO, 2.4, 3, 0.6, 11, this.chips); break;
      case 'hurt': this.shake = Math.max(this.shake, 0.3); this.hurtT = 0.35; this.burst(h.x, 0.8, h.z, 14, BLOOD, 2.5, 3, 0.6, 10, this.chips); break;
      case 'recoil': this.burst(ev.x, 0.4, ev.z, 8, BLUE, 1.6, 1.6, 0.5, 2); break;
      case 'dodge': this.burst(ev.x, 0.1, ev.z, 14, DUST, 1.8, 0.8, 0.45, 2, this.chips); this.ghost = 0.25; this.kGhost.position.set(h.x, 0, h.z); break;
      case 'step': if (Math.random() < 0.5) this.burst(ev.x, 0.05, ev.z, 2, DUST, 0.5, 0.4, 0.4, 1, this.chips); break;
      case 'splat': this.splat(ev.x, ev.z, 0x2e7a44, 0.55, 0.35); break;
      case 'slam': this.shake = Math.max(this.shake, 0.4); this.ring(ev.x, ev.z, ev.r, 0xff9a50, 0.4); this.burst(ev.x, 0.1, ev.z, 36, STONE, 4, 3, 0.8, 10, this.chips); this.flash(ev.x, ev.z, 0xff8a40, 10); break;
      case 'sweep': this.arc(ev.x, ev.z, ev.dir, ev.r ?? 2.6, Math.min(6.2, ev.arc ?? 3.3), 0xff6a40, 0.3, 0.9); this.arcs[this.arcs.length - 1].follow = false; this.shake = Math.max(this.shake, 0.2); break;
      case 'charge': this.burst(ev.x, 0.1, ev.z, 20, DUST, 2, 1, 0.6, 1, this.chips); break;
      case 'chest': this.burst(ev.x, 0.6, ev.z, 26, GOLD, 1.8, 3.5, 0.9, 7); this.flash(ev.x, ev.z, 0xffd060, 9); break;
      case 'potion': this.eatT = 0.9; this.ring(h.x, h.z, 1.1, 0xffd890, 0.6); this.burst(h.x, 0.9, h.z, 20, C(0xfff4e0), 0.9, 1.8, 0.8, 3); break;
      case 'getpotion': this.burst(ev.x, 0.5, ev.z, 10, C(0xfff4e0), 1, 2, 0.5, 2); break;
      case 'key': this.burst(ev.x, 0.6, ev.z, 30, GOLD, 2.2, 3, 0.9, 5); this.flash(ev.x, ev.z, 0xffd870, 12); break;
      case 'unlock': this.shake = Math.max(this.shake, 0.15); this.burst(ev.x, 0.9, ev.z, 30, GOLD, 2.6, 2.5, 0.8, 6); this.burst(ev.x, 0.1, ev.z, 30, DUST, 2, 1.2, 1, 1, this.chips); break;
      case 'buy': if (ev.bought.length) { this.ring(h.x, h.z, 1.6, 0x60c8ff, 0.8); this.ring(ev.x, ev.z, 1.2, 0x60c8ff, 0.6); this.burst(h.x, 0.2, h.z, 50, BLUE, 0.9, 3.4, 1.3, -0.4); this.flash(h.x, h.z, 0x80d0ff, 14); } break;
      case 'stairs': this.fadeOut = 0; break;
      case 'intro': this.flash(ev.x, ev.z, 0x9070ff, 20); this.shake = 0.35; this.burst(ev.x, 0.1, ev.z, 60, STONE, 3.5, 3.5, 1.2, 8, this.chips); break;
      case 'line': { const cs = Math.cos(ev.dir), sn = Math.sin(ev.dir); this.shake = Math.max(this.shake, 0.3); for (let d = 1; d < ev.len; d += 0.45) this.burst(ev.x + cs * d, 0.1, ev.z + sn * d, 5, ev.boss === 'toad' ? BLUE : STONE, 2.4, 2.6, 0.6, 9, this.chips); this.flash(ev.x + cs * 2, ev.z + sn * 2, 0xffd0a0, 14); break; }
      case 'impact': { const col = ev.shot === 'fire' ? 0xff7a20 : 0x80ff50; this.shake = Math.max(this.shake, 0.18); this.ring(ev.x, ev.z, ev.r, col, 0.5); this.burst(ev.x, 0.2, ev.z, 34, C(col), 1.6, 4.5, 0.8, 7); this.splat(ev.x, ev.z, ev.shot === 'fire' ? 0x301008 : 0x2a5a20, ev.r * 1.6, 0.55); break; }
      case 'ready': this.flash(ev.x, ev.z, 0xffe0a0, 24); break;
      case 'roar': this.shake = 0.6; this.ring(ev.x, ev.z, 4.5, 0xff5070, 0.8); this.ring(ev.x, ev.z, 3, 0xffa0b0, 0.6); this.flash(ev.x, ev.z, 0xff4060, 24); this.burst(ev.x, 1.6, ev.z, 70, C(0xff7090), 4.5, 3, 1, 3); break;
      case 'volley': this.flash(ev.x, ev.z, 0x70b0ff, 16); this.burst(ev.x, 1.2, ev.z, 30, BLUE, 3, 2, 0.6, 2); break;
      case 'clear': this.flash(ev.x, ev.z, 0xffe0a0, 30); this.ring(ev.x, ev.z, 2.6, 0xfff0c0, 0.8); break;
      case 'bossdead': this.flash(ev.x, ev.z, 0xffffff, 26); break;
    }
  }
  flash(x, z, color, power) { this.fx.position.set(x, 1.1, z); this.fx.color.set(color); this.fx.intensity = power; }

  frame(g, dt) {
    this.time += dt; const t = this.time, h = g.hero, F = g.F;
    const fr = g.freeze > 0 ? 0 : dt; // 当たりの止め
    // ---- 敵 ----
    this.boss = null;
    const alive = new Set();
    for (const e of g.enemies) {
      alive.add(e.id);
      let m = this.mon.get(e.id);
      if (!m) { m = monster(e); this.mon.set(e.id, m); this.scene.add(m.root); }
      m.root.visible = Math.abs(e.x - this.target.x) < 16 && Math.abs(e.z - this.target.z) < 16;
      animate(m, e, t);
      if (e.type === 'boss') this.boss = e;
      this.telegraph(e);
    }
    for (const [id, m] of this.mon) if (!alive.has(id)) { this.scene.remove(m.root); for (const mat of m.mats) mat.dispose(); this.mon.delete(id); }
    for (const [id, o] of this.tele) if (!alive.has(id)) { this.drop(o); this.tele.delete(id); }
    this.world.update(g, t, dt);
    for (const c of this.corpses) { c.e.t += fr; animate(c.m, c.e, t); if (!c.keep && c.e.t > 2.4) c.m.root.position.y -= (c.e.t - 2.4) * 0.9; }
    this.corpses = this.corpses.filter(c => { if (!c.keep && c.e.t > 4.4) { this.removeMon(c.m); return false; } return true; });
    const boss = this.boss, bm = boss && this.mon.get(boss.id);
    if (boss && boss.awake && Math.random() < (boss.state === 'intro' ? 0.9 : 0.25)) { // 主のまわりに立つ火の粉
      const a = Math.random() * 6.283, r = boss.state === 'intro' ? 1 + Math.max(0, 2.2 - boss.t) * 1.8 : 1.6, col = C(boss.phase >= 2 ? 0xff6888 : bm?.light ?? 0x8ad8ff);
      this.sparks.add(boss.x + Math.cos(a) * r, 0.1, boss.z + Math.sin(a) * r, -Math.cos(a) * 0.5, 1 + Math.random() * 1.6, -Math.sin(a) * 0.5, 0.9, col, -0.3);
    }
    // 主の弾(骨・水・炎・毒)
    const SHOT = { bone: [0xc8a8ff, 0.8], water: [0x40c0ff, 1.0], fire: [0xff7020, 1.0], venom: [0x70ff50, 1.05] };
    while (this.shotS.length < g.shots.length) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glowT, color: 0x60b8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glowT, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); core.scale.set(0.45, 0.45, 1); s.add(core); this.scene.add(s); this.shotS.push(s); }
    this.shotS.forEach((s, i) => { const o = g.shots[i]; s.visible = !!o; if (!o) return; const [hex, size] = SHOT[o.kind] || SHOT.bone, k = size * (0.95 + Math.sin(t * 24 + i) * 0.12); s.material.color.setHex(hex); s.scale.set(k, k, 1); s.position.set(o.x, 0.6, o.z); if (Math.random() < 0.5) this.sparks.add(o.x, 0.6, o.z, -o.vx * 0.15, 0.4, -o.vz * 0.15, 0.4, C(hex), o.kind === 'water' ? 3 : 0); });
    // 壁から飛ぶ矢と、導火線の火花
    while (this.dartM.length < g.darts.length) {
      const m = new THREE.Group(), wood = this.dartWood ||= new THREE.MeshStandardMaterial({ color: 0x8a6238 }), iron = this.dartIron ||= new THREE.MeshStandardMaterial({ color: 0xd8e0ec, metalness: 0.5, roughness: 0.35, emissive: 0x303848 }), red = this.dartRed ||= new THREE.MeshStandardMaterial({ color: 0xc83a30, emissive: 0x401008 });
      const put = (geo, mat, x, sx, sy, sz, rx = 0) => { const q = new THREE.Mesh(geo, mat); q.position.x = x; q.scale.set(sx, sy, sz); q.rotation.x = rx; q.castShadow = true; m.add(q); return q; };
      this.dartBox ||= new THREE.BoxGeometry(1, 1, 1); this.dartTip ||= new THREE.ConeGeometry(0.075, 0.2, 4).rotateZ(-Math.PI / 2);
      put(this.dartBox, wood, 0, 0.62, 0.045, 0.045); put(this.dartTip, iron, 0.38, 1, 1, 1); put(this.dartBox, red, -0.27, 0.16, 0.16, 0.02); put(this.dartBox, red, -0.27, 0.16, 0.02, 0.16);
      this.scene.add(m); this.dartM.push(m);
    }
    this.dartM.forEach((m, i) => { const o = g.darts[i]; m.visible = !!o; if (o) { m.position.set(o.x, 0.7, o.z); m.rotation.y = -Math.atan2(o.vz, o.vx); m.rotation.x = o.t * 16; } });
    for (const k of F.kegs) if (k.lit && fr > 0) for (let n = 0; n < 2; n++) this.sparks.add(k.x + 0.08, 0.92, k.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 2, 0.3, SPARK, 6);
    for (const q of F.traps) if (q.type === 'jet' && fr > 0 && g.jetState(q) === 2 && Math.hypot(q.x - h.x, q.z - h.z) < 11) {
      const u = Math.random() * q.len; this.sparks.add(q.wx + q.nx * u, 0.6, q.wz + q.nz * u, q.nx * 2 + (Math.random() - 0.5), 1 + Math.random(), q.nz * 2 + (Math.random() - 0.5), 0.5, SPARK, 0);
      if (this.fx.intensity < 6) this.flash(q.wx + q.nx * q.len * 0.5, q.wz + q.nz * q.len * 0.5, 0xff8030, 9);
    }
    // こよみの狐火: 尾をひいて燃えながら飛ぶ
    while (this.foxS.length < g.fires.length) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.foxT[0], transparent: true, depthWrite: false })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glowT, color: 0x3a9cff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.center.set(0.76, 0.5); s.renderOrder = 3; this.scene.add(halo, s); this.foxS.push({ s, halo });
    }
    this.foxS.forEach(({ s, halo }, i) => {
      const o = g.fires[i]; s.visible = halo.visible = !!o; if (!o) return;
      const grow = Math.min(1, 0.45 + o.t * 9), end = Math.min(1, (o.life - o.t) / 0.09 + 0.25), k = (1.0 + o.lv * 0.13) * grow * end;
      s.material.map = this.foxT[Math.floor(t * 20 + i * 2) % this.foxT.length];
      s.material.rotation = Math.atan2(-(o.vx + o.vz) * CAM_DIR.y, o.vx - o.vz);
      s.scale.set(k * 1.7, k * 0.85, 1); s.position.set(o.x, 0.62, o.z); halo.scale.setScalar(k * 2.1); halo.position.copy(s.position);
      if (fr > 0) for (let n = 0; n < 2 + (o.lv >> 1); n++) this.sparks.add(o.x + (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.3, o.z + (Math.random() - 0.5) * 0.3, o.vx * 0.12, 0.5 + Math.random() * 0.8, o.vz * 0.12, 0.45, BLUE, -0.5);
      if (i === g.fires.length - 1) this.flash(o.x, o.z, 0x58b0ff, 9 + o.lv * 1.5);
    });
    // ---- こよみ ----
    if (fr > 0 || !this.drawn) { this.koyomi.draw(g, this.eatT > 0); this.kTex.needsUpdate = true; this.drawn = true; }
    this.kPivot.position.set(h.x, 0, h.z);
    const mesh = this.kMesh; mesh.rotation.z = 0; mesh.position.set(0, 0, 0); mesh.scale.set(1, 1, 1);
    if (h.state === 'dodge') { // 前転: 体の中ほどを軸に一回り
      const k = Math.min(1, h.t / 0.34), a = -k * Math.PI * 2 * this.koyomi.cx, cy = 0.72;
      mesh.rotation.z = a; mesh.position.set(Math.sin(a) * cy, cy - Math.cos(a) * cy, 0);
    } else if (h.state === 'dead') { const k = Math.min(1, g.deadT * 2.5); mesh.rotation.z = -this.koyomi.cx * k * 1.45; mesh.position.y = k * 0.25; }
    else if (h.state === 'descend') { // 階段の口まで歩いて、段を一つずつ下りる
      const T = F.stairs, a = Math.min(1, g.stairT / 0.4), b = Math.max(0, Math.min(1, (g.stairT - 0.4) / 1.6)), z0 = T.z + 1.1, z = a < 1 ? h.z + (z0 - h.z) * a : z0 + (T.z - 0.6 - z0) * b, x = h.x + (T.x - h.x) * a, depth = Math.max(0, T.z + 1 - z) * 0.78;
      this.kPivot.position.set(x, -depth + (b > 0 && b < 1 ? Math.abs(Math.sin(b * Math.PI * 6)) * 0.07 : 0), z);
    }
    const lit = h.inv > 0 && h.state === 'hurt' && h.t < 0.09;
    this.kMat.uniforms.uHit.value = lit ? 1 : 0;
    this.kMesh.visible = !(h.inv > 0 && h.state !== 'dodge' && h.state !== 'dead' && Math.floor(t * 18) % 3 === 0 && h.inv > 0.2 && this.hurtInv);
    this.hurtInv = h.state === 'hurt' || (this.hurtInv && h.inv > 0);
    this.ghost = Math.max(0, (this.ghost || 0) - dt); this.kGhost.visible = this.ghost > 0; this.kGhost.material.opacity = this.ghost * 1.4;
    this.blob.visible = h.state !== 'descend'; this.blob.position.set(h.x, 0.03, h.z); this.blob.scale.set(1.05, 1.05, 1);
    // ---- 明かり ----
    const tip = this.koyomi.torchTip();
    const tx = h.x + RIGHT.x * tip.x, tz = h.z + RIGHT.z * tip.x, ty = tip.y / Math.cos(ELEV) * 0.85;
    const fl = 1 + Math.sin(t * 13) * 0.045 + Math.sin(t * 29.7) * 0.03 + Math.sin(t * 5.1) * 0.04;
    const lit2 = h.state === 'dead' ? Math.max(0.04, 1 - g.deadT * 0.6) : 1;
    // 影がこよみの体から伸びないよう、少し高くする
    this.torch.position.set(tx + CAM_DIR.x * 0.12, Math.max(1.5, ty + 0.35), tz + CAM_DIR.z * 0.12);
    this.torch.intensity = (15 + h.torch * 2.6) * fl * lit2; this.torch.distance = 12 + h.torch * 1.4;
    if (fr > 0 && Math.random() < 0.45) this.sparks.add(tx, ty, tz, (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 1.1, (Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.6, BLUE, -0.3);
    if (Math.random() < 0.3) this.motes.add(h.x + (Math.random() - 0.5) * 4, 0.2 + Math.random() * 1.8, h.z + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 0.1, (Math.random() - 0.3) * 0.08, (Math.random() - 0.5) * 0.1, 3, DUST, 0);
    this.litHero = [tip, h, fl * lit2, dt];
    // 近い炎に明かりを割り当てる
    const tg = this.target;
    const near = this.flames.map(f => ({ f, d: (f.x - tg.x) ** 2 + (f.z - tg.z) ** 2 })).sort((a, b) => a.d - b.d);
    this.wallL.forEach((l, i) => {
      const n = near[i]; if (!n) { l.intensity = 0; return; }
      const f = n.f, k = 1 + Math.sin(t * 11 + f.ph) * 0.07 + Math.sin(t * 23 + f.ph * 3) * 0.05;
      l.position.set(f.x + (f.t.nx || 0) * 0.35, f.y + 0.25, f.z + (f.t.nz || 0) * 0.35);
      l.color.copy(this.lightColor); l.intensity = (f.t.kind === 'brazier' ? 7 : 6) * k;
    });
    for (const { f, d } of near) {
      const frame = this.world.flames[Math.floor(t * 10 + f.ph) % 4];
      f.s.material.map = frame; const k = 1 + Math.sin(t * 17 + f.ph) * 0.08; f.halo.material.opacity = 0.17 * k;
      if (d < 130 && Math.random() < 0.09) this.sparks.add(f.x, f.y + 0.1, f.z, (Math.random() - 0.5) * 0.4, 0.5 + Math.random(), (Math.random() - 0.5) * 0.4, 0.8 + Math.random(), EMBER, -0.2);
    }
    const cold = F.cold.map(c => ({ c, d: (c.x - tg.x) ** 2 + (c.z - tg.z) ** 2 })).sort((a, b) => a.d - b.d);
    this.coldL.forEach((l, i) => { const n = cold[i]; if (!n) { l.intensity = 0; return; } l.position.set(n.c.x, n.c.kind === 'moon' ? 2.2 : 0.7, n.c.z); l.color.set(n.c.kind === 'moon' ? 0x8aa8ff : 0x2a90ff); l.intensity = n.c.kind === 'moon' ? 7 : 5 + Math.sin(t * 1.7 + n.c.x) * 1.2; });
    if (boss && boss.awake) { this.coldL[0].position.set(boss.x + 1.6, 4.4, boss.z + 1.6); this.coldL[0].color.set(boss.phase >= 2 ? 0xff5070 : bm?.light ?? 0x60a0ff); this.coldL[0].distance = 9; this.coldL[0].intensity = boss.state === 'intro' ? 2 + Math.min(1, boss.t / 1.5) * 8 : 4.5; } else this.coldL[0].distance = 6.5;
    this.hemiBase ??= 0; if (h.state === 'clear') { this.hemi.intensity = Math.min(2.6, this.hemi.intensity + dt * 0.8); this.hemi.color.lerp(C(0xffd8a0), dt); if (Math.random() < 0.8) this.sparks.add(F.stairs.x + (Math.random() - 0.5) * 6, 0.1, F.stairs.z + (Math.random() - 0.5) * 6, 0, 0.8 + Math.random() * 1.5, 0, 1.6, GOLD, -0.2); }
    this.shadeHero(...this.litHero);
    this.fx.intensity *= Math.pow(0.001, dt);
    if (h.state === 'clear') { this.fx.color.set(0xffa050); this.fx.position.set(F.stairs.x + 0.3, 2.3, F.stairs.z + 0.3); this.fx.distance = 11; this.fx.intensity = Math.max(this.fx.intensity, 16 * fl * (this.world.fire?.k || 0)); } else this.fx.distance = 5;
    // ---- 金貨と薬 ----
    const o = this.dummy ||= new THREE.Object3D();
    const n = Math.min(120, g.coins.length);
    for (let i = 0; i < n; i++) { const c = g.coins[i]; o.position.set(c.x, c.y, c.z); o.rotation.set(c.y > 0.08 ? c.t * 9 : 0, i, c.y > 0.08 ? c.t * 7 : 0); o.updateMatrix(); this.coinMesh.setMatrixAt(i, o.matrix); }
    this.coinMesh.count = n; this.coinMesh.instanceMatrix.needsUpdate = true;
    this.potions.forEach((p, i) => { const d = g.drops[i]; p.visible = !!d; if (d) p.position.set(d.x, 0.28 + Math.sin(t * 3 + i) * 0.05, d.z); });
    this.eatT = Math.max(0, this.eatT - fr); this.eatMesh.visible = this.eatT > 0 && h.state !== 'dead';
    if (this.eatMesh.visible) this.eatMesh.position.set(h.x, 1.85 + (0.9 - this.eatT) * 0.35, h.z);
    // ---- 効果 ----
    for (const d of this.debris) {
      d.t += fr;
      if (d.m.position.y > 0.05 || d.vy > 0.5) { d.vy -= 14 * fr; const nx = d.m.position.x + d.vx * fr, nz = d.m.position.z + d.vz * fr; if (!g.solid(Math.floor(nx), Math.floor(nz))) { d.m.position.x = nx; d.m.position.z = nz; } d.m.position.y += d.vy * fr; d.m.rotation.x += d.sp * fr; d.m.rotation.z += d.sp * 0.6 * fr; if (d.m.position.y <= 0.05) { d.m.position.y = 0.05; d.vy *= -0.3; d.vx *= 0.5; d.vz *= 0.5; d.sp *= 0.3; d.m.rotation.x = 0; d.m.rotation.z = 0; } }
      if (d.t > 22) d.m.position.y -= fr * 0.1;
    }
    this.debris = this.debris.filter(d => { if (d.t > 25) { this.scene.remove(d.m); return false; } return true; });
    for (const s of this.splats) { s.t += fr; if (s.t > 18) s.m.material.opacity = s.op * Math.max(0, 1 - (s.t - 18) / 6); }
    this.splats = this.splats.filter(s => { if (s.t > 24) { this.drop(s.m); return false; } return true; });
    for (const a of this.arcs) { a.t += fr; const k = a.t / a.dur; a.m.rotation.y = -(a.dir - (1 - Math.min(1, k * 2)) * 0.9 * a.flip); a.m.material.opacity = Math.max(0, 1 - k * k); if (a.follow) { a.m.position.x = h.x; a.m.position.z = h.z; } }
    this.arcs = this.arcs.filter(a => { if (a.t > a.dur) { this.scene.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); return false; } return true; });
    for (const r of this.rings) { r.t += dt; const k = r.t / r.dur; r.m.scale.setScalar(r.r * (0.3 + 0.7 * Math.sqrt(Math.min(1, k)))); r.m.material.opacity = 1 - k; }
    this.rings = this.rings.filter(r => { if (r.t > r.dur) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; } return true; });
    this.sparks.step(fr); this.chips.step(fr); this.motes.step(fr);
    // ---- カメラ ----
    const lead = h.moving ? 0.7 : 0;
    const want = new THREE.Vector3(h.x + Math.cos(h.dir) * lead, 0.55, h.z + Math.sin(h.dir) * lead);
    // 最後の主の間では、少し引いて、ふたりが入るようにする
    if (boss && boss.awake) { if (boss.state === 'intro') want.set(boss.x, 1.6, boss.z); else want.lerp(new THREE.Vector3(boss.x, 1, boss.z), 0.45); }
    else if (h.state === 'descend') want.copy(this.target);
    const final = g.F.final, zw = boss && boss.awake ? (boss.state === 'intro' ? (final ? 1.05 : 0.92) : final ? 1.38 : 1.16) : 1; this.zoom += (zw - this.zoom) * Math.min(1, dt * 2.5);
    if (Math.abs(this.cam.zoom - 1 / this.zoom) > 0.001) { this.cam.zoom = 1 / this.zoom; this.cam.updateProjectionMatrix(); }
    this.target.lerp(want, 1 - Math.pow(0.02, dt));
    // 低解像度の 1 画素にそろえて、ちらつきを抑える
    const pxw = this.vh * this.zoom / this.rh;
    const r = this.target.dot(RIGHT), u = this.target.dot(UP), d = this.target.dot(CAM_DIR);
    const at = new THREE.Vector3().addScaledVector(RIGHT, Math.round(r / pxw) * pxw).addScaledVector(UP, Math.round(u / pxw) * pxw).addScaledVector(CAM_DIR, d);
    this.shake *= Math.pow(0.0004, dt);
    if (this.still) this.shake = 0;
    at.addScaledVector(RIGHT, (Math.random() - 0.5) * this.shake).addScaledVector(UP, (Math.random() - 0.5) * this.shake);
    this.cam.position.copy(at).addScaledVector(CAM_DIR, 40); this.cam.quaternion.copy(this.camQ); this.cam.updateMatrixWorld();
    // ---- 後がけ ----
    const hs = this.toScreen(h.x, 0.6, h.z);
    this.U.uHeroY.value = 1 - hs.y;
    this.U.uHeroD.value = new THREE.Vector3(h.x, 0.6, h.z).sub(this.cam.position).dot(CAM_DIR) * -1;
    this.U.uTime.value = t;
    this.hurtT = Math.max(0, (this.hurtT || 0) - dt); this.U.uHurt.value = this.hurtT * 1.3 + (h.hp <= 3 && h.state !== 'dead' ? 0.12 + Math.sin(t * 5) * 0.05 : 0);
    this.U.uDead.value = h.state === 'dead' ? Math.min(1, g.deadT) : 0;
    this.fadeIn = Math.min(1, (this.fadeIn || 0) + dt * 1.6);
    this.U.uFade.value = h.state === 'descend' ? Math.max(0, 1 - Math.max(0, g.stairT - 1.3) * 1.3) : this.fadeIn;
    this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.cam);
    this.renderer.setRenderTarget(null); this.renderer.render(this.post, this.postCam);
  }
  telegraph(e) {
    const show = (e.state === 'windup' && e.type === 'skeleton') || (e.type === 'boss' && e.state === 'tele') || (e.type === 'boss' && e.state === 'leap');
    let o = this.tele.get(e.id);
    if (!show) { if (o) { this.drop(o); this.tele.delete(e.id); } return; }
    const A = e.atk, kind = e.type === 'skeleton' ? 'cone' : A.kind;
    if (!o) {
      o = new THREE.Group();
      const mk = op => new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const pair = geo => { const a = new THREE.Mesh(geo, mk(0.13)), b = new THREE.Mesh(geo.clone(), mk(0.28)); a.rotation.x = b.rotation.x = -Math.PI / 2; const gr = new THREE.Group(); gr.add(a, b); o.add(gr); };
      if (kind === 'rain') for (let i = 0; i < A.spots.length; i++) pair(new THREE.CircleGeometry(A.r, 28));
      else if (kind === 'slam' || kind === 'leap') pair(new THREE.CircleGeometry(A.r, 36));
      else if (kind === 'charge' || kind === 'line') { const g1 = new THREE.PlaneGeometry(A.len, kind === 'line' ? A.w : 1.6); g1.translate(A.len / 2, 0, 0); pair(g1); }
      else if (kind === 'volley' || kind === 'ring') pair(new THREE.CircleGeometry(e.r + 0.7, 32));
      else { const arc = kind === 'sweep' ? Math.min(6.28, A.arc) : 1.9, r = kind === 'sweep' ? A.r : 1.6; pair(new THREE.CircleGeometry(r, 36, -arc / 2, arc)); }
      this.tele.set(e.id, o); this.scene.add(o);
    }
    const dur = e.type === 'skeleton' ? 0.66 : A.dur, k = e.state === 'leap' ? 1 : Math.min(1, e.t / dur);
    o.children.forEach((gr, i) => {
      const fill = gr.children[1];
      if (kind === 'rain') gr.position.set(A.spots[i].x, 0.05, A.spots[i].z);
      else if (kind === 'slam' || kind === 'leap') gr.position.set(A.x, 0.05, A.z);
      else { gr.position.set(e.x, 0.05, e.z); gr.rotation.y = -(e.type === 'boss' ? A.dir : e.dir); }
      if (kind === 'charge' || kind === 'line') fill.scale.set(k, 1, 1); else fill.scale.set(k, k, 1);
    });
  }
}
