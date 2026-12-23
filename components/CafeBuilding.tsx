import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { ACCENTS, WALLS, normalizeLayout } from '../lib/cafeLayout';

// İzometrik küçük kafe binası. Rengi kafenin 3D profilinden gelir (haritadaki bina, kartındaki resim ve
// açılan 3D iç mekan aynı kafeye ait görünür). Haritada gidilen kafelerde çıkar; ziyaret arttıkça büyür.

export function buildingTier(visits: number): 0 | 1 | 2 | 3 {
  if (visits <= 0) return 0;
  if (visits === 1) return 1;
  if (visits < 5) return 2;
  return 3;
}

export const BUILDING_SIZE = { 1: 54, 2: 64, 3: 78 } as const;

type Props = {
  id: string; // profil yoksa renkler kimlikten türetilir
  layout?: unknown;
  tier?: 1 | 2 | 3;
  size?: number;
  selected?: boolean;
};

function tone(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function CafeBuilding({ id, layout, tier = 2, size, selected }: Props) {
  const L = normalizeLayout(layout, id);
  const wall = WALLS[L.wall];
  const accent = ACCENTS[L.accent];
  const px = size ?? BUILDING_SIZE[tier];
  const floors = tier === 3 ? 2 : 1;
  const g = `cb${L.wall}${L.accent}`;

  // Köşeler: sol (12), ön (50), sağ (88); taban 90'da. e: izometrik eğim.
  const e = 19;
  const h = floors === 2 ? 48 : 34;
  const y = 90 - h; // ön köşenin üst noktası
  // Yüzey üzerindeki nokta: u 0..1 (köşeden dışa), v aşağıdan yukarı (px)
  const l = (u: number, v: number) => `${50 - 38 * u},${90 - e * u - v}`;
  const r = (u: number, v: number) => `${50 + 38 * u},${90 - e * u - v}`;
  const quad = (f: typeof l, u0: number, u1: number, v0: number, v1: number) => `${f(u0, v0)} ${f(u1, v0)} ${f(u1, v1)} ${f(u0, v1)}`;
  const aw = 21; // tentenin üst hizası
  const stripes = 6;

  return (
    <Svg width={px} height={px} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`${g}w`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE9B8" />
          <Stop offset="1" stopColor="#FFC670" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={50} cy={88} rx={42} ry={10} fill="rgba(4,8,20,0.22)" />
      <Polygon points={`12,${90 - e} 50,90 50,${y} 12,${y - e}`} fill={tone(wall, -0.16)} />
      <Polygon points={`50,90 88,${90 - e} 88,${y - e} 50,${y}`} fill={tone(wall, 0.12)} />
      {/* çatı ve kenarı */}
      <Polygon points={`50,${y} 88,${y - e} 50,${y - 2 * e} 12,${y - e}`} fill={tone(accent, 0.16)} />
      <Polygon points={`50,${y - 3} 80,${y - e - 1} 50,${y - 2 * e + 4} 20,${y - e - 1}`} fill={tone(accent, -0.08)} />
      <Polygon points={`12,${y - e} 50,${y} 50,${y + 4} 12,${y - e + 4}`} fill={tone(accent, -0.18)} />
      <Polygon points={`50,${y} 88,${y - e} 88,${y - e + 4} 50,${y + 4}`} fill={accent} />

      {/* sol yüz: geniş vitrin */}
      <Polygon points={quad(l, 0.14, 0.86, 6, 22)} fill={tone(accent, -0.1)} />
      <Polygon points={quad(l, 0.18, 0.48, 8, 20)} fill={`url(#${g}w)`} />
      <Polygon points={quad(l, 0.53, 0.82, 8, 20)} fill={`url(#${g}w)`} />
      {/* sağ yüz: kapı ve pencere */}
      <Polygon points={quad(r, 0.14, 0.4, 0, 18)} fill={tone(accent, -0.1)} />
      <Polygon points={quad(r, 0.18, 0.36, 5, 16)} fill={`url(#${g}w)`} />
      <Polygon points={quad(r, 0.5, 0.88, 6, 18)} fill={tone(accent, -0.1)} />
      <Polygon points={quad(r, 0.54, 0.84, 8, 16)} fill={`url(#${g}w)`} />
      {floors === 2 ? (
        <G>
          {[0.16, 0.58].map((u) => (
            <G key={u}>
              <Polygon points={quad(l, u, u + 0.27, 30, 41)} fill="#BFD4F5" />
              <Polygon points={quad(r, u, u + 0.27, 30, 41)} fill="#DCE8FB" />
            </G>
          ))}
        </G>
      ) : null}
      {/* çizgili tente (sağ yüzden öne taşar) */}
      {Array.from({ length: stripes }, (_, i) => {
        const u0 = 0.06 + (i * 0.88) / stripes;
        const u1 = 0.06 + ((i + 1) * 0.88) / stripes;
        const [ax, ay] = r(u0, aw + 4).split(',').map(Number);
        const [bx, by] = r(u1, aw + 4).split(',').map(Number);
        const o = 6; // öne taşma
        return (
          <G key={i}>
            <Polygon points={`${ax},${ay} ${bx},${by} ${bx + o},${by + 9 + o * 0.5} ${ax + o},${ay + 9 + o * 0.5}`} fill={i % 2 ? '#FFFFFF' : accent} />
            <Polygon points={`${ax + o},${ay + 9 + o * 0.5} ${bx + o},${by + 9 + o * 0.5} ${bx + o},${by + 12 + o * 0.5} ${ax + o},${ay + 12 + o * 0.5}`} fill={i % 2 ? '#DDE3EE' : tone(accent, -0.25)} />
          </G>
        );
      })}

      {/* çatıdaki fincan tabelası */}
      <Circle cx={50} cy={y - e - 5} r={11} fill={selected ? '#3D6BFF' : '#FFFFFF'} />
      <Path
        d={`M44.5 ${y - e - 9} h9 v4 a4.5 4.5 0 0 1 -9 0 z M53.5 ${y - e - 8} a2.4 2.4 0 0 1 0 4.8`}
        fill="none"
        stroke={selected ? '#FFFFFF' : accent}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default memo(CafeBuilding);
