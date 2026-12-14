// markdown/*.md から、画面が読むデータ（site/js/data.mjs）を作る。
//   node tools/build-data.mjs
// 法令集の本文は markdown/ が正本で、ここで作るデータはその写しにすぎない。
// site/js/data.mjs は作られるファイルなのでコミットしない（.gitignore 済み。公開時は GitHub Actions が作る）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mdDir = path.join(root, 'markdown');
const outFile = path.join(root, 'site/js/data.mjs');

// ---- markdown の行をブラウザに出す HTML に直す ------------------------------
// 本文に元から入っている <mark> と <u> だけを残し、ほかの < > & は文字として扱う。
const KEEP = [['<mark>', '\u0001'], ['</mark>', '\u0002'], ['<u>', '\u0003'], ['</u>', '\u0004']];
export function toHtml(line) {
  let s = line;
  for (const [tag, ph] of KEEP) s = s.split(tag).join(ph);
  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  for (const [tag, ph] of KEEP) s = s.split(ph).join(tag);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/【([^】]*)】/g, '<span class="lab">【$1】</span>');
  return s;
}

// HTML からタグを取り除いて、検索に使う文字列にする
export function toText(html) {
  return html.replace(/<[^>]*>/g, '');
}

// 検索用の正規化：全角英数字を半角に、カタカナの濁点等をまとめ、空白と約物を落とす
export function norm(s) {
  return s.normalize('NFKC').toLowerCase().replace(/[\s　、。，．・「」『』（）()〔〕［］【】〈〉…―－\-‐–—_'"`･｡｢｣､]/g, '');
}

const ART = /^(?:>\s?)?[　\s]*(?:<mark>)?\*\*(第[一二三四五六七八九十百千]+条(?:[ノの][一二三四五六七八九十百]+)*)\*\*/;
const ORD = /^>\s*\*\*▼\s*(.+?)\*\*\s*$/;
const CAP = /^(?:>\s?)?[　\s]*[（(]([^（）()]{1,40})[）)]\s*$/;
const HEAD = /^(#{2,3})\s*(.+?)\s*$/;
const QUES = /^(?:>\s?)?[　\s]*([◇◆])(.*)$/;
const ASK = /^(?:>\s?)?[　\s]*\*\*問\*\*/;

// 【R8-1(1)ア H29口述】のような出題ラベルから、出題年度（H29・R8 など）を拾う
function years(line, set) {
  for (const m of line.matchAll(/【([^】]*)】/g)) {
    for (const tag of m[1].split(/[\s　]+/)) {
      const y = tag.match(/^([HR])(\d+)/);
      if (y) set.add(y[1] + y[2]);
    }
  }
  for (const m of line.matchAll(/〔([HR\d０-９・，,\s]+)〕/g)) {
    for (const tag of m[1].split(/[・,，\s　]+/)) {
      const y = tag.match(/^([HR])(\d+)$/);
      if (y) set.add(y[1] + y[2]);
    }
  }
}

function parseFile(file, li) {
  const src = fs.readFileSync(path.join(mdDir, file), 'utf8').split(/\r?\n/);
  const law = { f: file, n: file.replace(/^\d+_/, '').replace(/\.md$/, ''), no: '', d: '', ords: [] };
  const units = [];
  const ctxs = ['', '', ''];  // 編/章・節・款
  let ord = '';       // ▼ の政省令名（空なら上位法令）
  let cap = '';       // 直前の（見出し）
  let cur = null;     // 組み立て中の条
  let inRei = false;  // 冒頭の凡例
  let named = false;  // 法令名を読んだか

  const push = () => { if (cur && (cur.b.length || cur.q.length)) { cur.y = [...cur.y]; units.push(cur); } cur = null; };
  const start = (a) => { push(); cur = { l: li, c: ctxs.filter(Boolean).join('　＞　'), a, p: cap, o: ord, b: [], q: [], y: new Set(), m: 0 }; cap = ''; return cur; };

  for (let i = 0; i < src.length; i++) {
    const line = src[i];
    if (!line.trim() || line.trim() === '---') continue;
    if (!line.replace(/^>/, '').trim()) continue;              // 引用の中の空行
    if (law.no && line.includes(law.no) && line.includes('／施行日')) continue;
    if (/^#\s/.test(line)) {                                   // 法令名（最初の # だけ。以降の # は章と同じ扱い）
      const t = line.replace(/^#\s*/, '').replace(/^\d+[．.]\s*/, '');
      if (named) { push(); ctxs[0] = t; ctxs[1] = ctxs[2] = ''; ord = ''; cap = ''; continue; }
      if (t) { law.n = t; named = true; }
      // 次の非空行は法令番号・施行日・掲載政省令
      for (let j = i + 1; j < src.length && j < i + 6; j++) {
        const s = src[j].trim();
        if (!s) continue;
        if (/^>/.test(s) || /^#/.test(s)) break;
        const no = s.match(/^([^／]+)／施行日\s*([0-9年月日/：: ]+)/);
        if (no) { law.no = no[1].trim(); law.d = no[2].trim(); }
        const od = s.match(/［掲載政省令］(.+)$/);
        if (od) law.ords = od[1].split(/[、,]/).map((x) => x.trim()).filter(Boolean);
        break;
      }
      continue;
    }
    if (/^>\s*\*\*凡例\*\*/.test(line)) { inRei = true; continue; }
    if (inRei) { if (/^>/.test(line)) continue; inRei = false; }
    const h = line.match(HEAD);
    if (h) {
      push();
      const lv = h[1].length - 1;                              // ## → 1、### → 2
      ctxs[lv] = h[2];
      for (let k = lv + 1; k < ctxs.length; k++) ctxs[k] = '';
      ord = ''; cap = '';
      continue;
    }
    const o = line.match(ORD);
    if (o) { push(); ord = o[1].replace(/（.*/, '').trim(); if (!law.ords.includes(ord)) law.ords.push(ord); cap = ''; continue; }
    if (!/^>/.test(line) && ord) ord = '';                      // ▼ ブロックの外に出た

    const a = line.match(ART);
    if (a) {
      start(a[1]);
      cur.b.push(toHtml(line.replace(/^>\s?/, '')));
      years(line, cur.y);
      if (line.includes('<mark>')) cur.m = 1;
      continue;
    }
    const q = line.match(QUES);
    if (q && cur) { cur.q.push(toHtml(line.replace(/^>\s?/, ''))); years(line, cur.y); continue; }
    if (ASK.test(line)) {                                       // 口述問題集（90_）
      start('');
      cur.q.push(toHtml(line.replace(/^>\s?/, '')));
      years(line, cur.y);
      continue;
    }
    const c = line.match(CAP);
    if (c && !cur?.b.length) { cap = c[1]; continue; }
    if (c && cur) { push(); cap = c[1]; continue; }             // 次の条の見出し
    if (cur) {
      const t = line.replace(/^>\s?/, '');
      if (cur.q.length) cur.q.push(toHtml(t)); else cur.b.push(toHtml(t));
      years(line, cur.y);
      if (line.includes('<mark>')) cur.m = 1;
    } else {                                                     // 条に属さない本文（前文・表など）
      start('');
      cur.b.push(toHtml(line.replace(/^>\s?/, '')));
      years(line, cur.y);
      if (line.includes('<mark>')) cur.m = 1;
    }
  }
  push();
  // 条に属さない短い断片（表の行など）は前の塊にまとめる
  const merged = [];
  for (const u of units) {
    const prev = merged[merged.length - 1];
    if (!u.a && !u.q.length && prev && !prev.a && !prev.q.length && prev.c === u.c && prev.o === u.o) {
      prev.b.push(...u.b); prev.q.push(...u.q); prev.y = [...new Set([...prev.y, ...u.y])]; prev.m ||= u.m;
    } else merged.push(u);
  }
  return { law, units: merged };
}

// data/files.json に書いた PDF の一覧に、実際のファイルの大きさを足す
function pdfFiles() {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'data/files.json'), 'utf8'));
  return list.map((x) => {
    const p = path.join(root, 'pdf', x.f);
    if (!fs.existsSync(p)) throw new Error(`pdf/${x.f} がありません（data/files.json と pdf/ が合っていません）`);
    return { ...x, mb: +(fs.statSync(p).size / 1048576).toFixed(1) };
  });
}

export function build() {
  const files = fs.readdirSync(mdDir).filter((f) => f.endsWith('.md')).sort();
  const laws = [];
  const units = [];
  files.forEach((f, i) => {
    const r = parseFile(f, i);
    laws.push(r.law);
    for (const u of r.units) {
      units.push({ l: u.l, c: u.c, a: u.a, p: u.p, o: u.o, m: u.m, y: u.y.sort(), b: u.b.join('\n'), q: u.q.join('\n') });
    }
  });
  return { laws, units, files: pdfFiles() };
}

export function render(data) {
  const years = [...new Set(data.units.flatMap((u) => u.y))].sort((a, b) => {
    const k = (s) => (s[0] === 'H' ? 0 : 1) * 1000 + Number(s.slice(1));
    return k(a) - k(b);
  });
  return [
    '// このファイルは tools/build-data.mjs が markdown/*.md から作ります。直接編集しないでください。',
    '// 本文の正本は markdown/ です。',
    `export const LAWS = ${JSON.stringify(data.laws)};`,
    `export const YEARS = ${JSON.stringify(years)};`,
    `export const FILES = ${JSON.stringify(data.files)};`,
    `export const UNITS = JSON.parse(${JSON.stringify(JSON.stringify(data.units))});`,
    '',
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = build();
  const out = render(data);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, out);
  console.log(`site/js/data.mjs を作りました（法令 ${data.laws.length}・条文等 ${data.units.length}・PDF ${data.files.length}・${(Buffer.byteLength(out) / 1048576).toFixed(1)} MB）`);
}
