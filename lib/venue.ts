import { Linking, Platform } from 'react-native';

// Uygulamada sadece kafeler var.
export function categoryIcon(_key?: string | null): 'cafe' {
  return 'cafe';
}

export function fmtDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export function fmtRemaining(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h} sa ${m} dk`;
  return `${m} dk`;
}

// Demo kafelerin adındaki "Demo · " önekini gösterirken kaldırır (DEMO etiketi ayrıca gösterilir).
export function venueTitle(name: string): string {
  return name.replace(/^Demo · /, '');
}

// Kafede şu an kaç kişi var: gerçek check-in'ler + (demo kafede) örnek kişiler.
// 007 henüz çalıştırılmadıysa demo kafeler için kimliğinden sabit bir sayı türetilir.
export function peopleCount(v: { id: string; active_count: number; is_demo?: boolean; demo_people?: number }): number {
  if (!v.is_demo) return v.active_count;
  if (typeof v.demo_people === 'number') return v.active_count + v.demo_people;
  let h = 0;
  for (let i = 0; i < v.id.length; i++) h = (h * 31 + v.id.charCodeAt(i)) >>> 0;
  return v.active_count + 1 + (h % 9);
}

// Yürüme süresi: kuş uçuşu mesafe + sokak payı, dakikada ~80 m.
export function walkMinutes(m: number): number {
  return Math.max(1, Math.round((m * 1.3) / 80));
}

export function fmtWalk(m: number): string {
  const min = walkMinutes(m);
  return min > 90 ? fmtDistance(m) : `${min} dk yürüme`;
}

// Check-in kuralı (sunucuyla aynı): yarıçap + en fazla 25 m GPS payı.
export function metersToCheckIn(distance: number, accuracy: number, radius: number): number {
  return Math.max(0, Math.round(distance - Math.min(accuracy, 25) - radius));
}

// Kafenin doluluğu: oturma kapasitesine göre kısa bir söz.
export function busyLabel(people: number, capacity: number): string {
  if (people === 0) return 'Boş';
  const k = people / Math.max(1, capacity);
  return k < 0.34 ? 'Sakin' : k < 0.7 ? 'Hareketli' : 'Kalabalık';
}

// Telefonun harita uygulamasında yürüyerek yol tarifi.
export function openDirections(v: { lat: number; lng: number; name: string }): Promise<unknown> {
  const at = `${v.lat},${v.lng}`;
  const web = `https://www.google.com/maps/dir/?api=1&destination=${at}&travelmode=walking`;
  const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${at}&dirflg=w` : `google.navigation:q=${at}&mode=w`;
  return Linking.openURL(url).catch(() => Linking.openURL(web));
}

// Aramada büyük/küçük harf ve Türkçe harf farkı gözetilmez ("kose" → "Köşe").
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
