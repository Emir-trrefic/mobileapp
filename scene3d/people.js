import * as THREE from 'three';
import { Kit, MAT } from './kit.js';
import { mix, shade } from './textures.js';
import { cup } from './furniture.js';

// Örnek karakterler: kimseyi temsil etmez. Her biri 4 parçadır (gövde, baş, iki kol) → az çizim, bol hareket.

const { matte, satin, fabric, gloss, metal } = MAT;
const TOPS = ['#D9694F', '#3E5F8A', '#7FA88F', '#E8B75A', '#7B628F', '#4B87A8', '#E9E2D3', '#2F8577', '#C98A5E', '#94A9C9', '#B4495A', '#50607A'];
const PANTS = ['#26304A', '#3C4252', '#6E5A48', '#1F2430', '#5A6B86', '#C2B49A'];
const SHOES = ['#F4F3EF', '#22252E', '#8B5A3A', '#C9CED8'];
const SKINS = ['#F7D9C4', '#EFC3A2', '#DBA27C', '#B97F58', '#8A5A3C', '#6A432D'];
const HAIRS = ['#1F1A1A', '#3A271E', '#5C3B26', '#8B5E3A', '#C99B62', '#7A2E1E', '#9A9FAB'];

function head(k, r, skin, hair, o) {
  const H = 0.205;
  k.ball(H, skin, 0, 0, 0, { seg: 28, segH: 20, mat: fabric, sy: 1.04, sz: 0.96 });
  for (const s of [-1, 1]) {
    if (o.style !== 'scarf') k.ball(0.04, skin, s * 0.2, -0.015, -0.005, { seg: 12, segH: 8, mat: fabric, sx: 0.55 });
    k.ball(0.0225, '#17151A', s * 0.073, 0.012, 0.183, { seg: 12, segH: 10, mat: gloss, sy: 1.25, sz: 0.5 });
    k.ball(0.0062, '#FFFFFF', s * 0.073 + 0.008, 0.024, 0.1945, { seg: 6, segH: 5 });
    k.ball(0.031, mix(skin, '#E0574F', luminanceOf(skin) > 0.6 ? 0.3 : 0.14), s * 0.118, -0.05, 0.148, { seg: 10, segH: 8, mat: fabric, sz: 0.3, sy: 0.65, ry: s * 0.65 });
    k.capsule(0.0065, 0.036, shade(hair, -0.03), s * 0.075, 0.064, 0.187, { rz: Math.PI / 2 + s * 0.14, seg: 6 });
  }
  k.ball(0.018, shade(skin, -0.03, 0.05), 0, -0.024, 0.199, { seg: 10, segH: 8, mat: fabric });
  k.add(new THREE.TorusGeometry(0.036, 0.0058, 6, 14, Math.PI * 0.72), matte, '#7A3B32', 0, -0.052, 0.178, { rz: Math.PI + Math.PI * 0.14, rx: -0.12 });

  const cap = (R, tl, rx, c = hair, y = 0.006, m = matte) => k.ball(R, c, 0, y, -0.006, { seg: 28, segH: 14, tl: Math.PI * tl, rx, mat: m });
  switch (o.style) {
    case 'short':
      cap(0.222, 0.5, -0.42);
      for (let i = -2; i <= 2; i++) k.ball(0.062, hair, i * 0.056, 0.15 - Math.abs(i) * 0.012, 0.128 - Math.abs(i) * 0.016, { seg: 10, segH: 8, sy: 0.62, rz: -i * 0.24 });
      break;
    case 'side':
      cap(0.223, 0.5, -0.4);
      k.ball(0.1, hair, 0.055, 0.162, 0.095, { seg: 14, segH: 10, sx: 1.25, sy: 0.58, rz: -0.4 });
      k.ball(0.07, hair, -0.105, 0.135, 0.1, { seg: 12, segH: 8, sy: 0.7, rz: 0.6 });
      break;
    case 'long':
      cap(0.224, 0.52, -0.4);
      k.ball(0.2, hair, 0, -0.115, -0.085, { seg: 22, segH: 16, sx: 1.1, sy: 1.3, sz: 0.62 });
      for (const s of [-1, 1]) {
        k.capsule(0.052, 0.2, hair, s * 0.182, -0.1, 0.02, { rz: s * 0.06 });
        k.ball(0.09, hair, s * 0.075, 0.137, 0.112, { seg: 12, segH: 9, sy: 0.55, rz: -s * 0.55 });
      }
      break;
    case 'bob':
      cap(0.226, 0.52, -0.38);
      k.ball(0.215, hair, 0, -0.035, -0.045, { seg: 22, segH: 16, sx: 1.07, sy: 0.86, sz: 0.8 });
      for (const s of [-1, 1]) k.ball(0.075, hair, s * 0.178, -0.05, 0.035, { seg: 12, segH: 10, sx: 0.65, sy: 1.35 });
      for (let i = -2; i <= 2; i++) k.ball(0.055, hair, i * 0.052, 0.122, 0.146 - Math.abs(i) * 0.014, { seg: 10, segH: 8, sy: 0.72 });
      break;
    case 'bun':
      cap(0.222, 0.52, -0.46);
      k.ball(0.095, hair, 0, 0.225, -0.075, { seg: 16, segH: 12 });
      k.add(new THREE.TorusGeometry(0.05, 0.014, 8, 18), matte, o.pop, 0, 0.17, -0.06, { rx: 1.25 });
      break;
    case 'curly':
      for (let i = 0; i < 38; i++) {
        const u = 1 - (i / 38) * 1.05;
        const a = i * 2.4;
        const q = Math.sqrt(Math.max(0, 1 - u * u));
        const x = Math.sin(a) * q;
        const z = Math.cos(a) * q;
        if (z > 0.45 && u < 0.5) continue;
        k.ball(0.058 + r() * 0.016, r() < 0.3 ? shade(hair, 0.03) : hair, x * 0.205, 0.035 + u * 0.19, z * 0.195 - 0.012, { seg: 8, segH: 7 });
      }
      break;
    case 'scarf': {
      const c = o.pop;
      k.ball(0.234, c, 0, 0.006, -0.02, { seg: 30, segH: 20, tl: Math.PI * 0.6, rx: -0.46, mat: fabric });
      k.ball(0.216, c, 0, -0.03, -0.045, { seg: 28, segH: 20, sy: 1.02, sx: 1.06, sz: 0.88, mat: fabric });
      for (const q of [-1, 1]) k.ball(0.085, c, q * 0.168, -0.055, 0.035, { seg: 16, segH: 12, sx: 0.62, sy: 1.5, mat: fabric });
      k.add(new THREE.TorusGeometry(0.17, 0.036, 12, 40), fabric, c, 0, 0.002, 0.082, { sy: 1.13, rx: -0.1 });
      k.ball(0.15, c, 0, -0.215, 0.012, { seg: 24, segH: 14, sx: 1.18, sy: 0.52, sz: 0.98, mat: fabric });
      break;
    }
    case 'beanie':
      cap(0.22, 0.56, -0.62);
      k.ball(0.23, o.pop, 0, 0.03, -0.012, { seg: 26, segH: 14, tl: Math.PI * 0.47, rx: -0.16, mat: fabric, sy: 1.12 });
      k.add(new THREE.TorusGeometry(0.219, 0.024, 8, 32), fabric, shade(o.pop, -0.05), 0, 0.045, -0.008, { rx: Math.PI / 2 - 0.16 });
      break;
    default:
      cap(0.213, 0.42, -0.35);
  }
  if (o.beard) {
    k.ball(0.19, hair, 0, -0.04, 0.012, { seg: 24, segH: 12, ts: Math.PI * 0.6, tl: Math.PI * 0.4, sy: 1.1, sx: 1.03, sz: 1.04 });
    k.capsule(0.013, 0.05, hair, 0, -0.045, 0.2, { rz: Math.PI / 2, seg: 8 });
  }
  if (o.glasses) {
    for (const s of [-1, 1]) {
      k.add(new THREE.TorusGeometry(0.046, 0.0058, 6, 22), satin, '#23262F', s * 0.074, 0.01, 0.199, { ry: s * 0.12 });
      k.rod([s * 0.119, 0.018, 0.187], [s * 0.2, 0.012, 0.02], 0.0045, '#23262F', { seg: 5 });
    }
    k.rod([-0.03, 0.017, 0.206], [0.03, 0.017, 0.206], 0.0045, '#23262F', { seg: 5 });
  }
  if (o.headphones) {
    k.add(new THREE.TorusGeometry(0.228, 0.013, 8, 26, Math.PI), satin, '#23262F', 0, 0.01, 0);
    for (const s of [-1, 1]) k.cyl(0.056, 0.056, 0.045, o.pop, s * 0.222, 0, 0, { rz: Math.PI / 2, mat: satin });
  }
}

