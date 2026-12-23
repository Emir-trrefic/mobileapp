import * as THREE from 'three';

// Dokuların hepsi kodla (canvas) çizilir: indirilecek görsel yok, her kafenin rengine göre üretilir.

export function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // İlk birkaç değer benzer tohumlarda birbirine yakın çıkar; ısındır.
  const next = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  for (let i = 0; i < 6; i++) next();
  return next;
}

const tmp = new THREE.Color();
export function shade(hex, dl, ds = 0) {
  tmp.set(hex).offsetHSL(0, ds, dl);
  return '#' + tmp.getHexString();
}
export function mix(a, b, k) {
  return '#' + tmp.set(a).lerp(new THREE.Color(b), k).getHexString();
}
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const cache = new Map();
function make(key, w, h, draw, opts = {}) {
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

// Kafe değişince eski dokular bellekten atılsın.
export function clearTextures(keep = 40) {
  if (cache.size <= keep) return;
  for (const [k, t] of cache) {
    if (k[0] === '_') continue; // ortak dokular kalır
    t.dispose();
    cache.delete(k);
  }
}

function grain(g, x, y, w, h, horizontal, r, dark, n) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.strokeStyle = dark;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.05 + r() * 0.13;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    if (horizontal) {
      const yy = y + r() * h;
      g.moveTo(x, yy);
      g.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 8, x + w * 0.6, yy + (r() - 0.5) * 8, x + w, yy + (r() - 0.5) * 5);
    } else {
      const xx = x + r() * w;
      g.moveTo(xx, y);
      g.bezierCurveTo(xx + (r() - 0.5) * 8, y + h * 0.3, xx + (r() - 0.5) * 8, y + h * 0.6, xx + (r() - 0.5) * 5, y + h);
    }
    g.stroke();
  }
  g.restore();
}

function plank(g, x, y, w, h, horizontal, base, r) {
  g.globalAlpha = 1;
  g.fillStyle = shade(base, (r() - 0.5) * 0.085, (r() - 0.5) * 0.06);
  g.fillRect(x, y, w, h);
  grain(g, x, y, w, h, horizontal, r, shade(base, -0.22), Math.round((horizontal ? h : w) / 4));
  g.globalAlpha = 0.5;
  g.strokeStyle = shade(base, -0.24);
  g.lineWidth = 2;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.globalAlpha = 0.16;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + 2, y + h - 3);
  g.lineTo(x + 2, y + 2.5);
  g.lineTo(x + w - 3, y + 2.5);
  g.stroke();
}

// Balıksırtı parke (1 karo ≈ 1,9 m).
export function herringbone(base) {
  return make('herr' + base, 1024, 1024, (g) => {
    const r = rng('h' + base);
    const u = 64;
    const n = 4;
    const N = 16;
    for (let y = 0; y < N; y++) {
      for (let k = 0; k < N / (2 * n); k++) {
        const seed = () => rng(`${y}:${k}:h${base}`);
        const x0 = (y + k * 2 * n) % N;
        plank(g, x0 * u, y * u, n * u, u, true, base, seed());
        if (x0 + n > N) plank(g, (x0 - N) * u, y * u, n * u, u, true, base, seed());
      }
    }
    for (let x = 0; x < N; x++) {
      for (let k = 0; k < N / (2 * n); k++) {
        const seed = () => rng(`${x}:${k}:v${base}`);
        const y0 = (((x - (2 * n - 1) + k * 2 * n) % N) + N) % N;
        plank(g, x * u, y0 * u, u, n * u, false, base, seed());
        if (y0 + n > N) plank(g, x * u, (y0 - N) * u, u, n * u, false, base, seed());
      }
    }
    r();
  }, { repeat: [1 / 1.9, 1 / 1.9] });
}

// Düz tahta zemin (1 karo ≈ 2,4 m).
export function planks(base) {
  return make('plank' + base, 1024, 1024, (g) => {
    const rows = 14;
    const h = 1024 / rows;
    for (let i = 0; i < rows; i++) {
      const r = rng(`${i}${base}`);
      let x = -Math.floor(r() * 500);
      const start = x;
      while (x < start + 1024) {
        const w = Math.min(320 + r() * 300, start + 1024 - x);
        const s = `${i}:${Math.round(x)}`;
        plank(g, x, i * h, w, h, true, base, rng(s));
        plank(g, x + 1024, i * h, w, h, true, base, rng(s));
        x += w;
      }
    }
  }, { repeat: [1 / 2.4, 1 / 2.4] });
}

