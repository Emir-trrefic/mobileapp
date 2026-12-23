import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Keyboard,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
// iOS'ta varsayılan sağlayıcı Apple Haritalar'dır (provider verilmez; Google Haritalar kullanılmaz).
import MapView, { Circle } from 'react-native-maps';
import type { Region } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AddVenueModal from '../components/AddVenueModal';
import AnimatedButton from '../components/AnimatedButton';
import CafeScene from '../components/CafeScene';
import { ClusterMarker, VenueMarker } from '../components/MapMarkers';
import MapSearch from '../components/MapSearch';
import type { Filter } from '../components/MapSearch';
import { FadeIn } from '../components/Transition';
import VenueCard, { VenueCardSkeleton } from '../components/VenueCard';
import { clusterVenues, regionOf } from '../lib/cluster';
import type { Cluster } from '../lib/cluster';
import { distanceMeters } from '../lib/geo';
import { friendly } from '../lib/errors';
import { success, tap, warning } from '../lib/haptics';
import { useGps } from '../lib/location';
import { useInsets, useTabBarSpace } from '../lib/layout';
import { darkMap, lightMap } from '../lib/mapStyle';
import { supabase } from '../lib/supabase';
import { useColors, useStyles } from '../lib/theme';
import type { Palette } from '../lib/theme';
import type { ActiveCheckin, Venue } from '../lib/types';
import { peopleCount, venueTitle } from '../lib/venue';

type Props = {
  visible: boolean; // harita sekmesi önde mi (değilken yenileme ve 3D durur)
  active: ActiveCheckin | null;
  onCheckedIn: () => void;
  onOpenVenue: () => void;
  onImmersive?: (on: boolean) => void; // 3D kafe açıkken alt sekme çubuğu gizlensin
  notifCount: number;
  onOpenNotifications: () => void;
};

type LatLng = { lat: number; lng: number };

