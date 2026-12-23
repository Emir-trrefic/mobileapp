import * as THREE from 'three';
import { MAT, contact, leafGeo, tex } from './kit.js';
import * as TX from './textures.js';

const { matte, satin, gloss, metal, fabric, leaf, glass } = MAT;
const BLACK = '#1C1B1E';
const BRASS = '#D9A650';
const STEEL = '#D5DAE2';

// ------------------------------------------------------------ küçük eşyalar

export function cup(k, x, z, y, color = '#FBFAF6', saucer = true, o = {}) {
  if (saucer) k.lathe([[0, 0], [0.04, 0], [0.078, 0.012], [0.08, 0.016], [0.04, 0.008], [0, 0.008]], color, x, y, z, { mat: gloss });
  const b = y + (saucer ? 0.008 : 0);
  k.lathe([[0, 0], [0.026, 0], [0.034, 0.012], [0.046, 0.055], [0.048, 0.062], [0.043, 0.06], [0.036, 0.02], [0, 0.014]], color, x, b, z, { mat: gloss });
  k.add(new THREE.TorusGeometry(0.018, 0.005, 6, 12), gloss, color, x + 0.056, b + 0.036, z);
  k.add(new THREE.CircleGeometry(0.043, 20), tex(TX.latte(), { roughness: 0.35 }), null, x, b + 0.052, z, { rx: -Math.PI / 2, rz: o.rz || 0.6 });
}
function plate(k, x, z, y, r = 0.1) {
  k.lathe([[0, 0], [r * 0.6, 0], [r, 0.014], [r, 0.018], [r * 0.6, 0.006], [0, 0.006]], '#FBFAF6', x, y, z, { mat: gloss });
}
export function croissant(k, x, z, y, s = 1) {
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    k.ball(0.03 * s * (1 - Math.abs(i) * 0.17), i % 2 ? '#C98A3F' : '#DBA052', x + Math.sin(a) * 0.055 * s, y + 0.022 * s, z + (1 - Math.cos(a)) * 0.06 * s, { seg: 10, segH: 8, mat: satin, sy: 0.85, sx: 0.8, ry: -a });
  }
}
export function cake(k, x, z, y, c = '#6B3E2A', top = '#F6E7D2') {
  const tri = new THREE.Shape();
  tri.moveTo(0, 0);
  tri.lineTo(0.11, -0.035);
  tri.lineTo(0.11, 0.035);
  const lay = (h, dy, col) => k.add(new THREE.ExtrudeGeometry(tri, { depth: h, bevelEnabled: false }), matte, col, x - 0.055, y + dy, z, { rx: -Math.PI / 2 });
  lay(0.024, 0, c);
  lay(0.01, 0.024, top);
  lay(0.024, 0.034, c);
  lay(0.012, 0.058, top);
  k.ball(0.011, '#C6362F', x + 0.035, y + 0.078, z, { seg: 10, segH: 8, mat: gloss });
}
export function laptop(k, x, z, y, ry) {
  k.at(x, y, z, ry, () => {
    k.box(0.32, 0.012, 0.22, '#C9CED8', 0, 0.006, 0, { r: 0.005, mat: satin });
    k.box(0.27, 0.003, 0.1, '#3A3F4B', 0, 0.0135, -0.03, { r: 0 });
    k.box(0.32, 0.21, 0.01, '#C9CED8', 0, 0.112, -0.14, { r: 0.004, rx: -0.28, mat: satin });
    k.box(0.295, 0.185, 0.004, '#8FB4FF', 0, 0.113, -0.133, { r: 0, rx: -0.28, mat: SCREEN });
  });
}
export const SCREEN = new THREE.MeshBasicMaterial({ color: '#BFD3FF' });
SCREEN.userData.noShadow = true;
export function book(k, x, z, y, ry, c = '#A4473A', open = false) {
  k.at(x, y, z, ry, () => {
    if (open) {
      for (const s of [-1, 1]) {
        k.box(0.115, 0.012, 0.17, '#F7F1E4', s * 0.058, 0.014, 0, { r: 0.004, rz: s * 0.12 });
        k.box(0.12, 0.005, 0.18, c, s * 0.06, 0.004, 0, { r: 0.002, rz: s * 0.12 });
      }
    } else {
      k.box(0.13, 0.028, 0.19, c, 0, 0.014, 0, { r: 0.005 });
      k.box(0.122, 0.02, 0.182, '#F7F1E4', 0.006, 0.014, 0.004, { r: 0.002 });
    }
  });
}
export function vase(k, x, z, y, c, r) {
  k.lathe([[0, 0], [0.028, 0], [0.038, 0.03], [0.022, 0.075], [0.018, 0.09], [0.022, 0.098]], c, x, y, z, { mat: gloss, seg: 18 });
  const cols = ['#F2B8A0', '#F4D58D', '#F7F1E4', '#D98C8C'];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + r() * 0.8;
    const h = 0.17 + r() * 0.07;
    const px = Math.cos(a) * 0.035;
    const pz = Math.sin(a) * 0.035;
    k.rod([x, y + 0.08, z], [x + px, y + h, z + pz], 0.003, '#5E8C5A', { seg: 5 });
    k.ball(0.019, cols[Math.floor(r() * 4)], x + px, y + h, z + pz, { seg: 8, segH: 6, sy: 0.75 });
  }
}

