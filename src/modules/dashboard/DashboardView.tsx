import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Headphones,
  Image as ImageIcon,
  Languages,
  Megaphone,
  NotebookPen,
  Play,
  Search,
} from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { READY_READING_PLANS } from '../../data/plansAndQuizzes';
import { getDB } from '../../database/db';
import { getSingleVerseText } from '../../services/datasetService';
import type {
  AppSection,
  AudioRepeatMode,
  ReadingHistoryItem,
  ReadingPlanProgress,
  UserPreferences,
} from '../../types';

interface DashboardViewProps {
  prefs: UserPreferences;
  onNavigateSection: (section: AppSection) => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
  onPlayAudioVerse: (
    verses: { bookId: string; chapter: number; verse: number; text: string }[],
    mode: AudioRepeatMode
  ) => void;
  onSendToShare: (refStr: string, verseText: string, versionId: string) => void;
}

const DAILY_SPOTLIGHT_REFS = [
  { bookId: 'PSA', chapter: 119, verse: 105 },
  { bookId: 'JHN', chapter: 1, verse: 1 },
  { bookId: 'PRO', chapter: 3, verse: 5 },
  { bookId: 'ISA', chapter: 40, verse: 31 },
  { bookId: 'ROM', chapter: 8, verse: 28 },
  { bookId: 'JOS', chapter: 1, verse: 9 },
  { bookId: 'PHP', chapter: 4, verse: 13 },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  prefs,
  onNavigateSection,
  onNavigateRef,
  onPlayAudioVerse,
  onSendToShare,
}) => {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const spotlightRef = DAILY_SPOTLIGHT_REFS[dayOfYear % DAILY_SPOTLIGHT_REFS.length];

  const [spotlightText, setSpotlightText] = useState('');
  const [recentHistory, setRecentHistory] = useState<ReadingHistoryItem[]>([]);
  const [activePlan, setActivePlan] = useState<{
    title: string;
    dayNum: number;
    totalDays: number;
    readings: string[];
    streak: number;
  } | null>(null);
  const [announcements, setAnnouncements] = useState<{ id: string; title: string; body: string }[]>([]);
  const [quickJump, setQuickJump] = useState('');

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      const [verseText, db] = await Promise.all([
        getSingleVerseText(prefs.primaryVersion, spotlightRef.bookId, spotlightRef.chapter, spotlightRef.verse).catch(() => ''),
        getDB(),
      ]);
      if (!active) return;
      setSpotlightText(verseText);

      const [hist, progList, customPlans, annRow] = await Promise.all([
        db.getAll('readingHistory'),
        db.getAll('readingProgress'),
        db.getAll('readingPlans'),
        db.get('kv', 'announcements'),
      ]);
      if (!active) return;

      setRecentHistory(
        hist.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 5)
      );

      const activeProg = (progList as ReadingPlanProgress[]).find((p) => p.status === 'active');
      if (activeProg) {
        const allPlans = [...READY_READING_PLANS, ...customPlans];
        const plan = allPlans.find((p) => p.id === activeProg.planId);
        if (plan) {
          const nextDay = Math.min(plan.durationDays, activeProg.completedDays.length + 1);
          const dayObj = plan.days.find((d) => d.day === nextDay) || plan.days[0];
          setActivePlan({
            title: plan.title,
            dayNum: nextDay,
            totalDays: plan.durationDays,
            readings: dayObj?.readings || [],
            streak: activeProg.streakDays,
          });
        }
      }

      if (Array.isArray(annRow?.value)) {
        setAnnouncements(annRow.value as { id: string; title: string; body: string }[]);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [prefs.primaryVersion, spotlightRef.bookId, spotlightRef.chapter, spotlightRef.verse]);

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseRefString(quickJump.trim());
    if (parsed) {
      onNavigateRef(parsed.bookId, parsed.chapter, parsed.verse);
      setQuickJump('');
    } else if (quickJump.trim()) {
      onNavigateSection('search');
    }
  };

  const spotlightFormatted = formatRef(spotlightRef.bookId, spotlightRef.chapter, spotlightRef.verse);
  const resumeFormatted = formatRef(prefs.activeBookId, prefs.activeChapter, prefs.activeVerse);

  const modules: {
    id: AppSection;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
  }[] = [
    {
      id: 'reader',
      title: 'Scripture Reader',
      desc: '66 books across 6 public-domain translations with inline interlinear & 7-color highlighting.',
      icon: BookOpen,
    },
    {
      id: 'languages',
      title: 'Original Languages',
      desc: 'Biblical Hebrew, Aramaic, Koine Greek & Latin Vulgate with morphological parsing.',
      icon: Languages,
    },
    {
      id: 'concordance',
      title: "Strong's Concordance",
      desc: '13,618 indexed Strong’s entries with canonical occurrences and 4-way first occurrences.',
      icon: Search,
    },
    {
      id: 'audio',
      title: 'Audio Bible Studio',
      desc: 'Listen with single-verse, chapter, highlight, and custom-range repeat modes.',
      icon: Headphones,
    },
    {
      id: 'notebooks',
      title: 'Notebooks & Study',
      desc: '10 study notebooks with rich-text editing, Scripture insertion, Word & Print/PDF export.',
      icon: NotebookPen,
    },
    {
      id: 'maps',
      title: 'Atlas & Timelines',
      desc: 'Interactive biblical geography routes paired with historical chronologies.',
      icon: Compass,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-6xl mx-auto w-full space-y-8">
      {/* Editorial Hero Header */}
      <header className="border-b pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--accent-gold)' }}>
            {prefs.accountMode === 'local-profile' && prefs.profileName
              ? `Welcome back, ${prefs.profileName}`
              : 'Discover the Word · Understand the Truth'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            BIBLE INSIGHT Study Workspace
          </h1>
          <p className="text-sm max-w-2xl leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Offline-first biblical reading, Hebrew and Greek linguistic scholarship, Strong’s concordance, cross-references, audio repetition, and personal study notes.
          </p>
        </div>

        <form onSubmit={handleQuickJump} className="flex items-center gap-2 w-full lg:w-80">
          <input
            type="text"
            value={quickJump}
            onChange={(e) => setQuickJump(e.target.value)}
            placeholder="Jump to ref (e.g. Romans 8:28)"
            className="flex-1 rounded-lg border px-3.5 py-2.5 text-sm"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          />
          <button
            type="submit"
            className="rounded-lg px-4 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            Open
          </button>
        </form>
      </header>

      {/* Daily Verse Spotlight */}
      <section
        className="rounded-2xl border p-6 sm:p-8 space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-gold)' }}>
            Daily Scripture Spotlight · {spotlightFormatted} ({prefs.primaryVersion})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                spotlightText &&
                onPlayAudioVerse(
                  [
                    {
                      bookId: spotlightRef.bookId,
                      chapter: spotlightRef.chapter,
                      verse: spotlightRef.verse,
                      text: spotlightText,
                    },
                  ],
                  'repeat_one'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <Play className="w-3.5 h-3.5" />
              Listen
            </button>
            <button
              type="button"
              onClick={() =>
                spotlightText &&
                onSendToShare(spotlightFormatted, spotlightText, prefs.primaryVersion)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Create Card
            </button>
            <button
              type="button"
              onClick={() => onNavigateRef(spotlightRef.bookId, spotlightRef.chapter, spotlightRef.verse)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              Study Chapter
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <blockquote className="font-serif-editorial text-xl sm:text-2xl leading-relaxed">
          “{spotlightText || 'Loading verified Scripture from local storage...'}”
        </blockquote>
      </section>

      {/* Active Reading & Plans Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          className="rounded-xl border p-5 flex flex-col justify-between gap-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Continue Reading
            </div>
            <h2 className="text-xl font-semibold mt-1">
              {resumeFormatted} · {prefs.primaryVersion}
            </h2>
            {recentHistory.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Recent chapters:
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentHistory.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onNavigateRef(h.bookId, h.chapter, 1)}
                      className="rounded-lg border px-2.5 py-1 text-xs hover:opacity-80 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                    >
                      {formatRef(h.bookId, h.chapter)} ({h.versionId})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateRef(prefs.activeBookId, prefs.activeChapter, prefs.activeVerse)}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              Resume Reading
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('parallel')}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Compare Versions
            </button>
          </div>
        </section>

        <section
          className="rounded-xl border p-5 flex flex-col justify-between gap-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Calendar className="w-3.5 h-3.5" />
              Reading Plan Progress
            </div>
            {activePlan ? (
              <>
                <h2 className="text-xl font-semibold mt-1">{activePlan.title}</h2>
                <p className="text-xs mt-1 font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                  Day {activePlan.dayNum} of {activePlan.totalDays} · Streak: {activePlan.streak} day(s)
                </p>
                {activePlan.readings.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activePlan.readings.map((r) => {
                      const [bk, ch] = r.split('.');
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onNavigateRef(bk, Number(ch) || 1, 1)}
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer"
                          style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-canvas)' }}
                        >
                          {formatRef(bk, Number(ch) || 1)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold mt-1">11 Ready-Made &amp; Custom Plans</h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Start a 365-day canonical plan, 30-day New Testament sprint, Chronological plan, or build a custom plan for personal or family reading.
                </p>
              </>
            )}
          </div>
          <div>
            <button
              type="button"
              onClick={() => onNavigateSection('plans')}
              className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}
            >
              {activePlan ? 'View Plan Schedule' : 'Browse Reading Plans'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {announcements.length > 0 && (
        <section
          className="rounded-xl border p-5 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-gold)' }}
        >
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--accent-gold)' }}>
            <Megaphone className="w-4 h-4" />
            Study Group Notices
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {announcements.slice(0, 4).map((a) => (
              <div key={a.id} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <div className="font-semibold">{a.title}</div>
                <div className="mt-1" style={{ color: 'var(--text-secondary)' }}>{a.body}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Core Workbench Modules Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Research &amp; Study Workbench</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigateSection(mod.id)}
                className="text-left rounded-xl border p-5 transition-colors hover:opacity-90 cursor-pointer flex flex-col justify-between gap-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="space-y-2">
                  <Icon className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                  <h3 className="text-base font-semibold">{mod.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {mod.desc}
                  </p>
                </div>
                <div className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: 'var(--accent-navy)' }}>
                  Open
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
