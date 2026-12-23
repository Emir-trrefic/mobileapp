import * as THREE from 'three';
import { AOSTRIP, GLOW, Kit, MAT, contact, tex } from './kit.js';
import * as F from './furniture.js';
import * as TX from './textures.js';
import { buildCat, buildPerson } from './people.js';

const { matte, satin, gloss, metal, fabric, glass } = MAT;
const { mix, shade, rng } = TX;

export const WALL_H = 3.2;
const T = 0.18; // duvar kalınlığı
const SIZES = { s: [6.7, 6.3], m: [8.3, 7.7], l: [10, 9.1] };
const MAX_TABLES = { s: 4, m: 6, l: 8 };

export function resolve(l, PAL) {
  const size = SIZES[l.size] ? l.size : 'm';
  const [W, D] = SIZES[size];
  const style = ['klasik', 'modern', 'bohem', 'endustriyel'].includes(l.style) ? l.style : 'klasik';
  const wall = PAL.walls[l.wall] || PAL.walls[0];
  const accent = PAL.accents[l.accent] || PAL.accents[0];
  return {
    size, W, D, style, wall, accent,
    floor: PAL.floors[l.floor] || PAL.floors[0],
    tiled: l.floor === 3 || l.floor === 4,
    counter: l.counter === 'left' ? 'left' : 'back',
    tables: Math.max(1, Math.min(MAX_TABLES[size], l.tables || 3)),
    plants: Math.max(0, Math.min(5, l.plants || 0)),
    windows: Math.max(0, Math.min(3, l.windows || 0)),
  };
}

// Stile göre renk ve parça takımı.
function kitFor(L) {
  const a = L.accent;
  const dark = TX.luminance(a) < 0.2;
  const base = {
    klasik: { chair: '#7A4A2C', cane: '#D9B98A', top: '#B98A5C', iron: '#26262B', leg: '#6B432A', sofa: a, pillow: '#E0B04A', lamp: 'dome' },
    modern: { chair: '#F2F0EB', cane: '#F2F0EB', top: '#D8B48A', iron: '#ECEAE5', leg: '#C99D6E', sofa: '#C9C3B8', pillow: a, lamp: 'globe' },
    bohem: { chair: '#B98352', cane: '#D9B98A', top: '#A9754A', iron: '#8A5A35', leg: '#8A5A35', sofa: '#C2714F', pillow: '#EFE3CC', lamp: 'rattan' },
    endustriyel: { chair: dark ? '#3A4152' : a, cane: '#8A5A35', top: '#8A5B3A', iron: '#1C1B1E', leg: '#1C1B1E', sofa: '#8A5236', pillow: '#D8CDBB', lamp: 'factory' },
  }[L.style];
  return { style: L.style, cushion: a, ...base };
}

// ------------------------------------------------------------ duvar (delikli)

function wallPanel(k, len, holes, mat, along) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(len / 2, WALL_H);
  s.lineTo(-len / 2, WALL_H);
  for (const h of holes) {
    const p = new THREE.Path();
    const x0 = h.c - h.w / 2;
    const x1 = h.c + h.w / 2;
    const y0 = Math.max(0.001, h.y);
    const y1 = h.y + h.h;
    p.moveTo(x0, y0);
    if (h.arch) {
      p.lineTo(x0, y1 - h.w / 2);
      p.absarc(h.c, y1 - h.w / 2, h.w / 2, Math.PI, 0, true);
    } else {
      p.lineTo(x0, y1);
      p.lineTo(x1, y1);
    }
    p.lineTo(x1, y0);
    s.holes.push(p);
  }
  k.add(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 20 }), mat, null, 0, 0, -T);
  void along;
}

// Pencere / kapı doğraması. Yerel: x duvar boyunca, +z odaya doğru, z=0 iç yüz.
function windowFrame(k, h, L, C, outMat, r) {
  const col = L.style === 'endustriyel' ? '#23262D' : L.style === 'modern' ? '#F4F2EE' : L.style === 'bohem' ? '#9A6A42' : L.accent;
  const f = 0.055;
  const { c, w, y } = h;
  const H = h.h;
  const cy = y + H / 2;
  k.plane(w + 0.5, H + 0.5, outMat, null, c, cy, -T - 0.14);
  if (h.arch) {
    const pts = [];
    pts.push([c - w / 2 + f / 2, y, -T / 2]);
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      pts.push([c + Math.cos(a) * (w / 2 - f / 2), y + H - w / 2 + Math.sin(a) * (w / 2 - f / 2), -T / 2]);
    }
    pts.push([c + w / 2 - f / 2, y, -T / 2]);
    k.tube(pts, f / 1.7, col, 0, 0, 0, { n: 60, mat: satin });
    k.box(w, f, 0.09, col, c, y + f / 2, -T / 2, { mat: satin });
  } else {
    for (const s of [-1, 1]) k.box(f, H, 0.1, col, c + s * (w / 2 - f / 2), cy, -T / 2, { mat: satin });
    k.box(w, f, 0.1, col, c, y + f / 2, -T / 2, { mat: satin });
    k.box(w, f, 0.1, col, c, y + H - f / 2, -T / 2, { mat: satin });
  }
  const bars = L.style === 'endustriyel' ? 3 : 1;
  for (let i = 1; i <= bars; i++) k.box(0.028, H - 0.04, 0.05, col, c - w / 2 + (w * i) / (bars + 1), cy, -T / 2, { mat: satin, r: 0.005 });
  const rows = L.style === 'endustriyel' ? 2 : 1;
  for (let i = 1; i <= rows; i++) k.box(w - 0.04, 0.028, 0.05, col, c, y + (L.style === 'endustriyel' ? (H * i) / 3 : H * 0.66), -T / 2, { mat: satin, r: 0.005 });
  k.plane(w - 0.06, H - 0.06, glass, '#fff', c, cy, -T / 2 - 0.02);
  // denizlik ve üstündekiler
  k.box(w + 0.16, 0.045, 0.26, L.style === 'endustriyel' ? '#3A3F4B' : '#F1EDE4', c, y - 0.01, 0.05, { r: 0.012, mat: satin });
  const x = c - w / 2 + 0.25;
  if (r() < 0.6) k.at(x, y + 0.012, 0.07, r() * 6, () => F.PLANTS.snake(k, { ...C, basket: false }, r, 0.42));
  if (r() < 0.6) for (let i = 0; i < 3; i++) k.box(0.13, 0.028, 0.18, ['#A4473A', '#E0B04A', L.accent][i], c + w / 2 - 0.3, y + 0.028 + i * 0.029, 0.07, { r: 0.004, ry: (r() - 0.5) * 0.5 });
  if (L.style !== 'endustriyel' && !h.arch) k.box(w + 0.14, 0.08, 0.05, col, c, y + H + 0.04, 0.02, { mat: satin });
}