export function tiles(base) {
  return make('tile' + base, 1024, 1024, (g) => {
    const n = 4;
    const s = 1024 / n;
    const alt = luminance(base) > 0.6 ? mix(base, '#3A4255', 0.72) : shade(base, 0.2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const r = rng(`${i}${j}${base}`);
        const c = (i + j) % 2 ? base : alt;
        g.fillStyle = shade(c, (r() - 0.5) * 0.03);
        g.fillRect(i * s, j * s, s, s);
        // hafif mermer damarı
        g.strokeStyle = (i + j) % 2 ? shade(c, -0.09) : shade(c, 0.12);
        for (let k = 0; k < 4; k++) {
          g.globalAlpha = 0.1 + r() * 0.2;
          g.lineWidth = 1 + r() * 2;
          g.save();
          g.beginPath();
          g.rect(i * s, j * s, s, s);
          g.clip();
          g.beginPath();
          g.moveTo(i * s + r() * s, j * s);
          g.bezierCurveTo(i * s + r() * s, j * s + s * 0.4, i * s + r() * s, j * s + s * 0.6, i * s + r() * s, j * s + s);
          g.stroke();
          g.restore();
        }
        g.globalAlpha = 1;
        g.strokeStyle = shade(base, -0.16);
        g.lineWidth = 4;
        g.strokeRect(i * s, j * s, s, s);
      }
  }, { repeat: [1 / 2.2, 1 / 2.2] });
}

export function wood(base) {
  return make('wood' + base, 512, 512, (g) => {
    const r = rng('w' + base);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.12;
      g.fillStyle = r() < 0.5 ? shade(base, 0.06) : shade(base, -0.07);
      const y = r() * 512;
      g.fillRect(0, y, 512, 20 + r() * 60);
    }
    grain(g, 0, 0, 512, 512, true, r, shade(base, -0.2), 130);
  }, { repeat: [1, 1] });
}

