# BIBLE INSIGHT

**Discover the Word. Understand the Truth.**

BIBLE INSIGHT is a unified, offline-first Progressive Web App (PWA) for Scripture reading, original-language biblical research, Strong's Concordance study, cross-reference exploration, audio Scripture with precision repetition, personal study notebooks, ministry preparation, and verified local backup/recovery—engineered to operate at zero cost with real public-domain and open-licensed biblical datasets.

---

## Core Architecture & Zero-Cost Guarantee

- **100% Zero-Cost Operation**: Zero paid APIs, zero subscriptions, zero credit-card requirements, and zero runtime LLM fees.
- **Offline-First Storage**: All translations, Strong's lexicons, per-book interlinear records, cross-references, and personal study records are stored locally in browser **IndexedDB** (`bible_insight_offline_db`) and cached for offline use via **Service Worker** (`vite-plugin-pwa`).
- **Real Verified Datasets**:
  - **English & Historical Bible Translations (100% Free Public Domain / CC0)**:
    - King James Version (`KJV`) — 31,102 verses (Public Domain)
    - Berean Standard Bible (`BSB`, contemporary readable English) — 31,102 verses (CC0 1.0 Public Domain)
    - World English Bible (`WEB`, modern English) — 31,102 verses (Public Domain)
    - American King James Version (`AKJV`, modernized KJV vocabulary) — 31,102 verses (Public Domain)
    - American Standard Version (`ASV`) — 31,102 verses (Public Domain)
    - Young's Literal Translation (`YLT`) — 31,102 verses (Public Domain)
    - Darby Bible (`Darby`) — 31,102 verses (Public Domain)
    - Clementine Latin Vulgate (`VUL`, explicitly labelled as historical translation) — Public Domain
    - *Authorised Publisher Translations (Online Only — Licence Required)*: `NLT` (Tyndale House), `NKJV` (Thomas Nelson / HarperCollins), `MSG` (NavPress) via `API.Bible` (`https://api.bible/`), and `TPT` (BroadStreet Publishing / Passion & Fire) via direct publisher API endpoint (`TPT_AUTHORIZED_ENDPOINT`). When publisher credentials are unconfigured, they display **"Licence Required"** and offline IndexedDB downloads remain disabled by copyright. BSB and AKJV remain built-in as free public-domain contemporary/modernized offline alternatives.
  - **Original-Language Interlinear & Lexicons (CC BY 4.0, STEPBible)**:
    - Hebrew & Aramaic Old Testament (`TAHOT`) + Hebrew Lexicon (`TBESH`)
    - Koine Greek New Testament (`TAGNT`) + Greek Lexicon (`TBESG`)
    - Canonical Strong's Concordance Index (`13,618` unique Strong's numbers with OT/NT totals, book distributions, 4-way first occurrences: English word, inflected form, lemma, and lexical root)
  - **Cross-References (Public Domain / OpenBible & TSK via `scrollmapper/bible_databases`)**:
    - `432,949` cross-reference links categorized across OT/NT quotations, parallels, same-book context, and thematic links.

---

## Integrated Modules

1. **Home Workspace**: Daily verse spotlight, resume last reading position, active reading plan status, recent history, and quick reference jump.
2. **Bible Reader**: 66-book chapter/verse navigation, version switching, inline Hebrew/Aramaic/Greek interlinear toggle, clickable words opening the Word Study Drawer, 7-color highlighting with margin annotations, bookmarks, copy/share, and collapsible book introductions.
3. **Parallel Bible Comparison**: Side-by-side comparison across 2–4 translations with synchronized navigation and word-level difference highlighting.
4. **Original Languages Research**: Dedicated Biblical Hebrew, Biblical Aramaic, Koine Greek, and Latin Vulgate workbench with verb/noun/Aramaic filtering and full morphological tag decoding.
5. **Strong's Canonical Concordance**: Search by Strong's code (`H7225`, `G3056`), Greek/Hebrew script, transliteration, or English gloss with testament/book filters and CSV export.
6. **Cross-Reference Explorer & Knowledge Graph**: Interactive SVG relationship map and categorized passage links.
7. **Advanced Search**: Boolean (`AND`, `OR`, `NOT`), exact phrase quotes, reference jump, Strong's lookup, personal notes/highlights search, and saved searches.
8. **Audio Bible Studio**: Browser-native Web Speech API engine supporting single-verse repeat, selection repeat, highlighted-verse repeat, chapter repeat, continuous reading, pause intervals, playback rate, voice selection, and sleep timer.
9. **Notebooks & Personal Library**: 10 default study notebooks plus custom folders, rich-text toolbar, verse insertion, collections, highlights manager, bookmarks, Print/PDF, Word (`.doc`), and TXT export.
10. **Reading Plans, Memorisation, Quizzes, Devotionals & Prayer Journal**: 11 ready-made plans + custom/family planner, spaced-repetition flashcards, blank-fill, 4-tier biblical quizzes, daily devotionals, and prayer tracking.
11. **Reference Library, Maps & Timelines**: Biblical Dictionary/Encyclopaedia, 35 Topical Studies, 66 Book Introductions, Interactive SVG Biblical Atlas with 7 historical routes, and Historical Timelines with explicit chronological notes.
12. **Sermon Centre & Verse Image Studio**: 8 sermon templates, outline builder, and HTML5 Canvas verse image generator with mandatory translation attribution and PNG/Print export.
13. **Settings, Offline Storage Manager, Backup & Admin Console**: 5 reading themes (`ivory`, `sepia`, `neutral`, `dark`, `contrast`), offline package downloader, SHA-256 verified JSON backup/restore, and salted Web Crypto passkey-protected Administration Console.

