import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AO, AOSTRIP, GLOW, clearMaterials, initDecals } from './kit.js';
import { LAMPSHADE, SCREEN } from './furniture.js';
import * as TX from './textures.js';
import { WALL_H, buildCafe, moodMats, placePeople, resolve } from './cafe.js';

// 3D kafe motoru. Uygulama bu sayfayı bir kez açar ve kafeden kafeye geçerken yeniden yüklemez:
//   rast.open({id, name, people, layout, modelUrl, mood, still})   rast.update({...})   rast.mood('day'|'golden'|'night')
//   rast.pause()   rast.resume()
// Uygulamaya giden: {type:'boot'}, {type:'ready', id}, {type:'tap', what}, {type:'notice', message}, {type:'error', message}

const PAL = window.__PAL;
const post = (m) => {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m));
  else if (window.parent !== window) window.parent.postMessage(JSON.stringify(m), '*');
};

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
const maxDpr = Math.min(window.devicePixelRatio || 1, 2.5);
let dpr = maxDpr;
renderer.setPixelRatio(dpr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.035).texture;
pm.dispose();

const hemi = new THREE.HemisphereLight('#FFF6EA', '#6B5A55', 1);
const sun = new THREE.DirectionalLight('#FFE9CC', 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 5;
const rim = new THREE.DirectionalLight('#9DB4FF', 0.4);
rim.position.set(-6, 6, 9);
const warm1 = new THREE.PointLight('#FFB463', 0, 9, 1.7);
const warm2 = new THREE.PointLight('#FFB463', 0, 9, 1.7);
scene.add(hemi, sun, sun.target, rim, warm1, warm2);

// Kafenin altındaki yumuşak ışık halkası (lacivert zeminde yüzüyor hissi).
const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TX.radial(), color: '#3D6BFF', transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false }));
halo.rotation.x = -Math.PI / 2;
halo.position.y = -0.6;
scene.add(halo);
initDecals();

const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 120);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.55, zoomSpeed: 0.8, minPolarAngle: 0.55, maxPolarAngle: 1.36, minAzimuthAngle: 0.08, maxAzimuthAngle: 1.49, enabled: false });

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const outBack = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

// ------------------------------------------------------------ ışık düzeni

const MOODS = {
  day: { exp: 1.02, env: 0.27, hemi: 0.8, hs: '#FFF8EE', hg: '#8A7768', sun: 4.0, sc: '#FFEBD0', sp: [8, 10.5, 4.2], rim: 0.5, warm: 5, glow: 0.05, halo: 0.16, lamp: 0.25, sign: '#FFD592', sg: 0.1, patch: 0.4, shade: 0.35, bg: 0.24 },
  golden: { exp: 1.0, env: 0.34, hemi: 0.95, hs: '#FFE6CC', hg: '#7A5A50', sun: 2.7, sc: '#FFB877', sp: [8, 6.4, 5.5], rim: 0.5, warm: 12, glow: 0.13, halo: 0.34, lamp: 0.7, sign: '#FFD592', sg: 0.22, patch: 0.5, shade: 0.42, bg: 0.24 },
  night: { exp: 1.06, env: 0.2, hemi: 0.62, hs: '#B9C6F5', hg: '#5A4038', sun: 0.95, sc: '#C9D4FF', sp: [5, 10, 6], rim: 0.45, warm: 26, glow: 0.27, halo: 0.55, lamp: 1.25, sign: '#FFDFA6', sg: 0.42, patch: 0, shade: 0.5, bg: 0.3 },
};
let mood = 'day';
let cafe = null;
let people = null;
function applyMood() {
  const m = MOODS[mood];
  renderer.toneMappingExposure = m.exp;
  scene.environmentIntensity = m.env;
  hemi.intensity = m.hemi;
  hemi.color.set(m.hs);
  hemi.groundColor.set(m.hg);
  sun.intensity = m.sun;
  sun.color.set(m.sc);
  sun.position.set(...m.sp).multiplyScalar(1.5);
  rim.intensity = m.rim;
  warm1.intensity = warm2.intensity = m.warm;
  GLOW.opacity = m.glow;
  moodMats.HALO.opacity = m.halo;
  moodMats.SIGNGLOW.opacity = m.sg;
  moodMats.SUNPATCH.opacity = m.patch;
  AO.opacity = m.shade;
  AOSTRIP.opacity = m.shade * 0.8;
  LAMPSHADE.emissiveIntensity = m.lamp;
  SCREEN.color.set(mood === 'night' ? '#DCE7FF' : '#A9C2F5');
  halo.material.opacity = m.bg;
  if (cafe) {
    if (cafe.signMat) cafe.signMat.color.set(m.sign);
    for (const o of cafe.outMats || []) {
      o.map = TX.outside(mood);
      o.needsUpdate = true;
    }
  }
  renderer.shadowMap.needsUpdate = true;
}