function doorFrame(k, h, L, outMat) {
  const col = L.style === 'endustriyel' ? '#23262D' : L.style === 'modern' ? '#C99D6E' : L.accent;
  const { c, w } = h;
  const H = h.h;
  k.plane(w + 0.4, H + 0.3, outMat, null, c, H / 2, -T - 0.14);
  for (const s of [-1, 1]) k.box(0.09, H + 0.04, 0.26, col, c + s * (w / 2 + 0.01), H / 2, -T / 2 + 0.02, { mat: satin });
  k.box(w + 0.11, 0.1, 0.26, col, c, H + 0.02, -T / 2 + 0.02, { mat: satin });
  for (const s of [-1, 1]) k.box(0.11, H - 0.06, 0.05, col, c + s * (w / 2 - 0.09), H / 2, -T / 2, { mat: satin });
  k.box(w - 0.1, 0.5, 0.05, col, c, 0.27, -T / 2, { mat: satin });
  k.box(w - 0.1, 0.12, 0.05, col, c, H - 0.09, -T / 2, { mat: satin });
  k.plane(w - 0.26, H - 0.6, glass, '#fff', c, H / 2 + 0.18, -T / 2);
  k.rod([c + w / 2 - 0.16, 0.92, 0.01], [c + w / 2 - 0.16, 1.24, 0.01], 0.015, '#D9A650', { mat: metal });
  for (const yy of [0.94, 1.22]) k.rod([c + w / 2 - 0.16, yy, -0.07], [c + w / 2 - 0.16, yy, 0.01], 0.01, '#D9A650', { mat: metal });
  k.box(0.3, 0.16, 0.012, '#F7F1E4', c, 1.55, -0.05, { r: 0.004 });
  k.box(0.2, 0.025, 0.004, '#2F8577', c, 1.55, -0.042, { r: 0 });
  k.box(w * 0.95, 0.018, 0.55, '#6A5A48', c, 0.012, 0.42, { r: 0.006, mat: fabric });
}

function lampKit(k, C, L) {
  const cord = '#1C1B1E';
  k.rod([0, 0.24, 0], [0, 1.5, 0], 0.0045, cord, { seg: 6 });
  if (C.lamp === 'globe') {
    k.cyl(0.034, 0.034, 0.05, '#D9A650', 0, 0.25, 0, { mat: metal });
    k.ball(0.15, '#FFF4DC', 0, 0.09, 0, { mat: F.BULB, seg: 24, segH: 18 });
  } else if (C.lamp === 'rattan') {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      k.add(new THREE.TorusGeometry(0.075 + Math.sin(t * 2.5 + 0.3) * 0.2, 0.0095, 6, 34), matte, i % 2 ? '#C99B62' : '#DDB680', 0, 0.24 - t * 0.27, 0, { rx: Math.PI / 2 });
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283;
      const p = [0, 0.33, 0.66, 1].map((t) => [Math.sin(a) * (0.075 + Math.sin(t * 2.5 + 0.3) * 0.2), 0.24 - t * 0.27, Math.cos(a) * (0.075 + Math.sin(t * 2.5 + 0.3) * 0.2)]);
      k.tube(p, 0.005, '#C99B62', 0, 0, 0, { mat: matte, n: 8, seg: 5 });
    }
    k.ball(0.055, '#FFE3B0', 0, 0.09, 0, { mat: F.BULB });
  } else {
    const col = C.lamp === 'factory' ? '#23262D' : L.accent;
    const wide = C.lamp === 'factory' ? 0.27 : 0.21;
    k.lathe([[0.03, 0.26], [0.05, 0.25], [0.075, 0.2], [wide * 0.72, 0.13], [wide, 0], [wide - 0.008, 0], [wide * 0.7, 0.115], [0.06, 0.185]], col, 0, 0, 0, { mat: SHADE2 });
    if (C.lamp === 'dome') k.add(new THREE.TorusGeometry(wide, 0.008, 6, 36), metal, '#D9A650', 0, 0, 0, { rx: Math.PI / 2 });
    k.ball(0.06, '#FFE3B0', 0, 0.05, 0, { mat: F.BULB });
  }
}
const SHADE2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });

const HALO = new THREE.SpriteMaterial({ color: '#FFC27A', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
export const SIGN = new THREE.MeshBasicMaterial({ color: '#FFE2B0', transparent: true, depthWrite: false, toneMapped: false });
const SIGNGLOW = new THREE.MeshBasicMaterial({ color: '#FFB866', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
const SUNPATCH = new THREE.MeshBasicMaterial({ color: '#FFE0A8', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false });
for (const m of [SIGN, SIGNGLOW, SUNPATCH]) m.userData.noShadow = true;
SUNPATCH.userData.order = 2;
SIGN.userData.order = 3;
SIGNGLOW.userData.order = 2;
export const moodMats = { HALO, SIGNGLOW, SUNPATCH };

// ------------------------------------------------------------ kafe

export function buildCafe(layout, name, seed, PAL) {
  const L = resolve(layout, PAL);
  const C = kitFor(L);
  const r = rng(seed + ':' + JSON.stringify(layout));
  const { W, D } = L;
  const hw = W / 2;
  const hd = D / 2;
  const root = new THREE.Group();
  const res = { root, L, C, W, D, chunks: [], seats: [], stand: [], tables: [], lamps: [], sways: [], cats: [], outMats: [], barista: null };
  const chunk = (g, kind, delay) => {
    g.userData.kind = kind;
    g.userData.delay = delay;
    root.add(g);
    res.chunks.push(g);
    return g;
  };

  // ---- taban, kaldırım, zemin
  const k = new Kit();
  const bx = 0.32;
  const front = 1.25;
  const base = new THREE.Shape();
  const x0b = -hw - T - bx;
  const x1b = hw + bx;
  const z0b = -hd - T - bx;
  const z1b = hd + front;
  const rr = 0.45;
  base.moveTo(x0b + rr, -z1b);
  base.lineTo(x1b - rr, -z1b);
  base.quadraticCurveTo(x1b, -z1b, x1b, -z1b + rr);
  base.lineTo(x1b, -z0b - rr);
  base.quadraticCurveTo(x1b, -z0b, x1b - rr, -z0b);
  base.lineTo(x0b + rr, -z0b);
  base.quadraticCurveTo(x0b, -z0b, x0b, -z0b - rr);
  base.lineTo(x0b, -z1b + rr);
  base.quadraticCurveTo(x0b, -z1b, x0b + rr, -z1b);
  const slab = new THREE.ExtrudeGeometry(base, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 8 });
  k.add(slab, satin, '#1E2B56', 0, -0.52, 0, { rx: -Math.PI / 2 });
  const top = new THREE.ShapeGeometry(base, 8);
  k.add(top, tex(TX.paving(), { roughness: 0.95 }), null, 0, -0.166, 0, { rx: -Math.PI / 2 });
  // iç zemin
  k.box(W + 0.02, 0.17, D + 0.04, mix(L.floor, '#2B2320', 0.45), 0, -0.09, 0.02, { r: 0.02 });
  const fl = new THREE.PlaneGeometry(W, D);
  const uv = fl.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W, uv.getY(i) * D);
  const floorMap = L.tiled ? TX.tiles(L.floor) : L.style === 'klasik' || L.style === 'modern' ? TX.herringbone(L.floor) : TX.planks(L.floor);
  k.add(fl, tex(floorMap, { roughness: L.tiled ? 0.32 : 0.5, envMapIntensity: 0.7 }), null, 0, 0.001, 0, { rx: -Math.PI / 2 });
  // eşik ve kenar pervazı
  k.box(W, 0.02, 0.05, '#C8A05A', 0, 0.002, hd + 0.015, { r: 0.005, mat: metal });
  k.box(0.05, 0.02, D, '#C8A05A', hw + 0.0, 0.002, 0, { r: 0.005, mat: metal });

  // kaldırım: saksılar, karatahta
  const planter = (x, w) => {
    k.box(w, 0.36, 0.34, L.style === 'endustriyel' ? '#3A4152' : mix(L.accent, '#26345F', 0.25), x, 0.02, hd + 0.86, { r: 0.03, mat: satin });
    k.box(w - 0.07, 0.03, 0.27, '#4A3427', x, 0.19, hd + 0.86);
    const n = Math.round(w / 0.085);
    for (let i = 0; i < n; i++) {
      const px = x - w / 2 + 0.09 + (i / Math.max(1, n - 1)) * (w - 0.18);
      for (let j = 0; j < 5; j++) k.add(leafGeoS(0.17 + r() * 0.12), MAT.leaf, ['#4F8A5B', '#6BA26A', '#3F7550'][Math.floor(r() * 3)], px, 0.2, hd + 0.86 + (r() - 0.5) * 0.18, { ry: r() * 6.283, rx: -0.75 - r() * 0.5, order: 'YXZ' });
      if (r() < 0.42) k.ball(0.03, ['#F2B8A0', '#F7F1E4', '#E0B04A'][Math.floor(r() * 3)], px, 0.34 + r() * 0.1, hd + 0.86 + (r() - 0.5) * 0.16, { seg: 8, segH: 6, sy: 0.75 });
    }
    contact(k, x, hd + 0.86, w + 0.4, 0.8, -0.158);
  };
  planter(hw - 1.05, 1.6);
  planter(-hw * 0.2, 1.4);
  k.at(-hw + 0.75, -0.16, hd + 0.72, 0.42, () => {
    contact(k, 0, 0, 0.9, 0.8, 0.004);
    const bm = tex(TX.sandwichBoard(name), { roughness: 0.9 });
    for (const s of [1, -1]) {
      k.box(0.5, 0.78, 0.022, '#8A5A35', 0, 0.39, s * 0.13, { r: 0.006, rx: -s * 0.3 });
      if (s > 0) k.plane(0.43, 0.67, bm, null, 0, 0.4, 0.143, { rx: -0.3 });
    }
  });
  chunk(k.build(), 'floor', 0);

  // ---- duvarlar
  const cLen = Math.min(4.4, (L.counter === 'back' ? W : D) * 0.5);
  const zone = L.counter === 'back' ? { x: -hw + 0.85 + cLen / 2, z: -hd, ry: 0 } : { x: -hw, z: -hd + 0.85 + cLen / 2, ry: Math.PI / 2 };
  const DOOR = { w: 1.05, y: 0, h: 2.2 };
  // yerel duvar koordinatı: arka duvar u=x ; sol duvar u=-z
  const back = [];
  const left = [];
  const arch = L.style === 'bohem';
  const win = (c) => ({ c, w: 1.5, y: 0.98, h: arch ? 1.7 : 1.55, arch, win: true });
  const free = []; // boş duvar parçaları (tablo, raf için)
  if (L.counter === 'back') {
    left.push({ ...DOOR, c: -(hd - 1.25), door: true });
    for (let x = zone.x + cLen / 2 + 1.35; x <= hw - 0.95; x += 2.0) free.push(['back', x]);
    for (let z = -hd + 1.6; z <= hd - 2.9; z += 2.0) free.push(['left', -z]);
  } else {
    back.push({ ...DOOR, c: hw - 1.25, door: true });
    for (let x = -hw + 2.6; x <= hw - 2.9; x += 2.0) free.push(['back', x]);
    for (let z = zone.z + cLen / 2 + 1.35; z <= hd - 0.95; z += 2.0) free.push(['left', -z]);
  }
  const deco = [];
  free.forEach(([w, c], i) => {
    if (i < L.windows) (w === 'back' ? back : left).push(win(c));
    else deco.push([w, c]);
  });

  const wk = new Kit();
  const brickBase = TX.luminance(L.wall) > 0.8 ? mix('#A65F46', L.wall, 0.12) : '#9C5A44';
  const plain = tex(TX.plaster(L.wall), { roughness: 0.95 });
  const plain2 = tex(TX.plaster(shade(L.wall, -0.025)), { roughness: 0.95 });
  const brickM = tex(TX.brick(brickBase), { roughness: 0.92, bumpMap: TX.brickBump(), bumpScale: 2.2 });
  const outMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  outMat.userData.noShadow = true;
  res.outMats.push(outMat);

  const side = (which, len, holes) => {
    const W0 = which === 'back';
    const place = (fn) => wk.at(W0 ? 0 : -hw, 0, W0 ? -hd : 0, W0 ? 0 : Math.PI / 2, fn);
    place(() => {
      const isBrick = L.style === 'endustriyel' && (which === 'back') === (L.counter === 'back');
      // köşe birleşimi: arka duvar sola T kadar uzar
      wk.at(W0 ? -T / 2 : 0, 0, 0, 0, () => wallPanel(wk, len + (W0 ? T : 0), holes.map((h) => ({ ...h, c: h.c + (W0 ? T / 2 : 0) })), isBrick ? brickM : W0 ? plain : plain2));
      // tepe başlığı
      wk.box(len + (W0 ? T : 0) + 0.05, 0.07, T + 0.06, L.style === 'bohem' ? '#7E5533' : '#1B2750', W0 ? -T / 2 : 0, WALL_H + 0.03, -T / 2, { r: 0.018, mat: satin });
      // süpürgelik ve lambri (kapı boşlukları hariç)
      const doors = holes.filter((h) => h.door).sort((a, b) => a.c - b.c);
      let u = -len / 2;
      const segs = [];
      for (const d of doors) {
        segs.push([u, d.c - d.w / 2 - 0.05]);
        u = d.c + d.w / 2 + 0.05;
      }
      segs.push([u, len / 2]);
      for (const [a, b] of segs) {
        const w = b - a;
        if (w < 0.05) continue;
        const m = (a + b) / 2;
        if (L.style === 'klasik') {
          wk.box(w, 0.92, 0.035, L.accent, m, 0.46, 0.017, { r: 0.004, mat: satin });
          wk.box(w, 0.05, 0.07, shade(L.accent, 0.03), m, 0.94, 0.03, { r: 0.012, mat: satin });
          wk.box(w, 0.14, 0.055, shade(L.accent, -0.02), m, 0.07, 0.03, { r: 0.01, mat: satin });
          const n = Math.max(1, Math.round(w / 0.72));
          for (let i = 0; i < n; i++) {
            const pw = w / n - 0.16;
            const cx = a + (i + 0.5) * (w / n);
            for (const s of [-1, 1]) wk.box(0.022, 0.6, 0.02, shade(L.accent, 0.05), cx + (s * pw) / 2, 0.53, 0.04, { r: 0.006, mat: satin });
            for (const yy of [0.23, 0.83]) wk.box(pw, 0.022, 0.02, shade(L.accent, 0.05), cx, yy, 0.04, { r: 0.006, mat: satin });
          }
        } else if (L.style === 'bohem') {
          wk.box(w, 1.0, 0.012, mix(L.accent, L.wall, 0.45), m, 0.5, 0.006, { r: 0, mat: matte });
          wk.box(w, 0.09, 0.04, '#9A6A42', m, 0.045, 0.02, { r: 0.01 });
        } else {
          wk.box(w, 0.09, 0.035, L.style === 'modern' ? '#F4F2EE' : '#23262D', m, 0.045, 0.017, { r: 0.008, mat: satin });
        }
      }
      for (const h of holes) (h.door ? doorFrame : windowFrame)(wk, h, L, h.door ? outMat : C, h.door ? undefined : outMat, r);
      // köşe gölgeleri
      wk.plane(len, 0.6, AOSTRIP, null, 0, 0.005, 0.3, { rx: -Math.PI / 2, rz: Math.PI });
      wk.plane(len, 0.5, AOSTRIP, null, 0, 0.25, L.style === 'klasik' ? 0.05 : 0.02);
    });
  };
  side('back', W, back);
  side('left', D, left);
  // duvarların birleştiği köşe
  wk.plane(WALL_H, 0.5, AOSTRIP, null, -hw + 0.25, WALL_H / 2, -hd + 0.007, { rz: -Math.PI / 2 });
  wk.at(-hw, 0, -hd, Math.PI / 2, () => wk.plane(WALL_H, 0.5, AOSTRIP, null, -0.25, WALL_H / 2, 0.007, { rz: Math.PI / 2 }));
  if (L.style === 'endustriyel') {
    // havalandırma borusu
    wk.rod([-hw + 0.02, 2.92, -hd + 0.3], [hw - 0.02, 2.92, -hd + 0.3], 0.13, '#AEB6C4', { mat: metal, seg: 22 });
    for (let x = -hw + 0.7; x < hw; x += 1.25) wk.add(new THREE.TorusGeometry(0.133, 0.012, 6, 24), metal, '#C9CED8', x, 2.92, -hd + 0.3, { ry: Math.PI / 2 });
    wk.rod([-hw + 0.1, 0.1, hd - 0.2], [-hw + 0.1, WALL_H - 0.05, hd - 0.2], 0.03, '#8A5A35', { mat: metal });
  }

  // boş duvarlara tablo / kitap rafı / asma bitki
  deco.forEach(([w, u], i) => {
    wk.at(w === 'back' ? u : -hw, 0, w === 'back' ? -hd : -u, w === 'back' ? 0 : Math.PI / 2, () => {
      if (i % 3 === 1) {
        for (const y of [1.45, 1.95]) {
          wk.box(1.3, 0.04, 0.24, '#A9754A', 0, y, 0.13, { r: 0.008 });
          let x = -0.58;
          while (x < 0.3) {
            const bw = 0.03 + r() * 0.03;
            const bh = 0.17 + r() * 0.1;
            wk.box(bw, bh, 0.16, ['#A4473A', '#E0B04A', '#2F6F68', '#EFE3CC', L.accent, '#7B628F'][Math.floor(r() * 6)], x, y + 0.02 + bh / 2, 0.13, { r: 0.004 });
            x += bw + 0.004;
          }
          if (y > 1.5) wk.at(0.45, y + 0.02, 0.13, 0, () => F.PLANTS.snake(wk, { ...C, style: 'klasik' }, r, 0.4));
          else F.jar(wk, 0.42, y + 0.02, 0.13, '#5A3A26', 0.2);
        }
      } else {
        const two = i % 3 === 0;
        for (const s of two ? [-1, 1] : [0]) {
          const pw = two ? 0.56 : 0.8;
          const ph = pw * 1.333;
          wk.box(pw + 0.07, ph + 0.07, 0.03, L.style === 'modern' ? '#C99D6E' : '#26262B', s * 0.4, 1.85 + s * 0.06, 0.018, { r: 0.006, mat: satin });
          wk.plane(pw, ph, tex(TX.poster(i * 2 + (s > 0 ? 1 : 0) + Math.floor(r() * 2), L.accent), { roughness: 0.6 }), null, s * 0.4, 1.85 + s * 0.06, 0.036);
        }
      }
    });
  });

  // tezgâh arkası: karo pano, raf, menü, tabela
  wk.at(zone.x, 0, zone.z, zone.ry, () => {
    const pw = cLen + 0.5;
    const tile = L.style === 'endustriyel' ? null : L.style === 'modern' ? tex(TX.brick('#E2E7EC'), { roughness: 0.16 }) : tex(TX.brick(mix(L.accent, '#F4F1EA', 0.46)), { roughness: 0.16 });
    if (tile) wk.box(pw, 1.66, 0.03, null, 0, 0.83, L.style === 'klasik' ? 0.065 : 0.022, { mat: tile, r: 0, uv: 1.7 });
    wk.box(pw, 0.05, 0.27, '#A9754A', 0, 1.69, 0.15, { r: 0.01, mat: satin });
    for (let i = 0; i < 4; i++) wk.box(0.025, 0.14, 0.2, '#D9A650', -pw / 2 + 0.25 + (i * (pw - 0.5)) / 3, 1.6, 0.12, { r: 0.006, mat: metal });
    let x = -pw / 2 + 0.16;
    let i = 0;
    while (x < pw / 2 - 0.12) {
      const t = Math.floor(r() * 5);
      const y = 1.715;
      if (t === 0) F.beanBag(wk, x, y, 0.15, [L.accent, '#8A5A35', '#C9654A', '#EFE3CC'][i % 4]), (x += 0.17);
      else if (t === 1) F.bottle(wk, x, y, 0.15, ['#7A3B1E', '#C98A3F', '#3F7550', '#A4473A'][i % 4]), (x += 0.105);
      else if (t === 2) F.jar(wk, x, y, 0.15, ['#5A3A26', '#C98A3F', '#E9DCC3'][i % 3], 0.17), (x += 0.145);
      else if (t === 3) {
        for (let q = 0; q < 3; q++) wk.lathe([[0, 0], [0.032, 0], [0.05, 0.055], [0.046, 0.055], [0.03, 0.006]], '#FBFAF6', x + 0.02, y + q * 0.032, 0.15, { mat: gloss, seg: 16 });
        x += 0.15;
      } else x += 0.09;
      i++;
    }
    const nb = cLen > 3.4 ? 3 : 2;
    for (let q = 0; q < nb; q++) {
      const mx = (q - (nb - 1) / 2) * 0.68;
      wk.box(0.58, 0.7, 0.03, '#A9754A', mx, 2.36, 0.07, { r: 0.008, rx: 0.08 });
      wk.plane(0.52, 0.634, tex(TX.menuBoard(q), { roughness: 0.95 }), null, mx, 2.36, 0.09, { rx: 0.08 });
    }
    SIGN.map = SIGN.alphaMap = null;
  });
  // Işıklı tabela (her kafe için ayrı doku)
  const signMat = SIGN.clone();
  signMat.map = TX.signText(name, 0);
  signMat.userData = { noShadow: true, order: 3 };
  res.signMat = signMat;
  const sw = Math.min(2.5, cLen * 0.66);
  wk.at(zone.x, 0, zone.z, zone.ry, () => {
    const plank = L.style === 'bohem' ? '#5B3A24' : L.style === 'endustriyel' ? '#1C1B1E' : TX.luminance(L.accent) < 0.35 ? shade(L.accent, -0.03) : '#1B2130';
    wk.box(sw, 0.4, 0.05, plank, 0, 2.95, 0.05, { r: 0.022, mat: satin });
    wk.box(sw - 0.06, 0.34, 0.012, shade(plank, 0.03), 0, 2.95, 0.074, { r: 0.004, mat: satin });
    wk.plane(sw * 0.98, sw * 0.98 * 0.215, signMat, null, 0, 2.94, 0.086);
    wk.plane(sw * 1.5, 1.05, SIGNGLOW, null, 0, 2.95, 0.02);
  });
  // güneş lekeleri: pencerelerden zemine
  for (const [w, list] of [['back', back], ['left', left]])
    for (const h of list)
      if (h.win) {
        const g = new THREE.PlaneGeometry(1, 1, 1, 1);
        const p = g.attributes.position;
        const pts = [[-0.62, 2.5, 0.9], [0.62, 2.5, 0.9], [-0.62, 1.05, 0], [0.62, 1.05, 0]];
        pts.forEach((q, i) => p.setXYZ(i, q[0] + q[2] * 0.55 + 0.4, 0, 0.75 + (q[2] ? 1.9 : 0)));
        const gu = g.attributes.uv;
        gu.setXY(0, 0.25, 0.3), gu.setXY(1, 0.75, 0.3), gu.setXY(2, 0.25, 0.65), gu.setXY(3, 0.75, 0.65);
        wk.at(w === 'back' ? h.c : -hw, 0.007, w === 'back' ? -hd : -h.c, w === 'back' ? 0 : Math.PI / 2, () => wk.add(g, SUNPATCH));
      }
  chunk(wk.build(), 'walls', 0.12);

  // ---- tezgâh
  const ck = new Kit();
  ck.at(zone.x, 0, zone.z, zone.ry, () => {
    ck.at(0, 0, 1.32, 0, () => {
      const w = cLen;
      const topM = L.style === 'modern' ? tex(TX.terrazzo('#EFEBE3'), { roughness: 0.28 }) : L.style === 'klasik' ? tex(TX.marble(), { roughness: 0.2 }) : tex(TX.wood(C.top), { roughness: 0.5 });
      const front2 = L.style === 'modern' ? '#D8B48A' : L.style === 'endustriyel' ? '#6B4A33' : L.accent;
      ck.box(w - 0.06, 0.1, 0.58, '#1C1B1E', 0, 0.05, 0, { r: 0.004 });
      ck.box(w, 0.86, 0.66, front2, 0, 0.53, 0, { r: 0.012, mat: satin });
      ck.box(w + 0.12, 0.055, 0.8, null, 0, 0.985, 0.01, { mat: topM, r: 0.016, seg: 3, uv: 1 });
      if (L.style === 'modern' || L.style === 'bohem') {
        const n = Math.floor(w / 0.075);
        for (let i = 0; i < n; i++) ck.box(0.045, 0.82, 0.03, L.style === 'modern' ? (i % 2 ? '#D2AC80' : '#DDB98F') : shade(L.accent, i % 2 ? 0.02 : 0.05), -w / 2 + 0.04 + (i * (w - 0.08)) / (n - 1), 0.53, 0.342, { r: 0.012, mat: satin });
      } else if (L.style === 'klasik') {
        const n = Math.round(w / 0.62);
        for (let i = 0; i < n; i++) {
          const cx = -w / 2 + (i + 0.5) * (w / n);
          const pw = w / n - 0.12;
          ck.box(pw, 0.62, 0.02, shade(L.accent, 0.035), cx, 0.53, 0.335, { r: 0.008, mat: satin });
          ck.box(pw - 0.1, 0.52, 0.02, shade(L.accent, 0.005), cx, 0.53, 0.342, { r: 0.008, mat: satin });
        }
        ck.rod([-w / 2 + 0.05, 0.2, 0.42], [w / 2 - 0.05, 0.2, 0.42], 0.017, '#D9A650', { mat: metal });
      } else {
        for (let i = 0; i < 5; i++) ck.box(w, 0.14, 0.02, ['#7A5338', '#8A5F41', '#6B4630', '#80573B', '#744E35'][i], 0, 0.2 + i * 0.16, 0.336, { r: 0.006 });
        for (const s of [-1, 1]) ck.box(0.045, 0.86, 0.03, '#1C1B1E', s * (w / 2 - 0.03), 0.53, 0.342, { r: 0.004, mat: satin });
      }
      contact(ck, 0, 0, w + 1.1, 1.75);
      const y = 1.012;
      const ec = L.style === 'endustriyel' ? '#23262D' : L.style === 'modern' ? '#F4F2EE' : L.accent;
      F.espresso(ck, -w / 2 + 0.52, y, -0.02, ec);
      F.grinder(ck, -w / 2 + 1.06, y, -0.04);
      const cw = Math.min(1.35, w * 0.33);
      F.pastryCase(ck, w / 2 - cw / 2 - 0.05, y, 0, cw);
      F.register(ck, w / 2 - cw - 0.36, y, 0.02);
      F.croissant(ck, -w / 2 + 1.4, 0.16, y + 0.012, 1.2);
      ck.lathe([[0, 0], [0.085, 0], [0.13, 0.014], [0.13, 0.02], [0, 0.01]], '#E9E4DA', -w / 2 + 1.4, y, 0.19, { mat: gloss });
      F.vase(ck, -w / 2 + 1.66, 0.12, y, '#F1F1EE', r);
    });
  });
  chunk(ck.build(), 'item', 0.42);
  const toWorld = (x, z, ry) => {
    const c = Math.cos(zone.ry);
    const s = Math.sin(zone.ry);
    return { x: zone.x + x * c + z * s, z: zone.z - x * s + z * c, ry: ry + zone.ry };
  };
  res.stand.push(toWorld(0.35, 2.15, Math.PI), toWorld(-0.35, 2.5, Math.PI - 0.5), toWorld(1.15, 2.4, Math.PI + 0.45));
  res.barista = { a: toWorld(-cLen * 0.3, 0.62, 0), b: toWorld(cLen * 0.16, 0.62, 0) };

  // ---- masalar
  const x0 = L.counter === 'back' ? -hw + 1.15 : -hw + 3.05;
  const z0 = L.counter === 'back' ? -hd + 2.95 : -hd + 1.0;
  const x1 = hw - 0.25;
  const z1 = hd - 0.25;
  const aw = x1 - x0;
  const ad = z1 - z0;
  let cols = Math.max(1, Math.min(Math.floor(aw / 2.05), Math.round(Math.sqrt((L.tables * aw) / ad))));
  if (Math.ceil(L.tables / cols) * 1.45 > ad) cols = Math.max(1, Math.floor(aw / 2.05));
  const rows = Math.ceil(L.tables / cols);
  const cw = aw / cols;
  const cd = ad / rows;
  let cells = [];
  for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) cells.push({ x: x0 + (b + 0.5) * cw, z: z0 + (a + 0.5) * cd, k: r() });
  const lounge = L.size !== 's' && L.tables >= 4 && cw > 2.3 ? cells.reduce((m, c) => (c.x - c.z * 1.2 > m.x - m.z * 1.2 ? c : m)) : null;
  if (lounge) lounge.k = -1;
  cells = cells.sort((a, b) => a.k - b.k).slice(0, L.tables);
  const lampAt = [];
  cells.forEach((c, i) => {
    const jx = lounge === c ? 0 : (r() - 0.5) * Math.max(0, Math.min(0.4, cw - 2.1));
    const jz = lounge === c ? 0 : (r() - 0.5) * Math.max(0, Math.min(0.4, cd - 1.5));
    const x = c.x + jx;
    const z = c.z + jz;
    const tk = new Kit();
    // sandalyeler geniş eksende karşılıklı
    const along = cw >= cd - 0.2 ? Math.PI / 2 : 0;
    const a0 = along + (lounge === c ? 0 : (r() - 0.5) * 0.5);
    const dist = lounge === c ? 0.92 : L.style === 'endustriyel' || L.style === 'modern' ? 0.79 : 0.8;
    if (lounge === c) {
      const rm = tex(L.style === 'bohem' || L.style === 'klasik' ? TX.kilim(L.accent) : TX.plainRug(L.accent), { roughness: 1 });
      if (L.style === 'bohem' || L.style === 'klasik') tk.plane(2.75, 1.85, rm, null, x, 0.012, z, { rx: -Math.PI / 2 });
      else tk.add(new THREE.CircleGeometry(1.25, 48), rm, null, x, 0.012, z, { rx: -Math.PI / 2 });
      F.coffeeTable(tk, C, x, z);
      F.floorLamp(tk, Math.min(hw - 0.35, x + 1.05), z - 0.85, C);
    } else {
      if (L.style === 'bohem' && i % 2 === 0) tk.plane(2.3, 1.55, tex(TX.kilim(L.accent), { roughness: 1 }), null, x, 0.011, z, { rx: -Math.PI / 2 });
      F.table(tk, C, x, z);
      lampAt.push([x, z]);
    }
    const ty = lounge === c ? 0.424 : F.TABLE_Y;
    if (r() < 0.6) F.vase(tk, x + 0.03, z - 0.02, ty, ['#F1F1EE', '#C97B5A', L.accent][Math.floor(r() * 3)], r);
    else {
      tk.cyl(0.032, 0.028, 0.06, '#FBFAF6', x, ty + 0.03, z, { mat: gloss, seg: 16 });
      tk.box(0.06, 0.09, 0.03, '#26262B', x + 0.08, ty + 0.045, z + 0.02, { r: 0.004 });
    }
    for (const s of [0, Math.PI]) {
      const ang = a0 + s;
      const ox = Math.sin(ang) * dist;
      const oz = Math.cos(ang) * dist;
      const ry = Math.atan2(-ox, -oz);
      if (lounge === c) F.armchair(tk, C, x + ox * 1.05, z + oz * 1.05, ry);
      else F.chair(tk, C, x + ox, z + oz, ry);
      res.seats.push({ x: x + ox * (lounge === c ? 1.02 : 1), z: z + oz * (lounge === c ? 1.02 : 1), ry, tx: x, tz: z, ty, lounge: lounge === c, dx: Math.sin(ang), dz: Math.cos(ang) });
    }
    res.tables.push([x, z]);
    const g = tk.build();
    // Belirme animasyonu masanın kendi merkezinden büyüsün.
    const holder = new THREE.Group();
    g.position.set(-x, 0, -z);
    holder.add(g);
    holder.position.set(x, 0, z);
    chunk(holder, 'item', 0.52 + i * 0.07);
  });

  // ---- bitkiler
  const spots = [[hw - 0.42, -hd + 0.45], [-hw + 0.45, -hd + 0.5], [hw - 0.42, hd - 0.42], [-hw + 0.5, hd - 0.45], [hw - 0.42, -0.3], [0.4, hd - 0.42]];
  let placed = 0;
  const kinds = ['tree', 'broad', 'snake'];
  for (const [x, z] of spots) {
    if (placed >= L.plants + (L.style === 'bohem' ? 1 : 0)) break;
    if (res.seats.some((s) => Math.hypot(s.x - x, s.z - z) < 0.72)) continue;
    if (res.tables.some((s) => Math.hypot(s[0] - x, s[1] - z) < 0.95)) continue;
    const zc = { x: zone.x + Math.sin(zone.ry) * 1.2, z: zone.z + Math.cos(zone.ry) * 1.2 };
    if (Math.hypot(zc.x - x, zc.z - z) < cLen / 2 + 0.65) continue;
    const low = z > 0 && x > -hw + 1; // öndeki bitkiler görüşü kapatmasın
    const pk = new Kit();
    contact(pk, 0, 0, 0.95, 0.95);
    F.PLANTS[low ? (placed % 2 ? 'snake' : 'broad') : kinds[(placed + Math.floor(r() * 2)) % 3]](pk, C, r, low ? 0.72 : 1.08 + r() * 0.2);
    const g = pk.build();
    g.position.set(x, 0, z);
    g.userData.sway = r() * 6.28;
    chunk(g, 'item', 0.7 + placed * 0.06);
    res.sways.push(g);
    placed++;
  }
  if (L.style === 'bohem' || L.plants >= 4) {
    const list = L.counter === 'back' ? [[hw - 0.7, -hd + 0.45]] : [[-hw + 0.45, hd - 0.6]];
    for (const [x, z] of list) {
      const pk = new Kit();
      F.hangingPlant(pk, C, r, 0, 0, 0);
      const g = pk.build();
      g.position.set(x, 2.45, z);
      g.userData.sway = r() * 6.28;
      chunk(g, 'lamp', 0.8);
      res.sways.push(g);
    }
  }

  // ---- sarkıtlar
  const nC = cLen > 3.4 ? 3 : 2;
  for (let i = 0; i < nC; i++) {
    const p = toWorld((i - (nC - 1) / 2) * (cLen / nC) * 0.95, 1.4, 0);
    lampAt.push([p.x, p.z, 1]);
  }
  HALO.map = TX.radial();
  SUNPATCH.map = TX.radial();
  SIGNGLOW.map = TX.radial();
  const pools = new Kit();
  lampAt.forEach(([x, z, counter], i) => {
    const lk = new Kit();
    lampKit(lk, C, L);
    const g = lk.build();
    const sp = new THREE.Sprite(HALO);
    sp.scale.setScalar(C.lamp === 'globe' ? 1.15 : 0.85);
    sp.position.y = 0.06;
    g.add(sp);
    const inner = new THREE.Group();
    inner.add(g);
    g.position.y = -1.5;
    inner.position.set(x, (counter ? 2.02 : 1.98) + 1.5, z);
    inner.userData.phase = r() * 6.28;
    chunk(inner, 'lamp', 0.75 + i * 0.05);
    res.lamps.push(inner);
    pools.plane(counter ? 2.0 : 2.9, counter ? 2.0 : 2.9, GLOW, null, x, 0.009, z, { rx: -Math.PI / 2 });
    if (!counter) pools.plane(0.8, 0.8, GLOW, null, x, F.TABLE_Y + 0.004, z, { rx: -Math.PI / 2 });
  });
  chunk(pools.build(), 'fade', 1);

  // ---- kedi
  const cat = buildCat(r);
  const freeSpot = [[-0.2, hd - 0.4], [hw - 1.3, hd - 0.4], [-hw + 2.2, hd - 0.4], [hw - 0.5, 0.9]].find(([x, z]) => !res.seats.some((s) => Math.hypot(s.x - x, s.z - z) < 0.75) && !res.tables.some((s) => Math.hypot(s[0] - x, s[1] - z) < 0.8));
  if (freeSpot) {
    const ck2 = new Kit();
    ck2.cyl(0.29, 0.3, 0.05, mix(L.accent, '#EFE3CC', 0.55), 0, 0.028, 0, { mat: fabric, seg: 32 });
    contact(ck2, 0, 0, 0.95, 0.95);
    const cg = new THREE.Group();
    cg.add(ck2.build());
    cat.position.y = 0.04;
    cg.add(cat);
    cg.position.set(freeSpot[0], 0, freeSpot[1]);
    cg.rotation.y = 0.5 + r();
    chunk(cg, 'item', 0.95);
    res.cats.push(cat);
  }
  return res;
}

function leafGeoS(len) {
  const g = new THREE.BufferGeometry();
  const w = len * 0.16;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 1.2, 0.01, len * 0.5, w * 1.2, 0.01, len * 0.5, 0, -0.02, len], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1], 2));
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3]);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------ kişiler (kafeden ayrı kurulur: sayı değişince kafe yeniden çizilmez)

