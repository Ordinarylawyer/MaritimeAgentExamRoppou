// 公開する site/ をそろえる（GitHub Actions と、手元で見るときの両方で使う）
//   node tools/build-site.mjs
// 1. markdown/*.md から site/js/data.mjs を作る
// 2. pdf/*.pdf を site/pdf/ に写す（ダウンロードのリンク先）
// 3. docs/social-preview.png を site/og-image.png に写す
// 作られるものはコミットしない（.gitignore 済み）。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(root, 'tools/build-data.mjs')], { stdio: 'inherit' });

const dst = path.join(root, 'site/pdf');
fs.mkdirSync(dst, { recursive: true });
const pdfs = fs.readdirSync(path.join(root, 'pdf')).filter((f) => f.endsWith('.pdf'));
for (const f of pdfs) fs.copyFileSync(path.join(root, 'pdf', f), path.join(dst, f));
fs.copyFileSync(path.join(root, 'docs/social-preview.png'), path.join(root, 'site/og-image.png'));
console.log(`site/pdf/ に PDF ${pdfs.length}件、site/og-image.png を置きました。`);
