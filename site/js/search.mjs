// 条文を探す仕組み（画面に触れない部分。tests/search.mjs から直接呼べるようにしてある）
import { LAWS, UNITS } from './data.mjs';

// 条文のHTMLから、検索に使う文字列（タグのない文字だけ）を作る。
// 作った文字列は照合に使うだけで、HTMLとして画面に出さない（出すときは data.mjs の HTML をそのまま使う）。
// 「< から > まで」を数えながら落とすので、タグが入れ子になっていても取りこぼさない。
const ENTITY = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
export function plain(s) {
  let out = '';
  let depth = 0;
  for (const ch of s) {
    if (ch === '<') depth++;
    else if (ch === '>') { if (depth) depth--; }
    else if (!depth) out += ch;
  }
  return out.replace(/&(?:amp|lt|gt|quot|#39);/g, (m) => ENTITY[m]);
}

// 全角と半角、大文字と小文字の違いを無くし、空白と約物を落とす
export const norm = (s) =>
  s.normalize('NFKC').toLowerCase().replace(/[\s　、。，．・「」『』（）()〔〕［］【】〈〉…―－\-‐–—_'"`]/g, '');

const K = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
// 4 → 四、23 → 二十三、118 → 百十八（法令の条名の書き方に合わせる）
export function kanji(n) {
  if (n < 10) return K[n];
  let s = '';
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
  if (h) s += (h > 1 ? K[h] : '') + '百';
  if (t) s += (t > 1 ? K[t] : '') + '十';
  if (o) s += K[o];
  return s;
}

// 「4条」「第4条の2」のような言い方から、条名（第四条・第四条の二／ノ二）を作る。
// 返り値は [条名の候補, 残りの語]。条の指定が無ければ null。
export function artQuery(q) {
  const m = (q || '').normalize('NFKC').match(/第?\s*([0-9]+)\s*条(?:\s*[のノ]\s*([0-9]+))?/);
  if (!m) return null;
  const base = `第${kanji(+m[1])}条`;
  const names = m[2] ? [`${base}の${kanji(+m[2])}`, `${base}ノ${kanji(+m[2])}`] : [base];
  return { names, rest: q.replace(m[0], ' ') };
}

// 検索に使う文字列を、読み込み時に一度だけ作る
const BODY = UNITS.map((u) => norm(plain(`${u.a}${u.p}${u.c}${u.b}`)));
const QUES = UNITS.map((u) => norm(plain(u.q)));
const LAWNAME = UNITS.map((u) => norm(LAWS[u.l].n + (u.o || '')));

/**
 * 条文を探す。
 * @param {{q?:string, law?:number, year?:string, marked?:boolean, withQ?:boolean}} opt
 *   q: 言葉（空白で区切ると、すべてを含むものだけ）。「船舶法4条」のように条を指定できる
 *   law: LAWS の添字（指定なしは -1）／ year: 'R8' など／ marked: 網掛けのある条文だけ／ withQ: 問題文も探す（既定 true）
 * @returns {number[]} 見つかった UNITS の添字（本に載っている順）
 */
export function search(opt = {}) {
  const art = artQuery(opt.q);
  const terms = (art ? art.rest : opt.q || '').trim().split(/[\s　]+/).map(norm).filter(Boolean);
  const law = opt.law == null ? -1 : opt.law;
  const cond = terms.length || art || opt.year || opt.marked || law >= 0;
  if (!cond) return [];
  const out = [];
  for (let i = 0; i < UNITS.length; i++) {
    const u = UNITS[i];
    if (law >= 0 && u.l !== law) continue;
    if (opt.year && !u.y.includes(opt.year)) continue;
    if (opt.marked && !u.m) continue;
    if (art && !art.names.includes(u.a)) continue;
    let ok = true;
    for (const t of terms) {
      if (!(BODY[i].includes(t) || LAWNAME[i].includes(t) || (opt.withQ !== false && QUES[i].includes(t)))) { ok = false; break; }
    }
    if (ok) out.push(i);
  }
  return out;
}

// 画面で色を付けるための、語に当たる正規表現（空白や約物をまたいでも当たるようにする）
export function hitRe(q) {
  const art = artQuery(q);
  const words = (art ? art.rest : q || '').trim().split(/[\s　]+/).filter(Boolean);
  if (art) words.push(...art.names);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = [];
  for (const t of words) {
    const chars = [...t.normalize('NFKC')].map((c) => {
      const full = /[0-9A-Za-z]/.test(c) ? String.fromCharCode(c.charCodeAt(0) + 0xfee0) : null;
      return full ? `[${esc(c)}${esc(full)}]` : esc(c);
    });
    if (chars.length) parts.push(chars.join('[\\s　]*'));
  }
  return parts.length ? new RegExp(parts.join('|'), 'gi') : null;
}