// ------------------------------------------------------------ kadraj: kafe her ekran oranında tam sığar

const view = { target: new THREE.Vector3(), radius: 20 };
const HOME = { phi: 1.02, theta: 0.8 };
const v3 = new THREE.Vector3();
function dirOf(phi, theta) {
  return new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
}
function frameFor(W, D) {
  const pts = [];
  for (const x of [-W / 2 - 0.4, W / 2 + 0.25]) for (const z of [-D / 2 - 0.4, D / 2 + 1.1]) for (const y of [-0.35, WALL_H + 0.05]) if (!(y > 1 && x > 0 && z > 0)) pts.push(new THREE.Vector3(x, y, z));
  const cam = camera.clone();
  // Uzun (tam ekran) görünümde kamera biraz daha yukarıdan bakar; boş alan kalmaz.
  HOME.phi = camera.aspect < 0.72 ? 0.8 : 1.0;
  const t = new THREE.Vector3(0, 1.1, 0.3);
  const dir = dirOf(HOME.phi, HOME.theta);
  let R = 20;
  for (let it = 0; it < 14; it++) {
    cam.position.copy(t).addScaledVector(dir, R);
    cam.lookAt(t);
    cam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) {
      v3.copy(p).project(cam);
      x0 = Math.min(x0, v3.x), x1 = Math.max(x1, v3.x), y0 = Math.min(y0, v3.y), y1 = Math.max(y1, v3.y);
    }
    const s = Math.max((x1 - x0) / 1.94, (y1 - y0) / 1.86);
    R *= s;
    // ortala
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const hh = Math.tan((cam.fov * Math.PI) / 360) * R;
    t.addScaledVector(right, ((x0 + x1) / 2) * hh * cam.aspect);
    t.addScaledVector(up, ((y0 + y1) / 2) * hh);
  }
  view.target.copy(t);
  view.radius = R;
  controls.minDistance = R * 0.34;
  controls.maxDistance = R * 1.18;
}
function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

// ------------------------------------------------------------ buhar

const steam = [];
const steamMat = new THREE.SpriteMaterial({ map: TX.radial(), color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false });
function setSteam(at) {
  while (steam.length) scene.remove(steam.pop());
  at.forEach((s, i) => {
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Sprite(steamMat.clone());
      const ry = Math.atan2(s.dx, s.dz);
      m.userData = { x: s.tx + s.dx * 0.23 + Math.cos(ry) * 0.15, y: s.ty + 0.08, z: s.tz + s.dz * 0.23 - Math.sin(ry) * 0.15, o: j / 2 + i * 0.17 };
      scene.add(m);
      steam.push(m);
    }
  });
}

// ------------------------------------------------------------ kurulum

let cur = null;
let t0 = 0; // sahnenin açıldığı an (sn)
let running = false;
let intro = null;
let refit = null;
let lastInput = 0;
let gen = 0;
const now = () => performance.now() / 1000;

function dispose(root) {
  scene.remove(root);
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

async function loadModel(url, L) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const m = gltf.scene;
  const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  m.scale.setScalar(Math.max(L.W, L.D) / Math.max(size.x, size.z, 0.001));
  const bb = new THREE.Box3().setFromObject(m);
  const c = bb.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -bb.min.y, -c.z);
  m.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const root = new THREE.Group();
  root.add(m);
  root.userData.kind = 'item';
  root.userData.delay = 0.1;
  const ring = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * 6.283;
    return { x: Math.cos(a) * 2.2, z: Math.sin(a) * 2.2, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) };
  });
  return { root, L, W: L.W, D: L.D, chunks: [root], seats: [], stand: ring, tables: [], lamps: [], sways: [], cats: [], outMats: [], barista: { a: ring[0], b: ring[0] } };
}

