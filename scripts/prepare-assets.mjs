import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATASETS_DIR = path.join(PUBLIC_DIR, 'datasets');
const BIBLES_DIR = path.join(DATASETS_DIR, 'bibles');
const LEXICONS_DIR = path.join(DATASETS_DIR, 'lexicons');
const INTERLINEAR_DIR = path.join(DATASETS_DIR, 'interlinear');
const XREFS_DIR = path.join(DATASETS_DIR, 'xrefs');
const CACHE_RAW_DIR = path.join(ROOT, '.cache-raw-datasets');

for (const dir of [PUBLIC_DIR, DATASETS_DIR, BIBLES_DIR, LEXICONS_DIR, INTERLINEAR_DIR, XREFS_DIR, CACHE_RAW_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// ==========================================
// 1. PURE NODE PNG ICON GENERATOR (ZERO DEPS)
// ==========================================
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateBrandPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.72 : 0.88; // 14% safe margin on each side for maskable
  const pad = (size * (1 - scale)) / 2;

  const navyR = 19, navyG = 35, navyB = 71;
  const royalR = 29, royalG = 51, royalB = 99;
  const goldR = 229, goldG = 197, goldB = 117;
  const softGoldR = 201, softGoldG = 162, softGoldB = 77;

  const setPx = (x, y, r, g, b, a = 255) => {
    const idx = y * (1 + size * 4) + 1 + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      // Normalized coords in [-1, 1] inside safe zone
      const nx = (x - cx) / (size * scale * 0.5);
      const ny = (y - cy) / (size * scale * 0.5);

      let r = navyR, g = navyG, b = navyB;

      // Subtle radial navy gradient
      const dist = Math.hypot(x - cx, y - cy) / (size * 0.7);
      if (dist < 1) {
        const f = 1 - dist;
        r = Math.round(navyR + f * 10);
        g = Math.round(navyG + f * 14);
        b = Math.round(navyB + f * 24);
      }

      // Rounded border frame inside safe zone
      const frame = Math.max(Math.abs(nx), Math.abs(ny));
      if (!maskable && frame > 0.98 && frame < 1.02) {
        r = softGoldR; g = softGoldG; b = softGoldB;
      }

      // Open book pages (left & right)
      const inBookY = ny > -0.58 && ny < 0.48;
      const inLeftPage = inBookY && nx > -0.68 && nx < -0.04;
      const inRightPage = inBookY && nx > 0.04 && nx < 0.68;

      if (inLeftPage || inRightPage) {
        r = royalR; g = royalG; b = royalB;
        // Gold border around pages
        const pageEdgeX = inLeftPage
          ? Math.min(Math.abs(nx + 0.68), Math.abs(nx + 0.04))
          : Math.min(Math.abs(nx - 0.04), Math.abs(nx - 0.68));
        const pageEdgeY = Math.min(Math.abs(ny + 0.58), Math.abs(ny - 0.48));
        if (pageEdgeX < 0.055 || pageEdgeY < 0.055) {
          r = goldR; g = goldG; b = goldB;
        }
        // Horizontal text lines
        const isLine1 = Math.abs(ny + 0.30) < 0.032;
        const isLine2 = Math.abs(ny + 0.12) < 0.028;
        const isLine3 = Math.abs(ny - 0.06) < 0.028;
        const isLine4 = Math.abs(ny - 0.24) < 0.028;
        const withinLineX = inLeftPage ? (nx > -0.52 && nx < -0.18) : (nx > 0.18 && nx < 0.52);
        if (withinLineX && (isLine1 || isLine2 || isLine3 || isLine4)) {
          r = isLine1 ? goldR : softGoldR;
          g = isLine1 ? goldG : softGoldG;
          b = isLine1 ? goldB : softGoldB;
        }
      }

      // Spine center dot
      if (Math.hypot(nx, ny - 0.68) < 0.085) {
        r = goldR; g = goldG; b = goldB;
      }

      setPx(x, y, r, g, b, 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

console.log('Generating PWA icons...');
fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-192x192.png'), generateBrandPng(192, false));
fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-512x512.png'), generateBrandPng(512, false));
fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'), generateBrandPng(512, true));
fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), generateBrandPng(180, false));

// ==========================================
// 2. CANONICAL 66 BOOKS METADATA
// ==========================================
const CANONICAL_BOOKS = [
  { id: 'GEN', num: 1, name: 'Genesis', slug: 'genesis', ot: true, step: 'Gen', chapters: 50 },
  { id: 'EXO', num: 2, name: 'Exodus', slug: 'exodus', ot: true, step: 'Exo', chapters: 40 },
  { id: 'LEV', num: 3, name: 'Leviticus', slug: 'leviticus', ot: true, step: 'Lev', chapters: 27 },
  { id: 'NUM', num: 4, name: 'Numbers', slug: 'numbers', ot: true, step: 'Num', chapters: 36 },
  { id: 'DEU', num: 5, name: 'Deuteronomy', slug: 'deuteronomy', ot: true, step: 'Deu', chapters: 34 },
  { id: 'JOS', num: 6, name: 'Joshua', slug: 'joshua', ot: true, step: 'Jos', chapters: 24 },
  { id: 'JDG', num: 7, name: 'Judges', slug: 'judges', ot: true, step: 'Jdg', chapters: 21 },
  { id: 'RUT', num: 8, name: 'Ruth', slug: 'ruth', ot: true, step: 'Rut', chapters: 4 },
  { id: '1SA', num: 9, name: 'I Samuel', alt: ['1 Samuel'], slug: '1samuel', ot: true, step: '1Sa', chapters: 31 },
  { id: '2SA', num: 10, name: 'II Samuel', alt: ['2 Samuel'], slug: '2samuel', ot: true, step: '2Sa', chapters: 24 },
  { id: '1KI', num: 11, name: 'I Kings', alt: ['1 Kings'], slug: '1kings', ot: true, step: '1Ki', chapters: 22 },
  { id: '2KI', num: 12, name: 'II Kings', alt: ['2 Kings'], slug: '2kings', ot: true, step: '2Ki', chapters: 25 },
  { id: '1CH', num: 13, name: 'I Chronicles', alt: ['1 Chronicles'], slug: '1chronicles', ot: true, step: '1Ch', chapters: 29 },
  { id: '2CH', num: 14, name: 'II Chronicles', alt: ['2 Chronicles'], slug: '2chronicles', ot: true, step: '2Ch', chapters: 36 },
  { id: 'EZR', num: 15, name: 'Ezra', slug: 'ezra', ot: true, step: 'Ezr', chapters: 10 },
  { id: 'NEH', num: 16, name: 'Nehemiah', slug: 'nehemiah', ot: true, step: 'Neh', chapters: 13 },
  { id: 'EST', num: 17, name: 'Esther', slug: 'esther', ot: true, step: 'Est', chapters: 10 },
  { id: 'JOB', num: 18, name: 'Job', slug: 'job', ot: true, step: 'Job', chapters: 42 },
  { id: 'PSA', num: 19, name: 'Psalms', slug: 'psalms', ot: true, step: 'Psa', chapters: 150 },
  { id: 'PRO', num: 20, name: 'Proverbs', slug: 'proverbs', ot: true, step: 'Pro', chapters: 31 },
  { id: 'ECC', num: 21, name: 'Ecclesiastes', slug: 'ecclesiastes', ot: true, step: 'Ecc', chapters: 12 },
  { id: 'SNG', num: 22, name: 'Song of Solomon', alt: ['Song of Songs'], slug: 'songofsolomon', ot: true, step: 'Sng', chapters: 8 },
  { id: 'ISA', num: 23, name: 'Isaiah', slug: 'isaiah', ot: true, step: 'Isa', chapters: 66 },
  { id: 'JER', num: 24, name: 'Jeremiah', slug: 'jeremiah', ot: true, step: 'Jer', chapters: 52 },
  { id: 'LAM', num: 25, name: 'Lamentations', slug: 'lamentations', ot: true, step: 'Lam', chapters: 5 },
  { id: 'EZK', num: 26, name: 'Ezekiel', slug: 'ezekiel', ot: true, step: 'Ezk', chapters: 48 },
  { id: 'DAN', num: 27, name: 'Daniel', slug: 'daniel', ot: true, step: 'Dan', chapters: 12 },
  { id: 'HOS', num: 28, name: 'Hosea', slug: 'hosea', ot: true, step: 'Hos', chapters: 14 },
  { id: 'JOL', num: 29, name: 'Joel', slug: 'joel', ot: true, step: 'Jol', chapters: 3 },
  { id: 'AMO', num: 30, name: 'Amos', slug: 'amos', ot: true, step: 'Amo', chapters: 9 },
  { id: 'OBA', num: 31, name: 'Obadiah', slug: 'obadiah', ot: true, step: 'Oba', chapters: 1 },
  { id: 'JON', num: 32, name: 'Jonah', slug: 'jonah', ot: true, step: 'Jon', chapters: 4 },
  { id: 'MIC', num: 33, name: 'Micah', slug: 'micah', ot: true, step: 'Mic', chapters: 7 },
  { id: 'NAM', num: 34, name: 'Nahum', slug: 'nahum', ot: true, step: 'Nam', chapters: 3 },
  { id: 'HAB', num: 35, name: 'Habakkuk', slug: 'habakkuk', ot: true, step: 'Hab', chapters: 3 },
  { id: 'ZEP', num: 36, name: 'Zephaniah', slug: 'zephaniah', ot: true, step: 'Zep', chapters: 3 },
  { id: 'HAG', num: 37, name: 'Haggai', slug: 'haggai', ot: true, step: 'Hag', chapters: 2 },
  { id: 'ZEC', num: 38, name: 'Zechariah', slug: 'zechariah', ot: true, step: 'Zec', chapters: 14 },
  { id: 'MAL', num: 39, name: 'Malachi', slug: 'malachi', ot: true, step: 'Mal', chapters: 4 },
  { id: 'MAT', num: 40, name: 'Matthew', slug: 'matthew', ot: false, step: 'Mat', chapters: 28 },
  { id: 'MRK', num: 41, name: 'Mark', slug: 'mark', ot: false, step: 'Mrk', chapters: 16 },
  { id: 'LUK', num: 42, name: 'Luke', slug: 'luke', ot: false, step: 'Luk', chapters: 24 },
  { id: 'JHN', num: 43, name: 'John', slug: 'john', ot: false, step: 'Jhn', chapters: 21 },
  { id: 'ACT', num: 44, name: 'Acts', slug: 'acts', ot: false, step: 'Act', chapters: 28 },
  { id: 'ROM', num: 45, name: 'Romans', slug: 'romans', ot: false, step: 'Rom', chapters: 16 },
  { id: '1CO', num: 46, name: 'I Corinthians', alt: ['1 Corinthians'], slug: '1corinthians', ot: false, step: '1Co', chapters: 16 },
  { id: '2CO', num: 47, name: 'II Corinthians', alt: ['2 Corinthians'], slug: '2corinthians', ot: false, step: '2Co', chapters: 13 },
  { id: 'GAL', num: 48, name: 'Galatians', slug: 'galatians', ot: false, step: 'Gal', chapters: 6 },
  { id: 'EPH', num: 49, name: 'Ephesians', slug: 'ephesians', ot: false, step: 'Eph', chapters: 6 },
  { id: 'PHP', num: 50, name: 'Philippians', slug: 'philippians', ot: false, step: 'Php', chapters: 4 },
  { id: 'COL', num: 51, name: 'Colossians', slug: 'colossians', ot: false, step: 'Col', chapters: 4 },
  { id: '1TH', num: 52, name: 'I Thessalonians', alt: ['1 Thessalonians'], slug: '1thessalonians', ot: false, step: '1Th', chapters: 5 },
  { id: '2TH', num: 53, name: 'II Thessalonians', alt: ['2 Thessalonians'], slug: '2thessalonians', ot: false, step: '2Th', chapters: 3 },
  { id: '1TI', num: 54, name: 'I Timothy', alt: ['1 Timothy'], slug: '1timothy', ot: false, step: '1Ti', chapters: 6 },
  { id: '2TI', num: 55, name: 'II Timothy', alt: ['2 Timothy'], slug: '2timothy', ot: false, step: '2Ti', chapters: 4 },
  { id: 'TIT', num: 56, name: 'Titus', slug: 'titus', ot: false, step: 'Tit', chapters: 3 },
  { id: 'PHM', num: 57, name: 'Philemon', slug: 'philemon', ot: false, step: 'Phm', chapters: 1 },
  { id: 'HEB', num: 58, name: 'Hebrews', slug: 'hebrews', ot: false, step: 'Heb', chapters: 13 },
  { id: 'JAS', num: 59, name: 'James', slug: 'james', ot: false, step: 'Jas', chapters: 5 },
  { id: '1PE', num: 60, name: 'I Peter', alt: ['1 Peter'], slug: '1peter', ot: false, step: '1Pe', chapters: 5 },
  { id: '2PE', num: 61, name: 'II Peter', alt: ['2 Peter'], slug: '2peter', ot: false, step: '2Pe', chapters: 3 },
  { id: '1JN', num: 62, name: 'I John', alt: ['1 John'], slug: '1john', ot: false, step: '1Jn', chapters: 5 },
  { id: '2JN', num: 63, name: 'II John', alt: ['2 John'], slug: '2john', ot: false, step: '2Jn', chapters: 1 },
  { id: '3JN', num: 64, name: 'III John', alt: ['3 John'], slug: '3john', ot: false, step: '3Jn', chapters: 1 },
  { id: 'JUD', num: 65, name: 'Jude', slug: 'jude', ot: false, step: 'Jud', chapters: 1 },
  { id: 'REV', num: 66, name: 'Revelation of John', alt: ['Revelation'], slug: 'revelation', ot: false, step: 'Rev', chapters: 22 },
];

const DISPLAY_BOOK_NAME = (b) => b.alt ? b.alt[0] : b.name;

const BOOK_LOOKUP = new Map();
for (const b of CANONICAL_BOOKS) {
  BOOK_LOOKUP.set(b.name.toLowerCase(), b);
  BOOK_LOOKUP.set(b.step.toLowerCase(), b);
  BOOK_LOOKUP.set(b.id.toLowerCase(), b);
  if (b.alt) {
    for (const a of b.alt) BOOK_LOOKUP.set(a.toLowerCase(), b);
  }
}

async function fetchCached(url, cacheName) {
  const target = path.join(CACHE_RAW_DIR, cacheName);
  if (fs.existsSync(target) && fs.statSync(target).size > 100) {
    return fs.readFileSync(target, 'utf8');
  }
  console.log(`Downloading ${cacheName}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();
  fs.writeFileSync(target, text, 'utf8');
  return text;
}

function sha256(strOrBuf) {
  return crypto.createHash('sha256').update(strOrBuf).digest('hex');
}

const manifestDatasets = [];

function recordManifest(id, category, title, filePath, meta) {
  const raw = fs.readFileSync(filePath);
  manifestDatasets.push({
    id,
    category,
    title,
    path: '/' + path.relative(PUBLIC_DIR, filePath).replace(/\\/g, '/'),
    bytes: raw.length,
    sha256: sha256(raw),
    ...meta,
  });
}

// ==========================================
// 3. BIBLE TRANSLATIONS (KJV, ASV, YLT, DARBY, VULGATE, WEB)
// ==========================================
const SCROLLMAPPER_VERSIONS = [
  {
    id: 'KJV',
    title: 'King James Version (1769)',
    language: 'en',
    license: 'Public Domain (Crown Copyright applies only in UK; Public Domain internationally)',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: 'King James Version (Authorized Version, 1769 Cambridge Standard)',
  },
  {
    id: 'ASV',
    title: 'American Standard Version (1901)',
    language: 'en',
    license: 'Public Domain',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: 'American Standard Version (1901)',
  },
  {
    id: 'YLT',
    title: "Young's Literal Translation (1898)",
    language: 'en',
    license: 'Public Domain',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: "Robert Young's Literal Translation (1898)",
  },
  {
    id: 'Darby',
    title: 'Darby Bible Translation (1890)',
    language: 'en',
    license: 'Public Domain',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: 'John Nelson Darby Translation (1890)',
  },
  {
    id: 'BSB',
    title: 'Berean Standard Bible (BSB, Contemporary English)',
    language: 'en',
    license: 'Public Domain (CC0 1.0 Universal, 2023)',
    source: 'https://berean.bible / https://github.com/scrollmapper/bible_databases',
    attribution: 'The Holy Bible, Berean Standard Bible, BSB (Public Domain CC0)',
  },
  {
    id: 'AKJV',
    title: 'American King James Version (AKJV, Modernized KJV)',
    language: 'en',
    license: 'Public Domain (Michael Peter Engelbrite, 1999)',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: 'American King James Version (1999, Public Domain)',
  },
  {
    id: 'VulgClementine',
    title: 'Latin Vulgate (Clementine, 1592)',
    language: 'la',
    license: 'Public Domain',
    source: 'https://github.com/scrollmapper/bible_databases',
    attribution: 'Biblia Sacra Vulgata (Sixto-Clementine edition, historical Latin translation)',
  },
];

for (const v of SCROLLMAPPER_VERSIONS) {
  const rawStr = await fetchCached(
    `https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/${v.id}.json`,
    `${v.id}.json`
  );
  const parsed = JSON.parse(rawStr);
  // Normalize into compact schema: { id, title, language, license, attribution, books: { GEN: { 1: { 1: "..." } } } }
  const normalized = {
    id: v.id === 'VulgClementine' ? 'VUL' : v.id,
    title: v.title,
    language: v.language,
    license: v.license,
    attribution: v.attribution,
    books: {},
  };
  let verseCount = 0;
  for (const bk of parsed.books) {
    const meta = BOOK_LOOKUP.get(bk.name.toLowerCase());
    if (!meta) continue;
    const bookMap = {};
    for (const ch of bk.chapters) {
      const chMap = {};
      for (const vs of ch.verses) {
        chMap[vs.verse] = vs.text.trim();
        verseCount++;
      }
      bookMap[ch.chapter] = chMap;
    }
    normalized.books[meta.id] = bookMap;
  }
  const outId = normalized.id;
  const outPath = path.join(BIBLES_DIR, `${outId}.json`);
  fs.writeFileSync(outPath, JSON.stringify(normalized));
  recordManifest(outId, 'bible', v.title, outPath, {
    language: v.language,
    license: v.license,
    source: v.source,
    attribution: v.attribution,
    verseCount,
  });
}

// Fetch World English Bible (WEB) across all 66 books
console.log('Building World English Bible (WEB)...');
const webNormalized = {
  id: 'WEB',
  title: 'World English Bible (WEB)',
  language: 'en',
  license: 'Public Domain (No copyright restrictions)',
  attribution: 'World English Bible (eBible.org / Public Domain)',
  books: {},
};
let webVerseCount = 0;
// Batch fetch WEB books in groups of 11
for (let i = 0; i < CANONICAL_BOOKS.length; i += 11) {
  const chunk = CANONICAL_BOOKS.slice(i, i + 11);
  await Promise.all(
    chunk.map(async (bk) => {
      const raw = await fetchCached(
        `https://raw.githubusercontent.com/TehShrike/world-english-bible/master/json/${bk.slug}.json`,
        `web_${bk.slug}.json`
      );
      const items = JSON.parse(raw);
      const bookMap = {};
      for (const item of items) {
        if ((item.type === 'paragraph text' || item.type === 'line text') && item.chapterNumber && item.verseNumber) {
          if (!bookMap[item.chapterNumber]) bookMap[item.chapterNumber] = {};
          const prev = bookMap[item.chapterNumber][item.verseNumber] || '';
          const val = (item.value || '').replace(/\s+/g, ' ').trim();
          if (val) {
            bookMap[item.chapterNumber][item.verseNumber] = prev ? `${prev} ${val}` : val;
          }
        }
      }
      for (const ch of Object.keys(bookMap)) {
        webVerseCount += Object.keys(bookMap[ch]).length;
      }
      webNormalized.books[bk.id] = bookMap;
    })
  );
}
const webOutPath = path.join(BIBLES_DIR, 'WEB.json');
fs.writeFileSync(webOutPath, JSON.stringify(webNormalized));
recordManifest('WEB', 'bible', webNormalized.title, webOutPath, {
  language: 'en',
  license: webNormalized.license,
  source: 'https://ebible.org / https://github.com/TehShrike/world-english-bible',
  attribution: webNormalized.attribution,
  verseCount: webVerseCount,
});