// ------------------------------------------------------------ sandalyeler (oturan kişi +z yönüne bakar)

const CHAIRS = {
  klasik(k, C) {
    // Thonet tarzı kıvrık ahşap
    const w = C.chair;
    k.lathe([[0, 0], [0.2, 0], [0.215, 0.012], [0.2, 0.028], [0, 0.024]], C.cane, 0, 0.44, 0.0, { mat: matte });
    k.add(new THREE.TorusGeometry(0.205, 0.016, 10, 32), satin, w, 0, 0.455, 0, { rx: Math.PI / 2 });
    for (const [a, r1] of [[0.75, 0.19], [-0.75, 0.19], [2.45, 0.19], [-2.45, 0.19]])
      k.rod([Math.sin(a) * 0.23, 0, Math.cos(a) * 0.23], [Math.sin(a) * r1 * 0.9, 0.45, Math.cos(a) * r1 * 0.9], 0.012, w, { r2: 0.017 });
    k.add(new THREE.TorusGeometry(0.17, 0.008, 6, 28), satin, w, 0, 0.2, 0, { rx: Math.PI / 2 });
    k.tube([[-0.17, 0.45, -0.12], [-0.185, 0.66, -0.2], [-0.13, 0.86, -0.25], [0, 0.915, -0.265], [0.13, 0.86, -0.25], [0.185, 0.66, -0.2], [0.17, 0.45, -0.12]], 0.015, w, 0, 0, 0, { n: 34 });
    k.tube([[-0.09, 0.46, -0.17], [-0.105, 0.63, -0.21], [-0.06, 0.78, -0.24], [0, 0.81, -0.246], [0.06, 0.78, -0.24], [0.105, 0.63, -0.21], [0.09, 0.46, -0.17]], 0.01, w, 0, 0, 0, { n: 30 });
  },
  modern(k, C) {
    // Tek parça kıvrık oturak, ahşap ayak
    const prof = [[0.22, 0.44], [0.2, 0.465], [0.1, 0.455], [-0.05, 0.445], [-0.15, 0.47], [-0.2, 0.56], [-0.225, 0.7], [-0.245, 0.85]];
    const c = new THREE.SplineCurve(prof.map((p) => new THREE.Vector2(p[0], p[1])));
    const pts = c.getPoints(24);
    const s = new THREE.Shape();
    pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    for (let i = pts.length - 1; i >= 0; i--) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const n = new THREE.Vector2(-(b.y - a.y), b.x - a.x).normalize().multiplyScalar(0.016);
      s.lineTo(pts[i].x + n.x, pts[i].y + n.y);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.03, bevelSegments: 3 });
    g.translate(0, 0, -0.18);
    g.rotateY(-Math.PI / 2);
    k.add(g, satin, C.chair);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod([sx * 0.21, 0, sz * 0.19 - 0.01], [sx * 0.1, 0.45, sz * 0.09], 0.011, C.leg, { r2: 0.018, mat: matte });
  },
  bohem(k, C) {
    // Ahşap çubuklu sandalye + minder
    const w = C.chair;
    k.box(0.42, 0.035, 0.41, w, 0, 0.43, 0, { r: 0.015, mat: satin });
    k.box(0.39, 0.055, 0.38, C.cushion, 0, 0.47, 0.005, { r: 0.026, mat: fabric });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod([sx * 0.2, 0, sz * 0.2], [sx * 0.165, 0.43, sz * 0.16], 0.013, w, { r2: 0.019 });
    k.tube([[-0.19, 0.84, -0.2], [0, 0.865, -0.245], [0.19, 0.84, -0.2]], 0.021, w);
    for (let i = -3; i <= 3; i++) k.rod([i * 0.052, 0.44, -0.17], [i * 0.057, 0.845, -0.235 + Math.abs(i) * 0.012], 0.0075, w, { seg: 7 });
  },
  endustriyel(k, C) {
    // Sac metal kafe sandalyesi
    const w = C.chair;
    k.box(0.38, 0.028, 0.37, w, 0, 0.45, 0, { r: 0.013, mat: satin });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.rod([sx * 0.215, 0, sz * 0.21], [sx * 0.165, 0.45, sz * 0.155], 0.012, w, { r2: 0.022 });
    for (const sz of [-1, 1]) k.rod([-0.195, 0.17, sz * 0.19], [0.195, 0.17, sz * 0.19], 0.007, w, { seg: 6 });
    k.tube([[-0.17, 0.45, -0.165], [-0.185, 0.7, -0.2], [-0.15, 0.83, -0.22], [0, 0.85, -0.228], [0.15, 0.83, -0.22], [0.185, 0.7, -0.2], [0.17, 0.45, -0.165]], 0.014, w, 0, 0, 0, { n: 30 });
    k.box(0.1, 0.37, 0.012, w, 0, 0.65, -0.2, { r: 0.005, rx: -0.13, mat: satin });
  },
};
export function chair(k, C, x, z, ry) {
  k.at(x, 0, z, ry, () => {
    contact(k, 0, 0, 0.68, 0.68);
    CHAIRS[C.style](k, C);
  });
}

