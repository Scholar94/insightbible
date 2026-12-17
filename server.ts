import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const TRANSLATION_CONFIG_FILE = path.join(DATA_DIR, 'translations-config.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const CANONICAL_BOOK_IDS = new Set([
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI',
  '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER',
  'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP',
  'HAG', 'ZEC', 'MAL', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL',
  'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE',
  '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
]);

export type TranslationAvailability = 'free_offline' | 'authorized_online' | 'licence_required';
export type TranslationSourceType = 'public_domain_local' | 'api_bible' | 'publisher_direct';

export interface TranslationCatalogEntry {
  id: string;
  name: string;
  shortLabel: string;
  language: string;
  publisher: string;
  licenseType: string;
  availability: TranslationAvailability;
  sourceType: TranslationSourceType;
  offlinePermitted: boolean;
  cachePermitted: boolean;
  enabled: boolean;
  credentialsConfigured: boolean;
  apiBibleId?: string;
  copyrightAttribution: string;
  quotationNotice: string;
  licenceInstructions?: string;
}

interface StoredTranslationOverrides {
  enabled?: boolean;
  apiBibleId?: string;
  copyrightAttribution?: string;
  quotationNotice?: string;
}

interface TranslationMetrics {
  requests: number;
  errors: number;
  lastStatus: string;
  lastLatencyMs: number | null;
  lastCheckedAt: string | null;
  lastError: string | null;
}

