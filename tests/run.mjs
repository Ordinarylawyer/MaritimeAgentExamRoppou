// すべての検査を順に実行する: node tests/run.mjs
// 先に markdown/*.md から site/js/data.mjs を作り直してから検査する。
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const node = (rel, args = []) => spawnSync(process.execPath, [fileURLToPath(new URL(rel, import.meta.url)), ...args], { stdio: 'inherit', env: process.env });

let ok = node('../tools/build-data.mjs').status === 0;
if (!ok) console.log('  NG   site/js/data.mjs を作れませんでした');
for (const t of ['data.mjs', 'search.mjs', 'privacy.mjs']) {
  console.log(`== ${t}`);
  if (node(t).status !== 0) ok = false;
}
console.log(ok ? 'ALL PASS' : 'FAILED');
process.exit(ok ? 0 : 1);
