import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, Ref } from 'react';
import { ActivityIndicator, Animated, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { CAFE_BG, PAUSE_JS, buildCafeHtml, moodJs, openCafeJs, updateCafeJs } from '../lib/cafe3dHtml';
import type { CafeParams, Mood } from '../lib/cafe3dHtml';
import { impact, tap } from '../lib/haptics';

// react-native-webview'in sınıf tipleri React 19 / RN 0.88 tipleriyle uyuşmuyor; davranış aynı, sadece tip uyarlaması.
const Web = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

let HTML: string | null = null;
const html = () => (HTML ??= buildCafeHtml());

type Props = {
  cafe: Omit<CafeParams, 'mood'> | null; // null: motor hazır bekler, çizim durur
  mood: Mood;
  paused?: boolean; // görünmüyorken pil harcamasın
  style?: StyleProp<ViewStyle>;
  onReady?: (id: string) => void;
};

// 3D kafe görünümü. Motor uygulamanın içindedir (internet gerekmez) ve sayfa bir kez yüklenir;
// başka kafeye geçince ya da kişi sayısı değişince sadece sahne güncellenir.
export default function Cafe3D({ cafe, mood, paused, style, onReady }: Props) {
  const web = useRef<WebView>(null);
  const [booted, setBooted] = useState(false);
  const [readyId, setReadyId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cover = useRef(new Animated.Value(1)).current;
  const run = useCallback((js: string) => web.current?.injectJavaScript(js), []);

  const id = cafe?.id ?? null;
  const sig = cafe ? JSON.stringify([cafe.name, cafe.layout, cafe.modelUrl ?? null, cafe.people]) : '';
  const cafeRef = useRef(cafe);
  cafeRef.current = cafe;
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const opened = useRef<string | null>(null); // sahnede açık olan kafe
  const live = Boolean(cafe) && !paused;

  // Yeni kafe (ya da yeniden görünür olma): sahne açılış hareketiyle kurulur.
  useEffect(() => {
    if (!booted) return;
    if (!live || !cafeRef.current) {
      run(PAUSE_JS);
      opened.current = null;
      setReadyId(null);
      return;
    }
    if (opened.current !== id) {
      opened.current = id;
      setReadyId(null);
      run(openCafeJs({ ...cafeRef.current, mood: moodRef.current }));
    }
  }, [booted, live, id, run]);

  // Aynı kafede kişi sayısı / profil değişti.
  useEffect(() => {
    if (booted && live && cafeRef.current && opened.current === cafeRef.current.id) run(updateCafeJs(cafeRef.current));
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (booted && live) run(moodJs(mood));
  }, [mood]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = id !== null && readyId === id;
  useEffect(() => {
    if (ready) Animated.timing(cover, { toValue: 0, duration: 280, useNativeDriver: true }).start();
    else cover.setValue(1);
  }, [ready, cover]);

  const restart = useCallback(() => {
    opened.current = null;
    setBooted(false);
    setReadyId(null);
    setFailed(false);
    setAttempt((a) => a + 1);
  }, []);

  // Sahne 8 sn'de çizilmezse bir kez kendiliğinden yeniden başlar; yine olmazsa "Tekrar dene".
  const retried = useRef(false);
  useEffect(() => {
    if (ready) retried.current = false;
    if (!live || ready || failed) return;
    const t = setTimeout(() => {
      if (retried.current) setFailed(true);
      else {
        retried.current = true;
        restart();
      }
    }, 8000);
    return () => clearTimeout(t);
  }, [live, ready, failed, attempt, restart]);

  // Uygulama arka planda uzun kalınca sistem sayfayı kapatmış olabilir: dönüşte sahne tazelenir.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') run(PAUSE_JS);
      else if (cafeRef.current && opened.current) run('window.rast&&window.rast.resume();true;');
    });
    return () => sub.remove();
  }, [run]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      let m: { type?: string; id?: string } = {};
      try {
        m = JSON.parse(e.nativeEvent.data);
      } catch {
        return;
      }
      if (m.type === 'boot') setBooted(true);
      else if (m.type === 'ready' && m.id) {
        setReadyId(m.id);
        onReady?.(m.id);
      } else if (m.type === 'tap') impact();
      else if (m.type === 'lost') restart();
    },
    [onReady, restart],
  );

  const source = useMemo(() => ({ html: html() }), []);

  return (
    <View style={[styles.box, style]}>
      <Web
        ref={web}
        key={attempt}
        style={styles.web}
        containerStyle={styles.web}
        source={source}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(r: { url: string }) => r.url === 'about:blank' || r.url.startsWith('data:')}
        onMessage={onMessage}
        onError={() => setFailed(true)}
        onContentProcessDidTerminate={restart}
        onRenderProcessGone={restart}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        allowsLinkPreview={false}
        textInteractionEnabled={false}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
      />
      {cafe ? (
        <Animated.View style={[styles.cover, { opacity: cover }]} pointerEvents={failed ? 'auto' : 'none'}>
          {failed ? (
            <>
              <Text style={styles.failText}>3D görünüm bu telefonda açılamadı.</Text>
              <Pressable
                style={styles.retry}
                onPress={() => {
                  tap();
                  retried.current = false;
                  restart();
                }}
                accessibilityRole="button"
              >
                <Ionicons name="refresh" size={17} color="#F4F6FB" />
                <Text style={styles.retryText}>Tekrar dene</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#9DB4FF" />
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: CAFE_BG },
  web: { flex: 1, backgroundColor: CAFE_BG },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    backgroundColor: CAFE_BG,
  },
  failText: { color: '#C9D2E8', fontSize: 15, textAlign: 'center', lineHeight: 21 },
  retry: {
    marginTop: 14,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(183,200,255,0.3)',
  },
  retryText: { color: '#F4F6FB', fontSize: 15, fontWeight: '700' },
});
