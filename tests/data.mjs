// markdown/*.md から作ったデータが、法令集の中身と合っているかを見る
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAWS, YEARS, FILES, UNITS } from '../site/js/data.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const t = (name, fn) => { try { fn(); console.log('  ok  ', name); } catch (e) { fail++; console.log('  NG  ', name); console.log(e.message); } };
const find = (law, art, ord) => UNITS.find((u) => LAWS[u.l].n === law && u.a === art && (ord === undefined || u.o === ord));

t('markdown のファイルの数だけ科目がある', () => {
  const md = fs.readdirSync(path.join(root, 'markdown')).filter((f) => f.endsWith('.md'));
  assert.equal(LAWS.length, md.length);
  assert.ok(LAWS.length >= 21, `${LAWS.length} 科目`);
});

t('科目名が法令名になっている', () => {
  for (const n of ['日本国憲法', '民法', '商法', '船員法', '船舶法', '船舶安全法', '港則法', '造船法']) {
    assert.ok(LAWS.some((l) => l.n === n), `${n} がない`);
  }
  for (const l of LAWS) assert.doesNotMatch(l.n, /^\d/, l.n);
});

t('条文の数と、網掛けのある条文の数', () => {
  assert.ok(UNITS.length > 3500, `条文等 ${UNITS.length}`);
  assert.ok(UNITS.filter((u) => u.a).length > 3400, '条名のある単位が少ない');
  assert.ok(UNITS.filter((u) => u.m).length > 600, `網掛け ${UNITS.filter((u) => u.m).length}`);
  for (const u of UNITS) assert.ok(u.b || u.q, `中身のない単位: ${LAWS[u.l].n} ${u.a}`);
});

t('出題年度は平成29年度〜令和8年度', () => {
  assert.deepEqual(YEARS, ['H29', 'H30', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8']);
  for (const y of YEARS) assert.ok(UNITS.some((u) => u.y.includes(y)), `${y} の出題が拾えていない`);
});

t('民法を収録している（第六百三十二条）', () => {
  const u = find('民法', '第六百三十二条', '');
  assert.match(u.b, /当事者の一方がある仕事を完成することを約し/);
  assert.equal(u.m, 1);
  assert.ok(u.y.includes('R7'), u.y.join(','));
  assert.match(u.q, /◇R7-1\(4\)/);
  assert.ok(UNITS.filter((x) => LAWS[x.l].n === '民法').length > 1000, '民法の条文が少ない');
});

t('条文の本文・見出し・出題ラベルを読めている（船舶法第一条）', () => {
  const u = find('船舶法', '第一条', '');
  assert.match(u.b, /左ノ船舶ヲ以テ日本船舶トス/);
  assert.equal(u.m, 1);
  assert.ok(u.y.includes('R8'), u.y.join(','));
  assert.match(u.q, /◇R8-1\(3\)/);
});

t('政省令は上位法令と別に持っている（船舶法施行細則第八条）', () => {
  const u = find('船舶法', '第八条', '船舶法施行細則');
  assert.ok(u, '船舶法施行細則第八条が見つからない');
  assert.match(u.b, /総トン数ノ測度ヲ申請セントスル者/);
  const law = find('船舶法', '第八条', '');
  assert.ok(law && law.b !== u.b, '上位法令の第八条と混ざっている');
});

t('見出し（条名の前の（　））を拾えている', () => {
  const u = find('船員法', '第八条', '');
  assert.equal(u.p, '発航前の検査');
  assert.match(u.c, /^第二章/);
});

t('口述試験の過去問題集が入っている', () => {
  const ls = LAWS.findIndex((l) => l.n.includes('口述'));
  assert.ok(ls >= 0, '口述試験過去問題集がない');
  const qs = UNITS.filter((u) => u.l === ls && u.q);
  assert.ok(qs.length > 100, `口述の問 ${qs.length}`);
  assert.ok(qs.some((u) => /日本船舶の国籍要件/.test(u.q)));
});

t('ダウンロードの一覧が pdf/ と合っている', () => {
  assert.equal(FILES.length, 8);
  assert.deepEqual([...new Set(FILES.map((f) => f.g))], ['民法を含む全20科目', '民法を除く19科目']);
  for (const f of FILES) {
    assert.ok(fs.existsSync(path.join(root, 'pdf', f.f)), `pdf/${f.f} がない`);
    assert.ok(f.pages > 100 && f.mb > 0, `${f.f} のページ数・大きさ`);
    assert.ok(f.t && f.d, `${f.f} の説明`);
  }
});

t('タグは mark・u・b・span だけ（スクリプトを混ぜない）', () => {
  const tags = new Set();
  for (const u of UNITS) for (const m of `${u.b}\n${u.q}`.matchAll(/<\/?([a-z]+)/g)) tags.add(m[1]);
  assert.deepEqual([...tags].sort(), ['b', 'mark', 'span', 'u']);
});

process.exit(fail ? 1 : 0);
