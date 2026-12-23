import { ACCENTS, FLOORS, WALLS } from './cafeLayout';
import type { CafeLayout } from './cafeLayout';
import { SCENE_FONT, SCENE_JS } from './cafe3dBundle';

// 3D kafe sayfası: motor (scene3d/, three.js) uygulamanın içinde gelir, internetten indirilmez.
// Sayfa bir kez yüklenir; kafeler arasında geçiş ve kişi sayısı değişimi sayfa yenilenmeden yapılır.
//
// Uygulamadan sayfaya: openCafeJs / updateCafeJs / moodJs / PAUSE_JS / RESUME_JS (injectJavaScript ile).
// Sayfadan uygulamaya: {type:'boot'} motor hazır, {type:'ready', id} kafe çizildi, {type:'tap'},
// {type:'lost'} ekran kartı bağlantısı koptu, {type:'notice'|'error', message}.

export const CAFE_BG = '#050A18';

export type Mood = 'day' | 'golden' | 'night';

// Kafenin ışığı telefonun saatine göre: gündüz, gün batımı, gece.
export function moodNow(d = new Date()): Mood {
  const h = d.getHours() + d.getMinutes() / 60;
  const m = d.getMonth(); // kışın erken kararır
  const winter = m <= 1 || m >= 9;
  const sunset = winter ? 16.5 : 18.75;
  const night = winter ? 18.25 : 20.75;
  if (h >= 6.75 && h < sunset) return 'day';
  if (h >= sunset && h < night) return 'golden';
  return 'night';
}

export type CafeParams = {
  id: string;
  name: string;
  people: number;
  layout: CafeLayout;
  modelUrl?: string | null;
  mood?: Mood;
};

const js = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');

function clean(p: Partial<CafeParams>) {
  return {
    ...p,
    ...(p.people !== undefined ? { people: Math.max(0, Math.min(19, Math.floor(p.people))) } : {}),
    ...(p.name !== undefined ? { name: p.name.slice(0, 40) } : {}),
    modelUrl: p.modelUrl && /^https:\/\//.test(p.modelUrl) ? p.modelUrl : null,
  };
}

export const openCafeJs = (p: CafeParams) => `window.rast&&window.rast.open(${js(clean(p))});true;`;
export const updateCafeJs = (p: CafeParams) => `window.rast&&window.rast.update(${js(clean(p))});true;`;
export const moodJs = (m: Mood) => `window.rast&&window.rast.mood(${js(m)});true;`;
export const PAUSE_JS = 'window.rast&&window.rast.pause();true;';

export function buildCafeHtml(): string {
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<style>
@font-face{font-family:RastSerif;font-style:italic;font-weight:600;src:url(data:font/woff2;base64,${SCENE_FONT}) format('woff2')}
html,body{margin:0;height:100%;overflow:hidden;background:radial-gradient(78% 50% at 50% 50%,#152450 0%,#0B1534 52%,${CAFE_BG} 100%) ${CAFE_BG};touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
canvas{position:fixed;inset:0;width:100%;height:100%;outline:none;display:block}
</style></head><body><canvas id="c"></canvas>
<script>
window.__PAL=${js({ walls: WALLS, floors: FLOORS, accents: ACCENTS })};
window.addEventListener('error',function(e){var m=JSON.stringify({type:'error',message:String(e.message||'betik hatası')});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else if(window.parent!==window)window.parent.postMessage(m,'*')},true);
</script>
<script>
(document.fonts?document.fonts.load('italic 600 40px RastSerif','rast ğşı'):Promise.resolve()).catch(function(){}).then(function(){
${SCENE_JS}
});
</script></body></html>`;
}