// ------------------------------------------------------------ masalar

export function table(k, C, x, z) {
  k.at(x, 0, z, 0, () => {
    contact(k, 0, 0, 1.35, 1.35);
    if (C.style === 'klasik') {
      k.cyl(0.43, 0.42, 0.032, null, 0, 0.744, 0, { mat: tex(TX.marble(), { roughness: 0.22, envMapIntensity: 1.2 }), seg: 48 });
      k.add(new THREE.TorusGeometry(0.427, 0.011, 8, 48), metal, BRASS, 0, 0.736, 0, { rx: Math.PI / 2 });
      k.lathe([[0.25, 0], [0.25, 0.018], [0.12, 0.05], [0.05, 0.09], [0.034, 0.16], [0.046, 0.2], [0.03, 0.25], [0.026, 0.6], [0.05, 0.68], [0.14, 0.728]], C.iron, 0, 0, 0, { mat: satin });
    } else if (C.style === 'modern') {
      k.box(0.82, 0.036, 0.82, null, 0, 0.742, 0, { mat: tex(TX.wood(C.top), { roughness: 0.55 }), r: 0.016, seg: 3, uv: 1.2 });
      k.lathe([[0.25, 0], [0.25, 0.012], [0.2, 0.02], [0.034, 0.17], [0.03, 0.7], [0.12, 0.726]], C.iron, 0, 0, 0, { mat: satin });
    } else if (C.style === 'bohem') {
      k.cyl(0.45, 0.43, 0.05, null, 0, 0.735, 0, { mat: tex(TX.wood(C.top), { roughness: 0.65 }), seg: 48 });
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + 0.4;
        k.rod([Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34], [Math.sin(a) * 0.16, 0.71, Math.cos(a) * 0.16], 0.018, C.leg, { r2: 0.028, mat: matte });
      }
    } else {
      k.box(0.86, 0.055, 0.86, null, 0, 0.735, 0, { mat: tex(TX.wood(C.top), { roughness: 0.6 }), r: 0.008, uv: 1.2 });
      for (const s of [-1, 1]) {
        k.box(0.035, 0.7, 0.035, BLACK, s * 0.36, 0.355, -0.36, { r: 0.004, mat: satin });
        k.box(0.035, 0.7, 0.035, BLACK, s * 0.36, 0.355, 0.36, { r: 0.004, mat: satin });
        k.box(0.035, 0.03, 0.72, BLACK, s * 0.36, 0.14, 0, { r: 0.004, mat: satin });
      }
      k.box(0.72, 0.03, 0.03, BLACK, 0, 0.14, 0, { r: 0.004, mat: satin });
    }
  });
}
export const TABLE_Y = 0.761;