const TORSO = [[0, 0], [0.13, 0], [0.165, 0.04], [0.17, 0.12], [0.172, 0.24], [0.176, 0.32], [0.16, 0.385], [0.115, 0.425], [0.06, 0.445], [0, 0.45]];

// pose: seat | lounge | stand | barista    act: sip | laptop | read | talk
export function buildPerson(r, pose, act, accent) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const g = new THREE.Group();
  const skin = pick(SKINS);
  const hair = pick(HAIRS);
  const top = pose === 'barista' ? '#F2EFE8' : pick(TOPS);
  const pants = pick(PANTS);
  const shoe = pick(SHOES);
  const seated = pose === 'seat' || pose === 'lounge';
  const hip = pose === 'lounge' ? 0.5 : seated ? 0.51 : 0.56;
  const style = pick(['short', 'short', 'side', 'long', 'bob', 'bun', 'curly', 'scarf', 'beanie', 'long']);
  const manly = style === 'short' || style === 'side' || style === 'beanie';
  const o = {
    style,
    pop: pick(TOPS),
    beard: manly && r() < 0.42,
    glasses: r() < 0.27,
    headphones: act === 'laptop' && style !== 'scarf' && style !== 'bun' && style !== 'beanie' && r() < 0.5,
  };
  const foot = pose === 'lounge' ? 0.47 : 0.36;

  const b = new Kit();
  for (const s of [-1, 1]) {
    const x = s * 0.085;
    if (seated) {
      b.capsule(0.072, 0.24, pants, x, hip + 0.02, 0.16, { rx: Math.PI / 2, mat: fabric });
      b.capsule(0.058, 0.33, pants, x * 1.1, 0.29, foot - 0.03, { rx: -0.1, mat: fabric });
      b.ball(0.07, pants, x, hip + 0.012, 0.3, { seg: 12, segH: 10, mat: fabric });
      b.box(0.098, 0.075, 0.2, shoe, x * 1.12, 0.045, foot + 0.05, { r: 0.034, mat: satin });
      b.box(0.102, 0.022, 0.206, '#FAFAF8', x * 1.12, 0.014, foot + 0.05, { r: 0.009 });
    } else {
      b.capsule(0.07, 0.4, pants, x, 0.33, 0, { mat: fabric });
      b.box(0.1, 0.08, 0.205, shoe, x * 1.1, 0.046, 0.035, { r: 0.036, mat: satin });
      b.box(0.104, 0.022, 0.21, '#FAFAF8', x * 1.1, 0.014, 0.035, { r: 0.009 });
    }
  }
  b.lathe(TORSO, top, 0, hip - 0.03, 0, { mat: fabric, sz: 0.82, seg: 26 });
  b.add(new THREE.TorusGeometry(0.158, 0.02, 8, 28), fabric, shade(top, -0.05), 0, hip + 0.005, 0, { rx: Math.PI / 2, sy: 0.84 });
  b.add(new THREE.TorusGeometry(0.066, 0.02, 8, 22), fabric, shade(top, -0.04), 0, hip + 0.412, 0.004, { rx: Math.PI / 2 - 0.12 });
  b.cyl(0.055, 0.06, 0.1, skin, 0, hip + 0.44, 0, { mat: fabric });
  if (pose === 'barista') {
    b.box(0.25, 0.36, 0.03, accent, 0, hip + 0.18, 0.137, { r: 0.014, mat: fabric });
    b.box(0.13, 0.08, 0.012, shade(accent, 0.06), 0, hip + 0.12, 0.157, { r: 0.005, mat: fabric });
    b.lathe([[0.152, -0.24], [0.176, 0], [0.18, 0.04], [0.176, 0.045]], accent, 0, hip + 0.05, 0, { mat: fabric, sz: 0.86 });
    for (const s of [-1, 1]) b.rod([s * 0.09, hip + 0.35, 0.128], [s * 0.062, hip + 0.42, 0.03], 0.0095, accent, { mat: fabric });
  } else if (r() < 0.3) {
    // çizgili kazak
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.168, 0.011, 6, 28), fabric, shade(top, luminanceOf(top) > 0.55 ? -0.24 : 0.3), 0, hip + 0.09 + i * 0.075, 0, { rx: Math.PI / 2, sy: 0.83 });
  }
  const body = b.build();
  g.add(body);

  const hk = new Kit();
  head(hk, r, skin, hair, o);
  const hd = hk.build();
  hd.position.y = hip + 0.66;
  g.add(hd);

  // Kollar: omuzdan döner, dirsek sabit bükülü.
  const arms = [];
  const bend = { sip: 1.75, laptop: 1.05, read: 1.45, talk: 1.3 }[act] ?? (pose === 'barista' ? 1.05 : 0.25);
  for (const s of [-1, 1]) {
    const ak = new Kit();
    ak.capsule(0.052, 0.13, top, 0, -0.085, 0, { mat: fabric });
    const ex = 0;
    const ey = -0.18;
    const L = 0.2;
    const hx = -s * (seated ? 0.035 : 0);
    const hy = ey - Math.cos(bend) * L;
    const hz = Math.sin(bend) * L;
    ak.ball(0.053, top, ex, ey, 0, { seg: 12, segH: 10, mat: fabric });
    ak.rod([ex, ey, 0], [hx * 0.8, ey + (hy - ey) * 0.8, hz * 0.8], 0.051, top, { r2: 0.043, mat: fabric, seg: 12 });
    ak.ball(0.047, skin, hx, hy, hz, { seg: 14, segH: 10, mat: fabric });
    if (act === 'sip' && s === 1 && pose !== 'barista') cup(ak, hx - 0.005, hz + 0.055, hy - 0.02, '#FBFAF6', false);
    const arm = ak.build();
    arm.position.set(s * 0.19, hip + 0.355, 0);
    arm.rotation.z = s * 0.14;
    g.add(arm);
    arms.push(arm);
  }
  const rest = { sip: [-0.5, -0.62], laptop: [-0.62, -0.62], read: [-0.42, -0.42], talk: [-0.35, -0.5] }[act] || (pose === 'barista' ? [-0.55, -0.55] : [0, 0]);
  arms[0].rotation.x = rest[0];
  arms[1].rotation.x = rest[1];

  g.userData = { person: true, pose, act, body, head: hd, arms, rest, phase: r() * 6.283, tapAt: -10, headX: act === 'laptop' || act === 'read' ? 0.2 : 0 };
  return g;
}
function luminanceOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

