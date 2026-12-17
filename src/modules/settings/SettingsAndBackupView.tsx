import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { getDB, getStorageSummary } from '../../database/db';
import {
  DEFAULT_TRANSLATION_CATALOG,
  downloadAllCoreOfflinePackages,
  downloadAllInterlinearAndXrefs,
  fetchTranslationRegistry,
  removeBibleFromOfflineCache,
} from '../../services/datasetService';
import {
  downloadTextFile,
  exportFullWorkspaceBackup,
  restoreWorkspaceBackup,
} from '../../services/exportBackupService';
import type { ReadingTheme, TranslationMetadata, UserPreferences } from '../../types';

interface SettingsAndBackupViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onWorkspaceRestored?: () => void;
}

const THEMES: { id: ReadingTheme; label: string; previewBg: string; previewText: string }[] = [
  { id: 'ivory', label: 'Warm Ivory', previewBg: '#FBF9F4', previewText: '#131D33' },
  { id: 'sepia', label: 'Sepia Paper', previewBg: '#F4EAD5', previewText: '#2B2014' },
  { id: 'neutral', label: 'Daylight Neutral', previewBg: '#F7F6F3', previewText: '#1A1D24' },
  { id: 'dark', label: 'Night Dark', previewBg: '#0F1420', previewText: '#F0ECE1' },
  { id: 'contrast', label: 'High Contrast', previewBg: '#FFFFFF', previewText: '#000000' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsAndBackupView: React.FC<SettingsAndBackupViewProps> = ({
  prefs,
  onUpdatePrefs,
  onWorkspaceRestored,
}) => {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getStorageSummary>> | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{
    label: string;
    completed: number;
    total: number;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [profileName, setProfileName] = useState(prefs.profileName || '');
  const [profileEmail, setProfileEmail] = useState(prefs.profileEmail || '');
  const [confirmClearPersonal, setConfirmClearPersonal] = useState(false);
  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);

  const refreshSummary = async () => {
    const s = await getStorageSummary();
    setSummary(s);
  };

  useEffect(() => {
    refreshSummary();
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  const handleDownloadCore = async () => {
    setStatusMessage(null);
    try {
      await downloadAllCoreOfflinePackages((label, completed, total) => {
        setDownloadProgress({ label, completed, total });
      });
      await refreshSummary();
      setStatusMessage({
        type: 'ok',
        text: 'All 8 Bible translations, Strong’s Hebrew/Greek lexicons, and the canonical concordance index are cached offline.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cache core packages offline.',
      });
    } finally {
      setDownloadProgress(null);
    }
  };

  const handleDownloadInterlinear = async () => {
    setStatusMessage(null);
    try {
      await downloadAllInterlinearAndXrefs((label, completed, total) => {
        setDownloadProgress({ label, completed, total });
      });
      await refreshSummary();
      setStatusMessage({
        type: 'ok',
        text: 'All 66 interlinear Hebrew/Greek books and 432,949 cross-references are cached offline.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to cache all 66 interlinear & cross-reference books.',
      });
    } finally {
      setDownloadProgress(null);
    }
  };

  const handleRemoveBible = async (versionId: string) => {
    await removeBibleFromOfflineCache(versionId);
    await refreshSummary();
    setStatusMessage({
      type: 'ok',
      text: `Removed ${versionId} translation cache. All personal notes, highlights, and bookmarks remain intact.`,
    });
  };

  const handleExportBackup = async () => {
    try {
      const payload = await exportFullWorkspaceBackup();
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `bible-insight-backup-${dateStr}.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
      setStatusMessage({
        type: 'ok',
        text: `Exported verified workspace backup (SHA-256 ${payload.integrityChecksum.slice(0, 12)}...).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Backup export failed.',
      });
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { restoredItems } = await restoreWorkspaceBackup(text, restoreMode);
      await refreshSummary();
      onWorkspaceRestored?.();
      setStatusMessage({
        type: 'ok',
        text: `Verified and restored ${restoredItems} study records (${restoreMode} mode).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Restore failed.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const cachedBibleIds = new Set(summary?.cachedBibles.map((b) => b.id) || []);

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-8">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-hairline)' }}>
        <h1 className="text-2xl font-semibold flex items-center gap-2.5">
          <Settings className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
          Settings, Offline Storage &amp; Backup
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          100% private local-first storage · Customize reading typography, manage offline Scripture packages, and verify backups
        </p>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border p-4 text-sm flex items-center gap-2.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: statusMessage.type === 'ok' ? '#16A34A' : '#DC2626',
          }}
        >
          <CheckCircle2
            className="w-4 h-4 shrink-0"
            style={{ color: statusMessage.type === 'ok' ? '#16A34A' : '#DC2626' }}
          />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Reading Themes & Typography */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="text-lg font-semibold">Reading Experience &amp; Accessibility</h2>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Reading Theme
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {THEMES.map((t) => {
              const active = prefs.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdatePrefs({ theme: t.id })}
                  className="rounded-xl border p-3 text-left transition-all cursor-pointer"
                  style={{
                    backgroundColor: t.previewBg,
                    color: t.previewText,
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    boxShadow: active ? '0 0 0 2px var(--accent-gold)' : 'none',
                  }}
                >
                  <div className="text-xs font-semibold">{t.label}</div>
                  <div className="text-[11px] opacity-75 mt-1 font-serif-editorial">In the beginning…</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Font Family
            </label>
            <select
              value={prefs.fontFamily}
              onChange={(e) => onUpdatePrefs({ fontFamily: e.target.value as 'serif' | 'sans' })}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <option value="serif">Scholarly Serif (Source Serif 4)</option>
              <option value="sans">Clean Sans-Serif (Plus Jakarta Sans)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Text Size ({prefs.fontSize}px)
            </label>
            <input
              type="range"
              min={14}
              max={26}
              step={1}
              value={prefs.fontSize}
              onChange={(e) => onUpdatePrefs({ fontSize: Number(e.target.value) })}
              className="w-full mt-2"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Line Spacing ({prefs.lineHeight.toFixed(2)})
            </label>
            <input
              type="range"
              min={1.4}
              max={2.2}
              step={0.05}
              value={prefs.lineHeight}
              onChange={(e) => onUpdatePrefs({ lineHeight: Number(e.target.value) })}
              className="w-full mt-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-2 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => onUpdatePrefs({ reducedMotion: e.target.checked })}
            />
            <span>Reduced motion</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.rtlSupport}
              onChange={(e) => onUpdatePrefs({ rtlSupport: e.target.checked })}
            />
            <span>RTL Hebrew script alignment</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.showInterlinearInline}
              onChange={(e) => onUpdatePrefs({ showInterlinearInline: e.target.checked })}
            />
            <span>Inline Hebrew/Greek interlinear in Reader</span>
          </label>
        </div>
      </section>

      {/* Account Mode & Cross-Device Explanation */}
      <section
        className="rounded-xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <User className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Study Profile Mode (No Account Required)
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ accountMode: 'guest' })}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                borderColor: prefs.accountMode === 'guest' ? 'var(--accent-gold)' : 'var(--border-hairline)',
                backgroundColor: prefs.accountMode === 'guest' ? 'var(--bg-subtle)' : 'transparent',
              }}
            >
              Guest Mode
            </button>
            <button
              type="button"
              onClick={() => onUpdatePrefs({ accountMode: 'local-profile' })}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                borderColor: prefs.accountMode === 'local-profile' ? 'var(--accent-gold)' : 'var(--border-hairline)',
                backgroundColor: prefs.accountMode === 'local-profile' ? 'var(--bg-subtle)' : 'transparent',
              }}
            >
              Local Profile
            </button>
          </div>
        </div>

        {prefs.accountMode === 'local-profile' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-1">
            <div>
              <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Display Name
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your name or study group"
                className="w-full mt-1 rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Optional Email / Label
              </label>
              <input
                type="text"
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                placeholder="For personal backup identification"
                className="w-full mt-1 rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdatePrefs({ profileName: profileName.trim(), profileEmail: profileEmail.trim() });
                  setStatusMessage({ type: 'ok', text: 'Saved local study profile.' });
                }}
                className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                Save Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileName('');
                  setProfileEmail('');
                  onUpdatePrefs({ accountMode: 'guest', profileName: '', profileEmail: '' });
                  setStatusMessage({ type: 'ok', text: 'Local profile deleted and switched to Guest Mode.' });
                }}
                className="rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)', color: '#DC2626' }}
              >
                Delete Profile
              </button>
            </div>
          </div>
        )}

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          All study data (highlights, notebooks, bookmarks, prayers, sermon outlines, and reading progress) stays locally in this browser’s IndexedDB so it works completely offline at zero cost. To move your study library to another phone or laptop, export a verified JSON backup below and import it on the second device.
        </p>

        <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3 text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
          <span style={{ color: 'var(--text-muted)' }}>Privacy Data Control:</span>
          {!confirmClearPersonal ? (
            <button
              type="button"
              onClick={() => setConfirmClearPersonal(true)}
              className="rounded-lg border px-3 py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', color: '#DC2626' }}
            >
              Delete All Personal Study Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-red-600">Confirm permanent local wipe?</span>
              <button
                type="button"
                onClick={async () => {
                  const db = await getDB();
                  const stores = ['highlights', 'bookmarks', 'notes', 'collections', 'readingProgress', 'readingHistory', 'sermons', 'prayers', 'memoryVerses', 'savedSearches'] as const;
                  for (const s of stores) await db.clear(s);
                  setConfirmClearPersonal(false);
                  await refreshSummary();
                  onWorkspaceRestored?.();
                  setStatusMessage({ type: 'ok', text: 'Cleared all personal study records from this device.' });
                }}
                className="rounded bg-red-600 text-white px-3 py-1 font-semibold cursor-pointer"
              >
                Yes, Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearPersonal(false)}
                className="rounded border px-2.5 py-1 cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Offline Storage & Package Manager */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <HardDrive className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              Offline Packages &amp; Device Storage
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Pre-download datasets so Scripture, Strong’s lexicons, interlinear analysis, and cross-references work in airplane mode
            </p>
          </div>
          <button
            type="button"
            onClick={refreshSummary}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Usage
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!!downloadProgress}
            onClick={handleDownloadCore}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Download className="w-4 h-4" />
            Download All 8 Bibles + Lexicons (~51 MB)
          </button>
          <button
            type="button"
            disabled={!!downloadProgress}
            onClick={handleDownloadInterlinear}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <Database className="w-4 h-4" />
            Download All 66 Books Interlinear &amp; Xrefs (~57 MB)
          </button>
        </div>

        {downloadProgress && (
          <div className="rounded-lg border p-3.5 space-y-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
            <div className="flex justify-between text-xs font-medium">
              <span>Caching: {downloadProgress.label}</span>
              <span className="font-mono-data">
                {downloadProgress.completed} / {downloadProgress.total}
              </span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)' }}>
              <div
                className="h-full transition-all"
                style={{
                  width: `${Math.round((downloadProgress.completed / Math.max(1, downloadProgress.total)) * 100)}%`,
                  backgroundColor: 'var(--accent-gold)',
                }}
              />
            </div>
          </div>
        )}

        {summary && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Cached Bibles</div>
                <div className="text-base font-semibold font-mono-data mt-0.5">{summary.cachedBibles.length} / 8</div>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Interlinear Books</div>
                <div className="text-base font-semibold font-mono-data mt-0.5">{summary.interlinearBooksCount} / 66</div>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Personal Records</div>
                <div className="text-base font-semibold font-mono-data mt-0.5">
                  {summary.personalCounts.highlights +
                    summary.personalCounts.bookmarks +
                    summary.personalCounts.notes +
                    summary.personalCounts.sermons +
                    summary.personalCounts.prayers +
                    summary.personalCounts.memoryVerses}
                </div>
              </div>
              <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Device Quota Used</div>
                <div className="text-base font-semibold font-mono-data mt-0.5">
                  {summary.estimatedQuota ? formatBytes(summary.estimatedQuota.usage) : 'Local'}
                </div>
              </div>
            </div>

            <div className="divide-y rounded-lg border" style={{ borderColor: 'var(--border-hairline)' }}>
              {catalog
                .filter((v) => v.offlinePermitted)
                .map((v) => {
                  const cached = summary.cachedBibles.find((b) => b.id === v.id);
                  return (
                    <div key={v.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-semibold">{v.name}</span>
                        <span className="ml-2" style={{ color: 'var(--text-muted)' }}>
                          {cached ? `Cached (${formatBytes(cached.bytes)})` : 'Available offline on-demand'}
                        </span>
                      </div>
                      {cachedBibleIds.has(v.id) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBible(v.id)}
                          className="inline-flex items-center gap-1 rounded border px-2.5 py-1 hover:opacity-80 cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove Cache
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="rounded-lg border p-4 space-y-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
              <div className="text-xs font-semibold">
                Online-Only Publisher Translations (Offline Downloads Disabled by Copyright)
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                To comply with publisher agreements, NLT, NKJV, MSG, and TPT are never stored permanently in IndexedDB or Service Worker cache unless explicitly authorised.
              </p>
              <div className="divide-y rounded border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                {catalog
                  .filter((v) => !v.offlinePermitted)
                  .map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold">{v.name}</span>
                        <span className="ml-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {v.publisher}
                        </span>
                      </div>
                      <span
                        className="font-mono-data text-[11px] rounded border px-2 py-0.5"
                        style={{
                          borderColor: v.availability === 'authorized_online' ? '#16A34A' : '#D97706',
                          color: v.availability === 'authorized_online' ? '#15803D' : '#B45309',
                        }}
                      >
                        {v.availability === 'authorized_online'
                          ? 'Authorised Online Only'
                          : 'Licence Required · Offline Disabled'}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Backup & Recovery */}
      <section
        className="rounded-xl border p-6 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
          Full Backup &amp; Verified Recovery
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Export a single integrity-verified JSON archive containing your preferences, highlights, annotations, bookmarks, notebooks, notes, collections, reading plans, sermons, prayers, and memory verses.
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Download className="w-4 h-4" />
            Export Full JSON Backup
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'replace')}
              className="rounded-lg border px-3 py-2 text-xs"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <option value="merge">Merge with existing records</option>
              <option value="replace">Replace existing personal data</option>
            </select>

            <label
              className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <Upload className="w-4 h-4" />
              <span>Restore from Backup JSON</span>
              <input type="file" accept=".json,application/json" onChange={handleRestoreBackup} className="hidden" />
            </label>
          </div>
        </div>
      </section>
    </div>
  );
};
