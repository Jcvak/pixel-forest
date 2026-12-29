// 把 atu/src/ 裡的檔案依序合併成單一 atu/index.html。用法：node atu/build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url)), src = join(root, 'src');
const files = readdirSync(src).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const code = files.map((f) => `/* ═════════ ${f} ═════════ */\n${readFileSync(join(src, f), 'utf8').trim()}\n`).join('\n');
if (code.includes('</script')) throw new Error('程式碼中不可出現 </script');
const page = readFileSync(join(src, 'page.html'), 'utf8').replace('<!--SCRIPTS-->', () => `<script>\n'use strict';\n${code}</script>`);
writeFileSync(join(root, 'index.html'), page);
console.log(`atu/index.html ${(Buffer.byteLength(page) / 1024).toFixed(0)} KB，來自 ${files.length} 個檔案`);
