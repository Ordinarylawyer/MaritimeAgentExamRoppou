// 画面。条文の検索結果とダウンロードの一覧を組み立てる。
import { LAWS, YEARS, FILES, UNITS } from './data.mjs';
import { search, hitRe } from './search.mjs';

const $ = (id) => document.getElementById(id);
const PAGE = 40;                       // 一度に表示する件数
let found = [];
let shown = 0;

// ---- ダウンロード ----------------------------------------------------------
function files() {
  const ul = $('files');
  let group = '';
  for (const f of FILES) {
    if (f.g && f.g !== group) {
      group = f.g;
      const h = document.createElement('li');
      h.className = 'fgroup';
      h.textContent = group;
      ul.append(h);
    }
    const li = document.createElement('li');
    li.className = 'file';
    const h = document.createElement('h3');
    h.textContent = f.t;
    const p = document.createElement('p');
    p.textContent = f.d;
    const a = document.createElement('a');
    a.className = 'btn';
    a.href = `pdf/${encodeURIComponent(f.f)}`;
    a.setAttribute('download', f.f);
    a.textContent = 'ダウンロード';
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = `PDF ${f.pages}ページ・${f.mb.toFixed(1)} MB`;
    li.append(h, p, a, meta);
    ul.append(li);
  }
}

// ---- 検索欄 ----------------------------------------------------------------
function options() {
  const law = $('law');
  law.append(new Option('すべての科目', '-1'));
  LAWS.forEach((l, i) => law.append(new Option(l.n, String(i))));
  const year = $('year');
  year.append(new Option('すべて', ''));
  for (const y of YEARS) year.append(new Option(y[0] === 'H' ? `平成${y.slice(1)}年度` : `令和${y.slice(1)}年度`, y));
}

// 検索語に当たるところへ色を付ける（タグを壊さないように、文字の部分だけを見る）
function mark(node, re) {
  if (!re) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const texts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n);
  for (const t of texts) {
    const s = t.nodeValue;
    re.lastIndex = 0;
    if (!re.test(s)) continue;
    re.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0;
    for (let m = re.exec(s); m; m = re.exec(s)) {
      if (m.index > last) frag.append(s.slice(last, m.index));
      const span = document.createElement('span');
      span.className = 'hit';
      span.textContent = m[0];
      frag.append(span);
      last = m.index + m[0].length;
      if (m[0] === '') re.lastIndex++;
    }
    frag.append(s.slice(last));
    t.replaceWith(frag);
  }
}

function card(i, re) {
  const u = UNITS[i];
  const el = document.createElement('article');
  el.className = 'unit';

  const where = document.createElement('div');
  where.className = 'where';
  const law = document.createElement('span');
  law.className = 'law';
  law.textContent = LAWS[u.l].n;
  where.append(law);
  if (u.o) { const o = document.createElement('span'); o.className = 'ord'; o.textContent = u.o; where.append(o); }
  if (u.c) where.append(document.createTextNode(`　${u.c}`));
  el.append(where);

  if (u.a || u.p) {
    const art = document.createElement('div');
    art.className = 'art';
    art.textContent = u.a;
    if (u.p) { const cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = `（${u.p}）`; art.append(cap); }
    el.append(art);
  }
  if (u.y.length) {
    const ys = document.createElement('span');
    ys.className = 'years';
    for (const y of u.y) { const s = document.createElement('span'); s.textContent = y; ys.append(s); }
    el.append(ys);
  }
  if (u.b) {
    const b = document.createElement('div');
    b.className = 'body';
    b.innerHTML = u.b;
    mark(b, re);
    el.append(b);
  }
  if (u.q) {
    const d = document.createElement('details');
    d.className = 'q';
    const n = u.q.split('\n').filter((x) => x.trim()).length;
    const sm = document.createElement('summary');
    sm.textContent = `出題（問題文・模範解答）${n}件を見る`;
    const qb = document.createElement('div');
    qb.className = 'qbody';
    qb.innerHTML = u.q;
    mark(qb, re);
    d.append(sm, qb);
    el.append(d);
  }
  return el;
}

function draw(reset) {
  const box = $('results');
  const re = hitRe($('q').value);
  if (reset) { box.textContent = ''; shown = 0; }
  const end = Math.min(found.length, shown + PAGE);
  const frag = document.createDocumentFragment();
  for (; shown < end; shown++) frag.append(card(found[shown], re));
  box.append(frag);
  $('more').hidden = shown >= found.length;
  if (!found.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = $('q').value.trim() || $('year').value || $('marked').checked || $('law').value !== '-1'
      ? '見つかりませんでした。言葉を短くするか、科目・年度の絞り込みを外してみてください。'
      : '言葉を入れるか、科目・出題年度で絞り込んでください。';
    box.append(p);
  }
}

function run() {
  found = search({
    q: $('q').value,
    law: Number($('law').value),
    year: $('year').value,
    marked: $('marked').checked,
    withQ: $('withq').checked,
  });
  $('count').textContent = found.length ? `${found.length}件` : '';
  draw(true);
  const u = new URL(location.href);
  const q = $('q').value.trim();
  q ? u.searchParams.set('q', q) : u.searchParams.delete('q');
  $('law').value !== '-1' ? u.searchParams.set('law', $('law').value) : u.searchParams.delete('law');
  $('year').value ? u.searchParams.set('year', $('year').value) : u.searchParams.delete('year');
  history.replaceState(null, '', u);
}

function start() {
  files();
  options();
  const p = new URL(location.href).searchParams;
  if (p.get('q')) $('q').value = p.get('q');
  if (p.get('law')) $('law').value = p.get('law');
  if (p.get('year')) $('year').value = p.get('year');
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 120); };
  $('q').addEventListener('input', later);
  for (const id of ['law', 'year', 'marked', 'withq']) $(id).addEventListener('change', run);
  $('more').addEventListener('click', () => draw(false));
  $('built').textContent = `条文 ${UNITS.length.toLocaleString('ja-JP')}件・${LAWS.length - 1}科目と口述試験過去問題集を収録（平成29年度〜令和8年度の出題実績）。`;
  run();
}

start();
