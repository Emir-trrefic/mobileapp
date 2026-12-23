import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

// Parçalar tek tek çizilmez: aynı malzemeli her şey tek örgüde birleştirilir (telefonda akıcı kalması için).
// Renkler köşelere (vertex color) yazılır; böylece yüzlerce renk tek malzemeyle çizilir.

const V = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const MAT = {
  matte: V({ roughness: 0.92 }),
  fabric: V({ roughness: 1 }),
  satin: V({ roughness: 0.55 }),
  gloss: V({ roughness: 0.18, envMapIntensity: 1.3 }),
  metal: V({ roughness: 0.28, metalness: 1, envMapIntensity: 1.5 }),
  leaf: V({ roughness: 0.6, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ color: '#DDEBFF', transparent: true, opacity: 0.2, roughness: 0.04, envMapIntensity: 2.2, depthWrite: false }),
};
MAT.glass.userData.noShadow = true;

const texMats = new Map();
// Dokulu malzeme (renk dokudan gelir).
export function tex(map, o = {}) {
  const key = map.uuid + JSON.stringify({ r: o.roughness, m: o.metalness, e: o.emissive, b: o.bumpScale });
  if (!texMats.has(key)) texMats.set(key, new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...o }));
  return texMats.get(key);
}
export function clearMaterials() {
  for (const m of texMats.values()) m.dispose();
  texMats.clear();
}

const _c = new THREE.Color();
const _o = new THREE.Object3D();

export class Kit {
  constructor() {
    this.parts = new Map();
    this.stack = [new THREE.Matrix4()];
  }
  get top() {
    return this.stack[this.stack.length - 1];
  }
  // Yerel eksen takımı: fn içindeki her şey (x,y,z) noktasına ve ry açısına göre konur.
  at(x, y, z, ry, fn, sc = 1) {
    _o.position.set(x, y, z);
    _o.rotation.set(0, ry || 0, 0);
    _o.scale.setScalar(sc);
    _o.updateMatrix();
    this.stack.push(this.top.clone().multiply(_o.matrix));
    fn(this);
    this.stack.pop();
    return this;
  }
  add(geo, mat, color, x = 0, y = 0, z = 0, r = {}) {
    let g = geo;
    if (!g.index) {
      const n = g.attributes.position.count;
      const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.groups = [];
    if (mat.vertexColors) {
      if (!g.attributes.color) {
        _c.set(color || '#ffffff');
        const n = g.attributes.position.count;
        const a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          a[i * 3] = _c.r;
          a[i * 3 + 1] = _c.g;
          a[i * 3 + 2] = _c.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
    } else if (g.attributes.color) g.deleteAttribute('color');
    _o.position.set(x, y, z);
    _o.rotation.set(r.rx || 0, r.ry || 0, r.rz || 0, r.order || 'XYZ');
    _o.scale.set(r.sx || r.s || 1, r.sy || r.s || 1, r.sz || r.s || 1);
    _o.updateMatrix();
    g.applyMatrix4(this.top.clone().multiply(_o.matrix));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, o = {}) {
    const m = o.mat || MAT.matte;
    const r = Math.min(o.r ?? 0.012, w / 2.01, h / 2.01, d / 2.01);
    const g = r > 0.003 ? new RoundedBoxGeometry(w, h, d, o.seg || (r > 0.04 ? 3 : 1), r) : new THREE.BoxGeometry(w, h, d);
    if (o.uv) worldUv(g, o.uv);
    return this.add(g, m, color, x, y, z, o);
  }
  cyl(rt, rb, h, color, x, y, z, o = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 24, 1, !!o.open), o.mat || MAT.matte, color, x, y, z, o);
  }
  ball(r, color, x, y, z, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.seg || 18, o.segH || 12, o.ps || 0, o.pl || Math.PI * 2, o.ts || 0, o.tl || Math.PI), o.mat || MAT.matte, color, x, y, z, o);
  }
  capsule(r, len, color, x, y, z, o = {}) {
    return this.add(new THREE.CapsuleGeometry(r, len, 4, o.seg || 12), o.mat || MAT.matte, color, x, y, z, o);
  }
  // pts: [[yarıçap, yükseklik], ...] → döndürülmüş gövde (fincan, saksı, lamba...)
  lathe(pts, color, x, y, z, o = {}) {
    return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 28), o.mat || MAT.satin, color, x, y, z, o);
  }
  tube(pts, r, color, x = 0, y = 0, z = 0, o = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed);
    return this.add(new THREE.TubeGeometry(curve, o.n || Math.max(6, pts.length * 5), r, o.seg || 8, !!o.closed), o.mat || MAT.satin, color, x, y, z, o);
  }
  // iki nokta arasında çubuk
  rod(a, b, r, color, o = {}) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, d.length(), o.seg || 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const m = va.add(vb).multiplyScalar(0.5);
    return this.add(g, o.mat || MAT.satin, color, m.x, m.y, m.z);
  }
  plane(w, h, mat, color, x, y, z, o = {}) {
    return this.add(new THREE.PlaneGeometry(w, h), mat, color, x, y, z, o);
  }
  build(shadow = true) {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat);
      const cast = shadow && !mat.userData.noShadow;
      m.castShadow = cast;
      m.receiveShadow = !mat.userData.noShadow;
      if (mat.userData.order) m.renderOrder = mat.userData.order;
      g.add(m);
      if (list.length > 1) list.forEach((x) => x.dispose());
    }
    this.parts.clear();
    return g;
  }
}

// Kutu yüzlerine metre cinsinden doku koordinatı (doku her parçada aynı ölçekte dursun).
function worldUv(g, k) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u;
    let v;
    if (ay > ax && ay > az) (u = p.getX(i)), (v = p.getZ(i));
    else if (ax > az) (u = p.getZ(i)), (v = p.getY(i));
    else (u = p.getX(i)), (v = p.getY(i));
    uv[i * 2] = u * k;
    uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Kıvrımlı yaprak: ortasından katlı, ucu aşağı sarkan.
export function leafGeo(len, wid, bend, pointy = 1) {
  const S = 7;
  const pos = [];
  const uv = [];
  const idx = [];
  let y = 0;
  let z = 0;
  for (let i = 0; i <= S; i++) {
    const t = i / S;
    const a = 0.25 + t * bend;
    if (i) {
      z += (Math.cos(a) * len) / S;
      y -= (Math.sin(a - 0.75) * len) / S;
    }
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.06 + t * 0.94)), 0.75) * (1 - t * 0.25 * pointy);
    const fold = w * 0.28;
    pos.push(-w, y + fold, z, 0, y, z, w, y + fold, z);
    uv.push(0, t, 0.5, t, 1, t);
    if (i < S) {
      const k = i * 3;
      idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Zemine / duvara yapışık yumuşak gölge ve ışık lekeleri.
export const AO = new THREE.MeshBasicMaterial({ color: '#1A0F08', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const AOSTRIP = new THREE.MeshBasicMaterial({ color: '#1A0F08', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const GLOW = new THREE.MeshBasicMaterial({ color: '#FFC983', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false });
for (const m of [AO, AOSTRIP, GLOW]) m.userData.noShadow = true;
AO.userData.order = 1;
AOSTRIP.userData.order = 1;
GLOW.userData.order = 2;
export function initDecals() {
  AO.map = TX.radial();
  AOSTRIP.map = TX.strip();
  GLOW.map = TX.radial();
}
export function contact(k, x, z, w, d, y = 0.006) {
  k.plane(w, d, AO, null, x, y, z, { rx: -Math.PI / 2 });
}