export function armchair(k, C, x, z, ry) {
  k.at(x, 0, z, ry, () => {
    contact(k, 0, 0, 1.15, 1.1);
    const f = C.sofa;
    const f2 = TX.shade(f, 0.035);
    k.box(0.78, 0.22, 0.7, f, 0, 0.25, 0, { r: 0.06, mat: fabric });
    k.box(0.52, 0.15, 0.58, f2, 0, 0.4, 0.05, { r: 0.065, mat: fabric });
    k.box(0.76, 0.56, 0.18, f, 0, 0.56, -0.29, { r: 0.085, mat: fabric, rx: -0.14 });
    k.box(0.5, 0.36, 0.13, f2, 0, 0.6, -0.19, { r: 0.06, mat: fabric, rx: -0.16 });
    for (const s of [-1, 1]) {
      k.box(0.15, 0.4, 0.66, f, s * 0.34, 0.4, 0.02, { r: 0.07, mat: fabric });
      for (const q of [-1, 1]) k.rod([s * 0.33, 0, q * 0.28], [s * 0.29, 0.16, q * 0.25], 0.012, C.leg, { r2: 0.02, mat: matte });
    }
    k.box(0.3, 0.25, 0.09, C.pillow, 0.1, 0.57, -0.1, { r: 0.045, mat: fabric, rx: -0.3, rz: 0.3 });
  });
}
export function coffeeTable(k, C, x, z) {
  k.at(x, 0, z, 0, () => {
    contact(k, 0, 0, 1.2, 1.2);
    k.cyl(0.4, 0.38, 0.045, null, 0, 0.4, 0, { mat: tex(TX.wood(C.top), { roughness: 0.55 }), seg: 44 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.78;
      k.rod([Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32], [Math.sin(a) * 0.24, 0.38, Math.cos(a) * 0.24], 0.012, C.leg, { r2: 0.02, mat: matte });
    }
  });
}
export function floorLamp(k, x, z, C) {
  contact(k, x, z, 0.55, 0.55);
  k.lathe([[0, 0], [0.15, 0], [0.15, 0.018], [0.02, 0.03], [0.012, 0.05]], C.iron, x, 0, z);
  k.rod([x, 0, z], [x, 1.42, z], 0.012, C.iron);
  k.lathe([[0.21, 0], [0.13, 0.26]], '#F6E3BE', x, 1.36, z, { mat: LAMPSHADE });
}
export const LAMPSHADE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, emissive: '#FFB45E', emissiveIntensity: 0.5 });

// ------------------------------------------------------------ bitkiler

