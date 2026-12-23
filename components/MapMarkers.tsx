import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import CafeBuilding, { BUILDING_SIZE, buildingTier } from './CafeBuilding';
import type { Cluster } from '../lib/cluster';
import { useColors, useStyles } from '../lib/theme';
import type { Palette } from '../lib/theme';
import type { Venue } from '../lib/types';
import { peopleCount, venueTitle } from '../lib/venue';

// Apple Haritalar işaretleri canlı görünüm olarak çizer (animasyon sürer); Google Haritalar fotoğrafını çeker,
// bu yüzden Android'de sadece değişiklik anında kısa süre izlenir ve sürekli nabız animasyonu yapılmaz.
const LIVE = Platform.OS === 'ios';

function useTracking(deps: unknown[]) {
  const [track, setTrack] = useState(true);
  useEffect(() => {
    setTrack(true);
    const t = setTimeout(() => setTrack(false), 900);
    return () => clearTimeout(t);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return track;
}

// Kafede insan varsa pinin arkasında yayılan halka.
function Pulse({ color, size }: { color: string; size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!LIVE) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(500),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: LIVE ? v.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.42, 0] }) : 0.18,
        transform: [{ scale: LIVE ? v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.75] }) : 1.35 }],
      }}
    />
  );
}

const W = 116;
const TIP = 66; // işaretin yere değdiği nokta (üstten)
const LABEL = 20;

type VenueProps = { venue: Venue; selected: boolean; here: boolean; label: boolean; onPress: (id: string) => void };

export const VenueMarker = memo(
  function VenueMarker({ venue, selected, here, label, onPress }: VenueProps) {
    const c = useColors();
    const styles = useStyles(makeStyles);
    const people = peopleCount(venue);
    const tier = buildingTier(venue.my_visits ?? 0);
    const track = useTracking([selected, here, people, tier, label, c.scheme]);

    const enter = useRef(new Animated.Value(0)).current;
    const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;
    const bump = useRef(new Animated.Value(0)).current;
    useEffect(() => {
      Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 13, bounciness: 11 }).start();
    }, [enter]);
    useEffect(() => {
      Animated.spring(lift, { toValue: selected ? 1 : 0, useNativeDriver: true, speed: 16, bounciness: 12 }).start();
    }, [selected, lift]);
    // Kişi sayısı değişince rozet kısa bir sıçrama yapar.
    const last = useRef(people);
    useEffect(() => {
      if (last.current === people) return;
      last.current = people;
      bump.setValue(1);
      Animated.spring(bump, { toValue: 0, useNativeDriver: true, speed: 12, bounciness: 16 }).start();
    }, [people, bump]);

    const height = TIP + LABEL;
    const ring = here ? c.success : selected ? c.pink : people > 0 ? c.pink : c.border;
    const title = venueTitle(venue.name);
    return (
      <Marker
        coordinate={{ latitude: venue.lat, longitude: venue.lng }}
        onPress={() => onPress(venue.id)}
        stopPropagation
        tracksViewChanges={track}
        anchor={{ x: 0.5, y: TIP / height }}
        centerOffset={{ x: 0, y: height / 2 - TIP }}
        zIndex={selected ? 30 : here ? 20 : tier > 0 ? 6 : people > 0 ? 4 : 1}
        accessibilityLabel={`${title}, ${people > 0 ? `${people} kişi burada` : 'boş'}`}
      >
        <View style={{ width: W, height, alignItems: 'center' }}>
          <Animated.View
            style={{
              height: TIP,
              width: W,
              alignItems: 'center',
              justifyContent: 'flex-end',
              transformOrigin: 'bottom',
              transform: [{ scale: Animated.multiply(enter, lift.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] })) }],
            }}
          >
            {tier > 0 ? (
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                {people > 0 ? <Pulse color={here ? c.success : c.pink} size={44} /> : null}
                <CafeBuilding id={venue.id} layout={venue.layout} tier={tier as 1 | 2 | 3} size={Math.min(66, BUILDING_SIZE[tier as 1 | 2 | 3])} selected={selected || here} />
              </View>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  {people > 0 ? <Pulse color={here ? c.success : c.pink} size={46} /> : null}
                  <View style={[styles.pin, { borderColor: ring }, selected && styles.pinOn]}>
                    <Ionicons name="cafe" size={21} color={selected ? '#FFFFFF' : c.accentLight} />
                  </View>
                </View>
                <View style={[styles.tail, { borderTopColor: selected ? c.pink : ring }]} />
              </View>
            )}
            {people > 0 ? (
              <Animated.View
                style={[
                  styles.badge,
                  { backgroundColor: here ? c.success : c.pink, transform: [{ scale: bump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] },
                ]}
              >
                <Text style={styles.badgeText}>{people}</Text>
              </Animated.View>
            ) : null}
          </Animated.View>
          {label || selected ? (
            <View style={[styles.label, selected && styles.labelOn]}>
              <Text style={[styles.labelText, selected && { color: c.text }]} numberOfLines={1}>
                {title}
              </Text>
            </View>
          ) : null}
        </View>
      </Marker>
    );
  },
  (a, b) =>
    a.selected === b.selected &&
    a.here === b.here &&
    a.label === b.label &&
    a.onPress === b.onPress &&
    a.venue.id === b.venue.id &&
    a.venue.name === b.venue.name &&
    a.venue.lat === b.venue.lat &&
    a.venue.lng === b.venue.lng &&
    a.venue.my_visits === b.venue.my_visits &&
    JSON.stringify(a.venue.layout) === JSON.stringify(b.venue.layout) &&
    peopleCount(a.venue) === peopleCount(b.venue),
);