const GAP = 12;
const NEAR_M = 800; // "Yürüme mesafesi" süzgeci
const HOME_RADIUS = 2500;
const M_PER_DEG = 111_320;
const TILT = 48; // 3D haritada kameranın eğimi
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function MapScreen({ visible, active, onCheckedIn, onOpenVenue, onImmersive, notifCount, onOpenNotifications }: Props) {
  const c = useColors();
  const styles = useStyles(makeStyles);
  const insets = useInsets();
  const space = useTabBarSpace();
  const { width, height } = useWindowDimensions();
  const CARD_W = Math.round(Math.min(width * 0.86, 380));
  const STEP = CARD_W + GAP;

  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlatList<Venue>>(null);

  const gps = useGps();
  const coords = useMemo(() => (gps.fix ? { lat: gps.fix.lat, lng: gps.fix.lng } : null), [gps.fix]);
  const coordsRef = useRef<LatLng | null>(coords);
  coordsRef.current = coords;

  const [venues, setVenues] = useState<Venue[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false); // "Bu bölgede ara" sürüyor
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [tilted, setTilted] = useState(true);
  const [away, setAway] = useState(false); // harita, kafeleri getirilen yerden uzaklaştı
  const [area, setArea] = useState(false); // başka bir bölgenin kafeleri gösteriliyor
  const [busyVenue, setBusyVenue] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adding, setAdding] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [canDemo, setCanDemo] = useState(__DEV__); // test aşaması / mağaza incelemesi hesabı (014)
  const [sceneVenue, setSceneVenue] = useState<Venue | null>(null); // içi (3D) açık olan kafe
  const [warm, setWarm] = useState(false); // 3D motor, harita oturduktan sonra arkada hazırlanır

  useEffect(() => {
    onImmersive?.(!!sceneVenue);
  }, [sceneVenue]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kafelerin getirildiği merkez ve yarıçap. Bölge araması yapılmadıysa kullanıcının konumu.
  const anchor = useRef<(LatLng & { r: number }) | null>(null);
  const areaRef = useRef(area);
  areaRef.current = area;
  const reqId = useRef(0);

  const fetchVenues = useCallback(async (lat: number, lng: number, r = HOME_RADIUS): Promise<Venue[] | null> => {
    const my = ++reqId.current;
    const { data, error } = await supabase.rpc('venues_nearby', { p_lat: lat, p_lng: lng, p_max_m: Math.round(r) });
    if (my !== reqId.current) return null; // daha yeni bir istek var
    if (error) {
      setLoadError(friendly(error, 'Kafeler alınamadı.'));
      return null;
    }
    anchor.current = { lat, lng, r };
    const list = (data ?? []) as Venue[];
    setLoadError(null);
    setVenues(list);
    setLoaded(true);
    // Açık 3D sahne, kafenin güncel haliyle (kişi sayısı) sürsün.
    setSceneVenue((cur) => (cur ? (list.find((v) => v.id === cur.id) ?? cur) : cur));
    return list;
  }, []);

  const refresh = useCallback(() => {
    const a = anchor.current;
    const me = coordsRef.current;
    if (areaRef.current && a) return fetchVenues(a.lat, a.lng, a.r);
    if (me) return fetchVenues(me.lat, me.lng);
    return Promise.resolve(null);
  }, [fetchVenues]);

  // ------------------------------------------------------------ kamera

  const regionRef = useRef<Region | null>(null);
  const tiltRef = useRef(tilted);
  tiltRef.current = tilted;

  // Haritayı uçurur. up: hedefin ekran ortasının ne kadar üstünde duracağı (ekran boyunun oranı).
  const fly = useCallback(
    (to: LatLng, dLat: number, up = 0.1, ms = 520) => {
      const pitch = tiltRef.current && dLat < 0.03 ? TILT : 0;
      const k = pitch ? 1.25 : 1;
      const center = { latitude: to.lat - dLat * up * k, longitude: to.lng };
      const span = dLat * M_PER_DEG;
      mapRef.current?.animateCamera(
        {
          center,
          pitch,
          heading: 0,
          altitude: (span / 0.536) * Math.cos((pitch * Math.PI) / 180), // Apple Haritalar
          zoom: Math.log2((height * 360 * Math.cos((to.lat * Math.PI) / 180)) / (256 * dLat)), // Google Haritalar
        },
        { duration: ms },
      );
    },
    [height],
  );

  const span = () => clamp(regionRef.current?.latitudeDelta ?? 0.008, 0.0045, 0.011);

  const focusVenue = useCallback(
    (v: Venue) => {
      setSelectedId(v.id);
      fly(v, span());
    },
    [fly],
  );

  const recenter = useCallback(() => {
    const me = coordsRef.current;
    if (!me) return;
    tap();
    fly(me, 0.0075, 0.08, 600);
    if (areaRef.current) {
      setArea(false);
      areaRef.current = false;
    }
    fetchVenues(me.lat, me.lng);
  }, [fetchVenues, fly]);

  const zoom = useCallback(async (factor: number) => {
    tap();
    const cam = await mapRef.current?.getCamera().catch(() => null);
    if (!cam) return;
    mapRef.current?.animateCamera(
      {
        ...cam,
        ...(cam.altitude ? { altitude: clamp(cam.altitude * factor, 120, 4_000_000) } : {}),
        ...(cam.zoom ? { zoom: clamp(cam.zoom - Math.log2(factor), 4, 20) } : {}),
      },
      { duration: 260 },
    );
  }, []);

  const toggleTilt = useCallback(async () => {
    tap();
    const next = !tiltRef.current;
    setTilted(next);
    const cam = await mapRef.current?.getCamera().catch(() => null);
    if (cam) mapRef.current?.animateCamera({ ...cam, pitch: next ? TILT : 0, heading: 0 }, { duration: 420 });
  }, []);

  const onRegion = useCallback((r: Region) => {
    regionRef.current = r;
    setRegion(r);
    const a = anchor.current;
    if (!a) return;
    const d = distanceMeters(a.lat, a.lng, r.latitude, r.longitude);
    setAway(d > Math.max(700, a.r * 0.45) && r.latitudeDelta < 0.25);
  }, []);

  const searchHere = useCallback(async () => {
    const r = regionRef.current;
    if (!r) return;
    tap();
    setSearching(true);
    const list = await fetchVenues(r.latitude, r.longitude, clamp((r.latitudeDelta * M_PER_DEG) / 1.6, 800, 10_000));
    setSearching(false);
    if (!list) return;
    setAway(false);
    setArea(true);
    setFilter('all');
  }, [fetchVenues]);

  // ------------------------------------------------------------ veri akışı

  // Konum takibi harita açılınca başlar.
  useEffect(() => {
    gps.start();
    supabase.rpc('am_i_admin').then(({ data }) => setIsAdmin(data === true));
    supabase.rpc('can_seed_demo').then(({ data, error }) => {
      if (!error) setCanDemo(data === true);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // İlk konum gelince kafeler getirilir ve harita en yakın kafeler görünecek şekilde açılır;
  // sonra 150 m'den fazla yer değiştirince yenilenir.
  const first = useRef(true);
  useEffect(() => {
    if (!coords || areaRef.current) return;
    const a = anchor.current;
    if (a && distanceMeters(a.lat, a.lng, coords.lat, coords.lng) <= 150) return;
    fetchVenues(coords.lat, coords.lng).then((list) => {
      if (!list || !first.current) return;
      first.current = false;
      if (list.length === 0) return;
      const me = { ...list[0], lat: coords.lat, lng: coords.lng };
      const r = regionOf([me, ...list.slice(0, 4)], 2.1);
      fly({ lat: r.latitude, lng: r.longitude }, clamp(Math.max(r.latitudeDelta, (r.longitudeDelta * height) / width / 1.4), 0.0075, 0.03), 0.06, 900);
    });
  }, [coords, fetchVenues]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check-in / check-out sonrası sayaçlar yenilensin.
  useEffect(() => {
    refresh();
  }, [active?.checkin_id, refresh]);

  // Canlı kişi sayıları: harita öndeyken 20 sn'de bir, uygulamaya dönünce hemen.
  useEffect(() => {
    if (!visible) return;
    if (anchor.current) refresh();
    const t = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, 20_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [visible, refresh]);

  // 3D motor, ilk kafeler geldikten ve ekran sakinleştikten sonra arkada hazırlanır (kafe anında açılsın).
  useEffect(() => {
    if (!loaded || warm) return;
    const t = setTimeout(() => setWarm(true), 1200);
    return () => clearTimeout(t);
  }, [loaded, warm]);

  // ------------------------------------------------------------ süzgeç ve seçim

  const withDistance = useMemo(
    () => (coords ? venues.map((v) => ({ ...v, d: distanceMeters(coords.lat, coords.lng, v.lat, v.lng) })) : []),
    [venues, coords],
  );
  const counts = useMemo<Record<Filter, number>>(
    () => ({
      all: withDistance.length,
      live: withDistance.filter((v) => peopleCount(v) > 0).length,
      near: withDistance.filter((v) => v.d <= NEAR_M).length,
      visited: withDistance.filter((v) => (v.my_visits ?? 0) > 0).length,
    }),
    [withDistance],
  );
  const matches = withDistance
    .filter((v) => (filter === 'live' ? peopleCount(v) > 0 : filter === 'near' ? v.d <= NEAR_M : filter === 'visited' ? (v.my_visits ?? 0) > 0 : true))
    .map((v) => v.id)
    .join(',');
  // Liste sadece kafeler ya da süzgeç sonucu değişince yenilenir (her GPS ölçümünde değil).
  const list = useMemo(() => {
    const keep = new Set(matches.split(','));
    return venues.filter((v) => keep.has(v.id));
  }, [venues, matches]);

  const listData = useRef(list);
  listData.current = list;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  // Kart şeridi kodla kaydırılırken aradaki kartlar seçilmesin (pine dokununca işaretler titremesin).
  const auto = useRef(0);
  const scrollTo = useCallback(
    (id: string, animated = true) => {
      const idx = listData.current.findIndex((x) => x.id === id);
      if (idx < 0) return;
      auto.current = Date.now() + (animated ? 900 : 120);
      listRef.current?.scrollToOffset({ offset: idx * STEP, animated });
    },
    [STEP],
  );

  // Süzgeç değişince ya da seçili kafe listeden çıkınca ilk karta dönülür; yenilemede seçim yerinde kalır.
  const ids = list.map((v) => v.id).join(',');
  useEffect(() => {
    if (list.length === 0) return;
    const cur = selectedRef.current;
    if (cur && list.some((v) => v.id === cur)) scrollTo(cur, false);
    else {
      setSelectedId(list[0].id);
      auto.current = Date.now() + 120;
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFilter = useCallback(
    (f: Filter) => {
      setFilter(f);
      if (f === 'all') return;
      const me = coordsRef.current;
      // Süzülen kafelerin hepsi görünsün.
      setTimeout(() => {
        const l = listData.current;
        if (l.length === 0 || !me) return;
        const r = regionOf(l.length > 1 ? l : [l[0], { ...l[0], ...me }], 1.9);
        fly({ lat: r.latitude, lng: r.longitude }, clamp(Math.max(r.latitudeDelta, (r.longitudeDelta * height) / width / 1.4), 0.006, 0.05), 0.06, 700);
      }, 60);
    },
    [fly, height, width],
  );

  // ------------------------------------------------------------ dokunuşlar

  // Kafenin içini aç: harita kafeye yaklaşır, kart alttan yükselir.
  const openScene = useCallback(
    (v: Venue) => {
      Keyboard.dismiss();
      setWarm(true);
      setSelectedId(v.id);
      fly(v, 0.0042, 0.29, 650);
      setSceneVenue(v);
    },
    [fly],
  );

  const onMarker = useCallback(
    (id: string) => {
      const v = listData.current.find((x) => x.id === id);
      if (!v) return;
      tap();
      if (selectedRef.current === id) {
        openScene(v);
        return;
      }
      scrollTo(id);
      focusVenue(v);
    },
    [focusVenue, openScene, scrollTo],
  );

  const onCluster = useCallback(
    (k: Cluster) => {
      tap();
      const r = regionOf(k.venues, 2.4);
      const d = Math.max(r.latitudeDelta, (r.longitudeDelta * height) / width);
      // Aynı noktadaki kafeler yakınlaştırınca da ayrışmaz: ilkini seç.
      if (d <= 0.0023 && (regionRef.current?.latitudeDelta ?? 1) < 0.004) {
        scrollTo(k.venues[0].id);
        focusVenue(k.venues[0]);
        return;
      }
      fly({ lat: r.latitude, lng: r.longitude }, d, 0.06, 600);
    },
    [fly, focusVenue, height, scrollTo, width],
  );

  const lastScrollAt = useRef(0);
  const onCardSelect = useCallback(
    (id: string) => {
      const v = listData.current.find((x) => x.id === id);
      if (!v) return;
      if (selectedRef.current === id) {
        // Kaydırma biter bitmez gelen dokunuş içeriyi açmasın.
        if (Date.now() - lastScrollAt.current < 350) return;
        tap();
        openScene(v);
        return;
      }
      tap();
      scrollTo(id);
      focusVenue(v);
    },
    [focusVenue, openScene, scrollTo],
  );

  const indexAt = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    clamp(Math.round(e.nativeEvent.contentOffset.x / STEP), 0, Math.max(0, listData.current.length - 1));

  // Parmakla kaydırırken ortadaki kart hemen seçilir; harita kaydırma bitince o kafeye gider.
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Date.now() < auto.current) return;
    lastScrollAt.current = Date.now();
    const v = listData.current[indexAt(e)];
    if (v && v.id !== selectedRef.current) {
      selectedRef.current = v.id;
      tap();
      setSelectedId(v.id);
    }
  };
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Date.now() < auto.current) {
      auto.current = 0;
      return;
    }
    const v = listData.current[indexAt(e)];
    if (v) focusVenue(v);
  };

  const openVenueRef = useRef(onOpenVenue);
  openVenueRef.current = onOpenVenue;
  const openVenue = useCallback(() => openVenueRef.current(), []);
  const closeScene = useCallback(() => {
    setSceneVenue(null);
    const v = listData.current.find((x) => x.id === selectedRef.current);
    if (v) fly(v, 0.0065, 0.1, 480);
  }, [fly]);

  // Test için: bulunduğun yerin çevresine 10 demo kafe ekler (sunucu eskilerini silip yenilerini koyar).
  async function seedDemo() {
    if (!coords || seeding) return;
    setSeeding(true);
    const { error } = await supabase.rpc('seed_demo_cafes', { p_lat: coords.lat, p_lng: coords.lng });
    setSeeding(false);
    if (error) {
      warning();
      Alert.alert('Örnek kafeler eklenemedi', friendly(error));
      return;
    }
    success();
    setArea(false);
    areaRef.current = false;
    await fetchVenues(coords.lat, coords.lng);
    fly(coords, 0.017, 0.06, 700);
  }

  const checkInRef = useRef<(v: Venue) => void>(() => {});
  checkInRef.current = (v: Venue) => {
    checkIn(v);
  };
  const onCardCheckIn = useCallback((id: string) => {
    const v = listData.current.find((x) => x.id === id);
    if (v) checkInRef.current(v);
  }, []);

  async function checkIn(v: Venue) {
    // Check-in anında taze ve yeterince doğru bir GPS ölçümü alınır; sunucu mesafeyi kendisi tekrar doğrular.
    if (busyVenue) return; // çift dokunuşta iki istek gitmesin
    setBusyVenue(v.id);
    try {
      const f = await gps.fresh();
      const { error } = await supabase.rpc('check_in', {
        p_venue: v.id,
        p_lat: f.lat,
        p_lng: f.lng,
        p_accuracy: f.accuracy,
      });
      if (error) {
        warning();
        Alert.alert('Check-in yapılamadı', friendly(error));
      }
      else {
        success();
        setSceneVenue(null);
        onCheckedIn();
      }
    } catch (e) {
      warning();
      Alert.alert('Konum alınamadı', friendly(e, 'Konumun doğrulanamadı. Konum izninin açık olduğundan emin olup tekrar dene.'));
    } finally {
      setBusyVenue(null);
    }
  }

  // ------------------------------------------------------------ durum ekranları

  if (!coords) {
    const st = gps.status;
    const problem = st === 'denied' || st === 'blocked' || st === 'disabled' || st === 'error';
    if (!problem) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={c.accent} />
          <Text style={[styles.centerText, { marginTop: 16 }]}>Konumun alınıyor…</Text>
        </View>
      );
    }
    const info =
      st === 'disabled'
        ? {
            title: 'Konum servisleri kapalı',
            text: 'Yakınındaki kafeleri göstermek için telefonunun konum servislerini aç, sonra buraya dön.',
          }
        : st === 'blocked'
          ? {
              title: 'Konum izni kapalı',
              text: 'Konum iznini Ayarlar’dan açman gerekiyor. Konumun sadece check-in’i doğrulamak için kullanılır, başkalarına gösterilmez.',
            }
          : st === 'error'
            ? {
                title: 'Konum alınamadı',
                text: 'GPS şu an yanıt vermiyor. Konum servislerinin açık olduğundan emin ol, açık bir alanda tekrar dene.',
              }
            : {
                title: 'Konum iznine ihtiyacımız var',
                text: 'Yakınındaki kafeleri göstermek ve check-in yaptığını doğrulamak için konumunu kullanıyoruz. Konumun başkalarına gösterilmez.',
              };
    return (
      <View style={styles.center}>
        <FadeIn scale={0.9} y={20}>
          <View style={styles.bigIconWrap}>
            <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bigIcon}>
              <Ionicons name={st === 'disabled' ? 'navigate-circle' : 'location'} size={40} color="#fff" />
            </LinearGradient>
          </View>
        </FadeIn>
        <FadeIn delay={120}>
          <Text style={styles.centerTitle}>{info.title}</Text>
          <Text style={styles.centerText}>{info.text}</Text>
        </FadeIn>
        <FadeIn delay={220} style={{ alignSelf: 'stretch' }}>
          <AnimatedButton
            title={st === 'denied' ? 'İzin ver' : 'Tekrar dene'}
            onPress={() => gps.start()}
            style={{ marginTop: 22 }}
          />
          {st === 'blocked' || st === 'disabled' ? (
            <AnimatedButton
              title="Ayarları aç"
              variant="ghost"
              onPress={() => Linking.openSettings()}
              style={{ marginTop: 10 }}
            />
          ) : null}
        </FadeIn>
      </View>
    );
  }

  const accuracy = gps.fix?.accuracy ?? 999;
  const items = clusterVenues(list, region, width, height, [selectedId, active?.venue_id]);
  const showLabels = (region?.latitudeDelta ?? 1) < 0.0085;
  const ringed = venues.find((v) => v.id === selectedId) ?? null;
  const topY = insets.top + 6;
  const dist = (v: Venue) => distanceMeters(coords.lat, coords.lng, v.lat, v.lng);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: coords.lat - 0.0008, longitude: coords.lng, latitudeDelta: 0.012, longitudeDelta: 0.006 }}
        onRegionChangeComplete={onRegion}
        onPress={() => Keyboard.dismiss()}
        rotateEnabled={false}
        showsUserLocation
        userLocationAnnotationTitle=""
        showsPointsOfInterests={false}
        showsBuildings
        showsCompass={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        moveOnMarkerPress={false}
        userInterfaceStyle={c.scheme}
        customMapStyle={Platform.OS === 'android' ? (c.scheme === 'dark' ? darkMap : lightMap) : undefined}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        legalLabelInsets={{ top: 0, left: 14, right: 0, bottom: space + 200 }}
      >
        {/* Seçili kafenin check-in alanı */}
        {ringed ? (
          <Circle
            key={ringed.id}
            center={{ latitude: ringed.lat, longitude: ringed.lng }}
            radius={ringed.radius_m}
            strokeWidth={1.5}
            strokeColor={c.scheme === 'dark' ? 'rgba(120,152,255,0.65)' : 'rgba(47,91,234,0.55)'}
            fillColor={c.scheme === 'dark' ? 'rgba(61,107,255,0.14)' : 'rgba(47,91,234,0.10)'}
          />
        ) : null}
        {items.map((it) =>
          it.type === 'venue' ? (
            <VenueMarker
              key={it.venue.id}
              venue={it.venue}
              selected={it.venue.id === selectedId}
              here={active?.venue_id === it.venue.id}
              label={showLabels}
              onPress={onMarker}
            />
          ) : (
            <ClusterMarker key={`g:${it.cluster.key}`} cluster={it.cluster} onPress={onCluster} />
          ),
        )}
      </MapView>

      {/* Üst: arama, bildirim, süzgeçler */}
      <FadeIn y={-16} delay={120} style={[styles.top, { top: topY }]}>
        <MapSearch
          venues={withDistance}
          filter={filter}
          counts={counts}
          onFilter={onFilter}
          onPick={(v) => {
            setFilter('all');
            setSelectedId(v.id);
            setTimeout(() => scrollTo(v.id), 80);
            focusVenue(v);
          }}
          notifCount={notifCount}
          onOpenNotifications={onOpenNotifications}
        />
      </FadeIn>

      {/* Orta üst: check-in durumu, bölgede ara */}
      <View style={[styles.pills, { top: topY + 104 }]} pointerEvents="box-none">
        {active ? (
          <FadeIn y={-10} scale={0.95}>
            <Pressable style={[styles.pill, { borderColor: c.success }]} onPress={onOpenVenue} accessibilityRole="button">
              <View style={styles.liveDot} />
              <Text style={styles.pillText} numberOfLines={1}>
                {venueTitle(active.venue_name)}
              </Text>
              <Ionicons name="chevron-forward" size={15} color={c.text} />
            </Pressable>
          </FadeIn>
        ) : null}
        {(away || searching) && !sceneVenue ? (
          <FadeIn y={-10} scale={0.95}>
            <Pressable style={[styles.pill, styles.pillBlue]} onPress={searchHere} disabled={searching} accessibilityRole="button">
              {searching ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="search" size={15} color="#fff" />}
              <Text style={[styles.pillText, { color: '#fff' }]}>{searching ? 'Aranıyor' : 'Bu bölgede ara'}</Text>
            </Pressable>
          </FadeIn>
        ) : null}
      </View>

      {/* Sağ: harita düğmeleri */}
      <View style={[styles.controls, { top: topY + 104 }]}>
        {isAdmin ? (
          <Pressable
            style={styles.roundBtn}
            onPress={() => {
              tap();
              setAdding(true);
            }}
            hitSlop={4}
            accessibilityLabel="Kafe ekle"
          >
            <Ionicons name="add-circle-outline" size={22} color={c.text} />
          </Pressable>
        ) : null}
        <Pressable style={styles.roundBtn} onPress={toggleTilt} hitSlop={4} accessibilityRole="button" accessibilityLabel={tilted ? 'Düz harita' : '3D harita'}>
          <Text style={styles.tiltText}>{tilted ? '2D' : '3D'}</Text>
        </Pressable>
        <View style={styles.zoomWrap}>
          <Pressable style={styles.zoomBtn} onPress={() => zoom(0.5)} hitSlop={4} accessibilityLabel="Yakınlaştır">
            <Ionicons name="add" size={22} color={c.text} />
          </Pressable>
          <View style={styles.zoomSep} />
          <Pressable style={styles.zoomBtn} onPress={() => zoom(2)} hitSlop={4} accessibilityLabel="Uzaklaştır">
            <Ionicons name="remove" size={22} color={c.text} />
          </Pressable>
        </View>
        <Pressable style={styles.roundBtn} onPress={recenter} hitSlop={4} accessibilityRole="button" accessibilityLabel="Konumuma git">
          <Ionicons name={area ? 'navigate' : 'navigate-outline'} size={19} color={area ? c.accentLight : c.text} />
        </Pressable>
      </View>

      {/* Alt: kafe kartları */}
      <FadeIn y={40} delay={220} duration={520} style={[styles.carousel, { bottom: space + 2 }]}>
        {!loaded && !loadError ? (
          <VenueCardSkeleton width={CARD_W} />
        ) : !loaded && loadError ? (
          <View style={styles.note}>
            <Text style={styles.noteTitle}>Kafeler yüklenemedi</Text>
            <Text style={styles.noteText}>{loadError}</Text>
            <AnimatedButton title="Tekrar dene" icon="refresh" variant="soft" compact noEnter onPress={() => refresh()} style={{ marginTop: 12 }} />
          </View>
        ) : list.length > 0 ? (
          <FlatList
            ref={listRef}
            data={list}
            horizontal
            keyExtractor={(v) => v.id}
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            onScrollBeginDrag={() => {
              auto.current = 0;
            }}
            onScroll={onScroll}
            scrollEventThrottle={32}
            onMomentumScrollEnd={onScrollEnd}
            initialNumToRender={3}
            windowSize={5}
            maxToRenderPerBatch={3}
            getItemLayout={(_, index) => ({ length: STEP, offset: STEP * index, index })}
            contentContainerStyle={{ paddingLeft: 16, paddingRight: Math.max(16, width - CARD_W - 16), paddingVertical: 10 }}
            renderItem={({ item }) => (
              <VenueCard
                venue={item}
                width={CARD_W}
                gap={GAP}
                selected={item.id === selectedId}
                here={active?.venue_id === item.id}
                busy={busyVenue === item.id}
                distance={Math.round(dist(item) / 5) * 5}
                accuracy={Math.round(accuracy)}
                onSelect={onCardSelect}
                onCheckIn={onCardCheckIn}
                onOpenVenue={openVenue}
              />
            )}
          />
        ) : (
          <View style={styles.note}>
            <Text style={styles.noteTitle}>
              {venues.length > 0 ? 'Bu süzgeçte kafe yok' : area ? 'Bu bölgede kafe yok' : 'Yakında kayıtlı kafe yok'}
            </Text>
            <Text style={styles.noteText}>
              {venues.length > 0
                ? 'Süzgeci kaldırınca yakındaki bütün kafeler görünür.'
                : area
                  ? 'Haritayı başka bir yere kaydırıp yeniden arayabilirsin.'
                  : 'Çevrende henüz kafe eklenmemiş. Haritayı kaydırıp başka bir bölgede arayabilirsin.'}
            </Text>
            {venues.length > 0 ? (
              <AnimatedButton title="Tüm kafeleri göster" variant="soft" compact noEnter onPress={() => setFilter('all')} style={{ marginTop: 12 }} />
            ) : area ? (
              <AnimatedButton title="Konumuma dön" icon="navigate" variant="soft" compact noEnter onPress={recenter} style={{ marginTop: 12 }} />
            ) : isAdmin ? (
              <AnimatedButton title="Bulunduğum yere kafe ekle" icon="add-circle" compact noEnter onPress={() => setAdding(true)} style={{ marginTop: 12 }} />
            ) : null}
            {canDemo && venues.length === 0 ? (
              <AnimatedButton title="Yakınıma örnek kafeler ekle" icon="cafe" variant="ghost" compact noEnter onPress={seedDemo} loading={seeding} style={{ marginTop: 10 }} />
            ) : null}
          </View>
        )}
      </FadeIn>

      {warm ? (
        <CafeScene
          venue={sceneVenue}
          visible={visible}
          distance={sceneVenue ? dist(sceneVenue) : 0}
          accuracy={accuracy}
          here={!!sceneVenue && active?.venue_id === sceneVenue.id}
          busy={!!sceneVenue && busyVenue === sceneVenue.id}
          onClose={closeScene}
          onCheckIn={() => {
            if (sceneVenue) checkIn(sceneVenue);
          }}
          onOpenVenue={() => {
            setSceneVenue(null);
            onOpenVenue();
          }}
        />
      ) : null}

      <AddVenueModal visible={adding} coords={coords} onClose={() => setAdding(false)} onAdded={() => fetchVenues(coords.lat, coords.lng)} />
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
    container: { flex: 1, backgroundColor: c.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: c.bg },
    bigIconWrap: {
      shadowColor: c.accent,
      shadowOpacity: 0.45,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 10 },
      marginBottom: 22,
      alignSelf: 'center',
    },
    bigIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
    centerTitle: { color: c.text, fontSize: 24, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 },
    centerText: { color: c.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 8 },

    top: { position: 'absolute', left: 0, right: 0, zIndex: 5 },
    pills: { position: 'absolute', left: 70, right: 70, alignItems: 'center', gap: 8 },
    pill: { ...float, height: 40, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 15, maxWidth: '100%' },
    pillBlue: { backgroundColor: c.scheme === 'dark' ? '#2B50CC' : '#0B1F4B', borderColor: 'transparent' },
    pillText: { color: c.text, fontWeight: '700', fontSize: 14, flexShrink: 1 },
    liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: c.success },

    controls: { position: 'absolute', right: 16, alignItems: 'center', gap: 10 },
    roundBtn: { ...float, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tiltText: { color: c.text, fontSize: 14, fontWeight: '800' },
    zoomWrap: { ...float, width: 44, borderRadius: 22 },
    zoomBtn: { height: 44, alignItems: 'center', justifyContent: 'center' },
    zoomSep: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: 9 },

    carousel: { position: 'absolute', left: 0, right: 0 },
    note: { ...float, marginHorizontal: 16, marginBottom: 10, borderRadius: 24, padding: 16 },
    noteTitle: { color: c.text, fontSize: 17.5, fontWeight: '800', letterSpacing: -0.3 },
    noteText: { color: c.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  });
};