export function marble(base = '#F3F1EC') {
  return make('marble' + base, 512, 512, (g) => {
    const r = rng('m' + base);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = shade(base, -0.2 - r() * 0.15, -0.1);
      g.globalAlpha = 0.07 + r() * 0.2;
      g.lineWidth = 0.6 + r() * 3.4;
      let x = r() * 512;
      let y = -20;
      g.beginPath();
      g.moveTo(x, y);
      while (y < 540) {
        x += (r() - 0.42) * 70;
        y += 22 + r() * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, { repeat: [1, 1] });
}

export function terrazzo(base) {
  return make('terr' + base, 512, 512, (g) => {
    const r = rng('t' + base);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const cols = ['#C98F6B', '#7F8FA8', '#E8E2D6', '#4C5366', '#D9B9A0', '#9FB2A0'];
    for (let i = 0; i < 420; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const s = 3 + r() * r() * 17;
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.globalAlpha = 0.85;
      g.beginPath();
      const k = 4 + Math.floor(r() * 3);
      const a0 = r() * 6;
      for (let j = 0; j < k; j++) {
        const a = a0 + (j / k) * Math.PI * 2;
        const q = s * (0.6 + r() * 0.5);
        g[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      g.fill();
    }
  }, { repeat: [1, 1] });
}

// Tuğla (1 karo ≈ 1,5 m); ikinci çıktı kabartma haritası.
function drawBrick(g, base, data) {
  const rows = 16;
  const cols = 6;
  const h = 1024 / rows;
  const w = 1024 / cols;
  g.fillStyle = data ? '#303030' : mix(base, '#CFC6BA', 0.55);
  g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j <= cols; j++) {
      const r = rng(`b${i}:${j % cols}`);
      const x = j * w - (i % 2 ? w / 2 : 0);
      g.fillStyle = data ? `hsl(0,0%,${62 + r() * 30}%)` : shade(base, (r() - 0.5) * 0.13, (r() - 0.5) * 0.12);
      g.beginPath();
      g.roundRect(x + 4, i * h + 4, w - 8, h - 8, 5);
      g.fill();
      if (!data)
        for (let k = 0; k < 9; k++) {
          g.globalAlpha = 0.1;
          g.fillStyle = r() < 0.5 ? '#000' : '#fff';
          g.beginPath();
          g.arc(x + 10 + r() * (w - 20), i * h + 8 + r() * (h - 16), 1 + r() * 4, 0, 7);
          g.fill();
          g.globalAlpha = 1;
        }
    }
}
export const brick = (base) => make('brick' + base, 1024, 1024, (g) => drawBrick(g, base, false), { repeat: [1 / 1.5, 1 / 1.5] });
export const brickBump = () => make('_brickB', 1024, 1024, (g) => drawBrick(g, '#888888', true), { repeat: [1 / 1.5, 1 / 1.5], data: true });

export function plaster(base) {
  return make('plaster' + base, 512, 512, (g) => {
    const r = rng('p' + base);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const s = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      const c = r() < 0.5 ? '255,255,255' : '60,40,30';
      gr.addColorStop(0, `rgba(${c},0.022)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }, { repeat: [1 / 3, 1 / 3] });
}

export function paving() {
  return make('_paving', 512, 512, (g) => {
    g.fillStyle = '#3F4A66';
    g.fillRect(0, 0, 512, 512);
    const n = 4;
    const s = 512 / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= n; j++) {
        const r = rng(`pv${i}${j % n}`);
        const y = j * s - (i % 2 ? s / 2 : 0);
        g.fillStyle = shade('#6E7A98', (r() - 0.5) * 0.07);
        g.beginPath();
        g.roundRect(i * s + 3, y + 3, s - 6, s - 6, 8);
        g.fill();
      }
  }, { repeat: [1 / 1.6, 1 / 1.6] });
}

// Kilim: köşeli motifler, vurgu renginden türeyen palet.
export function kilim(accent) {
  return make('kilim' + accent, 768, 512, (g, W, H) => {
    const cream = '#EFE3CC';
    const red = '#A4473A';
    const mustard = '#D9A441';
    const teal = '#2F6F68';
    const cols = [accent, red, mustard, teal, cream];
    g.fillStyle = red;
    g.fillRect(0, 0, W, H);
    g.fillStyle = cream;
    g.fillRect(22, 22, W - 44, H - 44);
    g.fillStyle = accent;
    g.fillRect(36, 36, W - 72, H - 72);
    const zig = (y, c, amp, step) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(36, y);
      for (let x = 36, k = 0; x <= W - 36; x += step, k++) g.lineTo(x, y + (k % 2 ? amp : 0));
      g.lineTo(W - 36, y - 14);
      g.lineTo(36, y - 14);
      g.fill();
    };
    zig(64, mustard, 20, 29);
    g.save();
    g.translate(0, H);
    g.scale(1, -1);
    zig(64, mustard, 20, 29);
    g.restore();
    const dia = (x, y, a, b, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x - a, y);
      g.lineTo(x, y - b);
      g.lineTo(x + a, y);
      g.lineTo(x, y + b);
      g.fill();
    };
    for (let i = 0; i < 4; i++) {
      const x = 36 + ((W - 72) * (i + 0.5)) / 4;
      dia(x, H / 2, 84, 150, cols[(i + 1) % 4]);
      dia(x, H / 2, 64, 112, cream);
      dia(x, H / 2, 46, 80, cols[(i + 2) % 4]);
      dia(x, H / 2, 24, 42, mustard);
      dia(x, H / 2, 10, 18, red);
    }
    const r = rng('k');
    g.globalAlpha = 0.09;
    for (let y = 0; y < H; y += 3) {
      g.fillStyle = r() < 0.5 ? '#000' : '#fff';
      g.fillRect(0, y, W, 1.4);
    }
  });
}

export function plainRug(accent) {
  return make('rug' + accent, 512, 512, (g) => {
    const base = mix(accent, '#EFE6D8', 0.72);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = mix(accent, '#EFE6D8', 0.15);
    g.lineWidth = 14;
    g.beginPath();
    g.arc(256, 256, 222, 0, 7);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(256, 256, 200, 0, 7);
    g.stroke();
    const r = rng('r');
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = 0.09;
      g.fillStyle = r() < 0.5 ? '#000' : '#fff';
      g.fillRect(r() * 512, r() * 512, 2, 5);
    }
  });
}

const CHALK = '"Avenir Next","Trebuchet MS","Segoe UI",sans-serif';
const SERIF = '"RastSerif","Georgia","Noto Serif",serif';

const MENUS = [
  ['Kahve', [['Türk kahvesi', '90'], ['Filtre kahve', '110'], ['Americano', '115'], ['Latte', '135'], ['Flat white', '140']]],
  ['Soğuk', [['Cold brew', '145'], ['Buzlu latte', '145'], ['Limonata', '120'], ['Ayran', '60']]],
  ['Fırından', [['Kruvasan', '120'], ['San Sebastian', '190'], ['Simit', '40'], ['Kurabiye', '70']]],
];
export function menuBoard(i) {
  return make('_menu' + i, 420, 512, (g, W, H) => {
    g.fillStyle = '#1B2130';
    g.fillRect(0, 0, W, H);
    const r = rng('mb' + i);
    for (let k = 0; k < 26; k++) {
      g.globalAlpha = 0.03;
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(r() * W, r() * H, 40 + r() * 80, 8 + r() * 24, r() * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    const [title, items] = MENUS[i % MENUS.length];
    g.fillStyle = '#F6EBD6';
    g.textAlign = 'center';
    g.font = `italic 600 58px ${SERIF}`;
    g.fillText(title, W / 2, 86);
    g.strokeStyle = '#D9A441';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(W / 2 - 50, 112);
    g.lineTo(W / 2 + 50, 112);
    g.stroke();
    // Fiyat yazılmaz: gerçek kafenin fiyatı sanılmasın.
    g.fillStyle = '#E3E7F0';
    g.font = `500 35px ${CHALK}`;
    items.forEach(([n], k) => g.fillText(n, W / 2, 182 + k * 66));
  });
}

// Kafenin adı: duvarda ışıklı yazı.
export function signText(name, dark) {
  return make('sign' + dark + name, 1024, 220, (g, W, H) => {
    let size = 128;
    const f = () => (g.font = `italic 600 ${size}px ${SERIF}`);
    f();
    while (g.measureText(name).width > W - 90 && size > 46) {
      size -= 4;
      f();
    }
    let text = name;
    while (g.measureText(text).width > W - 60 && text.length > 6) text = text.slice(0, -2).trim() + '…';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#FFFFFF';
    g.fillText(text, W / 2, H / 2 + 4);
  });
}

export function sandwichBoard(name) {
  return make('aboard' + name, 360, 560, (g, W, H) => {
    g.fillStyle = '#1B2130';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#F6EBD6';
    g.textAlign = 'center';
    g.font = `italic 600 62px ${SERIF}`;
    g.fillText('Hoş', W / 2, 116);
    g.fillText('geldin', W / 2, 182);
    // fincan çizimi
    g.strokeStyle = '#F6EBD6';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(108, 300);
    g.lineTo(228, 300);
    g.lineTo(220, 372);
    g.quadraticCurveTo(168, 416, 116, 372);
    g.closePath();
    g.moveTo(228, 316);
    g.quadraticCurveTo(280, 320, 224, 366);
    g.moveTo(92, 424);
    g.lineTo(246, 424);
    g.stroke();
    g.strokeStyle = '#D9A441';
    g.lineWidth = 6;
    for (const x of [138, 168, 198]) {
      g.beginPath();
      g.moveTo(x, 276);
      g.bezierCurveTo(x - 14, 258, x + 14, 246, x, 226);
      g.stroke();
    }
    g.fillStyle = '#D9A441';
    g.font = `600 34px ${CHALK}`;
    g.fillText('kahve hazır', W / 2, 500);
  });
}

// Duvar tabloları: soyut, özgün çizimler.
export function poster(i, accent) {
  return make('post' + i + accent, 360, 480, (g, W, H) => {
    const cream = '#F3EADB';
    g.fillStyle = cream;
    g.fillRect(0, 0, W, H);
    const a = accent;
    const warm = '#C9654A';
    const sun = '#E0A73C';
    if (i % 4 === 0) {
      g.fillStyle = sun;
      g.beginPath();
      g.arc(W * 0.62, 150, 74, 0, 7);
      g.fill();
      [mix(a, cream, 0.55), mix(a, cream, 0.3), a].forEach((c, k) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, H);
        g.lineTo(0, 260 + k * 62);
        g.bezierCurveTo(W * 0.3, 190 + k * 66, W * 0.55, 330 + k * 50, W, 230 + k * 74);
        g.lineTo(W, H);
        g.fill();
      });
    } else if (i % 4 === 1) {
      g.fillStyle = a;
      g.beginPath();
      g.moveTo(96, 220);
      g.lineTo(256, 220);
      g.quadraticCurveTo(250, 340, 176, 344);
      g.quadraticCurveTo(102, 340, 96, 220);
      g.fill();
      g.strokeStyle = a;
      g.lineWidth = 18;
      g.beginPath();
      g.arc(264, 264, 30, -1.4, 1.7);
      g.stroke();
      g.fillStyle = warm;
      g.beginPath();
      g.ellipse(176, 372, 116, 15, 0, 0, 7);
      g.fill();
      g.strokeStyle = sun;
      g.lineWidth = 10;
      g.lineCap = 'round';
      for (const x of [140, 176, 212]) {
        g.beginPath();
        g.moveTo(x, 192);
        g.bezierCurveTo(x - 24, 160, x + 24, 140, x, 104);
        g.stroke();
      }
    } else if (i % 4 === 2) {
      const cs = [a, warm, sun, mix(a, cream, 0.5)];
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 3; x++) {
          g.fillStyle = cs[(x * 2 + y) % 4];
          g.beginPath();
          g.moveTo(30 + x * 100, 40 + y * 100);
          g.arc(30 + x * 100, 40 + y * 100, 96, 0, Math.PI / 2);
          g.fill();
        }
    } else {
      g.strokeStyle = mix(a, '#1E1A19', 0.2);
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(W / 2, 430);
      g.bezierCurveTo(W / 2 - 20, 300, W / 2 + 30, 200, W / 2, 60);
      g.stroke();
      for (let k = 0; k < 9; k++) {
        const y = 390 - k * 38;
        const s = k % 2 ? 1 : -1;
        g.fillStyle = k % 3 ? mix(a, '#6F9A7A', 0.6) : warm;
        g.save();
        g.translate(W / 2, y);
        g.rotate(s * 0.9);
        g.beginPath();
        g.ellipse(0, -46, 19, 48, 0, 0, 7);
        g.fill();
        g.restore();
      }
    }
  });
}

// Pencereden görünen dışarısı: gökyüzü, uzak şehir silüeti, ağaçlar.
export function outside(mood) {
  return make('_out' + mood, 512, 512, (g, W, H) => {
    const sky = { day: ['#8FC4F2', '#E7F3FC'], golden: ['#F2A65E', '#FCE3BD'], night: ['#0C1536', '#2A3A78'] }[mood];
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, sky[0]);
    gr.addColorStop(0.75, sky[1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    const r = rng('city');
    const far = { day: '#B7CBE0', golden: '#D9965F', night: '#1B2753' }[mood];
    const near = { day: '#93ADC9', golden: '#B7713F', night: '#121B3E' }[mood];
    for (const [c, base, hh] of [[far, 330, 120], [near, 390, 110]]) {
      let x = -10;
      while (x < W) {
        const w = 34 + r() * 46;
        const h = 30 + r() * hh;
        g.fillStyle = c;
        g.fillRect(x, base - h, w, H);
        if (mood === 'night')
          for (let k = 0; k < 7; k++) {
            g.fillStyle = r() < 0.5 ? '#FFD88A' : '#9DB4FF';
            g.globalAlpha = 0.8;
            g.fillRect(x + 6 + r() * (w - 14), base - h + 8 + r() * h, 5, 6);
            g.globalAlpha = 1;
          }
        x += w + 2;
      }
    }
    const tree = { day: '#6FA274', golden: '#8C7A3E', night: '#0E1A35' }[mood];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = shade(tree, (r() - 0.5) * 0.08);
      g.beginPath();
      g.arc(i * 64 + r() * 30, 470 + r() * 24, 50 + r() * 26, 0, 7);
      g.fill();
    }
  });
}

export function radial() {
  return make('_radial', 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.62)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
}

// Köşe gölgesi: duvar dibinden içeri doğru sönen şerit (alt kenar koyu).
export function strip() {
  return make('_strip', 8, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.3, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 8, 128);
  });
}

export function latte() {
  return make('_latte', 64, 64, (g) => {
    g.fillStyle = '#7A4A2B';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#F1DFC4';
    g.beginPath();
    g.moveTo(32, 50);
    g.bezierCurveTo(4, 32, 18, 10, 32, 24);
    g.bezierCurveTo(46, 10, 60, 32, 32, 50);
    g.fill();
  });
}