function setPeople(count, pop) {
  const before = people ? people.list.length : 0;
  if (people) dispose(people.root);
  people = placePeople(cafe, count, cur.id);
  scene.add(people.root);
  const t = now() - t0;
  people.list.forEach((p, i) => {
    // Sadece yeni gelenler belirir; oturanlar yerinde kalır.
    p.userData.delay = pop ? 1.05 + i * 0.05 : p.userData.index >= 0 && p.userData.index >= before - 1 ? t + 0.05 : -10;
  });
  people.setting.userData.delay = pop ? 1.0 : -10;
  setSteam(people.steamAt);
}

const layoutKey = (p) => JSON.stringify([p.layout, p.modelUrl || null, p.name]);

async function open(p) {
  const my = ++gen;
  const fresh = !cafe || !cur || cur.id !== p.id || layoutKey(cur) !== layoutKey(p);
  if (p.mood) mood = p.mood;
  cur = p;
  if (fresh) {
    let next = null;
    if (p.modelUrl) {
      try {
        next = await loadModel(p.modelUrl, resolve(p.layout, PAL));
      } catch {
        post({ type: 'notice', message: 'Kafe modeli yüklenemedi, profilden çizildi.' });
      }
      if (my !== gen) return;
    }
    if (cafe) dispose(cafe.root);
    TX.clearTextures();
    clearMaterials();
    cafe = next || buildCafe(p.layout, p.name, p.id, PAL);
    scene.add(cafe.root);
    const { W, D } = cafe;
    halo.scale.set(W * 2.1, D * 2.1, 1);
    const cz = cafe.L.counter === 'back';
    warm1.position.set(cz ? -W * 0.18 : -W * 0.24, 2.35, cz ? -D * 0.22 : -D * 0.12);
    warm2.position.set(W * 0.14, 2.35, D * 0.16);
    const s = Math.max(W, D) * 0.82;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 2, far: 40 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  t0 = now();
  resize();
  frameFor(cafe.W, cafe.D);
  applyMood();
  setPeople(p.people, true);
  controls.enabled = false;
  controls.autoRotate = false;
  refit = null;
  if (p.still) {
    t0 = now() - 30;
    intro = null;
    camera.position.copy(view.target).addScaledVector(dirOf(HOME.phi, HOME.theta), view.radius);
    controls.target.copy(view.target);
    controls.enabled = true;
  } else intro = { d: 1.9 };
  lastInput = now();
  resume();
  frame();
  post({ type: 'ready', id: p.id });
}

function update(p) {
  if (!cur || !cafe) return;
  const next = { ...cur, ...p };
  if (layoutKey(next) !== layoutKey(cur)) {
    open(next);
    return;
  }
  const changed = next.people !== cur.people;
  cur = next;
  if (changed) setPeople(next.people, false);
}

// ------------------------------------------------------------ etkileşim

const ray = new THREE.Raycaster();
let down = null;
canvas.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, t: now() }));
canvas.addEventListener('pointerup', (e) => {
  if (!down || !people) return;
  const moved = Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y);
  const quick = now() - down.t < 0.35;
  down = null;
  if (moved > 8 || !quick) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
  const t = now() - t0;
  for (const h of ray.intersectObjects([...people.list, ...cafe.cats], true)) {
    let o = h.object;
    while (o && !o.userData.person && !o.userData.cat) o = o.parent;
    if (o) {
      if (t - o.userData.tapAt > 1.3) o.userData.tapAt = t;
      post({ type: 'tap', what: o.userData.cat ? 'cat' : 'person' });
      return;
    }
  }
});
controls.addEventListener('start', () => {
  lastInput = now();
  controls.autoRotate = false;
});
controls.addEventListener('end', () => (lastInput = now()));
window.addEventListener('resize', () => {
  resize();
  if (!cafe) return;
  const r0 = camera.position.distanceTo(controls.target);
  const from = controls.target.clone();
  frameFor(cafe.W, cafe.D);
  if (!intro) refit = { from, to: view.target.clone(), r0, r1: view.radius, p0: controls.getPolarAngle(), p1: HOME.phi, t: now() };
  if (running) frame();
});