const GREENS = ['#4F8A5B', '#3F7550', '#6BA26A', '#58936A', '#33674A'];
function pot(k, C, r, h, o = {}) {
  if (C.style === 'bohem' && o.basket !== false) {
    k.lathe([[0, 0], [r * 0.82, 0], [r, h * 0.45], [r * 0.93, h], [r * 0.86, h], [r * 0.88, h * 0.9], [0, h * 0.88]], '#C79A63', 0, 0, 0, { mat: matte });
    for (let i = 1; i < 6; i++) k.add(new THREE.TorusGeometry(r * (0.84 + 0.16 * Math.sin((i / 6) * 2.4)), 0.009, 5, 26), matte, i % 2 ? '#B1834E' : '#D9B27C', 0, (h * i) / 6, 0, { rx: Math.PI / 2 });
  } else {
    const c = C.style === 'endustriyel' ? '#4A5060' : C.style === 'modern' ? '#F1F1EE' : '#C97B5A';
    k.lathe([[0, 0], [r * 0.68, 0], [r * 0.92, h * 0.86], [r, h * 0.86], [r, h], [r * 0.88, h], [r * 0.86, h * 0.9], [0, h * 0.88]], c, 0, 0, 0, { mat: matte });
  }
  k.cyl(r * 0.85, r * 0.85, 0.02, '#4A3427', 0, h * 0.88, 0, { seg: 18 });
}
export const PLANTS = {
  // geniş yapraklı (devetabanı / kauçuk karışımı)
  broad(k, C, r, s) {
    pot(k, C, 0.2 * s, 0.34 * s);
    const n = 17;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const t = i / n;
      const h = (0.38 + t * 0.75) * s;
      const out = (0.2 - t * 0.12) * s;
      const px = Math.sin(a) * out;
      const pz = Math.cos(a) * out;
      k.tube([[0, 0.28 * s, 0], [px * 0.5, h * 0.75, pz * 0.5], [px, h, pz]], 0.007 * s, '#5B7F4C', 0, 0, 0, { n: 6, seg: 5 });
      k.add(leafGeo((0.34 - t * 0.07) * s, 0.105 * s, 1.2 - t * 0.7), leaf, GREENS[Math.floor(r() * 5)], px, h, pz, { ry: a, rx: -t * 0.5, order: 'YXZ' });
    }
  },
  // küçük ağaç
  tree(k, C, r, s) {
    pot(k, C, 0.2 * s, 0.36 * s);
    k.tube([[0, 0.3 * s, 0], [0.03 * s, 0.7 * s, 0.01], [-0.02 * s, 1.05 * s, 0], [0.01, 1.35 * s, 0]], 0.022 * s, '#8B6B4B', 0, 0, 0, { mat: matte });
    for (let i = 0; i < 150; i++) {
      const u = r() * 2 - 1;
      const a = r() * 6.283;
      const q = Math.sqrt(1 - u * u);
      const R = (0.16 + r() * 0.2) * s;
      const g = leafGeo(0.17 * s, 0.05 * s, 0.8);
      k.add(g, leaf, GREENS[Math.floor(r() * 5)], q * Math.sin(a) * R * 1.05, 1.36 * s + u * R * 1.1, q * Math.cos(a) * R * 1.05, { ry: a, rx: -u * 1.1, order: 'YXZ' });
    }
  },
  // paşa kılıcı
  snake(k, C, r, s) {
    pot(k, C, 0.17 * s, 0.3 * s);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const h = (0.5 + r() * 0.38) * s;
      const d = 0.03 * s + (i % 4) * 0.026 * s;
      const w = 0.036 * s;
      const g = new THREE.PlaneGeometry(w * 2, h, 2, 6);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = p.getY(j) / h + 0.5;
        const tw = t * 0.9;
        const x = p.getX(j) * (t > 0.72 ? Math.max(0.04, (1 - t) / 0.28) : 0.72 + t * 0.38);
        p.setXYZ(j, x * Math.cos(tw), p.getY(j) + h / 2, x * Math.sin(tw) + t * t * 0.1 * s);
      }
      g.computeVertexNormals();
      k.add(g, leaf, i % 3 ? '#4C7D55' : '#8FAE6B', Math.sin(a) * d, 0.26 * s, Math.cos(a) * d, { ry: a });
    }
  },
};
export function hangingPlant(k, C, r, x, y, z) {
  k.at(x, y, z, 0, () => {
    for (let i = 0; i < 3; i++) k.rod([Math.sin(i * 2.09) * 0.12, 0, Math.cos(i * 2.09) * 0.12], [0, 0.45, 0], 0.004, '#C9A26B', { seg: 5 });
    k.lathe([[0, -0.12], [0.09, -0.11], [0.14, 0], [0.13, 0.01], [0, -0.01]], C.style === 'bohem' ? '#D9B27C' : '#F1F1EE', 0, 0, 0, { mat: matte });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const L = 0.25 + r() * 0.5;
      const px = Math.sin(a) * 0.14;
      const pz = Math.cos(a) * 0.14;
      k.tube([[0, 0.01, 0], [px, 0.02, pz], [px * 1.35, -L * 0.5, pz * 1.35], [px * 1.25, -L, pz * 1.25]], 0.004, '#5B7F4C', 0, 0, 0, { n: 8, seg: 4 });
      for (let j = 0; j < 7; j++) {
        const t = j / 6;
        k.add(leafGeo(0.085, 0.034, 0.9), leaf, GREENS[Math.floor(r() * 5)], px * (1 + 0.35 * Math.min(1, t * 2)), 0.02 - L * t, pz * (1 + 0.35 * Math.min(1, t * 2)), { ry: a + (j % 2 ? 1 : -1) * 0.9 });
      }
    }
  });
}

