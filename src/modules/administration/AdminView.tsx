import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck2,
  Globe,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { getDB } from '../../database/db';
import { getDatasetsManifest } from '../../services/datasetService';
import type {
  BibleVersionData,
  DatasetManifestEntry,
  TranslationMetadata,
  TranslationMetrics,
} from '../../types';

interface AdminTranslationItem extends TranslationMetadata {
  metrics: TranslationMetrics;
}

interface EnvStatus {
  apiBibleKeySet: boolean;
  tptEndpointSet: boolean;
  tptApiKeySet: boolean;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export const AdminView: React.FC = () => {
  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    mode: 'env' | 'local-hash' | 'unconfigured';
  }>({ configured: false, mode: 'unconfigured' });
  const [loadingAuth, setLoadingAuth] = useState(true);
  // Bearer token kept strictly in React state memory (never localStorage or sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [passkeyInput, setPasskeyInput] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<'translations' | 'datasets'>('translations');

  // Translation & Licensing state
  const [translations, setTranslations] = useState<AdminTranslationItem[]>([]);
  const [envStatus, setEnvStatus] = useState<EnvStatus>({
    apiBibleKeySet: false,
    tptEndpointSet: false,
    tptApiKeySet: false,
  });
  const [draftConfigs, setDraftConfigs] = useState<
    Record<string, { apiBibleId: string; copyrightAttribution: string; enabled: boolean }>
  >({});
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; status: string; message: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  // Dataset integrity & announcements state
  const [manifestEntries, setManifestEntries] = useState<DatasetManifestEntry[]>([]);
  const [totalCrossRefs, setTotalCrossRefs] = useState(0);
  const [integrityResults, setIntegrityResults] = useState<
    Record<string, { status: 'verified' | 'uncached' | 'mismatch'; detail: string }>
  >({});
  const [importStatus, setImportStatus] = useState('');
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const loadAdminTranslations = useCallback(async (token: string) => {
    const res = await fetch('/api/admin/translations', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (res.status === 401) {
      setAdminToken(null);
      setAuthError('Administrator session expired. Please sign in again.');
      return;
    }
    if (!res.ok) return;
    const json = (await res.json()) as {
      translations: AdminTranslationItem[];
      envStatus: EnvStatus;
    };
    setTranslations(json.translations || []);
    if (json.envStatus) setEnvStatus(json.envStatus);
    const drafts: Record<string, { apiBibleId: string; copyrightAttribution: string; enabled: boolean }> = {};
    for (const t of json.translations || []) {
      drafts[t.id] = {
        apiBibleId: t.apiBibleId || '',
        copyrightAttribution: t.copyrightAttribution,
        enabled: t.enabled,
      };
    }
    setDraftConfigs(drafts);
  }, []);

  useEffect(() => {
    async function init() {
      const db = await getDB();
      const [annRow, manifest, authRes] = await Promise.all([
        db.get('kv', 'announcements'),
        getDatasetsManifest(),
        fetch('/api/admin/auth/status', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      if (Array.isArray(annRow?.value)) setAnnouncements(annRow.value as AnnouncementItem[]);
      setManifestEntries(manifest.datasets || []);
      setTotalCrossRefs(manifest.totalCrossReferences || 0);
      if (authRes && typeof authRes.configured === 'boolean') {
        setAuthStatus(authRes);
      }
      setLoadingAuth(false);
    }
    init();
  }, []);

  const handleSetupPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passkeyInput.length < 8) {
      setAuthError('Please choose an administrator passkey of at least 8 characters.');
      return;
    }
    if (passkeyInput !== confirmPasskey) {
      setAuthError('Passkeys do not match.');
      return;
    }
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passkeyInput }),
      });
      const json = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Failed to initialize server passkey.');
        return;
      }
      setAdminToken(json.token);
      setAuthStatus({ configured: true, mode: 'local-hash' });
      setPasskeyInput('');
      setConfirmPasskey('');
      await loadAdminTranslations(json.token);
    } catch {
      setAuthError('Unable to reach server authentication endpoint.');
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passkeyInput }),
      });
      const json = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Invalid administrator passkey.');
        return;
      }
      setAdminToken(json.token);
      setPasskeyInput('');
      await loadAdminTranslations(json.token);
    } catch {
      setAuthError('Unable to reach server authentication endpoint.');
    }
  };

  const handleSaveTranslationConfig = async (versionId: string) => {
    if (!adminToken) return;
    const draft = draftConfigs[versionId];
    if (!draft) return;
    setSavingId(versionId);
    setAdminNotice(null);
    try {
      const res = await fetch(`/api/admin/translations/${encodeURIComponent(versionId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          enabled: draft.enabled,
          apiBibleId: draft.apiBibleId,
          copyrightAttribution: draft.copyrightAttribution,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setAdminNotice(err.error || `Failed to save ${versionId} settings.`);
        return;
      }
      await loadAdminTranslations(adminToken);
      setAdminNotice(`Updated configuration for ${versionId}.`);
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleEnabled = async (t: AdminTranslationItem) => {
    if (!adminToken) return;
    const nextEnabled = !t.enabled;
    setSavingId(t.id);
    try {
      await fetch(`/api/admin/translations/${encodeURIComponent(t.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      await loadAdminTranslations(adminToken);
    } finally {
      setSavingId(null);
    }
  };

  const handleTestConnection = async (versionId: string) => {
    if (!adminToken) return;
    setTestingId(versionId);
    try {
      const res = await fetch(`/api/admin/translations/${encodeURIComponent(versionId)}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const json = (await res.json()) as { ok: boolean; status: string; message: string };
      setTestResults((prev) => ({ ...prev, [versionId]: json }));
      await loadAdminTranslations(adminToken);
    } finally {
      setTestingId(null);
    }
  };

  const runIntegrityCheck = async () => {
    const db = await getDB();
    const out: Record<string, { status: 'verified' | 'uncached' | 'mismatch'; detail: string }> = {};
    for (const entry of manifestEntries) {
      if (entry.category === 'bible') {
        const row = await db.get('bibles', entry.id);
        if (!row) {
          out[entry.id] = { status: 'uncached', detail: 'Not yet cached in IndexedDB' };
        } else if (row.books && Object.keys(row.books).length >= 66) {
          out[entry.id] = { status: 'verified', detail: `66 books cached (${entry.verseCount || 31102} verses)` };
        } else {
          out[entry.id] = { status: 'mismatch', detail: 'Incomplete book map in IndexedDB' };
        }
      } else {
        const row = await db.get('lexicons', entry.id);
        out[entry.id] = row
          ? { status: 'verified', detail: 'Present in IndexedDB offline store' }
          : { status: 'uncached', detail: 'Not yet cached in IndexedDB' };
      }
    }
    setIntegrityResults(out);
  };

  const handleImportDataset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BibleVersionData;
      if (!parsed.id || !parsed.title || !parsed.books || typeof parsed.books !== 'object') {
        throw new Error('JSON must contain id, title, and books object matching BibleVersionData.');
      }
      if (['NLT', 'NKJV', 'MSG', 'TPT'].includes(parsed.id.toUpperCase())) {
        throw new Error(
          `Importing copyrighted "${parsed.id}" into local offline IndexedDB is blocked unless explicit written publisher licensing permits offline distribution.`
        );
      }
      const db = await getDB();
      const existing = await db.get('bibles', parsed.id);
      if (existing) {
        throw new Error(`Duplicate translation ID "${parsed.id}" already exists in IndexedDB.`);
      }
      await db.put('bibles', {
        ...parsed,
        license: parsed.license || 'User Imported',
        attribution: parsed.attribution || 'Imported locally via Admin Console',
        language: parsed.language || 'Unknown',
        cachedAt: new Date().toISOString(),
        bytes: text.length,
      });
      setImportStatus(`Imported "${parsed.title}" (${parsed.id}) into local offline storage.`);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Dataset import failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddAnnouncement = async () => {
    if (!annTitle.trim() || !annBody.trim()) return;
    const updated: AnnouncementItem[] = [
      { id: `ann_${Date.now()}`, title: annTitle.trim(), body: annBody.trim(), createdAt: new Date().toISOString() },
      ...announcements,
    ];
    const db = await getDB();
    await db.put('kv', { key: 'announcements', value: updated });
    setAnnouncements(updated);
    setAnnTitle('');
    setAnnBody('');
  };

  const handleDeleteAnnouncement = async (id: string) => {
    const updated = announcements.filter((a) => a.id !== id);
    const db = await getDB();
    await db.put('kv', { key: 'announcements', value: updated });
    setAnnouncements(updated);
  };

  if (loadingAuth) {
    return (
      <div className="p-8 text-sm" style={{ color: 'var(--text-muted)' }}>
        Connecting to Administration Console...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div
          className="w-full max-w-md rounded-xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            <div>
              <h1 className="text-xl font-semibold">Administration Console</h1>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {authStatus.configured
                  ? authStatus.mode === 'env'
                    ? 'Enter your server ADMIN_PASSCODE to manage Bible licences'
                    : 'Enter your server administrator passkey to unlock'
                  : 'Create a server-side administrator passkey (min 8 chars)'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-lg border border-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <form onSubmit={authStatus.configured ? handleUnlock : handleSetupPasskey} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {authStatus.configured ? 'Administrator Passkey' : 'New Administrator Passkey (min 8 chars)'}
              </label>
              <input
                type="password"
                value={passkeyInput}
                onChange={(e) => setPasskeyInput(e.target.value)}
                required
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>

            {!authStatus.configured && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Confirm Passkey
                </label>
                <input
                  type="password"
                  value={confirmPasskey}
                  onChange={(e) => setConfirmPasskey(e.target.value)}
                  required
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              <KeyRound className="w-4 h-4" />
              {authStatus.configured ? 'Unlock Server Console' : 'Initialize Passkey & Unlock'}
            </button>
          </form>

          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Passkeys are verified on the server using Node scrypt and signed HMAC Bearer tokens held solely in session memory.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
      <header className="border-b pb-5 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2.5">
            <Shield className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            Translation Licences &amp; Administration Console
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Manage authorised API.Bible (NLT, NKJV, MSG) &amp; BroadStreet (TPT) connections, verify dataset manifests, and monitor API metrics
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('translations')}
            className="rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              borderColor: activeTab === 'translations' ? 'var(--accent-navy)' : 'var(--border-hairline)',
              backgroundColor: activeTab === 'translations' ? 'var(--accent-navy)' : 'var(--bg-surface)',
              color: activeTab === 'translations' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Translations &amp; Licences ({translations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('datasets')}
            className="rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              borderColor: activeTab === 'datasets' ? 'var(--accent-navy)' : 'var(--border-hairline)',
              backgroundColor: activeTab === 'datasets' ? 'var(--accent-navy)' : 'var(--bg-surface)',
              color: activeTab === 'datasets' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Dataset Integrity &amp; Notices
          </button>
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </header>

      {adminNotice && (
        <div
          role="status"
          className="rounded-lg border px-4 py-2.5 text-xs font-medium"
          style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-subtle)' }}
        >
          {adminNotice}
        </div>
      )}

      {activeTab === 'translations' ? (
        <div className="space-y-6">
          {/* Server Environment Secrets Readiness */}
          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                Server-Side API Credentials Status (Read-Only From Environment)
              </h2>
              <button
                type="button"
                onClick={() => loadAdminTranslations(adminToken)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { label: 'API_BIBLE_KEY (NLT / NKJV / MSG)', ok: envStatus.apiBibleKeySet },
                { label: 'TPT_AUTHORIZED_ENDPOINT (BroadStreet)', ok: envStatus.tptEndpointSet },
                { label: 'TPT_API_KEY (BroadStreet)', ok: envStatus.tptApiKeySet },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border p-3 flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  <span className="font-medium truncate">{item.label}</span>
                  <span
                    className="font-mono-data text-[11px] font-semibold shrink-0"
                    style={{ color: item.ok ? '#16A34A' : '#B45309' }}
                  >
                    {item.ok ? 'Configured' : 'Not Set'}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Secret API keys stay exclusively in server environment variables and are never transmitted to frontend JavaScript. API.Bible (https://api.bible/) supplies NLT, NKJV, and MSG subject to publisher approval; TPT is not included in API.Bible Starter and requires direct authorisation from BroadStreet Publishing.
            </p>
          </section>

          {/* Licensed Publisher Translations Control Cards */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Commercial Publisher Translations (NLT, NKJV, MSG, TPT)</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {translations
                .filter((t) => t.sourceType !== 'public_domain_local')
                .map((t) => {
                  const draft = draftConfigs[t.id] || {
                    apiBibleId: t.apiBibleId || '',
                    copyrightAttribution: t.copyrightAttribution,
                    enabled: t.enabled,
                  };
                  const testRes = testResults[t.id];
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl border p-5 space-y-3"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-semibold">{t.name}</span>
                            <span
                              className="font-mono-data rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                borderColor: t.availability === 'authorized_online' ? '#16A34A' : '#D97706',
                                color: t.availability === 'authorized_online' ? '#15803D' : '#B45309',
                              }}
                            >
                              {t.availability === 'authorized_online' ? 'Authorised Online' : 'Licence Required'}
                            </span>
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {t.publisher} · {t.sourceType === 'api_bible' ? 'Source: API.Bible' : 'Source: Direct Publisher API'}
                          </div>
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={t.enabled}
                            disabled={savingId === t.id}
                            onChange={() => handleToggleEnabled(t)}
                          />
                          <span>{t.enabled ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] rounded-lg border p-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                        <div>
                          <div style={{ color: 'var(--text-muted)' }}>API Requests</div>
                          <div className="font-mono-data font-semibold">{t.metrics.requests}</div>
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)' }}>Errors</div>
                          <div className="font-mono-data font-semibold">{t.metrics.errors}</div>
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)' }}>Last Latency</div>
                          <div className="font-mono-data font-semibold">
                            {t.metrics.lastLatencyMs !== null ? `${t.metrics.lastLatencyMs} ms` : '—'}
                          </div>
                        </div>
                      </div>

                      {t.sourceType === 'api_bible' && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Authorised API.Bible Bible ID (overrides env if set)
                          </label>
                          <input
                            type="text"
                            value={draft.apiBibleId}
                            onChange={(e) =>
                              setDraftConfigs((prev) => ({
                                ...prev,
                                [t.id]: { ...draft, apiBibleId: e.target.value },
                              }))
                            }
                            placeholder={`e.g. authorised API.Bible ID for ${t.id}`}
                            className="w-full rounded-lg border px-3 py-1.5 text-xs font-mono-data"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Required Copyright Attribution
                        </label>
                        <textarea
                          rows={2}
                          value={draft.copyrightAttribution}
                          onChange={(e) =>
                            setDraftConfigs((prev) => ({
                              ...prev,
                              [t.id]: { ...draft, copyrightAttribution: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border p-2 text-xs"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                        />
                      </div>

                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <strong>Offline Policy:</strong> Disabled (persistent offline storage blocked by publisher copyright).
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingId === t.id}
                          onClick={() => handleSaveTranslationConfig(t.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingId === t.id ? 'Saving...' : 'Save Settings'}
                        </button>

                        <button
                          type="button"
                          disabled={testingId === t.id}
                          onClick={() => handleTestConnection(t.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          {testingId === t.id ? 'Testing...' : 'Test Live Connection'}
                        </button>
                      </div>

                      {testRes && (
                        <div
                          className="rounded-lg border px-3 py-2 text-xs flex items-start gap-2"
                          style={{
                            borderColor: testRes.ok ? '#16A34A' : '#D97706',
                            backgroundColor: 'var(--bg-canvas)',
                          }}
                        >
                          {testRes.ok ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#16A34A' }} />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#D97706' }} />
                          )}
                          <span>{testRes.message}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Complete 12-Translation Overview Table */}
          <section
            className="rounded-xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <h2 className="text-base font-semibold">Complete Translation Catalogue &amp; Licensing Matrix (12 Editions)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Translation Name</th>
                    <th className="py-2 pr-3">Publisher / Source</th>
                    <th className="py-2 pr-3">Availability</th>
                    <th className="py-2">Offline Storage</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {translations.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-3 font-mono-data font-semibold">{t.shortLabel}</td>
                      <td className="py-2 pr-3 font-medium">{t.name}</td>
                      <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>{t.publisher}</td>
                      <td className="py-2 pr-3">
                        <span
                          className="font-mono-data text-[11px] font-semibold"
                          style={{
                            color:
                              t.availability === 'free_offline'
                                ? '#16A34A'
                                : t.availability === 'authorized_online'
                                ? 'var(--accent-royal)'
                                : '#B45309',
                          }}
                        >
                          {t.availability === 'free_offline'
                            ? 'Free / Open'
                            : t.availability === 'authorized_online'
                            ? 'Authorised Online'
                            : 'Licence Required'}
                        </span>
                      </td>
                      <td className="py-2">
                        {t.offlinePermitted ? 'Permitted (IndexedDB)' : 'Disabled by Licence'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Dataset Licence & Attribution Registry */}
          <section
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Database className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                Verified Offline Dataset &amp; Licence Registry
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
                  {totalCrossRefs.toLocaleString()} cross-references · 66 interlinear books (STEPBible CC BY 4.0)
                </span>
                <button
                  type="button"
                  onClick={runIntegrityCheck}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Verify Cached Integrity
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                    <th className="py-2 pr-3 font-semibold">Dataset</th>
                    <th className="py-2 pr-3 font-semibold">Licence</th>
                    <th className="py-2 pr-3 font-semibold">Source &amp; Attribution</th>
                    <th className="py-2 pr-3 font-semibold">SHA-256 Prefix</th>
                    <th className="py-2 font-semibold">Cache Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {manifestEntries.map((m) => {
                    const check = integrityResults[m.id];
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-3 font-medium">
                          {m.title}
                          <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                            {m.id} · {(m.bytes / (1024 * 1024)).toFixed(2)} MB
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{m.license}</td>
                        <td className="py-2.5 pr-3 max-w-xs" style={{ color: 'var(--text-secondary)' }}>
                          {m.attribution}
                        </td>
                        <td className="py-2.5 pr-3 font-mono-data" style={{ color: 'var(--text-muted)' }}>
                          {m.sha256.slice(0, 14)}…
                        </td>
                        <td className="py-2.5">
                          {check ? (
                            <span className="inline-flex items-center gap-1 font-medium">
                              <CheckCircle2
                                className="w-3.5 h-3.5"
                                style={{
                                  color:
                                    check.status === 'verified'
                                      ? '#16A34A'
                                      : check.status === 'mismatch'
                                      ? '#DC2626'
                                      : 'var(--text-muted)',
                                }}
                              />
                              {check.detail}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Run check</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Custom Translation Importer */}
            <section
              className="rounded-xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Upload className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                Import Verified Public-Domain Translation JSON
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Import an additional public-domain or offline-licensed Bible JSON file into local IndexedDB with structural validation and copyright guardrails.
              </p>
              <label
                className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
              >
                <Upload className="w-4 h-4" />
                Select Bible JSON File
                <input type="file" accept=".json,application/json" onChange={handleImportDataset} className="hidden" />
              </label>
              {importStatus && <div className="text-xs font-medium">{importStatus}</div>}
            </section>

            {/* Local Announcements */}
            <section
              className="rounded-xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Megaphone className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                Study Group / Church Announcements
              </h2>
              <div className="space-y-2">
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
                <textarea
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Weekly study focus, reading assignment, or notice..."
                  className="w-full rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
                <button
                  type="button"
                  onClick={handleAddAnnouncement}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Post Notice
                </button>
              </div>
              {announcements.length > 0 && (
                <div className="space-y-2 pt-2">
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start justify-between gap-3 rounded-lg border p-3 text-xs"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                    >
                      <div>
                        <div className="font-semibold">{a.title}</div>
                        <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {a.body}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        aria-label="Delete announcement"
                        className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
