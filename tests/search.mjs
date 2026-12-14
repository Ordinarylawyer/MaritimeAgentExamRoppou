// 条文の探し方（site/js/search.mjs）を見る
import assert from 'node:assert/strict';
import { LAWS, UNITS } from '../site/js/data.mjs';
import { search, hitRe, kanji, artQuery, norm, plain } from '../site/js/search.mjs';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('  ok  ', name); } catch (e) { fail++; console.log('  NG  ', name); console.log(e.message); } };
const names = (r) => r.map((i) => `${LAWS[UNITS[i].l].n}${UNITS[i].o ? '／' + UNITS[i].o : ''} ${UNITS[i].a}`);

t('言葉で探す', () => {
  const r = search({ q: '堪航性' });
  assert.ok(r.length > 5, `${r.length}件`);
  assert.ok(names(r).includes('船舶安全法 第一条'));
});

t('空白で区切ると、すべてを含むものだけ', () => {
  const both = search({ q: '船籍港 測度' });
  const one = search({ q: '船籍港' });
  assert.ok(both.length < one.length && both.length > 0);
  for (const i of both) {
    const u = UNITS[i];
    const s = norm(plain(`${u.a}${u.p}${u.c}${u.b}${u.q}${LAWS[u.l].n}${u.o}`));
    assert.ok(s.includes('船籍港') && s.includes('測度'));
  }
});

t('算用数字の条で探せる（船舶法4条）', () => {
  const r = search({ q: '船舶法4条' });
  assert.ok(r.length >= 1);
  for (const i of r) assert.equal(UNITS[i].a, '第四条');
  assert.ok(names(r).includes('船舶法 第四条'));
});

t('枝番の条で探せる（船舶安全法 第4条の2）', () => {
  const r = search({ q: '船舶安全法 第4条の2' });
  assert.ok(r.length >= 1, '見つからない');
  for (const i of r) assert.match(UNITS[i].a, /^第四条[のノ]二$/);
});

t('漢数字に直す', () => {
  assert.equal(kanji(4), '四');
  assert.equal(kanji(10), '十');
  assert.equal(kanji(23), '二十三');
  assert.equal(kanji(118), '百十八');
  assert.equal(kanji(215), '二百十五');
  assert.deepEqual(artQuery('23条の39').names, ['第二十三条の三十九', '第二十三条ノ三十九']);
  assert.equal(artQuery('堪航性'), null);
});

t('科目・出題年度・網掛けで絞り込む', () => {
  const li = LAWS.findIndex((l) => l.n === '港則法');
  const r = search({ law: li });
  assert.ok(r.length > 10);
  for (const i of r) assert.equal(UNITS[i].l, li);
  const r8 = search({ year: 'R8' });
  assert.ok(r8.length > 50, `R8 ${r8.length}件`);
  for (const i of r8) assert.ok(UNITS[i].y.includes('R8'));
  for (const i of search({ marked: true })) assert.equal(UNITS[i].m, 1);
});

t('問題文だけに出てくる言葉は、入／切で結果が変わる', () => {
  const on = search({ q: '誤っている場合は' });
  const off = search({ q: '誤っている場合は', withQ: false });
  assert.ok(on.length > off.length, `${on.length} / ${off.length}`);
});

t('何も指定しなければ何も返さない', () => {
  assert.deepEqual(search({}), []);
  assert.deepEqual(search({ q: '　 ' }), []);
});

t('結果は本に載っている順', () => {
  const r = search({ q: '船舶' });
  for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1]);
});

t('色を付けるための正規表現', () => {
  const re = hitRe('船籍港');
  assert.ok(re.test('日本ニ船籍港ヲ定メ'));
  assert.ok(hitRe('4条').test('第四条'), '条名にも当たる');
  assert.equal(hitRe('   '), null);
});

t('タグを落とす処理は、入れ子や壊れたタグでも取りこぼさない', () => {
  assert.equal(plain('<b>第一条</b>　堪航性'), '第一条　堪航性');
  assert.equal(plain('<<b>b>船舶</b>'), '船舶');
  assert.equal(plain('<mark>日本<u>船舶</u></mark>'), '日本船舶');
  assert.equal(plain('a &amp; b &lt;c&gt;'), 'a & b <c>');
  assert.doesNotMatch(plain('<scr<b>ipt>x</scr<b>ipt>'), /</);
});

process.exit(fail ? 1 : 0);
