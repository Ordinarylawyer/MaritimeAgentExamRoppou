// 外部と通信しない約束を確かめる
// - CSP で外部との通信を禁止している
// - 通信・保存の API を使っていない（fetch・XMLHttpRequest・WebSocket・sendBeacon・localStorage など）
// - 外部の URL からスクリプト・スタイル・画像・フォントを読んでいない
// - style 属性を使っていない（CSP で禁止しているため、使うと表示が崩れる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNITS } from '../site/js/data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const t = (name, fn) => { try { fn(); console.log('  ok  ', name); } catch (e) { fail++; console.log('  NG  ', name); console.log(e.message); } };

const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const code = ['site/js/app.mjs', 'site/js/search.mjs'].map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]);

t('CSP で通信を禁止', () => {
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /default-src 'self'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval/);
});

t('外部のスクリプト・スタイル・画像を読まない', () => {
  assert.doesNotMatch(html, /<(script|link(?![^>]*rel="canonical")|img)[^>]+(src|href)="https?:/);
  for (const [f, src] of code) assert.doesNotMatch(src, /from\s+['"]https?:/, f);
});

t('通信・保存の API を使わない', () => {
  for (const [f, src] of code) {
    assert.doesNotMatch(src, /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|eval|Function\()\b/, f);
  }
});

t('style 属性を使わない', () => {
  assert.doesNotMatch(html, /\sstyle="/);
  for (const [f, src] of code) assert.doesNotMatch(src, /\.style\./, f);
});

t('本文に外部の画像・スクリプトを混ぜない', () => {
  for (const u of UNITS) assert.doesNotMatch(`${u.b}${u.q}`, /<(script|img|iframe|style)/i, `${u.l} ${u.a}`);
});

process.exit(fail ? 1 : 0);
