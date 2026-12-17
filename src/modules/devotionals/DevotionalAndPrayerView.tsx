import React, { useEffect, useState } from 'react';
import { CheckCircle2, HeartHandshake, Plus, Sparkles, Sun, Trash2 } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { DAILY_DEVOTIONALS } from '../../data/plansAndQuizzes';
import { getDB } from '../../database/db';
import { getSingleVerseText } from '../../services/datasetService';
import { downloadTextFile } from '../../services/exportBackupService';
import type { PrayerRequestRecord } from '../../types';

interface DevotionalAndPrayerViewProps {
  primaryVersion: string;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const DevotionalAndPrayerView: React.FC<DevotionalAndPrayerViewProps> = ({
  primaryVersion,
  onNavigateRef,
}) => {
  const [tab, setTab] = useState<'devotional' | 'prayer'>('devotional');
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const [devIdx, setDevIdx] = useState(dayOfYear % DAILY_DEVOTIONALS.length);
  const devotional = DAILY_DEVOTIONALS[devIdx] || DAILY_DEVOTIONALS[0];
  const [devVerseText, setDevVerseText] = useState('');

  // Prayer journal state
  const [prayers, setPrayers] = useState<PrayerRequestRecord[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Personal & Spiritual Growth');
  const [details, setDetails] = useState('');
  const [scriptureRef, setScriptureRef] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [dailyPrayerTime, setDailyPrayerTime] = useState('06:30');
  const [dailyReminderOn, setDailyReminderOn] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'praying' | 'answered'>('ALL');

  useEffect(() => {
    const p = parseRefString(devotional.scriptureRef);
    if (p) {
      getSingleVerseText(primaryVersion, p.bookId, p.chapter, p.verse)
        .then(setDevVerseText)
        .catch(() => setDevVerseText(''));
    }
  }, [devotional.scriptureRef, primaryVersion]);

  useEffect(() => {
    getDB().then(async (db) => {
      const [rows, rem] = await Promise.all([db.getAll('prayers'), db.get('kv', 'prayer_reminder')]);
      setPrayers(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      if (rem?.value && typeof rem.value === 'object') {
        const v = rem.value as { enabled?: boolean; time?: string };
        setDailyReminderOn(!!v.enabled);
        if (v.time) setDailyPrayerTime(v.time);
      }
    });
  }, []);

  const addPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const rec: PrayerRequestRecord = {
      id: `pr_${Date.now()}`,
      title: title.trim(),
      category,
      details: details.trim(),
      scriptureRef: scriptureRef.trim() || undefined,
      reminderDate: reminderDate || undefined,
      status: 'praying',
      createdAt: new Date().toISOString(),
    };
    const db = await getDB();
    await db.put('prayers', rec);
    setPrayers((prev) => [rec, ...prev]);
    setTitle('');
    setDetails('');
    setScriptureRef('');
    setReminderDate('');
  };

  const toggleAnswered = async (pr: PrayerRequestRecord) => {
    const next: PrayerRequestRecord = {
      ...pr,
      status: pr.status === 'answered' ? 'praying' : 'answered',
      answeredAt: pr.status === 'answered' ? undefined : new Date().toISOString(),
    };
    const db = await getDB();
    await db.put('prayers', next);
    setPrayers((prev) => prev.map((x) => (x.id === pr.id ? next : x)));
  };

  const updateReflection = async (pr: PrayerRequestRecord, reflection: string) => {
    const next = { ...pr, reflection };
    const db = await getDB();
    await db.put('prayers', next);
    setPrayers((prev) => prev.map((x) => (x.id === pr.id ? next : x)));
  };

  const deletePrayer = async (id: string) => {
    const db = await getDB();
    await db.delete('prayers', id);
    setPrayers((prev) => prev.filter((x) => x.id !== id));
  };

  const filteredPrayers = prayers.filter((p) => filterStatus === 'ALL' || p.status === filterStatus);

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
      <header className="border-b pb-5 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2.5">
            <Sun className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            Daily Devotional &amp; Private Prayer Journal
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Scripture-grounded reflections and private offline prayer tracking stored solely on your device
          </p>
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('devotional')}
            className="rounded-lg px-4 py-2 font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'devotional' ? 'var(--accent-navy)' : 'var(--bg-subtle)',
              color: tab === 'devotional' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Daily Devotional
          </button>
          <button
            type="button"
            onClick={() => setTab('prayer')}
            className="rounded-lg px-4 py-2 font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'prayer' ? 'var(--accent-navy)' : 'var(--bg-subtle)',
              color: tab === 'prayer' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Prayer Journal ({prayers.length})
          </button>
        </div>
      </header>

      {tab === 'devotional' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {DAILY_DEVOTIONALS.map((d, i) => (
              <button
                key={d.dayIndex}
                type="button"
                onClick={() => setDevIdx(i)}
                className="rounded-md border px-3 py-1.5 cursor-pointer"
                style={{
                  borderColor: i === devIdx ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: i === devIdx ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                }}
              >
                Day {d.dayIndex}
              </button>
            ))}
          </div>

          <article className="rounded-xl border p-6 space-y-5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
            <div>
              <div className="text-xs font-medium" style={{ color: 'var(--accent-gold)' }}>
                Daily Scripture Meditation · Original Study Material
              </div>
              <h2 className="text-2xl font-semibold mt-1">{devotional.title}</h2>
            </div>

            <blockquote className="rounded-lg border p-4 font-serif-editorial text-base leading-relaxed" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
              <div className="text-xs font-mono-data font-bold mb-1" style={{ color: 'var(--accent-royal)' }}>
                {(() => {
                  const p = parseRefString(devotional.scriptureRef);
                  return p ? (
                    <button
                      type="button"
                      onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                      className="underline cursor-pointer"
                    >
                      {formatRef(p.bookId, p.chapter, p.verse)} ({primaryVersion})
                    </button>
                  ) : devotional.scriptureRef;
                })()}
              </div>
              {devVerseText || 'Open passage in reader to view full text.'}
            </blockquote>

            <div className="space-y-4 text-sm leading-relaxed">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Reflection</h3>
                <p className="mt-1">{devotional.reflection}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Study Question</h3>
                <p className="mt-1">{devotional.studyQuestion}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Practical Application</h3>
                <p className="mt-1">{devotional.application}</p>
              </div>
              <div className="rounded-lg border p-4" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <h3 className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>Prayer Point</h3>
                <p className="mt-1 italic font-serif-editorial">{devotional.prayerPoint}</p>
              </div>
            </div>

            <div className="border-t pt-3 flex flex-wrap gap-2 text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
              <span style={{ color: 'var(--text-muted)' }}>Supporting Scriptures:</span>
              {devotional.supportingRefs.map((r) => {
                const p = parseRefString(r);
                if (!p) return null;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                    className="underline cursor-pointer"
                    style={{ color: 'var(--accent-royal)' }}
                  >
                    {formatRef(p.bookId, p.chapter, p.verse)}
                  </button>
                );
              })}
            </div>
          </article>
        </div>
      )}

      {tab === 'prayer' && (
        <div className="space-y-6">
          <form onSubmit={addPrayer} className="rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
            <h2 className="text-base font-semibold flex items-center gap-2">
              <HeartHandshake className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
              Record New Prayer Request (Private &amp; Local)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Prayer title..."
                className="rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option>Personal &amp; Spiritual Growth</option>
                <option>Family &amp; Loved Ones</option>
                <option>Church &amp; Ministry</option>
                <option>Healing &amp; Comfort</option>
                <option>Guidance &amp; Wisdom</option>
                <option>Thanksgiving &amp; Praise</option>
              </select>
              <input
                type="text"
                value={scriptureRef}
                onChange={(e) => setScriptureRef(e.target.value)}
                placeholder="Anchor verse (e.g. Phil 4:6)"
                className="rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
              <input
                type="date"
                aria-label="Prayer reminder date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                className="rounded-lg border px-3 py-2 font-mono-data"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Write your prayer..."
              className="w-full rounded-lg border p-3 text-xs"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Plus className="w-3.5 h-3.5" /> Save Prayer Entry
              </button>
              <div className="flex items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailyReminderOn}
                    onChange={async (e) => {
                      const enabled = e.target.checked;
                      setDailyReminderOn(enabled);
                      const db = await getDB();
                      await db.put('kv', { key: 'prayer_reminder', value: { enabled, time: dailyPrayerTime } });
                    }}
                  />
                  <span>Daily prayer reminder</span>
                </label>
                <input
                  type="time"
                  value={dailyPrayerTime}
                  onChange={async (e) => {
                    const time = e.target.value;
                    setDailyPrayerTime(time);
                    const db = await getDB();
                    await db.put('kv', { key: 'prayer_reminder', value: { enabled: dailyReminderOn, time } });
                  }}
                  className="rounded border px-2 py-1 font-mono-data"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
              </div>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex gap-2">
              {(['ALL', 'praying', 'answered'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilterStatus(s)}
                  className="rounded-md px-3 py-1.5 font-medium cursor-pointer"
                  style={{
                    backgroundColor: filterStatus === s ? 'var(--accent-navy)' : 'var(--bg-subtle)',
                    color: filterStatus === s ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {s === 'ALL' ? 'All Requests' : s === 'praying' ? 'Active Prayers' : 'Answered Prayers'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'prayer_journal.txt',
                  prayers
                    .map(
                      (p) =>
                        `[${p.status.toUpperCase()}] ${p.title} (${p.category}) - ${new Date(p.createdAt).toLocaleDateString()}\n${p.details}\n${
                          p.reflection ? `Reflection: ${p.reflection}\n` : ''
                        }`
                    )
                    .join('\n')
                )
              }
              className="rounded border px-3 py-1.5 cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Export Prayer Journal
            </button>
          </div>

          <div className="space-y-3">
            {filteredPrayers.map((pr) => (
              <div key={pr.id} className="rounded-xl border p-4 space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {pr.category} · {new Date(pr.createdAt).toLocaleDateString()}
                      {pr.scriptureRef ? ` · ${pr.scriptureRef}` : ''}
                    </div>
                    <h3 className="text-base font-semibold mt-0.5">{pr.title}</h3>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleAnswered(pr)}
                      className="inline-flex items-center gap-1 rounded border px-2.5 py-1 font-medium cursor-pointer"
                      style={{
                        borderColor: pr.status === 'answered' ? '#16A34A' : 'var(--border-hairline)',
                        color: pr.status === 'answered' ? '#16A34A' : 'var(--text-primary)',
                      }}
                    >
                      {pr.status === 'answered' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                      {pr.status === 'answered' ? 'Answered' : 'Mark Answered'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePrayer(pr.id)}
                      aria-label="Delete prayer"
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {pr.details && <p className="text-sm">{pr.details}</p>}
                <input
                  type="text"
                  value={pr.reflection || ''}
                  onChange={(e) => updateReflection(pr, e.target.value)}
                  placeholder="Add personal reflection or note of God's faithfulness..."
                  className="w-full rounded border px-3 py-1.5 text-xs"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
