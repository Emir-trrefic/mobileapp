import { memo, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AnimatedButton from './AnimatedButton';
import CafeBuilding, { buildingTier } from './CafeBuilding';
import { useColors, useStyles } from '../lib/theme';
import type { Palette } from '../lib/theme';
import type { Venue } from '../lib/types';
import { fmtDistance, fmtWalk, metersToCheckIn, openDirections, peopleCount, venueTitle } from '../lib/venue';

type Props = {
  venue: Venue;
  width: number;
  gap: number;
  selected: boolean;
  distance: number; // canlı GPS'ten hesaplanan mesafe
  accuracy: number;
  here: boolean;
  busy: boolean;
  onSelect: (id: string) => void; // seçili değilse konumuna git, seçiliyse içini (3D) aç
  onCheckIn: (id: string) => void;
  onOpenVenue: () => void;
};

// Haritanın altındaki yana kayan kafe kartı.
function VenueCard({ venue, width, gap, selected, here, busy, distance, accuracy, onSelect, onCheckIn, onOpenVenue }: Props) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const left = metersToCheckIn(distance, accuracy, venue.radius_m);
  const people = peopleCount(venue);
  const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: selected ? 1 : 0, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
  }, [selected, lift]);
  const to = (v: number) => Animated.spring(press, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  return (
    <Animated.View
      style={{
        width,
        marginRight: gap,
        opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }),
        transform: [{ scale: Animated.multiply(lift.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] }), press) }],
      }}
    >
      <Pressable
        onPress={() => onSelect(venue.id)}
        onPressIn={() => to(0.98)}
        onPressOut={() => to(1)}
        style={[styles.card, selected && styles.cardOn]}
        accessibilityRole="button"
        accessibilityLabel={`${venueTitle(venue.name)}, ${fmtDistance(distance)}, ${people} kişi`}
        accessibilityHint={selected ? 'Kafenin içini 3D gösterir' : 'Haritada gösterir'}
      >
        <View style={styles.row}>
          <View style={styles.tile}>
            <CafeBuilding id={venue.id} layout={venue.layout} tier={(buildingTier(venue.my_visits ?? 0) || 2) as 1 | 2 | 3} size={58} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.row}>
              <Text style={styles.name} numberOfLines={1}>
                {venueTitle(venue.name)}
              </Text>
              {venue.is_demo ? (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>DEMO</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {here ? 'Check-in yaptın' : left === 0 ? 'Check-in mesafesindesin' : `${fmtDistance(distance)} · ${fmtWalk(distance)}`}
            </Text>
            <View style={[styles.row, { marginTop: 5 }]}>
              <View style={[styles.dot, { backgroundColor: people > 0 ? c.success : c.border }]} />
              <Text style={[styles.live, people === 0 && { color: c.muted }]} numberOfLines={1}>
                {people > 0 ? `${people} kişi burada` : 'Şu an kimse yok'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-up" size={18} color={selected ? c.accentLight : c.muted} style={{ marginLeft: 6 }} />
        </View>

        <View style={{ marginTop: 12 }}>
          {here ? (
            <AnimatedButton title="Kimler var, gör" icon="people" onPress={onOpenVenue} compact noEnter />
          ) : left === 0 ? (
            <AnimatedButton title="Check-in yap" icon="location" onPress={() => onCheckIn(venue.id)} loading={busy} compact noEnter />
          ) : (
            <AnimatedButton title="Yol tarifi al" icon="navigate" variant="soft" onPress={() => openDirections(venue)} compact noEnter />
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default memo(VenueCard);

// Kafeler gelene kadar kartın yerini tutan iskelet.
export function VenueCardSkeleton({ width }: { width: number }) {
  const styles = useStyles(makeStyles);
  const v = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View style={[styles.card, { width, marginLeft: 16 }]} accessibilityLabel="Kafeler yükleniyor">
      <Animated.View style={{ opacity: v }}>
        <View style={styles.row}>
          <View style={styles.tile} />
          <View style={{ flex: 1 }}>
            <View style={[styles.bone, { width: '62%', height: 16 }]} />
            <View style={[styles.bone, { width: '44%', marginTop: 9 }]} />
            <View style={[styles.bone, { width: '34%', marginTop: 8 }]} />
          </View>
        </View>
        <View style={[styles.bone, { height: 42, borderRadius: 14, marginTop: 12 }]} />
      </Animated.View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.glass,
      borderRadius: 24,
      borderCurve: 'continuous',
      padding: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      shadowColor: c.shadow,
      shadowOpacity: c.shadowOpacity,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },
    cardOn: { borderColor: c.accent },
    row: { flexDirection: 'row', alignItems: 'center' },
    tile: {
      width: 68,
      height: 68,
      borderRadius: 18,
      borderCurve: 'continuous',
      backgroundColor: c.card2,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 13,
    },
    name: { color: c.text, fontSize: 17.5, fontWeight: '800', letterSpacing: -0.3, flexShrink: 1 },
    meta: { color: c.muted, fontSize: 13.5, marginTop: 2 },
    dot: { width: 8, height: 8, borderRadius: 4, marginRight: 7 },
    live: { color: c.text, fontSize: 13.5, fontWeight: '600', flexShrink: 1 },
    tag: { marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: c.accentSoft },
    tagText: { color: c.accentLight, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
    bone: { height: 12, borderRadius: 6, backgroundColor: c.card2 },
  });
