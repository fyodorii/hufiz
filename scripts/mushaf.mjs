// Builds data/mushaf.json: every page of the Madinah Mushaf (٦٠٤ وجهًا) as its lines, in the
// glyph codes of the King Fahd Complex font of that page (code_v2 of api.quran.com, the same
// text and the same line breaks as the printed mushaf).
//
//   node scripts/mushaf.mjs            # all the pages
//   node scripts/mushaf.mjs 1 10       # a range, while trying
//
// Each page is { j: juz, h: hizb, s: surah of its first line, l: its lines }, and a line is:
//   ["s", surah]  a surah's name band        ["b"]  the basmala
//   ["t", [[verse, codes], …]]  a line, in the pieces of the verses it holds ("2:255"), so a
//                               verse can be lit while it is recited and repeated on its own
// The fonts themselves are not kept here: the app fetches the page's font when it shows it
// (js/mushaf.js) and the browser keeps it, so only the pages the user reads are downloaded.

import { mkdirSync, writeFileSync } from 'node:fs';

const API = 'https://api.quran.com/api/v4/verses/by_page';
const [from = 1, to = 604] = process.argv.slice(2).map(Number);
// Surahs with no basmala before them: al-Fatihah has it as a verse, at-Tawbah has none.
const NO_BASMALA = new Set([1, 9]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(n, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(`${API}/${n}?words=true&word_fields=code_v2,line_number&per_page=50`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      let verses = data.verses;
      // A page with more verses than one answer holds.
      let next = data.pagination?.next_page;
      while (next) {
        const more = await (await fetch(`${API}/${n}?words=true&word_fields=code_v2,line_number&per_page=50&page=${next}`)).json();
        verses = verses.concat(more.verses);
        next = more.pagination?.next_page;
      }
      return verses;
    } catch (e) {
      if (i === tries) throw new Error(`page ${n}: ${e.message}`);
      await sleep(500 * i);
    }
  }
}

// The lines of a page: the words by their line number, and before the first verse of a surah
// its name band and its basmala, each on the line above as the mushaf prints them.
function lines(verses) {
  const rows = new Map(); // line number → [[verse key, codes], …]
  const starts = new Map(); // line number → the surah starting on it
  for (const v of verses) {
    const surah = Number(v.verse_key.split(':')[0]);
    for (const w of v.words) {
      if (w.char_type_name !== 'word' && w.char_type_name !== 'end') continue;
      const code = w.code_v2;
      if (!code) continue;
      const line = w.line_number;
      const row = rows.get(line) || [];
      const last = row[row.length - 1];
      if (last && last[0] === v.verse_key) last[1] += ` ${code}`;
      else row.push([v.verse_key, code]);
      rows.set(line, row);
      if (v.verse_number === 1 && w.position === 1 && !starts.has(line)) starts.set(line, surah);
    }
  }
  const out = [];
  for (const line of [...rows.keys()].sort((a, b) => a - b)) {
    const surah = starts.get(line);
    if (surah) {
      out.push(['s', surah]);
      if (!NO_BASMALA.has(surah)) out.push(['b']);
    }
    out.push(['t', rows.get(line)]);
  }
  return out;
}

const pages = {};
for (let n = from; n <= to; n++) {
  const verses = await page(n);
  const last = verses[verses.length - 1];
  // The juz and the hizb the page ends in, as the printed mushaf heads its pages.
  pages[n] = { j: last.juz_number, h: last.hizb_number, s: Number(verses[0].verse_key.split(':')[0]), l: lines(verses) };
  if (!pages[n].l.length) throw new Error(`page ${n} came back empty`);
  if (n % 25 === 0 || n === to) process.stdout.write(`\r${n} / ${to}`);
  await sleep(120); // easy on the API
}
process.stdout.write('\n');

mkdirSync('data', { recursive: true });
writeFileSync('data/mushaf.json', JSON.stringify(pages));
const size = JSON.stringify(pages).length;
console.log(`data/mushaf.json — ${to - from + 1} pages, ${(size / 1024).toFixed(0)} KB`);
