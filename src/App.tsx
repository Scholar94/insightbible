import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  Clock,
  Columns,
  Compass,
  GitBranch,
  Headphones,
  HeartHandshake,
  Home,
  Image as ImageIcon,
  Languages,
  Library,
  Maximize2,
  Menu,
  Mic,
  Minimize2,
  NotebookPen,
  Pause,
  Play,
  Search,
  Settings,
  Shield,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { BackgroundAudioMiniPlayer } from './components/BackgroundAudioMiniPlayer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { formatRef, parseRefString } from './data/canonicalBooks';
import { DEFAULT_PREFERENCES, ensureDefaultNotebooks, loadPreferences, savePreferences } from './database/db';
import { AdminView } from './modules/administration/AdminView';
import { AudioBibleView } from './modules/audio-bible/AudioBibleView';
import { BibleReaderView } from './modules/bible-reader/BibleReaderView';
import { ConcordanceView } from './modules/concordance/ConcordanceView';
import { CrossReferencesView } from './modules/cross-references/CrossReferencesView';
import { DashboardView } from './modules/dashboard/DashboardView';
import { DevotionalAndPrayerView } from './modules/devotionals/DevotionalAndPrayerView';
import { LanguagesResearchView } from './modules/languages/LanguagesResearchView';
import { BiblicalMapsView } from './modules/maps/BiblicalMapsView';
import { MemorisationAndQuizzesView } from './modules/memorisation/MemorisationAndQuizzesView';
import { NotebooksView } from './modules/notebooks/NotebooksView';
import { ParallelBibleView } from './modules/parallel-bible/ParallelBibleView';
import { PersonalLibraryView } from './modules/personal-library/PersonalLibraryView';
import { ReadingPlansView } from './modules/reading-plans/ReadingPlansView';
import { ReferenceLibraryView } from './modules/reference/ReferenceLibraryView';
import { ScriptureSharingView } from './modules/scripture-sharing/ScriptureSharingView';
import { AdvancedSearchView } from './modules/search/AdvancedSearchView';
import { SermonCentreView } from './modules/sermon-centre/SermonCentreView';
import { SettingsAndBackupView } from './modules/settings/SettingsAndBackupView';
import { HistoricalTimelinesView } from './modules/timelines/HistoricalTimelinesView';
import { audioEngine, type AudioQueueItem } from './services/audioEngine';
import { isOfflinePermittedVersion, loadBibleVersion } from './services/datasetService';
import type { AppSection, AudioRepeatMode, UserPreferences } from './types';