interface AdminAuthFileRecord {
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

const metricsMap = new Map<string, TranslationMetrics>();
const inFlightChapterRequests = new Map<string, Promise<{ verses: { verse: number; text: string }[]; copyright: string }>>();

const BASE_TRANSLATIONS: Omit<TranslationCatalogEntry, 'availability' | 'credentialsConfigured'>[] = [
  {
    id: 'KJV',
    name: 'King James Version (KJV)',
    shortLabel: 'KJV',
    language: 'English',
    publisher: 'Public Domain (Crown / Cambridge 1769)',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'King James Version (KJV) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'BSB',
    name: 'Berean Standard Bible (BSB)',
    shortLabel: 'BSB',
    language: 'English (Contemporary)',
    publisher: 'Bible Hub / Berean Bible',
    licenseType: 'CC0 1.0 Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'The Holy Bible, Berean Standard Bible (BSB), CC0 1.0 Public Domain.',
    quotationNotice: 'Dedicated to the public domain (CC0 1.0). Unrestricted offline study and sharing.',
  },
  {
    id: 'WEB',
    name: 'World English Bible (WEB)',
    shortLabel: 'WEB',
    language: 'English',
    publisher: 'eBible.org / Public Domain',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'World English Bible (WEB) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'AKJV',
    name: 'American King James Version (AKJV)',
    shortLabel: 'AKJV',
    language: 'English (Modernized KJV)',
    publisher: 'Michael Engelbrite / Public Domain',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'American King James Version (AKJV) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'ASV',
    name: 'American Standard Version (ASV)',
    shortLabel: 'ASV',
    language: 'English',
    publisher: 'Public Domain (1901)',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'American Standard Version (1901) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'YLT',
    name: "Young's Literal Translation (YLT)",
    shortLabel: 'YLT',
    language: 'English',
    publisher: 'Public Domain (1898)',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: "Young's Literal Translation (1898) — Public Domain.",
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'Darby',
    name: 'Darby Bible (Darby)',
    shortLabel: 'Darby',
    language: 'English',
    publisher: 'Public Domain (1890)',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'Darby Bible Translation (1890) — Public Domain.',
    quotationNotice: 'Unrestricted public-domain quotation and offline study.',
  },
  {
    id: 'VUL',
    name: 'Latin Vulgate (Clementine)',
    shortLabel: 'VUL',
    language: 'Latin (Historical Translation)',
    publisher: 'Sacred Congregation (1592) — Historical Translation',
    licenseType: 'Public Domain',
    sourceType: 'public_domain_local',
    offlinePermitted: true,
    cachePermitted: true,
    enabled: true,
    copyrightAttribution: 'Clementine Latin Vulgate — Public Domain Historical Translation.',
    quotationNotice: 'Historical Latin translation in the public domain.',
  },
  {
    id: 'NLT',
    name: 'New Living Translation (NLT)',
    shortLabel: 'NLT',
    language: 'English',
    publisher: 'Tyndale House Publishers',
    licenseType: 'Publisher Copyrighted (API.Bible / Tyndale Licence Required)',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    copyrightAttribution:
      'Scripture quotations marked (NLT) are taken from the Holy Bible, New Living Translation, copyright ©1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_NLT_ID (from https://api.bible/ with Tyndale House approval) in server environment secrets.',
  },
  {
    id: 'NKJV',
    name: 'New King James Version (NKJV)',
    shortLabel: 'NKJV',
    language: 'English',
    publisher: 'Thomas Nelson / HarperCollins Christian Publishing',
    licenseType: 'Publisher Copyrighted (API.Bible / HarperCollins Licence Required)',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    copyrightAttribution:
      'Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_NKJV_ID (from https://api.bible/ with HarperCollins / Thomas Nelson approval) in server environment secrets.',
  },
  {
    id: 'MSG',
    name: 'The Message (MSG)',
    shortLabel: 'MSG',
    language: 'English',
    publisher: 'NavPress / Tyndale House',
    licenseType: 'Publisher Copyrighted (API.Bible / NavPress Licence Required)',
    sourceType: 'api_bible',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    copyrightAttribution:
      'Scripture quotations marked MSG are taken from THE MESSAGE, copyright © 1993, 2002, 2018 by Eugene H. Peterson. Used by permission of NavPress, represented by Tyndale House Publishers. All rights reserved.',
    quotationNotice: 'Online-only access when authorised. Persistent offline download disabled by publisher licence.',
    licenceInstructions:
      'Configure API_BIBLE_KEY and an authorised API_BIBLE_MSG_ID (from https://api.bible/ with NavPress approval) in server environment secrets.',
  },
  {
    id: 'TPT',
    name: 'The Passion Translation (TPT)',
    shortLabel: 'TPT',
    language: 'English',
    publisher: 'BroadStreet Publishing / Passion & Fire Ministries',
    licenseType: 'Publisher Copyrighted (Direct Publisher Authorisation Required)',
    sourceType: 'publisher_direct',
    offlinePermitted: false,
    cachePermitted: false,
    enabled: true,
    copyrightAttribution:
      'Scripture quotations marked TPT are from The Passion Translation®. Copyright © 2017, 2018, 2020 by Passion & Fire Ministries, Inc. Used by permission. All rights reserved.',
    quotationNotice: 'Not distributed via API.Bible Starter. Requires direct BroadStreet Publishing API authorisation; offline download disabled.',
    licenceInstructions:
      'Obtain written API authorisation from BroadStreet Publishing / Passion & Fire Ministries, then set TPT_AUTHORIZED_ENDPOINT and TPT_API_KEY in server environment secrets.',
  },
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readOverrides(): Record<string, StoredTranslationOverrides> {
  try {
    if (!fs.existsSync(TRANSLATION_CONFIG_FILE)) return {};
    const raw = fs.readFileSync(TRANSLATION_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredTranslationOverrides>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOverrides(overrides: Record<string, StoredTranslationOverrides>): void {
  ensureDataDir();
  fs.writeFileSync(TRANSLATION_CONFIG_FILE, JSON.stringify(overrides, null, 2), { mode: 0o600 });
}

function getEnvApiBibleId(versionId: string): string {
  if (versionId === 'NLT') return (process.env.API_BIBLE_NLT_ID || '').trim();
  if (versionId === 'NKJV') return (process.env.API_BIBLE_NKJV_ID || '').trim();
  if (versionId === 'MSG') return (process.env.API_BIBLE_MSG_ID || '').trim();
  return '';
}

function getTranslationCatalog(): TranslationCatalogEntry[] {
  const overrides = readOverrides();
  const apiBibleKeySet = Boolean((process.env.API_BIBLE_KEY || '').trim());
  const tptEndpointSet = Boolean((process.env.TPT_AUTHORIZED_ENDPOINT || '').trim());
  const tptKeySet = Boolean((process.env.TPT_API_KEY || '').trim());

  return BASE_TRANSLATIONS.map((base) => {
    const ov = overrides[base.id] || {};
    const enabled = typeof ov.enabled === 'boolean' ? ov.enabled : base.enabled;
    const apiBibleId = (ov.apiBibleId ?? getEnvApiBibleId(base.id)).trim();

    let credentialsConfigured = false;
    let availability: TranslationAvailability = 'licence_required';

    if (base.sourceType === 'public_domain_local') {
      credentialsConfigured = true;
      availability = 'free_offline';
    } else if (base.sourceType === 'api_bible') {
      credentialsConfigured = apiBibleKeySet && apiBibleId.length > 0;
      availability = credentialsConfigured && enabled ? 'authorized_online' : 'licence_required';
    } else if (base.sourceType === 'publisher_direct') {
      credentialsConfigured = tptEndpointSet && tptKeySet;
      availability = credentialsConfigured && enabled ? 'authorized_online' : 'licence_required';
    }

    return {
      ...base,
      enabled,
      apiBibleId: base.sourceType === 'api_bible' ? apiBibleId : undefined,
      copyrightAttribution: (ov.copyrightAttribution ?? base.copyrightAttribution).trim(),
      quotationNotice: (ov.quotationNotice ?? base.quotationNotice).trim(),
      credentialsConfigured,
      availability,
      offlinePermitted: base.sourceType === 'public_domain_local',
      cachePermitted: base.sourceType === 'public_domain_local',
    };
  });
}

function getMetrics(versionId: string): TranslationMetrics {
  const existing = metricsMap.get(versionId);
  if (existing) return existing;
  const fresh: TranslationMetrics = {
    requests: 0,
    errors: 0,
    lastStatus: 'not_tested',
    lastLatencyMs: null,
    lastCheckedAt: null,
    lastError: null,
  };
  metricsMap.set(versionId, fresh);
  return fresh;
}

function recordMetric(versionId: string, ok: boolean, latencyMs: number, statusLabel: string, errorMsg?: string): void {
  const m = getMetrics(versionId);
  m.requests += 1;
  if (!ok) m.errors += 1;
  m.lastStatus = statusLabel;
  m.lastLatencyMs = Math.round(latencyMs);
  m.lastCheckedAt = new Date().toISOString();
  m.lastError = errorMsg || null;
}

// SSRF Protection for external publisher endpoints
function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafeHttpsEndpoint(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Authorised external Bible endpoint must use HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private or loopback hostnames are blocked for security.');
  }
  if (net.isIP(host) && isPrivateOrBlockedIp(host)) {
    throw new Error('Private or link-local IP addresses are blocked for security.');
  }
  const resolved = await dns.lookup(host, { all: true }).catch(() => []);
  for (const addr of resolved) {
    if (isPrivateOrBlockedIp(addr.address)) {
      throw new Error('Resolved endpoint IP falls in a restricted private range.');
    }
  }
  return parsed;
}

// Parse API.Bible plain text or JSON verse payloads cleanly
function parseChapterContentToVerses(rawContent: string): { verse: number; text: string }[] {
  const cleaned = rawContent
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  // API.Bible text format inserts [1], [2], ... verse markers
  const matches = Array.from(cleaned.matchAll(/\[(\d+)\]\s*([\s\S]*?)(?=\[\d+\]|$)/g));
  if (matches.length > 0) {
    return matches
      .map((m) => ({
        verse: Number(m[1]),
        text: m[2].replace(/\s+/g, ' ').trim(),
      }))
      .filter((v) => v.verse > 0 && v.text.length > 0);
  }

  return [{ verse: 1, text: cleaned }];
}

async function fetchFromApiBibleChapter(
  bibleId: string,
  bookId: string,
  chapter: number
): Promise<{ verses: { verse: number; text: string }[]; copyright: string }> {
  const apiKey = (process.env.API_BIBLE_KEY || '').trim();
  if (!apiKey || !bibleId) {
    throw Object.assign(new Error('API.Bible credentials or Bible ID missing.'), { statusCode: 403 });
  }

  const chapterRef = `${bookId}.${chapter}`;
  const url = new URL(`https://rest.api.bible/v1/bibles/${encodeURIComponent(bibleId)}/chapters/${encodeURIComponent(chapterRef)}`);
  url.searchParams.set('content-type', 'text');
  url.searchParams.set('include-notes', 'false');
  url.searchParams.set('include-titles', 'false');
  url.searchParams.set('include-chapter-numbers', 'false');
  url.searchParams.set('include-verse-numbers', 'true');
  url.searchParams.set('include-verse-spans', 'false');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url.toString(), {
      headers: {
        'api-key': apiKey,
        Accept: 'application/json',
      },
      redirect: 'error',
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(
        res.status === 401 || res.status === 403
          ? 'API.Bible declined authorisation for this Bible ID under the current key.'
          : `API.Bible returned HTTP ${res.status}: ${errBody.slice(0, 140)}`
      );
      (err as Error & { statusCode?: number }).statusCode = res.status === 401 || res.status === 403 ? 403 : 502;
      throw err;
    }

    const payload = (await res.json()) as {
      data?: { content?: string; copyright?: string };
      meta?: { fums?: string };
    };
    const verses = parseChapterContentToVerses(payload?.data?.content || '');
    return {
      verses,
      copyright: payload?.data?.copyright || '',
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromApiBibleSearch(
  bibleId: string,
  query: string,
  limit: number
): Promise<{ bookId: string; chapter: number; verse: number; text: string }[]> {
  const apiKey = (process.env.API_BIBLE_KEY || '').trim();
  if (!apiKey || !bibleId) {
    throw Object.assign(new Error('API.Bible credentials or Bible ID missing.'), { statusCode: 403 });
  }
  const url = new URL(`https://rest.api.bible/v1/bibles/${encodeURIComponent(bibleId)}/search`);
  url.searchParams.set('query', query);
  url.searchParams.set('limit', String(Math.min(50, Math.max(1, limit))));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url.toString(), {
      headers: { 'api-key': apiKey, Accept: 'application/json' },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw Object.assign(
        new Error(
          res.status === 401 || res.status === 403
            ? 'API.Bible search requires authorised translation licence.'
            : `API.Bible search failed with HTTP ${res.status}`
        ),
        { statusCode: res.status === 401 || res.status === 403 ? 403 : 502 }
      );
    }
    const payload = (await res.json()) as {
      data?: { verses?: { id?: string; text?: string }[] };
    };
    const rawVerses = payload?.data?.verses || [];
    return rawVerses
      .map((item) => {
        const parts = (item.id || '').split('.');
        const bk = parts[0] || '';
        const ch = Number(parts[1] || 0);
        const vs = Number(parts[2] || 0);
        return {
          bookId: bk,
          chapter: ch,
          verse: vs,
          text: (item.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        };
      })
      .filter((v) => CANONICAL_BOOK_IDS.has(v.bookId) && v.chapter > 0 && v.verse > 0 && v.text);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromTptAuthorizedChapter(
  bookId: string,
  chapter: number
): Promise<{ verses: { verse: number; text: string }[]; copyright: string }> {
  const endpointRaw = (process.env.TPT_AUTHORIZED_ENDPOINT || '').trim();
  const apiKey = (process.env.TPT_API_KEY || '').trim();
  if (!endpointRaw || !apiKey) {
    throw Object.assign(new Error('BroadStreet Publishing TPT API credentials are not configured.'), {
      statusCode: 403,
    });
  }
  const baseUrl = await assertSafeHttpsEndpoint(endpointRaw);
  const basePath = baseUrl.pathname.replace(/\/+$/, '');
  baseUrl.pathname = `${basePath}/chapters/${encodeURIComponent(bookId)}/${chapter}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(baseUrl.toString(), {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'x-api-key': apiKey,
        Accept: 'application/json',
      },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw Object.assign(
        new Error(
          res.status === 401 || res.status === 403
            ? 'TPT publisher endpoint declined authorisation.'
            : `Authorised TPT API returned HTTP ${res.status}`
        ),
        { statusCode: res.status === 401 || res.status === 403 ? 403 : 502 }
      );
    }
    const payload = (await res.json()) as {
      verses?: { verse: number; text: string }[];
      copyright?: string;
    };
    return {
      verses: Array.isArray(payload.verses) ? payload.verses : [],
      copyright: payload.copyright || '',
    };
  } finally {
    clearTimeout(timeout);
  }
}

// Per-IP sliding-window rate limiter
const rateWindows = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.baseUrl || req.path.split('/').slice(0, 3).join('/')}`;
    const now = Date.now();
    const entry = rateWindows.get(key);
    if (!entry || entry.resetAt <= now) {
      rateWindows.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before making further API requests.',
        retryAfterSeconds: retrySec,
      });
    }
    entry.count += 1;
    return next();
  };
}

// Server-side Admin Passkey & HMAC Token Auth
function getAdminAuthStatus(): { configured: boolean; mode: 'env' | 'local-hash' | 'unconfigured' } {
  if ((process.env.ADMIN_PASSCODE || '').trim().length > 0) {
    return { configured: true, mode: 'env' };
  }
  if (fs.existsSync(ADMIN_AUTH_FILE)) {
    return { configured: true, mode: 'local-hash' };
  }
  return { configured: false, mode: 'unconfigured' };
}

function verifyPasscode(candidate: string): boolean {
  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envCode.length > 0) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envCode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!fs.existsSync(ADMIN_AUTH_FILE)) return false;
  try {
    const stored = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as AdminAuthFileRecord;
    const derived = crypto.scryptSync(candidate, stored.saltHex, 64);
    const expected = Buffer.from(stored.hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function issueAdminToken(): { token: string; expiresAt: string } {
  const expMs = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: expMs }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(expMs).toISOString(),
  };
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as { role?: string; exp?: number };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Administrator authentication required.' });
  }
  const token = auth.slice(7).trim();
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: 'Invalid or expired administrator session token.' });
  }
  return next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Public Translation Catalogue (never leaks credentials)
  app.get('/api/translations', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ translations: getTranslationCatalog() });
  });

  // Fetch chapter from authorised online Bible translation
  app.get(
    '/api/translations/:versionId/chapters/:bookId/:chapter',
    rateLimit(60, 60_000),
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');

      const versionId = String(req.params.versionId || '').trim();
      const bookId = String(req.params.bookId || '').trim().toUpperCase();
      const chapter = Number(req.params.chapter);

      if (!CANONICAL_BOOK_IDS.has(bookId) || !Number.isInteger(chapter) || chapter < 1 || chapter > 150) {
        return res.status(400).json({ error: 'Invalid canonical book ID or chapter number.' });
      }

      const catalog = getTranslationCatalog();
      const entry = catalog.find((t) => t.id === versionId);
      if (!entry) {
        return res.status(404).json({ error: `Unknown translation "${versionId}".` });
      }

      if (entry.sourceType === 'public_domain_local') {
        return res.status(400).json({
          error: `${entry.id} is a local Public Domain dataset served directly from /datasets/bibles/${entry.id}.json.`,
        });
      }

      if (!entry.enabled) {
        return res.status(403).json({
          code: 'TRANSLATION_DISABLED',
          versionId: entry.id,
          name: entry.name,
          publisher: entry.publisher,
          licenseType: entry.licenseType,
          error: `${entry.name} is currently disabled in Administration.`,
          offlinePermitted: false,
          cachePermitted: false,
        });
      }

      if (!entry.credentialsConfigured) {
        return res.status(403).json({
          code: 'LICENCE_REQUIRED',
          versionId: entry.id,
          name: entry.name,
          publisher: entry.publisher,
          licenseType: entry.licenseType,
          licenceInstructions: entry.licenceInstructions,
          error: `Licence Required: ${entry.name} requires authorised publisher/API credentials before text can be retrieved.`,
          offlinePermitted: false,
          cachePermitted: false,
        });
      }

      const inFlightKey = `${entry.id}:${bookId}:${chapter}`;
      const started = performance.now();
      try {
        let promise = inFlightChapterRequests.get(inFlightKey);
        if (!promise) {
          promise =
            entry.sourceType === 'api_bible'
              ? fetchFromApiBibleChapter(entry.apiBibleId || '', bookId, chapter)
              : fetchFromTptAuthorizedChapter(bookId, chapter);
          inFlightChapterRequests.set(inFlightKey, promise);
        }
        const data = await promise;
        recordMetric(entry.id, true, performance.now() - started, 'ok');
        return res.json({
          versionId: entry.id,
          bookId,
          chapter,
          verses: data.verses,
          copyrightAttribution: data.copyright || entry.copyrightAttribution,
          quotationNotice: entry.quotationNotice,
          offlinePermitted: false,
          cachePermitted: false,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch translation chapter.';
        const statusCode = (err as { statusCode?: number }).statusCode || 502;
        recordMetric(entry.id, false, performance.now() - started, `error_${statusCode}`, msg);
        return res.status(statusCode).json({
          code: statusCode === 403 ? 'LICENCE_REQUIRED' : 'UPSTREAM_ERROR',
          versionId: entry.id,
          name: entry.name,
          publisher: entry.publisher,
          licenseType: entry.licenseType,
          licenceInstructions: entry.licenceInstructions,
          error: msg,
          offlinePermitted: false,
          cachePermitted: false,
        });
      } finally {
        inFlightChapterRequests.delete(inFlightKey);
      }
    }
  );

  // Online search for authorised translations
  app.get('/api/translations/:versionId/search', rateLimit(30, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const versionId = String(req.params.versionId || '').trim();
    const query = String(req.query.q || '').trim();
    const limit = Number(req.query.limit || 40);

    if (!query || query.length > 120) {
      return res.status(400).json({ error: 'Search query must be between 1 and 120 characters.' });
    }

    const entry = getTranslationCatalog().find((t) => t.id === versionId);
    if (!entry) {
      return res.status(404).json({ error: `Unknown translation "${versionId}".` });
    }
    if (entry.sourceType === 'public_domain_local') {
      return res.status(400).json({ error: `${entry.id} search runs locally offline.` });
    }
    if (!entry.enabled || !entry.credentialsConfigured) {
      return res.status(403).json({
        code: 'LICENCE_REQUIRED',
        versionId: entry.id,
        name: entry.name,
        publisher: entry.publisher,
        licenseType: entry.licenseType,
        licenceInstructions: entry.licenceInstructions,
        error: `Licence Required: ${entry.name} search requires authorised API credentials.`,
      });
    }
    if (entry.sourceType === 'publisher_direct') {
      return res.status(403).json({
        code: 'LICENCE_REQUIRED',
        versionId: entry.id,
        name: entry.name,
        publisher: entry.publisher,
        licenseType: entry.licenseType,
        error: 'Direct TPT search endpoint is not enabled without BroadStreet search scope.',
      });
    }

    const started = performance.now();
    try {
      const verses = await fetchFromApiBibleSearch(entry.apiBibleId || '', query, limit);
      recordMetric(entry.id, true, performance.now() - started, 'ok');
      return res.json({
        versionId: entry.id,
        results: verses,
        copyrightAttribution: entry.copyrightAttribution,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Search request failed.';
      const statusCode = (err as { statusCode?: number }).statusCode || 502;
      recordMetric(entry.id, false, performance.now() - started, `error_${statusCode}`, msg);
      return res.status(statusCode).json({
        code: statusCode === 403 ? 'LICENCE_REQUIRED' : 'UPSTREAM_ERROR',
        versionId: entry.id,
        error: msg,
      });
    }
  });

  // Admin Auth Routes
  app.get('/api/admin/auth/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/auth/setup', rateLimit(10, 60_000), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = getAdminAuthStatus();
    if (status.configured) {
      return res.status(409).json({ error: 'Administrator passcode is already configured.' });
    }
    const passcode = String(req.body?.passcode || '');
    if (passcode.length < 8) {
      return res.status(400).json({ error: 'Administrator passcode must be at least 8 characters.' });
    }
    try {
      ensureDataDir();
      const saltHex = crypto.randomBytes(16).toString('hex');
      const hashHex = crypto.scryptSync(passcode, saltHex, 64).toString('hex');
      const record: AdminAuthFileRecord = {
        saltHex,
        hashHex,
        createdAt: new Date().toISOString(),
      };
      // Atomic exclusive create prevents race conditions on initial setup
      fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), { flag: 'wx', mode: 0o600 });
      return res.json(issueAdminToken());
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
        return res.status(409).json({ error: 'Administrator passcode already exists.' });
      }
      return res.status(500).json({ error: 'Failed to initialize administrator passcode.' });
    }
  });

  app.post('/api/admin/auth/login', rateLimit(15, 60_000), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = getAdminAuthStatus();
    if (!status.configured) {
      return res.status(400).json({ error: 'Administrator passcode has not been initialized yet.' });
    }
    const passcode = String(req.body?.passcode || '');
    if (!verifyPasscode(passcode)) {
      return res.status(401).json({ error: 'Invalid administrator passcode.' });
    }
    return res.json(issueAdminToken());
  });

  // Protected Admin Translation Management Endpoints
  app.get('/api/admin/translations', requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const catalog = getTranslationCatalog();
    const items = catalog.map((t) => ({
      ...t,
      metrics: getMetrics(t.id),
    }));
    res.json({
      translations: items,
      envStatus: {
        apiBibleKeySet: Boolean((process.env.API_BIBLE_KEY || '').trim()),
        tptEndpointSet: Boolean((process.env.TPT_AUTHORIZED_ENDPOINT || '').trim()),
        tptApiKeySet: Boolean((process.env.TPT_API_KEY || '').trim()),
      },
    });
  });

  app.patch('/api/admin/translations/:versionId', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const versionId = String(req.params.versionId || '').trim();
    const base = BASE_TRANSLATIONS.find((t) => t.id === versionId);
    if (!base) {
      return res.status(404).json({ error: `Unknown translation "${versionId}".` });
    }

    const overrides = readOverrides();
    const current = overrides[versionId] || {};
    const next: StoredTranslationOverrides = { ...current };

    if (typeof req.body?.enabled === 'boolean') {
      next.enabled = req.body.enabled;
    }
    if (typeof req.body?.apiBibleId === 'string' && base.sourceType === 'api_bible') {
      const cleanedId = req.body.apiBibleId.trim();
      if (cleanedId.length <= 80) {
        next.apiBibleId = cleanedId;
      }
    }
    if (typeof req.body?.copyrightAttribution === 'string') {
      const trimmed = req.body.copyrightAttribution.trim();
      if (trimmed.length > 0 && trimmed.length <= 600) {
        next.copyrightAttribution = trimmed;
      }
    }
    if (typeof req.body?.quotationNotice === 'string') {
      const trimmed = req.body.quotationNotice.trim();
      if (trimmed.length > 0 && trimmed.length <= 400) {
        next.quotationNotice = trimmed;
      }
    }

    overrides[versionId] = next;
    writeOverrides(overrides);

    const updated = getTranslationCatalog().find((t) => t.id === versionId);
    return res.json({ translation: updated });
  });

  app.post('/api/admin/translations/:versionId/test', requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const versionId = String(req.params.versionId || '').trim();
    const entry = getTranslationCatalog().find((t) => t.id === versionId);
    if (!entry) {
      return res.status(404).json({ error: `Unknown translation "${versionId}".` });
    }

    if (entry.sourceType === 'public_domain_local') {
      const filePath = path.resolve(__dirname, 'public', 'datasets', 'bibles', `${entry.id}.json`);
      const exists = fs.existsSync(filePath);
      recordMetric(entry.id, exists, 1, exists ? 'local_verified' : 'missing_dataset');
      return res.json({
        ok: exists,
        status: exists ? 'verified_local' : 'missing',
        message: exists
          ? `Local Public Domain dataset (${entry.id}.json) verified on server.`
          : `Local dataset missing at /datasets/bibles/${entry.id}.json.`,
      });
    }

    if (!entry.credentialsConfigured) {
      recordMetric(entry.id, false, 0, 'licence_required', 'Missing server-side API credentials or Bible ID');
      return res.json({
        ok: false,
        status: 'licence_required',
        message: `Licence Required: Server credentials for ${entry.name} are not configured in environment secrets.`,
      });
    }

    const started = performance.now();
    try {
      const sample =
        entry.sourceType === 'api_bible'
          ? await fetchFromApiBibleChapter(entry.apiBibleId || '', 'JHN', 3)
          : await fetchFromTptAuthorizedChapter('JHN', 3);
      const ms = Math.round(performance.now() - started);
      recordMetric(entry.id, true, ms, 'connected');
      return res.json({
        ok: true,
        status: 'connected',
        latencyMs: ms,
        sampleVerseCount: sample.verses.length,
        message: `Authorised connection verified (${sample.verses.length} verses in John 3, ${ms} ms).`,
      });
    } catch (err) {
      const ms = Math.round(performance.now() - started);
      const msg = err instanceof Error ? err.message : 'Connection verification failed.';
      recordMetric(entry.id, false, ms, 'error', msg);
      return res.json({
        ok: false,
        status: 'error',
        latencyMs: ms,
        message: msg,
      });
    }
  });

  // Return JSON 404 for unknown /api/* paths rather than HTML SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite dev middleware in development or static dist/ in production
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BIBLE INSIGHT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BIBLE INSIGHT server:', err);
  process.exit(1);
});
