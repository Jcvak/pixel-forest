// 把 src/ 內的檔案依序合併成單一 index.html（不壓縮，方便閱讀與修改）
// 用法：node build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const files = readdirSync(src).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const code = files.map((f) => `/* ═════════ src/${f} ═════════ */\n${readFileSync(join(src, f), 'utf8').trim()}\n`).join('\n');
if (code.includes('</script')) throw new Error('程式碼中不可出現 </script');
const page = readFileSync(join(src, 'page.html'), 'utf8').replace('<!--SCRIPTS-->', () => `<script>\n'use strict';\n${code}</script>`);
writeFileSync(join(root, 'index.html'), page);
console.log(`index.html ${(Buffer.byteLength(page) / 1024).toFixed(0)} KB，來自 ${files.length} 個檔案`);
