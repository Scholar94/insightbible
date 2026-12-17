import React, { useEffect, useMemo, useState } from 'react';
import { Award, Brain, Check, Eye, EyeOff, Plus, Repeat1, RotateCcw } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { QUIZ_QUESTIONS, STARTER_MEMORY_VERSES } from '../../data/plansAndQuizzes';
import { getDB } from '../../database/db';
import { getSingleVerseText } from '../../services/datasetService';
import type { AudioRepeatMode, MemoryVerseRecord } from '../../types';

interface MemorisationAndQuizzesViewProps {
  primaryVersion: string;
  onPlayAudio: (items: { bookId: string; chapter: number; verse: number; text: string }[], mode: AudioRepeatMode) => void;
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const MemorisationAndQuizzesView: React.FC<MemorisationAndQuizzesViewProps> = ({
  primaryVersion,
  onPlayAudio,
  onNavigateRef,
}) => {
  const [tab, setTab] = useState<'memorise' | 'quizzes'>('memorise');

  // Memorisation state
  const [deck, setDeck] = useState<MemoryVerseRecord[]>([]);
  const [verseTexts, setVerseTexts] = useState<Record<string, string>>({});
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [practiceMode, setPracticeMode] = useState<'flashcard' | 'hide' | 'blank'>('flashcard');
  const [revealed, setRevealed] = useState(false);
  const [blankGuesses, setBlankGuesses] = useState<Record<number, string>>({});
  const [newRefInput, setNewRefInput] = useState('Psalm 119:105');

  // Quiz state
  const [quizDifficulty, setQuizDifficulty] = useState<'ALL' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert'>('ALL');
  const [quizCategory, setQuizCategory] = useState<string>('ALL');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    async function init() {
      const db = await getDB();
      let rows = await db.getAll('memoryVerses');
      if (rows.length === 0) {
        const tx = db.transaction('memoryVerses', 'readwrite');
        for (const mv of STARTER_MEMORY_VERSES) await tx.store.put(mv);
        await tx.done;
        rows = STARTER_MEMORY_VERSES;
      }
      setDeck(rows);

      const texts: Record<string, string> = {};
      for (const mv of rows) {
        const p = parseRefString(mv.ref);
        if (p) texts[mv.id] = await getSingleVerseText(primaryVersion, p.bookId, p.chapter, p.verse).catch(() => '');
      }
      setVerseTexts(texts);
    }
    init();
  }, [primaryVersion]);

  const activeCard = deck[activeCardIdx] || null;
  const activeText = activeCard ? verseTexts[activeCard.id] || '' : '';

  const blankWords = useMemo(() => {
    if (!activeText) return [];
    return activeText.split(' ').map((w, idx) => ({
      word: w,
      isBlank: idx % 4 === 2 && w.replace(/[^a-zA-Z]/g, '').length > 3,
    }));
  }, [activeText]);

  const handleMarkReviewed = async (masteryDelta: number) => {
    if (!activeCard) return;
    const nextLevel = Math.max(0, Math.min(5, activeCard.masteryLevel + masteryDelta));
    const daysAhead = [1, 2, 4, 7, 14, 30][nextLevel];
    const nextDate = new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
    const updated: MemoryVerseRecord = {
      ...activeCard,
      masteryLevel: nextLevel,
      reviewCount: activeCard.reviewCount + 1,
      lastReviewedAt: new Date().toISOString(),
      nextReviewDate: nextDate,
    };
    const db = await getDB();
    await db.put('memoryVerses', updated);
    setDeck((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setRevealed(false);
    setBlankGuesses({});
    setActiveCardIdx((i) => (i + 1) % Math.max(1, deck.length));
  };

  const handleAddMemoryVerse = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseRefString(newRefInput);
    if (!p) return;
    const refKey = `${p.bookId}.${p.chapter}.${p.verse}`;
    const txt = await getSingleVerseText(primaryVersion, p.bookId, p.chapter, p.verse);
    const mv: MemoryVerseRecord = {
      id: `mv_${Date.now()}`,
      ref: refKey,
      collection: 'Personal',
      masteryLevel: 0,
      reviewCount: 0,
      nextReviewDate: new Date().toISOString().slice(0, 10),
    };
    const db = await getDB();
    await db.put('memoryVerses', mv);
    setDeck((prev) => [mv, ...prev]);
    setVerseTexts((prev) => ({ ...prev, [mv.id]: txt }));
    setActiveCardIdx(0);
    setNewRefInput('');
  };

  const filteredQuestions = QUIZ_QUESTIONS.filter((q) => {
    if (quizDifficulty !== 'ALL' && q.difficulty !== quizDifficulty) return false;
    if (quizCategory !== 'ALL' && q.category !== quizCategory) return false;
    return true;
  });

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = filteredQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length;

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
      <header className="border-b pb-5 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2.5">
            <Brain className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            Scripture Memorisation &amp; Verified Bible Quiz Centre
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Spaced-repetition flashcards, hide-and-reveal, fill-in-the-blank, listen-and-repeat audio, and Scripture-verified quizzes
          </p>
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('memorise')}
            className="rounded-lg px-4 py-2 font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'memorise' ? 'var(--accent-navy)' : 'var(--bg-subtle)',
              color: tab === 'memorise' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Scripture Memory ({deck.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('quizzes')}
            className="rounded-lg px-4 py-2 font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'quizzes' ? 'var(--accent-navy)' : 'var(--bg-subtle)',
              color: tab === 'quizzes' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            Bible Quiz Centre ({QUIZ_QUESTIONS.length})
          </button>
        </div>
      </header>

      {tab === 'memorise' && (
        <div className="space-y-6">
          <form onSubmit={handleAddMemoryVerse} className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={newRefInput}
              onChange={(e) => setNewRefInput(e.target.value)}
              placeholder="Add verse reference (e.g. Isaiah 40:31)"
              className="rounded-lg border px-3 py-2 w-64"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
            >
              <Plus className="w-3.5 h-3.5" /> Add Memory Verse
            </button>
          </form>

          {activeCard && (
            <div className="rounded-xl border p-6 space-y-5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Card {activeCardIdx + 1} of {deck.length} · Mastery Level {activeCard.masteryLevel}/5 · Next Review {activeCard.nextReviewDate}
                  </span>
                  <h2 className="text-2xl font-semibold mt-1">
                    {(() => {
                      const p = parseRefString(activeCard.ref);
                      return p ? formatRef(p.bookId, p.chapter, p.verse) : activeCard.ref;
                    })()}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  {(['flashcard', 'hide', 'blank'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setPracticeMode(m);
                        setRevealed(false);
                      }}
                      className="rounded-md border px-3 py-1.5 font-medium cursor-pointer"
                      style={{
                        borderColor: practiceMode === m ? 'var(--accent-gold)' : 'var(--border-hairline)',
                        backgroundColor: practiceMode === m ? 'var(--bg-subtle)' : 'transparent',
                      }}
                    >
                      {m === 'flashcard' ? 'Flashcard' : m === 'hide' ? 'Hide & Reveal' : 'Missing Words'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const p = parseRefString(activeCard.ref);
                      if (p && activeText) {
                        onPlayAudio([{ bookId: p.bookId, chapter: p.chapter, verse: p.verse, text: activeText }], 'repeat_one');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Repeat1 className="w-3.5 h-3.5" /> Listen &amp; Repeat
                  </button>
                </div>
              </div>

              <div className="rounded-xl border p-6 min-h-[140px] flex flex-col justify-center" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                {practiceMode === 'flashcard' && (
                  <div className="space-y-4">
                    {revealed ? (
                      <p className="text-lg font-serif-editorial leading-relaxed">{activeText}</p>
                    ) : (
                      <p className="text-sm italic" style={{ color: 'var(--text-muted)' }}>
                        Recite the verse from memory, then reveal to verify word accuracy.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => !r)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold underline cursor-pointer"
                      style={{ color: 'var(--accent-royal)' }}
                    >
                      {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {revealed ? 'Hide Verse' : 'Reveal Verse'}
                    </button>
                  </div>
                )}

                {practiceMode === 'hide' && (
                  <div className="space-y-3">
                    <p className="text-lg font-serif-editorial leading-relaxed">
                      {activeText.split(' ').map((w, i) => (
                        <span key={i} className="mr-1.5">
                          {revealed || i % 2 === 0 ? w : '_____'}
                        </span>
                      ))}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => !r)}
                      className="text-xs font-semibold underline cursor-pointer"
                      style={{ color: 'var(--accent-royal)' }}
                    >
                      {revealed ? 'Hide Alternating Words' : 'Reveal All Words'}
                    </button>
                  </div>
                )}

                {practiceMode === 'blank' && (
                  <div className="flex flex-wrap items-center gap-1.5 text-base font-serif-editorial leading-loose">
                    {blankWords.map((item, idx) => {
                      if (!item.isBlank) return <span key={idx}>{item.word}</span>;
                      const guess = (blankGuesses[idx] || '').trim().toLowerCase();
                      const cleanTarget = item.word.replace(/[^a-zA-Z]/g, '').toLowerCase();
                      const ok = guess === cleanTarget;
                      return (
                        <input
                          key={idx}
                          type="text"
                          value={blankGuesses[idx] || ''}
                          onChange={(e) => setBlankGuesses((prev) => ({ ...prev, [idx]: e.target.value }))}
                          placeholder="____"
                          className="w-24 rounded border px-2 py-0.5 text-xs font-sans"
                          style={{
                            borderColor: ok ? '#16A34A' : 'var(--border-hairline)',
                            backgroundColor: ok ? 'rgba(22,163,74,0.12)' : 'var(--bg-surface)',
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleMarkReviewed(-1)}
                    className="rounded-lg border px-4 py-2 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    Needs Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkReviewed(1)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
                  >
                    <Check className="w-3.5 h-3.5" /> Mastered &amp; Next Card
                  </button>
                </div>
                <div className="flex gap-1.5">
                  {deck.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setActiveCardIdx(idx);
                        setRevealed(false);
                        setBlankGuesses({});
                      }}
                      className="w-7 h-7 rounded font-mono-data border cursor-pointer"
                      style={{
                        borderColor: idx === activeCardIdx ? 'var(--accent-gold)' : 'var(--border-hairline)',
                        backgroundColor: idx === activeCardIdx ? 'var(--bg-subtle)' : 'transparent',
                      }}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Difficulty"
                value={quizDifficulty}
                onChange={(e) => setQuizDifficulty(e.target.value as typeof quizDifficulty)}
                className="rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="ALL">All Difficulties</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Expert">Expert</option>
              </select>

              <select
                aria-label="Quiz category"
                value={quizCategory}
                onChange={(e) => setQuizCategory(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="ALL">All Categories</option>
                {Array.from(new Set(QUIZ_QUESTIONS.map((q) => q.category))).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-mono-data font-semibold inline-flex items-center gap-1.5">
                <Award className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                Score: {correctCount} / {filteredQuestions.length} ({answeredCount} answered)
              </span>
              <button
                type="button"
                onClick={() => setQuizAnswers({})}
                className="inline-flex items-center gap-1 underline cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((q, idx) => {
              const picked = quizAnswers[q.id];
              const isAnswered = picked !== undefined;
              const p = parseRefString(q.ref);
              return (
                <article key={q.id} className="rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                  <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span>Question {idx + 1} · {q.category}</span>
                    <span>{q.difficulty}</span>
                  </div>
                  <h3 className="text-base font-semibold">{q.question}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const isThis = picked === oIdx;
                      const isCorrect = oIdx === q.correctIndex;
                      let border = 'var(--border-hairline)';
                      let bg = 'var(--bg-canvas)';
                      if (isAnswered) {
                        if (isCorrect) {
                          border = '#16A34A';
                          bg = 'rgba(22, 163, 74, 0.12)';
                        } else if (isThis) {
                          border = '#DC2626';
                          bg = 'rgba(220, 38, 38, 0.12)';
                        }
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className="text-left rounded-lg border px-3.5 py-2.5 text-sm cursor-pointer"
                          style={{ borderColor: border, backgroundColor: bg }}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && (
                    <div className="rounded-lg border p-3 text-xs flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
                      <span>{q.explanation}</span>
                      {p && (
                        <button
                          type="button"
                          onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                          className="underline font-semibold cursor-pointer"
                          style={{ color: 'var(--accent-royal)' }}
                        >
                          Verify in {formatRef(p.bookId, p.chapter, p.verse)}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