// ==========================================
// 4. LEXICONS (STEPBible TBESH & TBESG — CC BY 4.0)
// ==========================================
function stripHtmlTags(str) {
  return (str || '')
    .replace(/<BR\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function parseStepLexicon(rawText, langPrefix) {
  const entries = {};
  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#') || line.startsWith('*') || line.startsWith('eStrong')) continue;
    const cols = line.split('\t');
    if (cols.length < 7) continue;
    const eStrong = cols[0].trim();
    if (!eStrong.startsWith(langPrefix)) continue;
    const dStrong = (cols[1] || '').trim();
    const uStrong = (cols[2] || '').trim();
    const script = (cols[3] || '').trim();
    const translit = (cols[4] || '').trim();
    const morph = (cols[5] || '').trim();
    const gloss = (cols[6] || '').trim();
    const meaning = stripHtmlTags(cols[7] || '');
    // Normalize base Strong key (e.g., H0430G -> H430, keep extended too)
    const baseMatch = eStrong.match(/^([HG])0*(\d+)/);
    const canonicalCode = baseMatch ? `${baseMatch[1]}${baseMatch[2]}` : eStrong;
    const entry = {
      strong: eStrong,
      canonical: canonicalCode,
      dStrong,
      uStrong,
      lemma: script,
      translit,
      morph,
      gloss,
      meaning: meaning || gloss,
    };
    entries[eStrong] = entry;
    if (!entries[canonicalCode]) {
      entries[canonicalCode] = entry;
    }
  }
  return entries;
}

const tbeshRaw = await fetchCached(
  'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/TBESH%20-%20Translators%20Brief%20lexicon%20of%20Extended%20Strongs%20for%20Hebrew%20-%20STEPBible.org%20CC%20BY.txt',
  'TBESH.txt'
);
const hebrewLexicon = parseStepLexicon(tbeshRaw, 'H');
const hebLexPath = path.join(LEXICONS_DIR, 'strongs_hebrew.json');
fs.writeFileSync(hebLexPath, JSON.stringify(hebrewLexicon));
recordManifest('strongs_hebrew', 'lexicon', "STEPBible Hebrew/Aramaic Extended Strong's Lexicon (TBESH)", hebLexPath, {
  language: 'hbo',
  license: 'CC BY 4.0',
  source: 'https://github.com/STEPBible/STEPBible-Data',
  attribution: 'Tyndale House Cambridge / STEPBible.org (CC BY 4.0)',
  entryCount: Object.keys(hebrewLexicon).length,
});

const tbesgRaw = await fetchCached(
  'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons/TBESG%20-%20Translators%20Brief%20lexicon%20of%20Extended%20Strongs%20for%20Greek%20-%20STEPBible.org%20CC%20BY.txt',
  'TBESG.txt'
);
const greekLexicon = parseStepLexicon(tbesgRaw, 'G');
const grkLexPath = path.join(LEXICONS_DIR, 'strongs_greek.json');
fs.writeFileSync(grkLexPath, JSON.stringify(greekLexicon));
recordManifest('strongs_greek', 'lexicon', "STEPBible Greek Extended Strong's Lexicon (TBESG)", grkLexPath, {
  language: 'grc',
  license: 'CC BY 4.0',
  source: 'https://github.com/STEPBible/STEPBible-Data',
  attribution: 'Tyndale House Cambridge / STEPBible.org (CC BY 4.0)',
  entryCount: Object.keys(greekLexicon).length,
});

// ==========================================
// 5. INTERLINEAR TAHOT (OT) & TAGNT (NT) + GLOBAL CONCORDANCE INDEX
// ==========================================
const TAHOT_FILES = [
  ['TAHOT_Gen-Deu.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAHOT%20Gen-Deu%20-%20Translators%20Amalgamated%20Hebrew%20OT%20-%20STEPBible.org%20CC%20BY.txt'],
  ['TAHOT_Jos-Est.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAHOT%20Jos-Est%20-%20Translators%20Amalgamated%20Hebrew%20OT%20-%20STEPBible.org%20CC%20BY.txt'],
  ['TAHOT_Job-Sng.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAHOT%20Job-Sng%20-%20Translators%20Amalgamated%20Hebrew%20OT%20-%20STEPBible.org%20CC%20BY.txt'],
  ['TAHOT_Isa-Mal.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAHOT%20Isa-Mal%20-%20Translators%20Amalgamated%20Hebrew%20OT%20-%20STEPBible.org%20CC%20BY.txt'],
];

const TAGNT_FILES = [
  ['TAGNT_Mat-Jhn.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAGNT%20Mat-Jhn%20-%20Translators%20Amalgamated%20Greek%20NT%20-%20STEPBible.org%20CC-BY.txt'],
  ['TAGNT_Act-Rev.txt', 'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Translators%20Amalgamated%20OT%2BNT/TAGNT%20Act-Rev%20-%20Translators%20Amalgamated%20Greek%20NT%20-%20STEPBible.org%20CC-BY.txt'],
];

// Per-book interlinear store: { [bookId]: { [chap]: { [verse]: Array<WordToken> } } }
const interlinearByBook = {};
for (const b of CANONICAL_BOOKS) interlinearByBook[b.id] = {};

// Concordance & First-Occurrence tracker across entire canon
// Keyed by canonical Strong's (e.g. H7225, G3056)
const strongsConcordance = {};

function normStrong(raw) {
  if (!raw) return '';
  const m = raw.match(/([HG])0*(\d+[A-Za-z]?)/);
  if (!m) return '';
  const baseNum = m[2].replace(/[A-Za-z]+$/, '');
  return `${m[1]}${baseNum}`;
}

function extractPrimaryHebrewStrong(dStrongCol) {
  // e.g., "H9003/{H7225G}" or "{H1254A}"
  const braced = dStrongCol.match(/\{([HG]\d+[A-Za-z]?)\}/);
  if (braced) return braced[1];
  const anyMatch = dStrongCol.match(/([HG]\d+[A-Za-z]?)/);
  return anyMatch ? anyMatch[1] : '';
}

function extractHebrewLemma(expandedCol, primaryStrong) {
  // e.g., "H9003=ב=in/{H7225G=רֵאשִׁית=: beginning»first:1_beginning}"
  if (!expandedCol) return '';
  const parts = expandedCol.split('/');
  for (const p of parts) {
    if (primaryStrong && p.includes(primaryStrong)) {
      const m = p.match(/=([^=]+)=/);
      if (m) return m[1];
    }
  }
  const m = expandedCol.match(/=([^=]+)=/);
  return m ? m[1] : '';
}

function trackOccurrence(canonicalStrong, extStrong, inflectedForm, lemma, rootWord, engGloss, bookId, ch, vs) {
  if (!canonicalStrong) return;
  let rec = strongsConcordance[canonicalStrong];
  const ref = `${bookId}.${ch}.${vs}`;
  if (!rec) {
    rec = {
      strong: canonicalStrong,
      ext: extStrong,
      lemma: lemma || '',
      total: 0,
      ot: 0,
      nt: 0,
      books: {},
      firstLemmaRef: ref,
      firstRootRef: ref,
      firstForms: {},
      firstEng: {},
      refs: [], // store up to 250 refs per Strong's for instant offline concordance; total counts remain 100% exact
    };
    strongsConcordance[canonicalStrong] = rec;
  }
  rec.total++;
  const bkMeta = BOOK_LOOKUP.get(bookId.toLowerCase());
  if (bkMeta?.ot) rec.ot++;
  else rec.nt++;

  rec.books[bookId] = (rec.books[bookId] || 0) + 1;

  const cleanForm = (inflectedForm || '').replace(/[/׃]/g, '').trim();
  if (cleanForm && !rec.firstForms[cleanForm] && Object.keys(rec.firstForms).length < 25) {
    rec.firstForms[cleanForm] = ref;
  }
  const cleanEng = (engGloss || '').replace(/[<>\[\]/]/g, '').trim().toLowerCase();
  if (cleanEng && !rec.firstEng[cleanEng] && Object.keys(rec.firstEng).length < 25) {
    rec.firstEng[cleanEng] = ref;
  }
  if (rec.refs.length < 250 && (rec.refs.length === 0 || rec.refs[rec.refs.length - 1] !== ref)) {
    rec.refs.push(ref);
  }
}

console.log('Processing TAHOT (Hebrew/Aramaic Old Testament)...');
for (const [fname, url] of TAHOT_FILES) {
  const raw = await fetchCached(url, fname);
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#') || !line.includes('\t')) continue;
    const cols = line.split('\t');
    // Format: Gen.1.1#01=L | Hebrew | Translit | English | dStrong | Grammar | ...
    const refPart = cols[0];
    const m = refPart.match(/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)#\d+/);
    if (!m) continue;
    const bk = BOOK_LOOKUP.get(m[1].toLowerCase());
    if (!bk) continue;
    const ch = parseInt(m[2], 10);
    const vs = parseInt(m[3], 10);

    const script = (cols[1] || '').replace(/\//g, '').replace(/\\׃/g, '׃').trim();
    const translit = (cols[2] || '').replace(/\//g, '').trim();
    const gloss = (cols[3] || '').replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
    const dStrongCol = (cols[4] || '').trim();
    const morph = (cols[5] || '').trim();
    const rootStrongCol = (cols[7] || '').trim();
    const expandedCol = (cols[9] || '').trim();

    const extStrong = extractPrimaryHebrewStrong(dStrongCol) || rootStrongCol.replace(/_[A-Za-z]+$/, '');
    const canonStrong = normStrong(extStrong);
    const lemma = extractHebrewLemma(expandedCol, extStrong) || (hebrewLexicon[extStrong]?.lemma || hebrewLexicon[canonStrong]?.lemma || '');
    const isAramaic = morph.startsWith('A');

    if (!interlinearByBook[bk.id][ch]) interlinearByBook[bk.id][ch] = {};
    if (!interlinearByBook[bk.id][ch][vs]) interlinearByBook[bk.id][ch][vs] = [];

    interlinearByBook[bk.id][ch][vs].push({
      w: script,
      tr: translit,
      en: gloss,
      s: canonStrong,
      es: extStrong,
      l: lemma,
      m: morph,
      lang: isAramaic ? 'arc' : 'hbo',
    });

    trackOccurrence(canonStrong, extStrong, script, lemma, lemma, gloss, bk.id, ch, vs);
  }
}

console.log('Processing TAGNT (Koine Greek New Testament)...');
for (const [fname, url] of TAGNT_FILES) {
  const raw = await fetchCached(url, fname);
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#') || !line.includes('\t')) continue;
    const cols = line.split('\t');
    const refPart = cols[0];
    const m = refPart.match(/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)#\d+/);
    if (!m) continue;
    const bk = BOOK_LOOKUP.get(m[1].toLowerCase());
    if (!bk) continue;
    const ch = parseInt(m[2], 10);
    const vs = parseInt(m[3], 10);

    const greekCol = (cols[1] || '').trim();
    const gm = greekCol.match(/^([^\(]+)\(([^)]+)\)/);
    const script = gm ? gm[1].trim() : greekCol;
    const translit = gm ? gm[2].trim() : '';
    const gloss = (cols[2] || '').trim();
    const dStrongMorph = (cols[3] || '').trim();
    const [rawStrongPart, morphPart] = dStrongMorph.split('=');
    const extStrong = (rawStrongPart || '').trim();
    const canonStrong = normStrong(extStrong);
    const morph = (morphPart || '').trim();
    const lemmaGlossCol = (cols[4] || '').trim();
    const lemma = lemmaGlossCol.split('=')[0].trim() || (greekLexicon[extStrong]?.lemma || greekLexicon[canonStrong]?.lemma || '');
    const editions = (cols[5] || '').trim();

    if (!interlinearByBook[bk.id][ch]) interlinearByBook[bk.id][ch] = {};
    if (!interlinearByBook[bk.id][ch][vs]) interlinearByBook[bk.id][ch][vs] = [];

    interlinearByBook[bk.id][ch][vs].push({
      w: script,
      tr: translit,
      en: gloss,
      s: canonStrong,
      es: extStrong,
      l: lemma,
      m: morph,
      ed: editions,
      lang: 'grc',
    });

    trackOccurrence(canonStrong, extStrong, script, lemma, lemma, gloss, bk.id, ch, vs);
  }
}

console.log('Writing per-book interlinear bundles & Strongs concordance index...');
let totalInterlinearBytes = 0;
for (const b of CANONICAL_BOOKS) {
  const filename = `${String(b.num).padStart(2, '0')}_${b.id}.json`;
  const outPath = path.join(INTERLINEAR_DIR, filename);
  const payload = JSON.stringify({ bookId: b.id, chapters: interlinearByBook[b.id] });
  fs.writeFileSync(outPath, payload);
  totalInterlinearBytes += Buffer.byteLength(payload);
}

const strongsIdxPath = path.join(LEXICONS_DIR, 'strongs_concordance_index.json');
fs.writeFileSync(strongsIdxPath, JSON.stringify(strongsConcordance));
recordManifest('strongs_concordance_index', 'concordance', "Strong's Concordance & First-Occurrence Canonical Index", strongsIdxPath, {
  license: 'CC BY 4.0',
  source: 'Derived from STEPBible TAHOT & TAGNT',
  attribution: 'Tyndale House Cambridge / STEPBible.org (CC BY 4.0)',
  uniqueStrongs: Object.keys(strongsConcordance).length,
  interlinearTotalBytes: totalInterlinearBytes,
});

// ==========================================
// 6. CROSS-REFERENCES (scrollmapper/bible_databases TSK/OpenBible)
// ==========================================
console.log('Processing Cross-References...');
const xrefsByBook = {};
for (const b of CANONICAL_BOOKS) xrefsByBook[b.id] = {};
let totalXrefLinks = 0;

for (let i = 0; i <= 6; i++) {
  const raw = await fetchCached(
    `https://raw.githubusercontent.com/scrollmapper/bible_databases/master/sources/extras/cross_references_${i}.json`,
    `cross_references_${i}.json`
  );
  const parsed = JSON.parse(raw);
  for (const item of parsed.cross_references || []) {
    const fromBk = BOOK_LOOKUP.get((item.from_verse?.book || '').toLowerCase());
    if (!fromBk) continue;
    const ch = item.from_verse.chapter;
    const vs = item.from_verse.verse;
    if (!xrefsByBook[fromBk.id][ch]) xrefsByBook[fromBk.id][ch] = {};
    if (!xrefsByBook[fromBk.id][ch][vs]) xrefsByBook[fromBk.id][ch][vs] = [];

    for (const to of item.to_verse || []) {
      const toBk = BOOK_LOOKUP.get((to.book || '').toLowerCase());
      if (!toBk) continue;
      // Classify relationship honestly (OT<->NT vs same testament vs parallel)
      let rel = 'related';
      if (fromBk.ot && !toBk.ot) rel = 'ot_to_nt';
      else if (!fromBk.ot && toBk.ot) rel = 'nt_quoting_ot';
      else if (fromBk.id === toBk.id) rel = 'contextual';
      else if (
        (['MAT', 'MRK', 'LUK', 'JHN'].includes(fromBk.id) && ['MAT', 'MRK', 'LUK', 'JHN'].includes(toBk.id)) ||
        (['1SA', '2SA', '1KI', '2KI', '1CH', '2CH'].includes(fromBk.id) && ['1SA', '2SA', '1KI', '2KI', '1CH', '2CH'].includes(toBk.id))
      ) {
        rel = 'parallel';
      }
      xrefsByBook[fromBk.id][ch][vs].push([
        toBk.id,
        to.chapter,
        to.verse_start,
        to.verse_end,
        rel,
      ]);
      totalXrefLinks++;
    }
  }
}

for (const b of CANONICAL_BOOKS) {
  const filename = `${String(b.num).padStart(2, '0')}_${b.id}.json`;
  const outPath = path.join(XREFS_DIR, filename);
  fs.writeFileSync(outPath, JSON.stringify({ bookId: b.id, refs: xrefsByBook[b.id] }));
}

const manifestOutPath = path.join(DATASETS_DIR, 'manifest.json');
fs.writeFileSync(
  manifestOutPath,
  JSON.stringify(
    {
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      totalCrossReferences: totalXrefLinks,
      booksCount: CANONICAL_BOOKS.length,
      datasets: manifestDatasets,
    },
    null,
    2
  )
);

console.log('DONE! Datasets built cleanly.');
console.log(`Total cross-reference links: ${totalXrefLinks}`);
console.log(`Unique Strong's indexed: ${Object.keys(strongsConcordance).length}`);
console.log(`Interlinear bytes across 66 books: ${(totalInterlinearBytes / (1024 * 1024)).toFixed(2)} MB`);
