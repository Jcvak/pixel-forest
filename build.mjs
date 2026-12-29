// 把 src/ 內的檔案依序合併成單一 index.html（不壓縮，方便閱讀與修改）
// 森林的檔案直接接在一起；src/sea/ 是海，整份包進一個函式，名字才不會和森林的打架，接在 93-land.js 後面
// 毛茸茸的阿土也包進一個函式（FurDog）：模型、骨架、毛髮直接用 atu/src/ 的，只有場地、動作對應和畫法用 src/fur/ 的，接在 80-render.js 前面
// 用法：node build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const list = (dir) => readdirSync(dir).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const read = (dir, name) => (f) => `/* ═════════ ${name}/${f} ═════════ */\n${readFileSync(join(dir, f), 'utf8').trim()}\n`;
const files = list(src), sea = list(join(src, 'sea')), at = files.indexOf('93-land.js') + 1;
const ocean = `/* ═════════ 海（src/sea/）從這裡開始 ═════════ */\nconst Ocean = (() => {\n${sea.map(read(join(src, 'sea'), 'src/sea')).join('\n')}})();\n/* ═════════ 海到這裡結束 ═════════ */\n`;
const atu = join(root, 'atu', 'src'), fur = join(src, 'fur'), mine = list(fur), model = list(atu).filter((f) => f < '64' && !mine.includes(f));
const parts = [...model.map((f) => [atu, 'atu/src', f]), ...mine.map((f) => [fur, 'src/fur', f])].sort((a, b) => (a[2] < b[2] ? -1 : 1));
const dog = `/* ═════════ 毛茸茸的阿土（atu/src/ ＋ src/fur/）從這裡開始 ═════════ */\nconst FurDog = (() => {\n${parts.map(([d, n, f]) => read(d, n)(f)).join('\n')}})();\n/* ═════════ 毛茸茸的阿土到這裡結束 ═════════ */\n`;
const before = files.indexOf('80-render.js');
const code = [...files.slice(0, before).map(read(src, 'src')), dog, ...files.slice(before, at).map(read(src, 'src')), ocean, ...files.slice(at).map(read(src, 'src'))].join('\n');
if (code.includes('</script')) throw new Error('程式碼中不可出現 </script');
const page = readFileSync(join(src, 'page.html'), 'utf8').replace('<!--SCRIPTS-->', () => `<script>\n'use strict';\n${code}</script>`);
writeFileSync(join(root, 'index.html'), page);
console.log(`index.html ${(Buffer.byteLength(page) / 1024).toFixed(0)} KB，來自 ${files.length + sea.length + parts.length} 個檔案`);
