import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Circle, Flame, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import { READY_READING_PLANS } from '../../data/plansAndQuizzes';
import { getDB } from '../../database/db';
import type { ReadingPlan, ReadingPlanProgress } from '../../types';

interface ReadingPlansViewProps {
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const ReadingPlansView: React.FC<ReadingPlansViewProps> = ({ onNavigateRef }) => {
  const [plans, setPlans] = useState<ReadingPlan[]>(READY_READING_PLANS);
  const [progressMap, setProgressMap] = useState<Record<string, ReadingPlanProgress>>({});
  const [selectedPlanId, setSelectedPlanId] = useState<string>(READY_READING_PLANS[0].id);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customBooks, setCustomBooks] = useState<string[]>(['JHN', 'ROM']);
  const [customDays, setCustomDays] = useState(21);
  const [customFamily, setCustomFamily] = useState(false);

  useEffect(() => {
    async function load() {
      const db = await getDB();
      const [customPlans, progRows] = await Promise.all([
        db.getAll('readingPlans'),
        db.getAll('readingProgress'),
      ]);
      setPlans([...READY_READING_PLANS, ...customPlans]);
      const pMap: Record<string, ReadingPlanProgress> = {};
      for (const p of progRows) pMap[p.planId] = p;
      setProgressMap(pMap);
    }
    load();
  }, []);

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const progress = progressMap[activePlan.id];

  const startOrResumePlan = async (planId: string) => {
    const db = await getDB();
    const existing = progressMap[planId];
    const next: ReadingPlanProgress = existing
      ? { ...existing, status: 'active' }
      : {
          planId,
          status: 'active',
          startedAt: new Date().toISOString(),
          completedDays: [],
          streakDays: 0,
        };
    await db.put('readingProgress', next);
    setProgressMap((prev) => ({ ...prev, [planId]: next }));
  };

  const pausePlan = async (planId: string) => {
    const existing = progressMap[planId];
    if (!existing) return;
    const next: ReadingPlanProgress = { ...existing, status: 'paused' };
    const db = await getDB();
    await db.put('readingProgress', next);
    setProgressMap((prev) => ({ ...prev, [planId]: next }));
  };

  const restartPlan = async (planId: string) => {
    const next: ReadingPlanProgress = {
      planId,
      status: 'active',
      startedAt: new Date().toISOString(),
      completedDays: [],
      streakDays: 0,
    };
    const db = await getDB();
    await db.put('readingProgress', next);
    setProgressMap((prev) => ({ ...prev, [planId]: next }));
  };

  const toggleDayComplete = async (planId: string, dayNum: number) => {
    const db = await getDB();
    const cur: ReadingPlanProgress = progressMap[planId] || {
      planId,
      status: 'active',
      startedAt: new Date().toISOString(),
      completedDays: [],
      streakDays: 0,
    };
    const exists = cur.completedDays.includes(dayNum);
    const completedDays = exists
      ? cur.completedDays.filter((d) => d !== dayNum)
      : [...cur.completedDays, dayNum].sort((a, b) => a - b);

    const plan = plans.find((p) => p.id === planId);
    const status = plan && completedDays.length >= plan.days.length ? 'completed' : 'active';
    const today = new Date().toISOString().slice(0, 10);
    const streakDays = exists
      ? cur.streakDays
      : cur.lastCompletedDate === today
      ? Math.max(1, cur.streakDays)
      : cur.streakDays + 1;

    const updated: ReadingPlanProgress = {
      ...cur,
      completedDays,
      status,
      streakDays,
      lastCompletedDate: today,
    };
    await db.put('readingProgress', updated);
    setProgressMap((prev) => ({ ...prev, [planId]: updated }));
  };

