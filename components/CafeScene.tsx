import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { Animated, BackHandler, Easing, LayoutAnimation, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AnimatedButton from './AnimatedButton';
import Cafe3D from './Cafe3D';
import { CAFE_BG, moodNow } from '../lib/cafe3dHtml';
import type { Mood } from '../lib/cafe3dHtml';
import { layoutCapacity, normalizeLayout } from '../lib/cafeLayout';
import { tap } from '../lib/haptics';
import { useInsets } from '../lib/layout';
import type { Venue } from '../lib/types';
import { busyLabel, fmtDistance, fmtWalk, metersToCheckIn, openDirections, peopleCount, venueTitle } from '../lib/venue';

type Props = {
  venue: Venue | null; // null: kapalı (3D motor arkada hazır bekler)
  visible: boolean; // harita sekmesi görünür mü
  distance: number;
  accuracy: number;
  here: boolean;
  busy: boolean;
  onClose: () => void;
  onCheckIn: () => void;
  onOpenVenue: () => void;
};

type IconName = ComponentProps<typeof Ionicons>['name'];

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={14} color="#A9BEFF" />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

// Kafenin içi: haritanın üstünde alttan açılan kart. Tutamaçtan yukarı çekince tam ekran olur, aşağı çekince kapanır.
// O an kafede kaç kişi varsa o kadar örnek karakter oturur (kimseyi temsil etmez).
export default function CafeScene({ venue, visible, distance, accuracy, here, busy, onClose, onCheckIn, onOpenVenue }: Props) {
  const insets = useInsets();
  const { height: screenH } = useWindowDimensions();
  const open = useRef(new Animated.Value(0)).current; // 0: kapalı, 1: açık
  const drag = useRef(new Animated.Value(0)).current;
  const [expanded, setExpanded] = useState(false);
  const [shown, setShown] = useState<Venue | null>(null);
  const [closing, setClosing] = useState(false);
  const [mood, setMood] = useState<Mood>(moodNow);
  const hint = useRef(new Animated.Value(0)).current;
  const hinted = useRef(false);

  // Aynı kafenin güncel hali (kişi sayısı) gelince bilgiler tazelenir.
  useEffect(() => {
    if (venue) setShown(venue);
  }, [venue]);

  useEffect(() => {
    if (venue) {
      setClosing(false);
      setExpanded(false);
      setMood(moodNow());
      drag.setValue(0);
      Animated.spring(open, { toValue: 1, useNativeDriver: true, speed: 15, bounciness: 4 }).start();
    } else if (shown) {
      setClosing(true);
      Animated.timing(open, { toValue: 0, duration: 230, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return;
        setShown(null);
        setClosing(false);
      });
    }
  }, [venue?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Android geri tuşu haritaya döner.
  useEffect(() => {
    if (!venue) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [venue, onClose]);

  const setSize = (big: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
    setExpanded(big);
  };

  // Tutamaç / başlık sürükleme.
  const ref = useRef({ expanded, onClose, setSize });
  ref.current = { expanded, onClose, setSize };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(g.dy > 0 ? g.dy : g.dy * 0.25),
        onPanResponderRelease: (_, g) => {
          const { expanded: big, onClose: close, setSize: size } = ref.current;
          if (g.dy > 110 || g.vy > 0.9) {
            tap();
            if (big && g.vy < 1.6 && g.dy < 320) size(false);
            else close();
          } else if (!big && (g.dy < -50 || g.vy < -0.7)) {
            tap();
            size(true);
          }
          Animated.spring(drag, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [drag],
  );

  // Kullanım ipucu sadece ilk açılışta birkaç saniye görünür.
  const showHint = () => {
    if (hinted.current) return;
    hinted.current = true;
    Animated.sequence([
      Animated.timing(hint, { toValue: 1, duration: 300, delay: 1600, useNativeDriver: true }),
      Animated.timing(hint, { toValue: 0, duration: 400, delay: 3400, useNativeDriver: true }),
    ]).start();
  };

  const layout = useMemo(() => (shown ? normalizeLayout(shown.layout, shown.id) : null), [shown?.id, JSON.stringify(shown?.layout ?? null)]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = shown ? peopleCount(shown) : 0;
  const title = shown ? venueTitle(shown.name) : '';
  const cafe = useMemo(
    () => (shown && layout ? { id: shown.id, name: title, people: count, layout, modelUrl: shown.model_url } : null),
    [shown?.id, title, count, layout, shown?.model_url], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const sheetH = expanded ? screenH : Math.round(Math.min(screenH * 0.74, 660));
  const left = shown ? metersToCheckIn(distance, accuracy, shown.radius_m) : 0;
  const visits = shown?.my_visits ?? 0;

  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]} pointerEvents={shown && !closing ? 'box-none' : 'none'}>
      {/* Üstte kalan harita: hafif karartılır, dokununca kart kapanır */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: open }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Haritaya dön" />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          expanded && styles.sheetFull,
          {
            height: sheetH,
            transform: [{ translateY: Animated.add(open.interpolate({ inputRange: [0, 1], outputRange: [sheetH + 40, 0] }), drag) }],
          },
        ]}
        accessibilityViewIsModal={Boolean(shown)}
      >
        <View style={[styles.header, expanded && { paddingTop: insets.top + 2 }]} {...pan.panHandlers}>
          <View style={styles.grab} />
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {title}
                </Text>
                {shown?.is_demo ? (
                  <View style={styles.demoTag}>
                    <Text style={styles.demoTagText}>DEMO</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.liveRow}>
                <View style={[styles.dot, { backgroundColor: count > 0 ? '#3DD6A0' : '#5A667F' }]} />
                <Text style={styles.sub}>{count > 0 ? `${count} kişi şu an burada` : 'Şu an kimse yok'}</Text>
              </View>
            </View>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                tap();
                setSize(!expanded);
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={expanded ? 'Küçült' : 'Tam ekran'}
            >
              <Ionicons name={expanded ? 'contract-outline' : 'expand-outline'} size={19} color="#F4F6FB" />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                tap();
                onClose();
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
            >
              <Ionicons name="close" size={21} color="#F4F6FB" />
            </Pressable>
          </View>
        </View>

        {/* 3D sahne */}
        <View style={styles.stage}>
          <Cafe3D cafe={cafe} mood={mood} paused={!visible || closing} style={{ flex: 1 }} onReady={showHint} />
          <Pressable
            style={[styles.iconBtn, styles.moodBtn]}
            onPress={() => {
              tap();
              setMood((m) => (m === 'night' ? 'day' : 'night'));
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={mood === 'night' ? 'Gündüz ışığı' : 'Akşam ışığı'}
          >
            <Ionicons name={mood === 'night' ? 'sunny-outline' : 'moon-outline'} size={18} color="#F4F6FB" />
          </Pressable>
          <Animated.View pointerEvents="none" style={[styles.hint, { opacity: hint }]}>
            <Text style={styles.hintText}>Çevirmek için sürükle, birine dokun</Text>
          </Animated.View>
        </View>

        {/* Bilgi ve eylem */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.facts}>
            <Fact icon="people-outline" text={busyLabel(count, layout ? layoutCapacity(layout) : 1)} />
            <Fact icon="walk-outline" text={left > 0 ? `${fmtDistance(distance)} · ${fmtWalk(distance)}` : 'Kafedesin'} />
            {visits > 0 ? <Fact icon="repeat-outline" text={`${visits} kez geldin`} /> : null}
          </View>
          {here ? (
            <AnimatedButton title="Kimler var, gör" icon="people" onPress={onOpenVenue} leave noEnter />
          ) : left === 0 ? (
            <AnimatedButton title="Check-in yap" icon="location" onPress={onCheckIn} loading={busy} noEnter />
          ) : (
            <Pressable
              style={({ pressed }) => [styles.route, pressed && { opacity: 0.8 }]}
              onPress={() => {
                tap();
                if (shown) openDirections(shown);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="navigate" size={18} color="#F4F6FB" />
              <View>
                <Text style={styles.routeText}>Yol tarifi al</Text>
                <Text style={styles.routeSub}>Check-in için {fmtDistance(left)} daha yaklaş</Text>
              </View>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { zIndex: 50, elevation: 50 },
  dim: { backgroundColor: 'rgba(4,8,20,0.32)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CAFE_BG,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  sheetFull: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  header: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(183,200,255,0.32)', marginBottom: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  title: { color: '#F4F6FB', fontSize: 22, fontWeight: '800', letterSpacing: -0.5, flexShrink: 1 },
  demoTag: { marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(157,180,255,0.18)' },
  demoTagText: { color: '#B7C8FF', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  liveRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  sub: { color: '#C9D2E8', fontSize: 14, fontWeight: '600' },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(20,32,70,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(183,200,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { flex: 1 },
  moodBtn: { position: 'absolute', top: 8, right: 18 },
  hint: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center' },
  hintText: {
    color: '#E3E9F8',
    fontSize: 12.5,
    fontWeight: '600',
    backgroundColor: 'rgba(10,19,40,0.82)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    overflow: 'hidden',
  },
  footer: { paddingHorizontal: 16, paddingTop: 10 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: 'rgba(169,190,255,0.1)',
  },
  factText: { color: '#DCE4F7', fontSize: 13, fontWeight: '600' },
  route: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(183,200,255,0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  routeText: { color: '#F4F6FB', fontSize: 16, fontWeight: '700' },
  routeSub: { color: '#A9B4CF', fontSize: 12.5, marginTop: 1 },
});
