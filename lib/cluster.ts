import type { Region } from 'react-native-maps';
import type { Venue } from './types';
import { peopleCount } from './venue';

export type Cluster = { key: string; lat: number; lng: number; venues: Venue[]; people: number };
export type MapItem = { type: 'venue'; venue: Venue } | { type: 'cluster'; cluster: Cluster };

// Ekranda birbirine değecek kadar yakın kafeleri tek işarette toplar.
// keep: hiçbir zaman gruba girmeyen kafeler (seçili olan, check-in yapılan).
export function clusterVenues(venues: Venue[], region: Region | null, width: number, height: number, keep: (string | null | undefined)[]): MapItem[] {
  if (!region || venues.length < 2) return venues.map((venue) => ({ type: 'venue', venue }));
  const px = width / region.longitudeDelta;
  const py = height / region.latitudeDelta;
  const R = 58; // pt
  const alone = new Set(keep.filter(Boolean) as string[]);
  const groups: { x: number; y: number; list: Venue[] }[] = [];
  const out: MapItem[] = [];
  // Kalabalık kafe grubun merkezi olur; sıralama sabit olduğu için işaretler yenilemede zıplamaz.
  const sorted = [...venues].sort((a, b) => peopleCount(b) - peopleCount(a) || (a.id < b.id ? -1 : 1));
  for (const v of sorted) {
    if (alone.has(v.id)) {
      out.push({ type: 'venue', venue: v });
      continue;
    }
    const x = v.lng * px;
    const y = v.lat * py;
    const g = groups.find((q) => Math.hypot(q.x - x, q.y - y) < R);
    if (g) g.list.push(v);
    else groups.push({ x, y, list: [v] });
  }
  for (const g of groups) {
    if (g.list.length === 1) {
      out.push({ type: 'venue', venue: g.list[0] });
      continue;
    }
    const n = g.list.length;
    out.push({
      type: 'cluster',
      cluster: {
        key: g.list.map((v) => v.id).sort().join('|'),
        lat: g.list.reduce((s, v) => s + v.lat, 0) / n,
        lng: g.list.reduce((s, v) => s + v.lng, 0) / n,
        venues: g.list,
        people: g.list.reduce((s, v) => s + peopleCount(v), 0),
      },
    });
  }
  return out;
}

// Gruptaki kafelerin tamamını gösteren alan.
export function regionOf(venues: Venue[], pad = 1.8): Region {
  const lats = venues.map((v) => v.lat);
  const lngs = venues.map((v) => v.lng);
  const a = Math.min(...lats);
  const b = Math.max(...lats);
  const c = Math.min(...lngs);
  const d = Math.max(...lngs);
  return {
    latitude: (a + b) / 2,
    longitude: (c + d) / 2,
    latitudeDelta: Math.max(0.0022, (b - a) * pad),
    longitudeDelta: Math.max(0.0022, (d - c) * pad),
  };
}