interface NavGroup {
  label: string;
  items: { id: AppSection; label: string; icon: React.FC<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Read & Research',
    items: [
      { id: 'dashboard', label: 'Home Workspace', icon: Home },
      { id: 'reader', label: 'Bible Reader', icon: BookOpen },
      { id: 'parallel', label: 'Parallel Versions', icon: Columns },
      { id: 'languages', label: 'Hebrew & Greek', icon: Languages },
      { id: 'concordance', label: "Strong's Concordance", icon: BookMarked },
      { id: 'crossrefs', label: 'Cross-References', icon: GitBranch },
      { id: 'search', label: 'Advanced Search', icon: Search },
    ],
  },
  {
    label: 'Audio & Personal Study',
    items: [
      { id: 'audio', label: 'Audio Bible', icon: Headphones },
      { id: 'notebooks', label: 'Notebooks & Notes', icon: NotebookPen },
      { id: 'library', label: 'Personal Library', icon: Library },
      { id: 'plans', label: 'Reading Plans', icon: Calendar },
      { id: 'memorise', label: 'Memorise & Quizzes', icon: Award },
      { id: 'devotional', label: 'Devotional & Prayer', icon: HeartHandshake },
    ],
  },
  {
    label: 'Reference & Ministry',
    items: [
      { id: 'reference', label: 'Dictionary & Topics', icon: BookMarked },
      { id: 'maps', label: 'Biblical Atlas', icon: Compass },
      { id: 'timelines', label: 'Historical Timelines', icon: Clock },
      { id: 'sermons', label: 'Sermon Centre', icon: Mic },
      { id: 'sharing', label: 'Verse Card Studio', icon: ImageIcon },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'settings', label: 'Settings & Backup', icon: Settings },
      { id: 'admin', label: 'Administration', icon: Shield },
    ],
  },
];

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Home Workspace',
  reader: 'Bible Reader',
  parallel: 'Parallel Bible Comparison',
  languages: 'Original Languages Research',
  concordance: "Strong's Canonical Concordance",
  crossrefs: 'Cross-Reference Explorer',
  search: 'Advanced Scripture Search',
  audio: 'Audio Bible Studio',
  notebooks: 'Notebooks & Study Notes',
  library: 'Personal Library',
  plans: 'Bible Reading Plans',
  reference: 'Dictionary, Topics & Introductions',
  maps: 'Biblical Maps & Atlas',
  timelines: 'Historical Timelines',
  sermons: 'Sermon Preparation Centre',
  memorise: 'Memorisation & Quizzes',
  devotional: 'Daily Devotional & Prayer Journal',
  sharing: 'Verse Image & Sharing Studio',
  settings: 'Settings, Offline Storage & Backup',
  admin: 'Administration Console',
};

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topJumpInput, setTopJumpInput] = useState('');

  // Cross-module handoff states
  const [concordanceTarget, setConcordanceTarget] = useState<string>('G3056');
  const [crossRefTarget, setCrossRefTarget] = useState<{ bookId: string; chapter: number; verse: number } | null>(null);
  const [notebookDraft, setNotebookDraft] = useState<{ refStr: string; verseText: string } | null>(null);
  const [shareDraft, setShareDraft] = useState<{ refStr: string; verseText: string; versionId: string } | null>(null);

  // Audio player global state
  const [audioStatus, setAudioStatus] = useState<{
    state: 'idle' | 'playing' | 'paused';
    currentItem: AudioQueueItem | null;
    index: number;
    total: number;
    repeatMode: AudioRepeatMode;
  }>({
    state: 'idle',
    currentItem: null,
    index: 0,
    total: 0,
    repeatMode: 'none',
  });

  // Load initial preferences & warm core offline translations silently
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const [loaded] = await Promise.all([loadPreferences(), ensureDefaultNotebooks()]);
      if (!active) return;
      setPrefs(loaded);
      setPrefsLoaded(true);

      // Warm active offline-permitted version + KJV/WEB in background for immediate offline availability
      if (isOfflinePermittedVersion(loaded.primaryVersion)) {
        loadBibleVersion(loaded.primaryVersion).catch(() => {});
      }
      if (loaded.primaryVersion !== 'KJV') loadBibleVersion('KJV').catch(() => {});
      if (loaded.primaryVersion !== 'WEB') loadBibleVersion('WEB').catch(() => {});
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Sync visual theme & reduced-motion classes onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-sepia', 'theme-neutral', 'theme-contrast', 'reduced-motion');
    if (prefs.theme === 'dark') root.classList.add('dark');
    if (prefs.theme === 'sepia') root.classList.add('theme-sepia');
    if (prefs.theme === 'neutral') root.classList.add('theme-neutral');
    if (prefs.theme === 'contrast') root.classList.add('theme-contrast');
    if (prefs.reducedMotion) root.classList.add('reduced-motion');
  }, [prefs.theme, prefs.reducedMotion]);

  // Configure Audio Engine callbacks
  useEffect(() => {
    audioEngine.configure({
      rate: prefs.audioRate,
      voiceUri: prefs.audioVoiceUri,
      pauseMs: prefs.audioPauseMs,
    });
    audioEngine.setCallbacks({
      onVerseStart: (item, index, total) => {
        setAudioStatus((prev) => ({
          ...prev,
          state: 'playing',
          currentItem: item,
          index,
          total,
        }));
      },
      onStateChange: (state) => {
        const snap = audioEngine.getState();
        setAudioStatus({
          state,
          currentItem: snap.currentItem,
          index: snap.currentIndex,
          total: snap.queueLength,
          repeatMode: snap.repeatMode,
        });
      },
      onQueueFinished: () => {
        setAudioStatus((prev) => ({
          ...prev,
          state: 'idle',
          currentItem: null,
        }));
      },
    });
  }, [prefs.audioRate, prefs.audioVoiceUri, prefs.audioPauseMs]);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next).catch(() => {});
      return next;
    });
  }, []);

  const handleNavigateRef = useCallback(
    (bookId: string, chapter: number, verse = 1) => {
      handleUpdatePrefs({
        activeBookId: bookId,
        activeChapter: chapter,
        activeVerse: verse,
      });
      setActiveSection('reader');
      setMobileMenuOpen(false);
    },
    [handleUpdatePrefs]
  );

  const handlePlayQueue = useCallback(
    (items: AudioQueueItem[], repeatMode: AudioRepeatMode) => {
      audioEngine.configure({
        repeatMode,
        rate: prefs.audioRate,
        voiceUri: prefs.audioVoiceUri,
        pauseMs: prefs.audioPauseMs,
      });
      audioEngine.playQueue(items, 0);
    },
    [prefs.audioRate, prefs.audioVoiceUri, prefs.audioPauseMs]
  );

  const handleOpenConcordance = useCallback((strong: string) => {
    setConcordanceTarget(strong);
    setActiveSection('concordance');
    setMobileMenuOpen(false);
  }, []);

  const handleSendToNotebook = useCallback((refStr: string, verseText: string) => {
    setNotebookDraft({ refStr, verseText });
    setActiveSection('notebooks');
  }, []);

  const handleSendToShare = useCallback((refStr: string, verseText: string, versionId: string) => {
    setShareDraft({ refStr, verseText, versionId });
    setActiveSection('sharing');
  }, []);

  const handleOpenCrossRefs = useCallback((bookId: string, chapter: number, verse: number) => {
    setCrossRefTarget({ bookId, chapter, verse });
    setActiveSection('crossrefs');
  }, []);

  const handleTopJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = topJumpInput.trim();
    if (!q) return;
    if (/^[HG]\d+/i.test(q)) {
      handleOpenConcordance(q.toUpperCase());
      setTopJumpInput('');
      return;
    }
    const parsed = parseRefString(q);
    if (parsed) {
      handleNavigateRef(parsed.bookId, parsed.chapter, parsed.verse);
      setTopJumpInput('');
      return;
    }
    setActiveSection('search');
  };

  const toggleQuickTheme = () => {
    const order: UserPreferences['theme'][] = ['ivory', 'sepia', 'neutral', 'dark', 'contrast'];
    const next = order[(order.indexOf(prefs.theme) + 1) % order.length];
    handleUpdatePrefs({ theme: next });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      handleUpdatePrefs({ fullScreen: true });
    } else {
      document.exitFullscreen?.().catch(() => {});
      handleUpdatePrefs({ fullScreen: false });
    }
  };

  if (!prefsLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading BIBLE INSIGHT...
      </div>
    );
  }

  return (
    <div className="min-h-screen h-screen flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Top 3-Zone App Bar */}
      <header
        className="no-print h-14 shrink-0 border-b px-4 flex items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        {/* Zone 1: Brand & Section */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <span
              className="w-7 h-7 rounded-md flex items-center justify-center font-serif-editorial text-sm font-bold"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#DFBC68' }}
              aria-hidden="true"
            >
              BI
            </span>
            <span className="font-serif-editorial text-base font-bold tracking-tight whitespace-nowrap">
              BIBLE INSIGHT
            </span>
          </button>

          <span className="hidden md:inline text-xs" style={{ color: 'var(--text-muted)' }}>
            / {SECTION_TITLES[activeSection]}
          </span>
        </div>

        {/* Zone 2: Quick Jump / Strong's / Search */}
        <form onSubmit={handleTopJumpSubmit} className="hidden sm:flex items-center max-w-xs w-full">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={topJumpInput}
              onChange={(e) => setTopJumpInput(e.target.value)}
              placeholder="Jump: John 3:16, G3056, H7225..."
              aria-label="Quick jump to verse or Strong's number"
              className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>
        </form>

        {/* Zone 3: Primary Action & Display Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleQuickTheme}
            title={`Theme: ${prefs.theme}`}
            aria-label="Cycle reading theme"
            className="p-2 rounded-lg border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            aria-label="Toggle Fullscreen"
            className="hidden md:inline-flex p-2 rounded-lg border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {prefs.fullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <PWAInstallButton compact />
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Persistent Sidebar (hidden when focusMode is active in reader) */}
        {!(prefs.focusMode && activeSection === 'reader') && (
          <aside
            className="no-print hidden lg:flex w-60 shrink-0 flex-col border-r overflow-y-auto py-4 px-3 space-y-5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <div
                  className="px-2.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: active ? 'var(--accent-navy)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </aside>
        )}

        {/* Active Module Content */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden pb-14 lg:pb-0">
          {activeSection === 'dashboard' && (
            <DashboardView
              prefs={prefs}
              onNavigateSection={setActiveSection}
              onNavigateRef={handleNavigateRef}
              onPlayAudioVerse={handlePlayQueue}
              onSendToShare={handleSendToShare}
            />
          )}

          {activeSection === 'reader' && (
            <BibleReaderView
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
              onNavigateRef={handleNavigateRef}
              onPlayAudio={handlePlayQueue}
              onOpenConcordance={handleOpenConcordance}
              onSendToNotebook={handleSendToNotebook}
              onSendToShare={handleSendToShare}
              onOpenParallel={() => setActiveSection('parallel')}
              onOpenCrossRefs={handleOpenCrossRefs}
              onOpenAdmin={() => setActiveSection('admin')}
              activeAudioVerse={audioStatus.currentItem}
            />
          )}

          {activeSection === 'parallel' && (
            <ParallelBibleView
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
              onNavigateRef={handleNavigateRef}
              onOpenAdmin={() => setActiveSection('admin')}
            />
          )}

          {activeSection === 'languages' && (
            <LanguagesResearchView
              prefs={prefs}
              onNavigateRef={handleNavigateRef}
              onOpenConcordance={handleOpenConcordance}
            />
          )}

          {activeSection === 'concordance' && (
            <ConcordanceView
              initialStrong={concordanceTarget}
              primaryVersion={prefs.primaryVersion}
              onNavigateRef={handleNavigateRef}
            />
          )}

          {activeSection === 'crossrefs' && (
            <CrossReferencesView
              bookId={crossRefTarget?.bookId || prefs.activeBookId}
              chapter={crossRefTarget?.chapter || prefs.activeChapter}
              verse={crossRefTarget?.verse || prefs.activeVerse}
              primaryVersion={prefs.primaryVersion}
              onNavigateRef={handleNavigateRef}
            />
          )}

          {activeSection === 'search' && (
            <AdvancedSearchView
              primaryVersion={prefs.primaryVersion}
              onNavigateRef={handleNavigateRef}
              onOpenConcordance={handleOpenConcordance}
            />
          )}

          {activeSection === 'audio' && (
            <AudioBibleView
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
              audioStatus={audioStatus}
              onPlayQueue={handlePlayQueue}
            />
          )}

          {activeSection === 'notebooks' && (
            <NotebooksView
              primaryVersion={prefs.primaryVersion}
              draftAttachment={notebookDraft}
              onConsumeAttachment={() => setNotebookDraft(null)}
            />
          )}

          {activeSection === 'library' && (
            <PersonalLibraryView
              primaryVersion={prefs.primaryVersion}
              onNavigateRef={handleNavigateRef}
            />
          )}

          {activeSection === 'plans' && <ReadingPlansView onNavigateRef={handleNavigateRef} />}

          {activeSection === 'reference' && (
            <ReferenceLibraryView
              onNavigateRef={handleNavigateRef}
              onOpenConcordance={handleOpenConcordance}
            />
          )}

          {activeSection === 'maps' && <BiblicalMapsView onNavigateRef={handleNavigateRef} />}

          {activeSection === 'timelines' && <HistoricalTimelinesView onNavigateRef={handleNavigateRef} />}

          {activeSection === 'sermons' && <SermonCentreView />}

          {activeSection === 'memorise' && (
            <MemorisationAndQuizzesView
              primaryVersion={prefs.primaryVersion}
              onPlayAudio={handlePlayQueue}
              onNavigateRef={handleNavigateRef}
            />
          )}

          {activeSection === 'devotional' && (
            <DevotionalAndPrayerView
              primaryVersion={prefs.primaryVersion}
              onNavigateRef={handleNavigateRef}
            />
          )}

          {activeSection === 'sharing' && (
            <ScriptureSharingView
              primaryVersion={prefs.primaryVersion}
              initialDraft={shareDraft}
              onConsumeDraft={() => setShareDraft(null)}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsAndBackupView
              prefs={prefs}
              onUpdatePrefs={handleUpdatePrefs}
              onWorkspaceRestored={() => {
                loadPreferences().then(setPrefs);
              }}
            />
          )}

          {activeSection === 'admin' && <AdminView />}
        </main>
      </div>

      {/* Persistent Mini Audio Playback Bar */}
      {audioStatus.state !== 'idle' && audioStatus.currentItem && (
        <div
          className="no-print fixed bottom-14 lg:bottom-4 right-4 z-40 rounded-xl border px-4 py-2.5 shadow-lg flex items-center gap-3 max-w-sm"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-gold)' }}
        >
          <Headphones className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate">
              {formatRef(
                audioStatus.currentItem.bookId,
                audioStatus.currentItem.chapter,
                audioStatus.currentItem.verse
              )}
            </div>
            <div className="text-[11px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
              Verse {audioStatus.index + 1} / {audioStatus.total}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {audioStatus.state === 'playing' ? (
              <button
                type="button"
                onClick={() => audioEngine.pause()}
                aria-label="Pause audio"
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => audioEngine.resume()}
                aria-label="Resume audio"
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => audioEngine.stop()}
              aria-label="Stop audio"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Compact Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 h-14 border-t grid grid-cols-5 z-30"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: Home },
            { id: 'reader', label: 'Read', icon: BookOpen },
            { id: 'audio', label: 'Audio', icon: Headphones },
            { id: 'search', label: 'Search', icon: Search },
          ] as { id: AppSection; label: string; icon: React.FC<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer"
              style={{ color: active ? 'var(--accent-gold)' : 'var(--text-muted)' }}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <Menu className="w-4 h-4" />
          <span>All Tools</span>
        </button>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex">
          <div
            className="w-72 max-w-[85vw] h-full overflow-y-auto p-4 space-y-5 border-r"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <span className="font-serif-editorial font-bold text-base">BIBLE INSIGHT</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <div className="px-2 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-navy)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <BackgroundAudioMiniPlayer hidden={activeSection === 'audio'} />
      <OfflineIndicator />
    </div>
  );
}