// Birbirine çok yakın kafeler: kaç kafe ve toplam kaç kişi. Dokununca harita açılıp ayrışırlar.
export const ClusterMarker = memo(
  function ClusterMarker({ cluster, onPress }: { cluster: Cluster; onPress: (c: Cluster) => void }) {
    const c = useColors();
    const styles = useStyles(makeStyles);
    const n = cluster.venues.length;
    const size = n < 5 ? 48 : n < 10 ? 54 : 60;
    const track = useTracking([n, cluster.people, c.scheme]);
    const enter = useRef(new Animated.Value(0)).current;
    useEffect(() => {
      Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 13, bounciness: 10 }).start();
    }, [enter]);
    return (
      <Marker
        coordinate={{ latitude: cluster.lat, longitude: cluster.lng }}
        onPress={() => onPress(cluster)}
        stopPropagation
        tracksViewChanges={track}
        anchor={{ x: 0.5, y: 0.5 }}
        zIndex={10}
        accessibilityLabel={`${n} kafe, toplam ${cluster.people} kişi`}
      >
        <Animated.View style={{ width: 92, height: 92, alignItems: 'center', justifyContent: 'center', transform: [{ scale: enter }] }}>
          {cluster.people > 0 ? <Pulse color={c.pink} size={size} /> : null}
          <View style={[styles.cluster, { width: size, height: size, borderRadius: size / 2 }]}>
            <Text style={styles.clusterN}>{n}</Text>
            <Text style={styles.clusterT}>kafe</Text>
          </View>
          {cluster.people > 0 ? (
            <View style={styles.clusterPeople}>
              <Ionicons name="person" size={9} color="#fff" />
              <Text style={styles.clusterPeopleText}>{cluster.people}</Text>
            </View>
          ) : null}
        </Animated.View>
      </Marker>
    );
  },
  (a, b) => a.cluster.key === b.cluster.key && a.cluster.people === b.cluster.people && a.onPress === b.onPress,
);

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    pin: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: c.card,
      borderWidth: 2.5,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.28,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
    },
    pinOn: { backgroundColor: c.pink, borderColor: '#FFFFFF' },
    tail: {
      width: 0,
      height: 0,
      marginTop: -2,
      borderLeftWidth: 7,
      borderRightWidth: 7,
      borderTopWidth: 10,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
    },
    badge: {
      position: 'absolute',
      top: 4,
      left: W / 2 + 10,
      minWidth: 21,
      height: 21,
      borderRadius: 11,
      paddingHorizontal: 5,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: c.card,
    },
    badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
    label: { height: LABEL, justifyContent: 'center', paddingHorizontal: 7, borderRadius: 10, backgroundColor: c.scheme === 'dark' ? 'rgba(5,10,24,0.72)' : 'rgba(255,255,255,0.82)', maxWidth: W },
    labelOn: { backgroundColor: c.card },
    labelText: { color: c.scheme === 'dark' ? '#C9D2E8' : '#3A4560', fontSize: 11, fontWeight: '700' },
    cluster: {
      backgroundColor: c.scheme === 'dark' ? '#16275C' : '#0B1F4B',
      borderWidth: 2.5,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 7,
      shadowOffset: { width: 0, height: 3 },
    },
    clusterN: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', lineHeight: 19 },
    clusterT: { color: '#BCCBFF', fontSize: 9.5, fontWeight: '700', lineHeight: 11 },
    clusterPeople: {
      position: 'absolute',
      top: 12,
      left: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: c.pink,
      borderWidth: 2,
      borderColor: '#FFFFFF',
    },
    clusterPeopleText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
  });
