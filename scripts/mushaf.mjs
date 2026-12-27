// Builds data/mushaf.json: every page of the Madinah Mushaf (٦٠٤ وجهًا) as its lines, in the
// glyph codes of the King Fahd Complex font of that page (code_v2 of api.quran.com, the same
// text and the same line breaks as the printed mushaf).
//
//   node scripts/mushaf.mjs
//
// Each page is { j: juz, h: hizb, s: surah of its first line, l: its lines }, and a line is:
//   ["s", surah]  a surah's name band        ["b"]  the basmala
//   ["t", [[verse, codes], …]]  a line, in the pieces of the verses it holds ("2:255"), so a
//                               verse can be lit while it is recited and repeated on its own
// The words are placed by v2_page and line_v2, the page and line of the edition the fonts were cut
// from. The API's own pages follow an older edition that breaks some twenty pages elsewhere, and a
// code drawn in another page's font shows another verse. check() refuses such a mix.
//
// The fonts themselves are not kept here: the app fetches the page's font when it shows it
// (js/mushaf.js) and the browser keeps it, so only the pages the user reads are downloaded.

import { mkdirSync, writeFileSync } from 'node:fs';

const API = 'https://api.quran.com/api/v4/verses/by_page';
const PAGES = 604;
const LINES = 15;
const FIELDS = 'words=true&word_fields=code_v2,v2_page,line_v2&per_page=50';
// Surahs with no basmala before them: al-Fatihah has it as a verse, at-Tawbah has none.
const NO_BASMALA = new Set([1, 9]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === tries) throw new Error(`${url}: ${e.message}`);
      await sleep(500 * i);
    }
  }
}

async function page(n) {
  const verses = [];
  // A page may hold more verses than one answer does.
  for (let at = 1; at; ) {
    const data = await get(`${API}/${n}?${FIELDS}&page=${at}`);
    verses.push(...data.verses);
    at = data.pagination?.next_page;
  }
  return verses;
}

// All the verses, a few pages at a time (easy on the API).
const answers = [];
let next = 1;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next <= PAGES) {
    const n = next++;
    answers[n] = await page(n);
    if (n % 25 === 0) process.stdout.write(`\r${n} / ${PAGES}`);
    await sleep(60);
  }
}));
process.stdout.write('\n');
const verses = answers.flat();

// The words on their own page and line, and before the first verse of a surah its name band and
// its basmala on the lines above it — on the page before when the mushaf prints the name there.
const book = Array.from({ length: PAGES + 1 }, () => ({ rows: new Map(), heads: new Map(), last: null, s: 0 }));
for (const v of verses) {
  const surah = Number(v.verse_key.split(':')[0]);
  for (const w of v.words) {
    if ((w.char_type_name !== 'word' && w.char_type_name !== 'end') || !w.code_v2) continue;
    const p = book[w.v2_page], line = w.line_v2;
    if (v.verse_number === 1 && w.position === 1) {
      const above = NO_BASMALA.has(surah) ? [['s', surah]] : [['s', surah], ['b']];
      above.forEach((row, i) => {
        const at = line - above.length + i;
        const [q, l] = at >= 1 ? [p, at] : [book[w.v2_page - 1], LINES + at];
        q.heads.set(l, [...(q.heads.get(l) || []), row]);
      });
    }
    const row = p.rows.get(line) || [];
    const last = row[row.length - 1];
    if (last && last[0] === v.verse_key) last[1] += ` ${w.code_v2}`;
    else row.push([v.verse_key, w.code_v2]);
    p.rows.set(line, row);
    p.s ||= surah;
    p.last = v;
  }
}

const pages = {};
for (let n = 1; n <= PAGES; n++) {
  const { rows, heads, last, s } = book[n];
  if (!last) throw new Error(`page ${n} came back empty`);
  const l = [];
  for (const line of [...new Set([...rows.keys(), ...heads.keys()])].sort((a, b) => a - b)) {
    if (heads.has(line)) l.push(...heads.get(line));
    if (rows.has(line)) l.push(['t', rows.get(line)]);
  }
  // The juz and the hizb the page ends in, as the printed mushaf heads its pages.
  pages[n] = { j: last.juz_number, h: last.hizb_number, s, l };
}

// Every verse once and in its order, and the codes of each page rising without a repeat — which
// they do only when all of them belong to that page's font.
(function check() {
  const seen = [];
  for (let n = 1; n <= PAGES; n++) {
    let before = 0;
    for (const [kind, row] of pages[n].l) {
      if (kind !== 't') continue;
      for (const [key, codes] of row) {
        if (seen[seen.length - 1] !== key) seen.push(key);
        for (const c of codes.replace(/\s/g, '')) {
          if (c.codePointAt(0) <= before) throw new Error(`page ${n}, ${key}: a code from another page`);
          before = c.codePointAt(0);
        }
      }
    }
    if (pages[n].l.length > LINES) throw new Error(`page ${n} has ${pages[n].l.length} lines`);
  }
  if (seen.length !== 6236 || new Set(seen).size !== 6236) throw new Error(`${seen.length} verses, not 6236`);
})();

mkdirSync('data', { recursive: true });
const json = JSON.stringify(pages);
writeFileSync('data/mushaf.json', json);
console.log(`data/mushaf.json — ${PAGES} pages, ${(json.length / 1024).toFixed(0)} KB`);
