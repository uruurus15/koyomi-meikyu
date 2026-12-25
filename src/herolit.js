// herolit.js — こよみの一枚絵に、その場の明かりを当てる。絵そのもの(顔・衣・色分け)は変えない
// 絵の輪郭から丸みを推しはかり、近い炎の向きに明るみ、反対がわに陰、ふちに照り返しをつける
import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `
varying vec2 vUv;
uniform sampler2D map; uniform vec2 uPx; uniform vec3 uAmb; uniform vec3 uDir[3]; uniform vec3 uCol[3]; uniform vec3 uTip; uniform vec3 uTipCol; uniform float uRot, uHit, uFoot;
float A(vec2 o){ return texture2D(map, vUv + o * uPx).a; }
void main(){
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.35) discard;
  if (uHit > 0.5) { gl_FragColor = vec4(vec3(5.5), 1.0); return; }
  // 広い輪と狭い輪の抜けぐあいから、丸みの向きを出す
  vec2 n = vec2(0.0);
  for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; vec2 d = vec2(cos(a), sin(a)); n += d * ((1.0 - A(d * 9.0)) * 0.6 + (1.0 - A(d * 22.0)) * 0.5); }
  n /= 5.0; float len = length(n); if (len > 0.92) n *= 0.92 / len;
  vec3 N = normalize(vec3(n, sqrt(max(0.05, 1.0 - dot(n, n)))));
  float s = sin(uRot), c = cos(uRot); N.xy = mat2(c, s, -s, c) * N.xy;
  vec3 light = uAmb * (0.8 + 0.2 * N.y);
  float edge = clamp(1.0 - min(min(A(vec2(3.0, 0.0)), A(vec2(-3.0, 0.0))), min(A(vec2(0.0, 3.0)), A(vec2(0.0, -3.0)))), 0.0, 1.0);
  vec3 rim = vec3(0.0);
  for (int i = 0; i < 3; i++) { float k = dot(N, uDir[i]); light += uCol[i] * smoothstep(-0.35, 0.95, k); rim += uCol[i] * edge * smoothstep(0.15, 0.8, dot(N.xy, uDir[i].xy)); }
  // 御幣の先の狐火は、近い所だけを青く照らす。火そのものは光ったまま
  vec2 q = (vUv - uTip.xy) * vec2(1.07, 1.0); float d = length(q);
  light += uTipCol * exp(-d * d * 48.0);
  float self = smoothstep(0.11, 0.02, d) * smoothstep(0.0, 0.25, t.b - t.r);
  // 足もとほど暗く。明るい白と橙は、地下の色に少し寄せる
  float foot = mix(1.0, 0.66 + 0.34 * smoothstep(0.2, 0.52, vUv.y), uFoot);
  vec3 base = t.rgb; float l = dot(base, vec3(0.299, 0.587, 0.114));
  base = mix(vec3(l), base, 0.93); base = base * (1.0 - 0.1 * l);
  vec3 col = base * light * foot + rim * (0.25 + base) * 0.55;
  gl_FragColor = vec4(mix(col, t.rgb * 1.5, self), 1.0);
}`;

export function heroMaterial(map, w, h) {
  const v3 = () => new THREE.Vector3();
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uAmb: { value: new THREE.Color(0.4, 0.4, 0.45) }, uDir: { value: [v3(), v3(), v3()] }, uCol: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }, uTip: { value: v3() }, uTipCol: { value: new THREE.Color() }, uRot: { value: 0 }, uHit: { value: 0 }, uFoot: { value: 1 } },
    vertexShader: VS, fragmentShader: FS, transparent: true,
  });
}

// 近い明かり 3 つを選び、看板の向き(右・上・手前)に直して渡す。返すのは、いちばん強い明かりの床の上の向き
const D = new THREE.Vector3(), list = [];
export function lightHero(U, pos, lamps, right, front, hemi) {
  list.length = 0;
  for (const L of lamps) {
    if (L.intensity <= 0.01) continue;
    D.copy(L.position).sub(pos); D.y -= 0.8; const d = D.length(); if (d > L.distance) continue;
    list.push({ L, d, k: L.intensity * Math.min(0.4, 1 / Math.pow(Math.max(1, d), 1.3)) * (1 - d / L.distance), x: D.dot(right) / d, y: D.y / d, z: D.dot(front) / d });
  }
  list.sort((a, b) => b.k - a.k);
  for (let i = 0; i < 3; i++) {
    const q = list[i], C = U.uCol.value[i], V = U.uDir.value[i];
    if (!q) { C.lerp(BLACK, 0.12); continue; }
    V.lerp(D.set(q.x, q.y + 0.25, q.z + 0.35).normalize(), 0.2).normalize(); C.lerp(TMP.copy(q.L.color).multiplyScalar(Math.min(0.72, q.k * 0.48)), 0.2);
  }
  const m = 0.36 + hemi.intensity * 0.22; U.uAmb.value.copy(hemi.color).lerp(WARM, 0.62).multiplyScalar(m);
  const b = list[0]; return b ? { x: b.L.position.x - pos.x, z: b.L.position.z - pos.z, k: Math.min(1, b.k * 0.6) } : null;
}
const BLACK = new THREE.Color(0, 0, 0), WARM = new THREE.Color(1, 0.9, 0.78), TMP = new THREE.Color();