  const createCustomPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || customBooks.length === 0) return;
    const allCh: { bookId: string; name: string; ch: number }[] = [];
    for (const bId of customBooks) {
      const bk = BOOK_MAP.get(bId);
      if (!bk) continue;
      for (let c = 1; c <= bk.chapters; c++) {
        allCh.push({ bookId: bk.id, name: bk.name, ch: c });
      }
    }
    const daysCount = Math.min(Math.max(1, customDays), allCh.length);
    const days = [];
    let cursor = 0;
    for (let d = 1; d <= daysCount; d++) {
      const remD = daysCount - d + 1;
      const remC = allCh.length - cursor;
      const cnt = Math.max(1, Math.ceil(remC / remD));
      const slice = allCh.slice(cursor, cursor + cnt);
      cursor += cnt;
      days.push({
        day: d,
        readings: slice.map((s) => `${s.bookId}.${s.ch}`),
        label: slice.map((s) => `${s.name} ${s.ch}`).join(', '),
      });
    }
    const newPlan: ReadingPlan = {
      id: `custom_${Date.now()}`,
      title: customTitle.trim(),
      description: `${customFamily ? 'Family Study Plan · ' : ''}${customBooks.length} selected book(s) across ${days.length} days.`,
      durationDays: days.length,
      category: customFamily ? 'Family Study' : 'Custom',
      isCustom: true,
      isFamily: customFamily,
      days,
    };
    const db = await getDB();
    await db.put('readingPlans', newPlan);
    setPlans((prev) => [...prev, newPlan]);
    setSelectedPlanId(newPlan.id);
    setCustomTitle('');
    setShowCustomForm(false);
    await startOrResumePlan(newPlan.id);
  };

  const pct = progress
    ? Math.round((progress.completedDays.length / Math.max(1, activePlan.days.length)) * 100)
    : 0;

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Calendar className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Bible Reading Plans &amp; Progress Tracking
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Ready-made canonical, chronological, and topical plans plus custom &amp; family schedules
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
        >
          <Plus className="w-3.5 h-3.5" />
          Create Custom / Family Plan
        </button>
      </div>

      {showCustomForm && (
        <form
          onSubmit={createCustomPlan}
          className="border-b p-5 space-y-4"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-medium mb-1">Plan Name</label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Family Romans & John Study"
                className="w-full rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={customDays}
                onChange={(e) => setCustomDays(Number(e.target.value) || 14)}
                className="w-full rounded-lg border px-3 py-2 font-mono-data"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customFamily}
                  onChange={(e) => setCustomFamily(e.target.checked)}
                />
                <span>Mark as Family Study Plan</span>
              </label>
            </div>
          </div>
          <div>
            <div className="text-xs font-medium mb-1.5">Select Books ({customBooks.length} selected):</div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {CANONICAL_BOOKS.map((b) => {
                const picked = customBooks.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      setCustomBooks((prev) =>
                        picked ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                      )
                    }
                    className="rounded border px-2 py-1 text-[11px] cursor-pointer"
                    style={{
                      borderColor: picked ? 'var(--accent-navy)' : 'var(--border-hairline)',
                      backgroundColor: picked ? 'var(--accent-navy)' : 'var(--bg-surface)',
                      color: picked ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {b.shortName}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            Generate Reading Schedule
          </button>
        </form>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Plans Catalog */}
        <div className="lg:col-span-4 border-r overflow-y-auto p-4 space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
          {plans.map((p) => {
            const prog = progressMap[p.id];
            const active = p.id === activePlan.id;
            const pPct = prog ? Math.round((prog.completedDays.length / Math.max(1, p.days.length)) * 100) : 0;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlanId(p.id)}
                className="w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span>{p.category} · {p.durationDays} days</span>
                  {prog && <span className="font-mono-data font-semibold">{pPct}%</span>}
                </div>
                <div className="font-semibold text-sm mt-0.5">{p.title}</div>
                <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{p.description}</p>
              </button>
            );
          })}
        </div>

        {/* Selected Plan Schedule */}
        <div className="lg:col-span-8 overflow-y-auto p-6 space-y-6">
          <div className="border-b pb-5 space-y-4" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {activePlan.category} · {activePlan.days.length} Daily Readings
                </div>
                <h2 className="text-2xl font-semibold mt-1">{activePlan.title}</h2>
                <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{activePlan.description}</p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {!progress || progress.status === 'paused' ? (
                  <button
                    type="button"
                    onClick={() => startOrResumePlan(activePlan.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {progress ? 'Resume Plan' : 'Start Plan'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => pausePlan(activePlan.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                )}
                {progress && (
                  <button
                    type="button"
                    onClick={() => restartPlan(activePlan.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restart
                  </button>
                )}
              </div>
            </div>

            {/* Stats & Progress Bar */}
            <div className="grid grid-cols-3 gap-4 rounded-xl border p-4" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
              <div>
                <div className="font-mono-data text-xl font-bold">{pct}%</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Completion</div>
              </div>
              <div>
                <div className="font-mono-data text-xl font-bold">
                  {progress?.completedDays.length || 0} / {activePlan.days.length}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Days Completed</div>
              </div>
              <div>
                <div className="font-mono-data text-xl font-bold flex items-center gap-1.5">
                  <Flame className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                  {progress?.streakDays || 0}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Day Streak</div>
              </div>
            </div>
          </div>

          {/* Daily Reminder & Missed-Day Status */}
          {progress && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="flex items-center gap-2">
                <span className="font-semibold">Daily Reminder Time:</span>
                <input
                  type="time"
                  value={progress.reminderTime || '07:00'}
                  onChange={async (e) => {
                    const updated: ReadingPlanProgress = { ...progress, reminderTime: e.target.value };
                    const db = await getDB();
                    await db.put('readingProgress', updated);
                    setProgressMap((prev) => ({ ...prev, [activePlan.id]: updated }));
                  }}
                  className="rounded border px-2 py-1 font-mono-data"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                />
              </div>
              {(() => {
                const daysElapsed = Math.max(
                  1,
                  Math.floor((Date.now() - new Date(progress.startedAt).getTime()) / 86400000) + 1
                );
                const expectedDays = Math.min(activePlan.days.length, daysElapsed);
                const behind = expectedDays - progress.completedDays.length;
                if (behind > 0 && progress.status === 'active') {
                  return (
                    <span style={{ color: 'var(--accent-gold)' }}>
                      Catch-up notice: {behind} day(s) behind schedule since start — continue at your own pace
                    </span>
                  );
                }
                return <span style={{ color: '#16A34A' }}>On track with schedule</span>;
              })()}
            </div>
          )}

          {/* Multi-Window Day Range Tabs for long plans */}
          {activePlan.days.length > 90 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {Array.from({ length: Math.ceil(activePlan.days.length / 90) }, (_, idx) => {
                const start = idx * 90 + 1;
                const end = Math.min(activePlan.days.length, (idx + 1) * 90);
                const activeWindow = selectedPlanId + ':' + idx;
                return (
                  <button
                    key={activeWindow}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`plan-day-${start}`);
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="rounded border px-2.5 py-1 cursor-pointer hover:opacity-80"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    Days {start}–{end}
                  </button>
                );
              })}
            </div>
          )}

          {/* Daily Schedule List (All Days) */}
          <div className="space-y-2">
            {activePlan.days.map((d) => {
              const done = progress?.completedDays.includes(d.day) ?? false;
              return (
                <div
                  key={d.day}
                  id={`plan-day-${d.day}`}
                  className="rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  style={{
                    borderColor: done ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleDayComplete(activePlan.id, d.day)}
                    className="flex items-center gap-3 text-left cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: '#16A34A' }} />
                    ) : (
                      <Circle className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    )}
                    <div>
                      <div className="font-mono-data text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Day {d.day}
                      </div>
                      <div className="text-sm font-medium">{d.label}</div>
                    </div>
                  </button>

                  <div className="flex flex-wrap gap-1.5">
                    {d.readings.slice(0, 4).map((r) => {
                      const [bId, chStr] = r.split('.');
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onNavigateRef(bId, Number(chStr) || 1, 1)}
                          className="rounded border px-2.5 py-1 text-xs font-medium cursor-pointer hover:opacity-80"
                          style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-royal)' }}
                        >
                          Read {formatRef(bId, Number(chStr) || 1)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
