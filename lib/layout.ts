import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Çentik / Dynamic Island / Android gezinme çubuğu boşlukları (telefonun kendi bildirdiği değerler).
export function useInsets() {
  const { top, bottom } = useSafeAreaInsets();
  return { top: Math.max(top, 20), bottom };
}

export const TAB_H = 60;

// Alt sekme çubuğunun ekranın altından uzaklığı.
export function useTabBarOffset() {
  const { bottom } = useInsets();
  if (Platform.OS === 'ios') return bottom > 0 ? bottom - 14 : 12;
  return bottom + 10;
}

// Ekranların içeriği sekme çubuğunun altında kalmasın diye ayırması gereken boşluk.
export function useTabBarSpace() {
  return useTabBarOffset() + TAB_H + 10;
}