// ------------------------------------------------------------ tezgâh

export function espresso(k, x, y, z, c) {
  k.at(x, y, z, 0, () => {
    k.box(0.74, 0.1, 0.46, c, 0, 0.09, 0, { r: 0.02, mat: gloss });
    k.box(0.74, 0.2, 0.24, STEEL, 0, 0.24, -0.1, { r: 0.012, mat: metal });
    k.box(0.78, 0.17, 0.48, c, 0, 0.41, 0, { r: 0.045, mat: gloss });
    k.box(0.72, 0.012, 0.42, STEEL, 0, 0.5, 0, { r: 0.004, mat: metal });
    k.box(0.66, 0.014, 0.18, '#3A3F4B', 0, 0.147, 0.12, { r: 0.004, mat: metal });
    for (const s of [-1, 1]) {
      k.cyl(0.04, 0.045, 0.07, STEEL, s * 0.18, 0.3, 0.13, { mat: metal });
      k.rod([s * 0.18, 0.268, 0.15], [s * 0.18, 0.25, 0.33], 0.012, BLACK);
      k.cyl(0.006, 0.006, 0.05, STEEL, s * 0.18 - 0.014, 0.245, 0.14, { mat: metal, seg: 8 });
      k.cyl(0.006, 0.006, 0.05, STEEL, s * 0.18 + 0.014, 0.245, 0.14, { mat: metal, seg: 8 });
      cup(k, s * 0.18, 0.13, 0.155, '#FBFAF6', false);
      k.tube([[s * 0.34, 0.36, 0.2], [s * 0.38, 0.32, 0.28], [s * 0.38, 0.18, 0.3]], 0.007, STEEL, 0, 0, 0, { mat: metal, n: 10 });
      k.cyl(0.026, 0.026, 0.02, BRASS, s * 0.3, 0.41, 0.245, { rx: Math.PI / 2, mat: metal });
    }
    k.cyl(0.034, 0.034, 0.012, '#F7F1E4', 0, 0.41, 0.243, { rx: Math.PI / 2, mat: gloss });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) k.lathe([[0, 0], [0.026, 0], [0.042, 0.05], [0.038, 0.05], [0.024, 0.006]], '#FBFAF6', -0.26 + i * 0.13, 0.508, -0.09 + j * 0.13, { mat: gloss, seg: 16 });
  });
}
export function grinder(k, x, y, z) {
  k.at(x, y, z, 0, () => {
    k.box(0.15, 0.3, 0.2, '#2B2F3A', 0, 0.15, 0, { r: 0.03, mat: satin });
    k.lathe([[0.045, 0], [0.095, 0.14], [0.095, 0.2]], '#ffffff', 0, 0.3, 0, { mat: glass });
    k.lathe([[0, 0.005], [0.044, 0.005], [0.08, 0.1], [0, 0.115]], '#4A2C1B', 0, 0.3, 0, { mat: matte });
    k.cyl(0.098, 0.098, 0.018, BLACK, 0, 0.505, 0);
    k.box(0.08, 0.03, 0.08, STEEL, 0, 0.12, 0.13, { r: 0.006, mat: metal });
  });
}
export function pastryCase(k, x, y, z, w) {
  k.at(x, y, z, 0, () => {
    k.box(w, 0.04, 0.56, '#E9E4DA', 0, 0.02, 0, { r: 0.008, mat: satin });
    k.box(w - 0.04, 0.012, 0.42, '#ffffff', 0, 0.24, -0.03, { r: 0, mat: glass });
    k.box(w, 0.44, 0.54, '#ffffff', 0, 0.26, 0, { r: 0.03, mat: glass });
    for (const s of [-1, 1]) {
      k.box(0.014, 0.44, 0.014, BRASS, s * (w / 2 - 0.008), 0.26, 0.262, { r: 0.004, mat: metal });
      k.box(0.014, 0.44, 0.014, BRASS, s * (w / 2 - 0.008), 0.26, -0.262, { r: 0.004, mat: metal });
    }
    k.box(w, 0.014, 0.014, BRASS, 0, 0.476, 0.262, { r: 0.004, mat: metal });
    k.box(w - 0.05, 0.014, 0.03, '#FFE2AE', 0, 0.465, 0.2, { r: 0, mat: BULB });
    const n = Math.floor(w / 0.2);
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + 0.13 + (i * (w - 0.26)) / Math.max(1, n - 1);
      plate(k, px, 0.05, 0.04, 0.085);
      if (i % 3 === 0) croissant(k, px, 0.03, 0.05, 1.25);
      else if (i % 3 === 1) cake(k, px, 0.05, 0.05);
      else k.add(new THREE.TorusGeometry(0.045, 0.021, 10, 20), satin, '#B9763A', px, 0.068, 0.05, { rx: Math.PI / 2 });
      plate(k, px, 0.0, 0.247, 0.08);
      if (i % 3 === 0) {
        k.cyl(0.062, 0.062, 0.05, '#E9B872', px, 0.28, 0, { mat: satin });
        k.cyl(0.063, 0.063, 0.008, '#8A4B22', px, 0.307, 0, { mat: satin });
      } else if (i % 3 === 1) for (let q = 0; q < 4; q++) k.ball(0.026, '#C98F55', px + (q % 2 ? 0.026 : -0.026), 0.272, q < 2 ? 0.024 : -0.024, { seg: 9, segH: 7, sy: 0.6 });
      else cake(k, px, 0, 0.257, '#B4553F', '#FBEAD9');
    }
  });
}
export const BULB = new THREE.MeshBasicMaterial({ color: '#FFE3B0', toneMapped: false });
BULB.userData.noShadow = true;

