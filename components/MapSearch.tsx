import { useMemo, useRef, useState } from 'react';
import type { ComponentProps, ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BellButton from './BellButton';
import { tap } from '../lib/haptics';
import { useColors, useStyles } from '../lib/theme';
import type { Palette } from '../lib/theme';
import type { Venue } from '../lib/types';
import { fmtDistance, fold, peopleCount, venueTitle } from '../lib/venue';

export type Filter = 'all' | 'live' | 'near' | 'visited';
type IconName = ComponentProps<typeof Ionicons>['name'];

const FILTERS: { key: Filter; label: string; icon: IconName }[] = [
  { key: 'all', label: 'Tümü', icon: 'cafe-outline' },
  { key: 'live', label: 'Şu an dolu', icon: 'people-outline' },
  { key: 'near', label: 'Yürüme mesafesi', icon: 'walk-outline' },
  { key: 'visited', label: 'Gittiklerim', icon: 'repeat-outline' },
];

type Props = {
  venues: (Venue & { d: number })[]; // d: bana uzaklığı (m)
  filter: Filter;
  counts: Record<Filter, number>;
  onFilter: (f: Filter) => void;
  onPick: (v: Venue) => void;
  notifCount: number;
  onOpenNotifications: () => void;
};

// Haritanın üst çubuğu: kafe arama, bildirimler ve hızlı süzgeçler.
export default function MapSearch({ venues, filter, counts, onFilter, onPick, notifCount, onOpenNotifications }: Props) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);

  const results = useMemo(() => {
    const k = fold(q.trim());
    if (!k) return [];
    return venues.filter((v) => fold(venueTitle(v.name)).includes(k)).slice(0, 5);
  }, [q, venues]);

  const pick = (v: Venue) => {
    tap();
    Keyboard.dismiss();
    setQ('');
    setFocus(false);
    onPick(v);
  };

  return (
    <View>
      <View style={styles.row}>
        <Pressable style={styles.search} onPress={() => input.current?.focus()}>
          <Ionicons name="search" size={18} color={c.muted} />
          <TextInput
            ref={input}
            style={styles.input}
            placeholder="Kafe ara"
            placeholderTextColor={c.muted}
            value={q}
            onChangeText={setQ}
            onFocus={() => setFocus(true)}
            onBlur={() => setFocus(false)}
            onSubmitEditing={() => results[0] && pick(results[0])}
            returnKeyType="search"
            autoCorrect={false}
            maxLength={40}
            accessibilityLabel="Kafe ara"
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Aramayı temizle">
              <Ionicons name="close-circle" size={18} color={c.muted} />
            </Pressable>
          ) : null}
        </Pressable>
        <BellButton count={notifCount} onPress={onOpenNotifications} style={styles.bell} />
      </View>

      {q.trim() && (focus || results.length > 0) ? (
        <View style={styles.results}>
          {results.length === 0 ? (
            <Text style={styles.none}>Bu bölgede “{q.trim()}” adında kafe yok.</Text>
          ) : (
            results.map((v, i) => {
              const n = peopleCount(v);
              return (
                <Pressable key={v.id} onPress={() => pick(v)} style={({ pressed }) => [styles.result, i > 0 && styles.line, pressed && { backgroundColor: c.card2 }]}>
                  <Ionicons name="cafe-outline" size={18} color={c.accentLight} />
                  <Text style={styles.resultName} numberOfLines={1}>
                    {venueTitle(v.name)}
                  </Text>
                  <Text style={styles.resultMeta}>{n > 0 ? `${n} kişi · ` : ''}{fmtDistance(v.d)}</Text>
                </Pressable>
              );
            })
          )}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chips}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {FILTERS.map((f) => {
            const on = filter === f.key;
            if (f.key === 'visited' && counts.visited === 0 && !on) return null;
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  tap();
                  onFilter(f.key);
                }}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={f.icon} size={14} color={on ? '#FFFFFF' : c.muted} />
                <Text style={[styles.chipText, on && { color: '#FFFFFF' }]}>{f.label}</Text>
                {f.key !== 'all' ? <Text style={[styles.chipN, on && { color: 'rgba(255,255,255,0.8)' }]}>{counts[f.key]}</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (c: Palette) => {
  const float = {
    backgroundColor: c.glass,
    borderWidth: 1,
    borderColor: c.border,
    shadowColor: c.shadow,
    shadowOpacity: c.shadowOpacity * 0.6,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  } as const;
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
    search: { ...float, flex: 1, height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, gap: 9 },
    input: { flex: 1, height: 46, color: c.text, fontSize: 16, padding: 0 },
    bell: { ...float, width: 48, height: 48, borderRadius: 24 },
    chips: { marginTop: 8, marginHorizontal: 0, flexGrow: 0, overflow: 'visible' },
    chip: { ...float, shadowOpacity: c.shadowOpacity * 0.35, elevation: 3, height: 36, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13 },
    chipOn: { backgroundColor: c.scheme === 'dark' ? '#2B50CC' : '#0B1F4B', borderColor: 'transparent' },
    chipText: { color: c.text, fontSize: 13.5, fontWeight: '600' },
    chipN: { color: c.muted, fontSize: 12.5, fontWeight: '700' },
    results: { ...float, marginTop: 8, marginHorizontal: 16, borderRadius: 20, overflow: 'hidden' },
    result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, minHeight: 50 },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
    resultName: { flex: 1, color: c.text, fontSize: 15, fontWeight: '700' },
    resultMeta: { color: c.muted, fontSize: 13 },
    none: { color: c.muted, fontSize: 14, padding: 16 },
  });
};