export function placePeople(res, count, seed) {
  const root = new THREE.Group();
  const list = [];
  const pr = rng(seed + ':order');
  const order = res.seats.map((s) => ({ s, k: pr() })).sort((a, b) => a.k - b.k).map((o) => o.s);
  // Bir kısmı her zaman sırada beklesin, kafe canlı görünsün.
  const spots = [];
  order.forEach((s, i) => {
    spots.push(s);
    if (i === 3 || i === 7) spots.push({ ...res.stand[i === 3 ? 0 : 1], stand: true });
  });
  if (spots.filter((s) => s.stand).length < 1) spots.push({ ...res.stand[0], stand: true });
  spots.push({ ...res.stand[spots.filter((s) => s.stand).length] ?? res.stand[2], stand: true });
  const n = Math.min(count, spots.length);
  const set = new Kit();
  for (let i = 0; i < n; i++) {
    const at = spots[i];
    const r = rng(`${seed}:p${i}`);
    const act = at.stand ? 'none' : at.lounge ? ['sip', 'read', 'talk'][Math.floor(r() * 3)] : ['sip', 'laptop', 'read', 'talk', 'sip', 'laptop'][Math.floor(r() * 6)];
    const p = buildPerson(r, at.stand ? 'stand' : at.lounge ? 'lounge' : 'seat', act, res.L.accent);
    p.position.set(at.x, 0, at.z);
    p.rotation.y = at.ry;
    p.userData.baseRy = at.ry;
    p.userData.index = i;
    root.add(p);
    list.push(p);
    if (at.stand) contact(set, at.x, at.z, 0.6, 0.6, 0.008);
    else {
      const ix = at.tx + at.dx * 0.23;
      const iz = at.tz + at.dz * 0.23;
      const ry = Math.atan2(at.dx, at.dz);
      const sx = Math.cos(ry);
      const sz = -Math.sin(ry);
      if (act === 'laptop') {
        F.laptop(set, ix, iz, at.ty, ry);
        F.cup(set, ix + sx * 0.23, iz + sz * 0.23, at.ty);
      } else if (act === 'read') {
        F.book(set, ix, iz, at.ty, ry, ['#A4473A', '#2F6F68', '#E0B04A'][i % 3], true);
        F.cup(set, ix - sx * 0.21, iz - sz * 0.21, at.ty);
      } else if (act === 'talk') {
        F.cup(set, ix + sx * 0.12, iz + sz * 0.12, at.ty);
        F.plate(set, ix - sx * 0.1, iz - sz * 0.1, at.ty, 0.085);
        F.cake(set, ix - sx * 0.1, iz - sz * 0.1, at.ty + 0.008, ['#6B3E2A', '#B4553F'][i % 2]);
      } else {
        F.plate(set, ix - sx * 0.12, iz - sz * 0.12, at.ty, 0.09);
        F.croissant(set, ix - sx * 0.12, iz - sz * 0.12, at.ty + 0.01, 1.1);
      }
    }
  }
  const setting = set.build();
  root.add(setting);
  // barista her zaman vardır (kişi sayısına dahil değil)
  const b = buildPerson(rng(seed + ':barista'), 'barista', 'none', res.L.accent);
  b.position.set(res.barista.a.x, 0, res.barista.a.z);
  b.userData.baseRy = res.barista.a.ry;
  b.rotation.y = res.barista.a.ry;
  b.userData.walk = res.barista;
  b.userData.index = -1;
  root.add(b);
  list.push(b);
  return { root, list, setting, steamAt: spots.slice(0, n).filter((s) => !s.stand).slice(0, 6) };
}
export { satin };
