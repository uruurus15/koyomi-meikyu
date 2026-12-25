// 1 枚の HTML にまとめる: node build.mjs
import * as esbuild from 'esbuild';
import fs from 'fs';

const inst = await esbuild.build({ entryPoints: ['src/music/inst.js'], bundle: true, format: 'iife', minify: true, write: false, charset: 'utf8' });
const out = await esbuild.build({ entryPoints: ['src/main.js'], define: { __INST__: JSON.stringify(inst.outputFiles[0].text) }, bundle: true, format: 'iife', minify: true, write: false, charset: 'utf8', legalComments: 'inline', target: 'es2022' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, () => '<\\/script');
const dir = 'node_modules/@fontsource/dotgothic16/files/';
const face = (file, range) => `@font-face{font-family:DotGothic16;src:url(data:font/woff2;base64,${fs.readFileSync(dir + file).toString('base64')}) format('woff2')${range ? ';unicode-range:' + range : ''}}`;
const css = face('dotgothic16-japanese-400-normal.woff2') + face('dotgothic16-latin-400-normal.woff2', 'U+0020-007E');

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>こよみの地下迷宮探検</title>
<link rel="icon" href="data:,">
<!-- 字: DotGothic16 (SIL Open Font License 1.1) / 3D: three.js (MIT) -->
<style>${css}
html,body{margin:0;height:100%;overflow:hidden;background:#05050a;overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
canvas{position:fixed;left:0;top:0;width:100%;height:100%;display:block;touch-action:none}
#gl{image-rendering:pixelated}
</style>
</head>
<body>
<canvas id="gl"></canvas><canvas id="ui"></canvas>
<script>${js}</script>
</body>
</html>
`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/koyomi-torchlight.html', html);
fs.writeFileSync('index.html', html); // GitHub Pages が開くのはこちら
console.log('dist/koyomi-torchlight.html', (html.length / 1024).toFixed(0), 'KB');