export function register(k, x, y, z) {
  k.at(x, y, z, 0, () => {
    k.box(0.12, 0.02, 0.14, '#E9ECF2', 0, 0.01, 0, { r: 0.008, mat: satin });
    k.rod([0, 0.01, -0.02], [0, 0.13, 0], 0.012, '#E9ECF2');
    k.box(0.26, 0.18, 0.016, '#23262F', 0, 0.2, 0.01, { r: 0.007, rx: 0.35 + Math.PI, mat: satin });
    k.box(0.236, 0.156, 0.004, '#fff', 0, 0.203, 0.0, { r: 0, rx: 0.35 + Math.PI, mat: SCREEN });
  });
}
export function jar(k, x, y, z, fill, h = 0.16) {
  k.cyl(0.05, 0.05, h * 0.72, fill, x, y + h * 0.38, z, { seg: 16 });
  k.cyl(0.056, 0.056, h, '#fff', x, y + h / 2, z, { seg: 18, mat: glass });
  k.cyl(0.05, 0.056, 0.025, '#B98A58', x, y + h + 0.012, z, { seg: 16 });
}
export function beanBag(k, x, y, z, c) {
  k.box(0.13, 0.23, 0.08, c, x, y + 0.115, z, { r: 0.022, mat: matte });
  k.box(0.08, 0.075, 0.004, '#F7F1E4', x, y + 0.12, z + 0.041, { r: 0 });
  k.box(0.122, 0.02, 0.05, TX.shade(c, -0.08), x, y + 0.232, z, { r: 0.006 });
}
export function bottle(k, x, y, z, c) {
  k.lathe([[0, 0], [0.034, 0], [0.036, 0.02], [0.036, 0.15], [0.014, 0.2], [0.013, 0.25], [0.017, 0.252], [0.017, 0.264], [0, 0.264]], c, x, y, z, { mat: gloss, seg: 16 });
  k.cyl(0.0372, 0.0372, 0.06, '#F7F1E4', x, y + 0.085, z, { seg: 16 });
}
export { BLACK, BRASS, STEEL, plate };