---

## Local Setup & Build

```bash
npm install
npm run dev
```

To rebuild the static dataset bundles from upstream public sources (already pre-generated in `/public/datasets/`):

```bash
node scripts/prepare-assets.mjs
```

To build for production:

```bash
npm run build
```

This generates `/dist/` including the PWA Service Worker (`dist/sw.js`), Web App Manifest (`dist/manifest.webmanifest`), and static `/datasets/` assets. Start the production Express server with:

```bash
NODE_ENV=production npm start
```

Configure optional server-side publisher credentials in `.env` (never prefixed with `VITE_`): `API_BIBLE_KEY`, `API_BIBLE_NLT_ID`, `API_BIBLE_NKJV_ID`, `API_BIBLE_MSG_ID`, `TPT_AUTHORIZED_ENDPOINT`, `TPT_API_KEY`, and `ADMIN_PASSCODE`.

---

## Zero-Cost Static Deployment

The repository includes a GitHub Actions workflow that builds and publishes the static PWA to GitHub Pages whenever changes are pushed to `main`.

- **Production URL**: https://scholar94.github.io/insightbible/
- **Build command**: `bun run build` (the workflow installs dependencies from `bun.lock`).
- **Output directory**: `dist`.
- **GitHub Pages source**: GitHub Actions (Repository Settings → Pages → Build and deployment).

The workflow sets the Vite base path to `/insightbible/`, including PWA manifest scope, start URL, icons, and local dataset URLs. Local development retains the root base path.

**Static-host limitation:** GitHub Pages serves static files only; it does not run the Express server in `server.ts`. Public-domain/open-licensed bundled Bible datasets and client-side study tools work on Pages. Server API features—including licensed NLT/NKJV/MSG/TPT proxy access and server-backed administration endpoints—require a separately deployed backend and properly authorised server-side credentials. Do not put publisher keys in frontend code or Git history.

Ensure HTTPS is enabled so the Service Worker, Web App Manifest, and Web Crypto APIs work across supported devices and browsers.

---

## IndexedDB Schema (`bible_insight_offline_db`)

- `bibles`: Cached Bible translation JSONs keyed by `id` (`KJV`, `WEB`, `ASV`, `YLT`, `Darby`, `VUL`).
- `lexicons`: `strongs_hebrew`, `strongs_greek`, and `strongs_concordance_index`.
- `interlinear`: Per-book Hebrew/Aramaic/Greek word-by-word interlinear arrays keyed by `bookId`.
- `xrefs`: Per-book cross-reference tuples keyed by `bookId`.
- `highlights`, `bookmarks`, `notebooks`, `notes`, `collections`, `readingPlans`, `readingProgress`, `readingHistory`, `sermons`, `prayers`, `memoryVerses`, `savedSearches`, `kv`.

---

## User Guide

1. **Reading & Original Languages**: Open **Bible Reader**, switch among 6 verified versions, toggle **Inline Interlinear**, or click any word to open the Word Study Drawer (Hebrew/Aramaic/Koine Greek lemma, morphology, 4-way first-occurrence analysis, and Clementine Latin Vulgate comparison).
2. **Highlighting & Notes**: Tap any verse number to select single or multiple verses, apply 7 color meanings, attach margin annotations, bookmark, or send directly to **Notebooks** (which also export to PDF/Print, Word `.doc`, and `.txt`).
3. **Audio Repetition**: Tap **Listen** in the Reader or open **Audio Bible** to configure Single-Verse Repeat, Selected-Verses Repeat, Highlighted-Verses Repeat, Chapter Repeat, Continuous Reading, pauses, speed, voice selection, and sleep timer.
4. **Offline Preparation & Backup**: Open **Settings & Backup** to pre-download all 6 translations, Strong's lexicons, and all 66 interlinear/cross-reference books for airplane mode, and export/restore SHA-256 verified JSON workspace backups.
5. **Administration Console**: On first open, create a local Web Crypto SHA-256 passkey to inspect dataset licences, verify IndexedDB cache integrity, import custom Bible JSONs, or post local study-group announcements.

---

## Verification Scope & Testing Report

- **Verified Automatically**:
  - Dataset ingestion (`scripts/prepare-assets.mjs`): 6 full 31,102-verse translations, STEPBible TBESH/TBESG lexicons, 66 per-book TAHOT/TAGNT interlinear files, 13,618 Strong's concordance entries, and 432,949 cross-references with SHA-256 manifest hashes.
  - TypeScript type checking (`tsc --noEmit`), Vite production bundling, and PWA Workbox generation (`dist/sw.js` and `dist/manifest.webmanifest`).
- **Device Verification Required**:
  - Live PWA installation prompts, iOS Safari Home Screen installation, browser Web Speech API voice availability, and physical airplane-mode storage persistence depend on the target device and should be verified on your Android, iOS, Windows, macOS, or Linux browser after deployment.