// ------------------------------------------------------------ döngü

let n = 0;
let slow = 0;
let last = 0;
let swayDir = 1;

function animate(t) {
  for (const c of cafe.chunks) {
    const k = clamp01((t - c.userData.delay) / (c.userData.kind === 'walls' ? 0.7 : 0.55));
    if (c.userData.done) continue;
    if (c.userData.kind === 'walls') c.scale.y = Math.max(0.001, outCubic(k));
    else if (c.userData.kind === 'item') c.scale.setScalar(Math.max(0.001, outBack(k)));
    else if (c.userData.kind === 'lamp') {
      if (c.userData.y === undefined) c.userData.y = c.position.y;
      c.position.y = c.userData.y + (1 - outCubic(k)) * 1.6;
      c.visible = k > 0;
    } else if (c.userData.kind === 'fade') c.visible = k >= 1;
    if (k >= 1) c.userData.done = true;
  }
  for (const p of cafe.sways) p.rotation.z = Math.sin(t * 1.1 + p.userData.sway) * 0.012;
  for (const l of cafe.lamps) l.rotation.z = Math.sin(t * 0.8 + l.userData.phase) * 0.012;

  const st = people.setting;
  st.visible = t > st.userData.delay;
  for (const p of people.list) {
    const u = p.userData;
    const k = clamp01((t - u.delay) / 0.45);
    p.visible = k > 0;
    p.scale.setScalar(Math.max(0.001, outBack(k)));
    const br = Math.sin(t * 1.5 + u.phase);
    u.body.scale.y = 1 + br * 0.004;
    const tap = (t - u.tapAt) / 1.3; // dokununca el sallar
    const waving = tap >= 0 && tap <= 1;
    const wv = waving ? Math.sin(Math.PI * clamp01(tap)) ** 0.5 : 0;
    p.position.y = waving && u.pose !== 'seat' && u.pose !== 'lounge' ? Math.max(0, Math.sin(tap * Math.PI * 2)) * 0.09 : 0;
    let lookY = Math.sin(t * 0.43 + u.phase) * 0.36 + Math.sin(t * 0.17 + u.phase * 2) * 0.14;
    let a0 = u.rest[0];
    let a1 = u.rest[1];
    if (u.walk) {
      const c = (t * 0.1 + 0.15) % 1;
      const s = c < 0.4 ? 0 : c < 0.5 ? (c - 0.4) * 10 : c < 0.9 ? 1 : 1 - (c - 0.9) * 10;
      const e = s * s * (3 - 2 * s);
      const moving = s > 0 && s < 1;
      p.position.x = u.walk.a.x + (u.walk.b.x - u.walk.a.x) * e;
      p.position.z = u.walk.a.z + (u.walk.b.z - u.walk.a.z) * e;
      p.position.y += moving ? Math.abs(Math.sin(t * 9)) * 0.025 : 0;
      const dirRy = Math.atan2(u.walk.b.x - u.walk.a.x, u.walk.b.z - u.walk.a.z) + (c > 0.5 ? Math.PI : 0);
      p.rotation.y = moving ? u.baseRy + (dirRy - u.baseRy > Math.PI ? dirRy - u.baseRy - 2 * Math.PI : dirRy - u.baseRy) * 0.75 * Math.sin(Math.PI * s) : u.baseRy;
      a0 += Math.sin(t * 4) * 0.13;
      a1 -= Math.sin(t * 4 + 1) * 0.13;
      lookY *= 0.6;
    } else if (u.act === 'sip') {
      const c = Math.max(0, Math.sin(t * 0.55 + u.phase));
      const s = c > 0.72 ? Math.sin(((c - 0.72) / 0.28) * (Math.PI / 2)) : 0;
      a1 -= s * 0.62;
    } else if (u.act === 'laptop') {
      a0 += Math.sin(t * 11 + u.phase) * 0.028;
      a1 += Math.sin(t * 12.5 + u.phase) * 0.028;
      lookY *= 0.25;
    } else if (u.act === 'talk') {
      a0 -= Math.max(0, Math.sin(t * 1.7 + u.phase)) * 0.42;
      a1 -= Math.max(0, Math.sin(t * 1.3 + u.phase + 2)) * 0.36;
    } else if (u.act === 'read') lookY *= 0.3;
    u.arms[0].rotation.x = a0;
    u.arms[1].rotation.x = a1 + (-2.5 - a1) * wv;
    u.arms[1].rotation.z = 0.14 + (waving ? Math.sin(tap * 26) * 0.24 * wv + 0.14 * wv : 0);
    u.head.rotation.y = lookY * (1 - wv);
    u.head.rotation.x = u.headX * (1 - wv) + br * 0.012;
  }
  for (const c of cafe.cats) {
    const u = c.userData;
    u.body.scale.y = 1 + Math.sin(t * 1.3) * 0.025;
    u.tail.rotation.y = Math.sin(t * 0.7) * 0.2;
    const k = clamp01((t - u.tapAt) / 1.3);
    u.head.position.y = 0.13 + (k < 1 ? Math.sin(k * Math.PI) * 0.09 : 0);
    u.head.rotation.x = k < 1 ? -Math.sin(k * Math.PI) * 0.35 : 0;
  }
  for (const m of steam) {
    const u = m.userData;
    const c = (((t * 0.3 + u.o) % 1) + 1) % 1;
    m.position.set(u.x + Math.sin(c * 5 + u.o * 9) * 0.022, u.y + c * 0.32, u.z);
    m.scale.setScalar(0.06 + c * 0.13);
    m.material.opacity = t < 1.8 ? 0 : 0.24 * Math.sin(c * Math.PI);
  }
}

