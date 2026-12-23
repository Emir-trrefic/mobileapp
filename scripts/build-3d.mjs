// 3D kafe motorunu (scene3d/) tek dosyada paketler: lib/cafe3dBundle.ts
// three.js uygulamanın içine gömülür; kafe açılırken internetten bir şey indirilmez.
// Kullanım: npm run build:3d   (scene3d/ içinde değişiklik yapınca)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const r = await build({
  entryPoints: ['scene3d/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['safari15', 'chrome90'],
  legalComments: 'none',
  write: false,
});
// Satır içi <script> kapanmasın; ters eğik çizgiler JSON ile korunur.
const js = r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const font = readFileSync('scene3d/font.woff2').toString('base64');
writeFileSync(
  'lib/cafe3dBundle.ts',
  `// Otomatik üretilir (npm run build:3d). Elle düzenleme; kaynak: scene3d/\n// three.js r180 (MIT), Playfair Display (SIL OFL) içerir.\n/* eslint-disable */\nexport const SCENE_JS: string = ${JSON.stringify(js)};\nexport const SCENE_FONT: string = ${JSON.stringify(font)};\n`,
);
console.log(`3D motoru: ${(js.length / 1024).toFixed(0)} KB, yazı tipi: ${(font.length / 1024).toFixed(0)} KB`);