// Kafenin kedisi: kıvrılmış uyur, kuyruğu oynar.
export function buildCat(r) {
  const [c, d] = [['#D98F4E', '#B9703A'], ['#4A4A52', '#34343B'], ['#EDE4D6', '#C99B62'], ['#8E8F98', '#6A6B75']][Math.floor(r() * 4)];
  const g = new THREE.Group();
  const k = new Kit();
  k.ball(0.17, c, 0, 0.1, 0, { seg: 22, segH: 16, sx: 1.25, sy: 0.66, sz: 0.95, mat: fabric });
  for (let i = -1; i <= 1; i++) k.add(new THREE.TorusGeometry(0.14, 0.012, 6, 18, 2.1), fabric, d, i * 0.075, 0.075, 0, { ry: Math.PI / 2, rx: 0, rz: 0, sy: 0.92 });
  k.ball(0.055, '#F6EFE4', 0.13, 0.03, 0.1, { seg: 12, segH: 8, sy: 0.6, sx: 1.3, mat: fabric });
  const body = k.build();
  const hk = new Kit();
  hk.ball(0.1, c, 0, 0, 0, { seg: 20, segH: 14, sy: 0.88, mat: fabric });
  for (const s of [-1, 1]) {
    hk.add(new THREE.ConeGeometry(0.036, 0.07, 4), fabric, c, s * 0.056, 0.088, -0.006, { rz: -s * 0.3, ry: 0.78 });
    hk.add(new THREE.TorusGeometry(0.014, 0.0035, 5, 10, Math.PI), matte, '#2A2426', s * 0.038, 0.005, 0.092, { rz: Math.PI });
  }
  hk.ball(0.034, '#F6EFE4', 0, -0.026, 0.078, { seg: 12, segH: 8, sy: 0.7, mat: fabric });
  hk.ball(0.009, '#D98C8C', 0, -0.012, 0.108, { seg: 8, segH: 6 });
  const hd = hk.build();
  hd.position.set(0.17, 0.13, 0.07);
  hd.rotation.y = 0.5;
  const tk = new Kit();
  tk.tube([[0, 0, 0], [-0.09, 0.0, 0.07], [-0.08, 0.0, 0.18], [0.02, 0.0, 0.215]], 0.023, d, 0, 0, 0, { mat: fabric, n: 18 });
  const tail = tk.build();
  tail.position.set(-0.17, 0.045, -0.02);
  g.add(body, hd, tail);
  g.userData = { cat: true, body, head: hd, tail, tapAt: -10 };
  return g;
}
