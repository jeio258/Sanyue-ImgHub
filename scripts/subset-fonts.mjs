/**
 * 生成 Pacifico 字体子集。
 *
 * 完整字体 51.6 KB，首屏只需要站名用到的 ASCII 与少量标点，
 * 子集化后约 7.8 KB。产物为 src/assets/fonts/Pacifico-Regular.subset.woff2，
 * 由 styles/global.css 与 public/index.html 引用。
 *
 * 用法：npm run fonts:subset
 * 修改 SITE_CHARSET 后必须重新运行，否则新增字符会回退到系统字体。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import subsetFont from 'subset-font';

const SITE_CHARSET = [
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'abcdefghijklmnopqrstuvwxyz',
    '0123456789',
    ' .,:;!?-_/&@#()+*\'"·—…',
].join('');

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, '..', 'src', 'assets', 'fonts', 'Pacifico-Regular.woff2');
const target = join(here, '..', 'src', 'assets', 'fonts', 'Pacifico-Regular.subset.woff2');

const original = await readFile(source);
const subset = await subsetFont(original, SITE_CHARSET, { targetFormat: 'woff2' });
await writeFile(target, subset);

const ratio = ((subset.length / original.length) * 100).toFixed(1);
console.log(`Pacifico subset: ${original.length} → ${subset.length} bytes (${ratio}%)`);