function frame() {
  if (!cafe || !people) return;
  const tn = now();
  const t = tn - t0;
  n++;
  if (intro) {
    const k = clamp01(t / intro.d);
    const e = outCubic(k);
    const dir = dirOf(HOME.phi - (1 - e) * 0.42, HOME.theta + (1 - e) * 0.62);
    camera.position.copy(view.target).addScaledVector(dir, view.radius * (1 + (1 - e) * 0.45));
    camera.lookAt(view.target);
    if (k >= 1) {
      intro = null;
      controls.target.copy(view.target);
      controls.enabled = true;
      controls.update();
      lastInput = tn;
    }
  } else {
    if (tn - lastInput > 4) {
      const az = controls.getAzimuthalAngle();
      if (az > 1.02) swayDir = 1;
      else if (az < 0.56) swayDir = -1;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.32 * swayDir;
    }
    if (refit) {
      const k = outCubic(clamp01((tn - refit.t) / 0.45));
      const d = dirOf(refit.p0 + (refit.p1 - refit.p0) * k, controls.getAzimuthalAngle());
      controls.target.lerpVectors(refit.from, refit.to, k);
      camera.position.copy(controls.target).addScaledVector(d, refit.r0 + (refit.r1 - refit.r0) * k);
      if (k >= 1) refit = null;
    }
    controls.update();
  }
  animate(t);
  if (t < 3 || n % 3 === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
}

function loop(ms) {
  if (!running) return;
  requestAnimationFrame(loop);
  // Dokunulmuyorsa pil için 30 kare/sn yeter.
  const idle = !intro && !refit && now() - lastInput > 6;
  if (idle && ms - last < 30) return;
  const dt = ms - last;
  last = ms;
  frame();
  // Yavaş telefonda çözünürlük kademeli düşürülür.
  if (!idle && !document.hidden) {
    slow = dt > 27 && dt < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && dpr > 1.25) {
      dpr = Math.max(1.25, dpr - 0.35);
      renderer.setPixelRatio(dpr);
      resize();
      slow = 0;
    }
  }
}
function resume() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}
function pause() {
  running = false;
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  post({ type: 'lost' });
});

window.rast = {
  open: (p) => open(p).catch((e) => post({ type: 'error', message: String((e && e.stack) || e) })),
  update,
  pause,
  resume,
  mood: (m) => {
    if (!MOODS[m] || m === mood) return;
    mood = m;
    applyMood();
    if (!running) frame();
  },
  // sadece geliştirme / test için
  _debug: { scene, renderer, camera, controls, view, frame, setTime: (s) => (t0 = now() - s) },
};
post({ type: 'boot' });
