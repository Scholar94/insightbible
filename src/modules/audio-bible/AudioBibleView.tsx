import React, { useEffect, useState } from 'react';
import {
  Headphones,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { BOOK_MAP, CANONICAL_BOOKS, formatRef } from '../../data/canonicalBooks';
import { BackgroundChapterAudio } from '../../components/BackgroundChapterAudio';
import { getDB } from '../../database/db';
import { audioEngine, type AudioQueueItem } from '../../services/audioEngine';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  getChapterVerses,
  getSingleVerseText,
  TranslationAccessError,
} from '../../services/datasetService';
import type { AudioRepeatMode, TranslationMetadata, UserPreferences } from '../../types';

interface AudioBibleViewProps {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  audioStatus: {
    state: 'idle' | 'playing' | 'paused';
    currentItem: AudioQueueItem | null;
    index: number;
    total: number;
    repeatMode: AudioRepeatMode;
  };
  onPlayQueue: (items: AudioQueueItem[], repeatMode: AudioRepeatMode) => void;
}

export const AudioBibleView: React.FC<AudioBibleViewProps> = ({
  prefs,
  onUpdatePrefs,
  audioStatus,
  onPlayQueue,
}) => {
  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [audioVersionId, setAudioVersionId] = useState(prefs.primaryVersion);
  const [bookId, setBookId] = useState(prefs.activeBookId);
  const [chapter, setChapter] = useState(prefs.activeChapter);
  const [verseStart, setVerseStart] = useState(1);
  const [verseEnd, setVerseEnd] = useState(3);
  const [scope, setScope] = useState<'single' | 'range' | 'chapter' | 'highlights'>('range');
  const [repeatMode, setRepeatMode] = useState<AudioRepeatMode>('repeat_selection');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [dramatisedMode, setDramatisedMode] = useState(false);
  const [speakerAssignments, setSpeakerAssignments] = useState<Record<string, string>>({});
  const [speakerVoices, setSpeakerVoices] = useState<Record<string, string>>({});
  const [versionVoices, setVersionVoices] = useState<Record<string, string>>({});
  const speakerRoles = [
    { id: 'NARRATOR', label: 'Narrator' },
    { id: 'GOD', label: 'God / The Father' },
    { id: 'JESUS', label: 'Jesus' },
    { id: 'HOLY_SPIRIT', label: 'Holy Spirit' },
    { id: 'ANGEL', label: 'Angel' },
    { id: 'GABRIEL', label: 'Gabriel' },
    { id: 'MICHAEL', label: 'Michael' },
    { id: 'SATAN', label: 'Satan / Adversary' },
    { id: 'SERPENT', label: 'Serpent' },
    { id: 'ADAM', label: 'Adam' },
    { id: 'EVE', label: 'Eve' },
    { id: 'ABRAHAM', label: 'Abraham' },
    { id: 'SARAH', label: 'Sarah' },
    { id: 'MOSES', label: 'Moses' },
    { id: 'AARON', label: 'Aaron' },
    { id: 'DAVID', label: 'David' },
    { id: 'SOLOMON', label: 'Solomon' },
    { id: 'ISAIAH', label: 'Isaiah' },
    { id: 'JEREMIAH', label: 'Jeremiah' },
    { id: 'JOHN_BAPTIST', label: 'John the Baptist' },
    { id: 'MARY', label: 'Mary' },
    { id: 'JOSEPH', label: 'Joseph' },
    { id: 'PETER', label: 'Peter' },
    { id: 'JOHN_APOSTLE', label: 'John the Apostle' },
    { id: 'PAUL', label: 'Paul' },
    { id: 'JUDAS', label: 'Judas' },
    { id: 'PILATE', label: 'Pontius Pilate' },
    { id: 'PHARAOH', label: 'Pharaoh' },
    { id: 'KING', label: 'King / Ruler' },
    { id: 'PRIEST', label: 'Priest' },
    { id: 'PROPHET', label: 'Prophet' },
    { id: 'DISCIPLE', label: 'Disciple' },
    { id: 'WOMAN', label: 'Woman' },
    { id: 'MAN', label: 'Man' },
    { id: 'CHILD', label: 'Child' },
    { id: 'CROWD', label: 'Crowd / Group' },
    { id: 'SOLDIER', label: 'Soldier' },
    { id: 'SERVANT', label: 'Servant' },
    { id: 'OTHER', label: 'Other speaker' },
  ];
  const [sleepMins, setSleepMins] = useState<number>(0);
  const [chapterVerses, setChapterVerses] = useState<{ verse: number; text: string }[]>([]);
  const [highlightCount, setHighlightCount] = useState(0);
  const [audioLicenceNotice, setAudioLicenceNotice] = useState<string | null>(null);
  type PlaylistVerse = AudioQueueItem & { id: string; repeatCount: number };
  const [playlist, setPlaylist] = useState<PlaylistVerse[]>([]);
  const [verseVoiceOverrides, setVerseVoiceOverrides] = useState<Record<string, string>>({});
  const [playlistName, setPlaylistName] = useState('My Scripture Playlist');
  const [savedPlaylists, setSavedPlaylists] = useState<{name:string; items:PlaylistVerse[]}[]>([]);

  const bookMeta = BOOK_MAP.get(bookId) || CANONICAL_BOOKS[0];

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const savedAssignments = localStorage.getItem('bibleInsight.audioSpeakerAssignments');
      const savedVoices = localStorage.getItem('bibleInsight.audioSpeakerVoices');
      const savedVersionVoices = localStorage.getItem('bibleInsight.audioVersionVoices');
      const savedPlaylist = localStorage.getItem('bibleInsight.audioVersePlaylist');
      const savedOverrides = localStorage.getItem('bibleInsight.audioVerseVoiceOverrides');
      const savedCollections = localStorage.getItem('bibleInsight.audioSavedPlaylists');
      if (savedAssignments) setSpeakerAssignments(JSON.parse(savedAssignments));
      if (savedVoices) setSpeakerVoices(JSON.parse(savedVoices));
      if (savedVersionVoices) setVersionVoices(JSON.parse(savedVersionVoices));
      if (savedPlaylist) setPlaylist(JSON.parse(savedPlaylist));
      if (savedOverrides) setVerseVoiceOverrides(JSON.parse(savedOverrides));
      if (savedCollections) setSavedPlaylists(JSON.parse(savedCollections));
    } catch { /* Ignore invalid local audio preferences. */ }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bibleInsight.audioSpeakerAssignments', JSON.stringify(speakerAssignments));
      localStorage.setItem('bibleInsight.audioSpeakerVoices', JSON.stringify(speakerVoices));
      localStorage.setItem('bibleInsight.audioVersionVoices', JSON.stringify(versionVoices));
    } catch { /* Storage may be unavailable in private browsing. */ }
  }, [speakerAssignments, speakerVoices, versionVoices]);

  useEffect(() => {
    try {
      localStorage.setItem('bibleInsight.audioVersePlaylist', JSON.stringify(playlist));
      localStorage.setItem('bibleInsight.audioVerseVoiceOverrides', JSON.stringify(verseVoiceOverrides));
      localStorage.setItem('bibleInsight.audioSavedPlaylists', JSON.stringify(savedPlaylists));
    } catch { /* Local storage may be unavailable or full. */ }
  }, [playlist, verseVoiceOverrides, savedPlaylists]);

  useEffect(() => {
    const loadVoices = () => {
      const available = audioEngine.getVoices();
      if (available.length) setVoices(available);
    };
    loadVoices();
    // Android TextToSpeech initializes asynchronously. Poll briefly for its native
    // voice catalogue so the selector contains IDs the foreground service can use.
    const poll = window.setInterval(loadVoices, 750);
    const stop = window.setTimeout(() => window.clearInterval(poll), 12000);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => { window.clearInterval(poll); window.clearTimeout(stop); };
  }, []);

  useEffect(() => {
    setAudioLicenceNotice(null);
    getChapterVerses(audioVersionId, bookId, chapter)
      .then((vs) => {
        setChapterVerses(vs);
        if (vs.length > 0) {
          setVerseEnd((prev) => Math.min(prev, vs.length));
        }
      })
      .catch((err) => {
        setChapterVerses([]);
        if (err instanceof TranslationAccessError) {
          setAudioLicenceNotice(err.message);
        }
      });
    getDB()
      .then((db) => db.count('highlights'))
      .then(setHighlightCount)
      .catch(() => {});
  }, [bookId, chapter, audioVersionId]);

  const automaticVoiceForVersion = (versionId: string) => {
    if (!voices.length) return '';
    const language = versionId === 'VUL' ? 'la' : 'en';
    const preferred = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
    const candidates = preferred.length ? preferred : voices;
    return (candidates.find((voice) => !voice.name.toLowerCase().includes('compact')) || candidates[0]).voiceURI;
  };

  const activeVersionVoice = versionVoices[audioVersionId] || (audioVersionId === prefs.primaryVersion ? prefs.audioVoiceUri : '') || automaticVoiceForVersion(audioVersionId);
  const autoSpeakerVoiceMap = Object.fromEntries(speakerRoles.map((role, index) => {
    const language = audioVersionId === 'VUL' ? 'la' : 'en';
    const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
    const pool = matching.length ? matching : voices;
    return [role.id, speakerVoices[role.id] || (pool.length ? pool[index % pool.length].voiceURI : activeVersionVoice)];
  }));

  const withSpeaker = (items: AudioQueueItem[]) => items.map((item) => {
    const key = [item.bookId, item.chapter, item.verse].join('.');
    const speaker = dramatisedMode ? (speakerAssignments[key] || 'NARRATOR') : undefined;
    const speakerVoice = speaker ? autoSpeakerVoiceMap[speaker] : '';
    const selected = playlist.find((p) => p.id === key);
    return { ...item, ...(speaker ? { speaker } : {}), voiceUri: verseVoiceOverrides[key] || speakerVoice || activeVersionVoice, repeatCount: selected?.repeatCount || 1 };
  });

  const handleStartListening = async () => {
    audioEngine.configure({
      rate: prefs.audioRate,
      voiceUri: activeVersionVoice,
      pauseMs: prefs.audioPauseMs,
      speakerVoices: autoSpeakerVoiceMap,
    });

    if (playlist.length > 0) {
      onPlayQueue(withSpeaker(playlist), repeatMode);
      return;
    }

    if (scope === 'single') {
      const target = chapterVerses.find((v) => v.verse === verseStart);
      if (!target) return;
      onPlayQueue(withSpeaker([{ bookId, chapter, verse: target.verse, text: target.text }]), repeatMode === 'none' ? 'repeat_one' : repeatMode);
      return;
    }

    if (scope === 'range') {
      const lo = Math.min(verseStart, verseEnd);
      const hi = Math.max(verseStart, verseEnd);
      const items = chapterVerses
        .filter((v) => v.verse >= lo && v.verse <= hi)
        .map((v) => ({ bookId, chapter, verse: v.verse, text: v.text }));
      onPlayQueue(withSpeaker(items), repeatMode);
      return;
    }

    if (scope === 'chapter') {
      const items = chapterVerses.map((v) => ({ bookId, chapter, verse: v.verse, text: v.text }));
      onPlayQueue(withSpeaker(items), repeatMode === 'repeat_one' ? 'repeat_chapter' : repeatMode);
      return;
    }

    if (scope === 'highlights') {
      const db = await getDB();
      const hls = await db.getAll('highlights');
      const items: AudioQueueItem[] = [];
      for (const h of hls) {
        const text = await getSingleVerseText(audioVersionId, h.bookId, h.chapter, h.verse).catch(() => '');
        if (text) items.push({ bookId: h.bookId, chapter: h.chapter, verse: h.verse, text });
      }
      if (items.length > 0) {
        onPlayQueue(withSpeaker(items), 'repeat_highlights');
      }
    }
  };

  const applySleep = (mins: number) => {
    setSleepMins(mins);
    audioEngine.setSleepTimer(mins > 0 ? mins : null);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-5xl mx-auto w-full">
      <header className="border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <h1 className="text-2xl font-semibold flex items-center gap-2.5">
          <Headphones className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
          Audio Bible &amp; Precision Repetition Studio
        </h1>
      </header>

      <BackgroundChapterAudio bookId={bookId} chapter={chapter} />

      {audioLicenceNotice && (
        <div
          role="alert"
          className="rounded-xl border p-4 text-xs"
          style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)', color: '#B45309' }}
        >
          <strong>Licence Required ({audioVersionId}):</strong> {audioLicenceNotice}
        </div>
      )}

      {/* Live Playback Console */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {audioStatus.state === 'playing'
                ? 'Now Reading Aloud'
                : audioStatus.state === 'paused'
                ? 'Playback Paused'
                : 'Ready to Read Scripture'}
            </div>
            <div className="text-xl font-semibold mt-0.5">
              {audioStatus.currentItem
                ? formatRef(audioStatus.currentItem.bookId, audioStatus.currentItem.chapter, audioStatus.currentItem.verse)
                : `${bookMeta.name} ${chapter}`}
              <span className="ml-2 text-xs font-mono-data font-normal" style={{ color: 'var(--text-muted)' }}>
                ({audioVersionId})
              </span>
            </div>
            {audioStatus.currentItem && (
              <>
                <p className="mt-2 text-sm font-serif-editorial italic" style={{ color: 'var(--text-secondary)' }}>
                  "{audioStatus.currentItem.text}"
                </p>
                <label className="mt-3 block max-w-md space-y-1 text-xs">
                  <span className="block font-semibold" style={{ color: 'var(--text-muted)' }}>Change speaker for this verse while listening</span>
                  <select
                    aria-label="Change voice for the currently playing verse"
                    value={verseVoiceOverrides[[audioStatus.currentItem.bookId, audioStatus.currentItem.chapter, audioStatus.currentItem.verse].join('.')] || audioStatus.currentItem.voiceUri || activeVersionVoice}
                    onChange={(event) => {
                      const voiceUri = event.target.value;
                      const selectedVoice = voices.find((voice) => voice.voiceURI === voiceUri);
                      const key = [audioStatus.currentItem!.bookId, audioStatus.currentItem!.chapter, audioStatus.currentItem!.verse].join('.');
                      setVerseVoiceOverrides((previous) => ({ ...previous, [key]: voiceUri }));
                      audioEngine.setCurrentVoice(voiceUri, selectedVoice?.name || '');
                    }}
                    className="w-full rounded-lg border px-3 py-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  >
                    {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
                  </select>
                  <span className="block" style={{ color: 'var(--text-muted)' }}>The current verse restarts in the new voice. Your selection is saved for this verse in the playlist.</span>
                </label>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => audioEngine.prevVerse()}
              aria-label="Previous verse"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {audioStatus.state === 'playing' ? (
              <button
                type="button"
                onClick={() => audioEngine.pause()}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            ) : audioStatus.state === 'paused' ? (
              <button
                type="button"
                onClick={() => audioEngine.resume()}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Play className="w-4 h-4" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartListening}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <Play className="w-4 h-4" />
                <span>Play Selection</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => audioEngine.nextVerse()}
              aria-label="Next verse"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => audioEngine.stop()}
              aria-label="Stop audio"
              className="p-2.5 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Square className="w-4 h-4" />
            </button>
          </div>
        </div>

        {audioStatus.total > 0 && (
          <div className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
            Queue position: Verse {audioStatus.index + 1} of {audioStatus.total} · Repetition Mode: {audioStatus.repeatMode.replace('_', ' ')}
          </div>
        )}
      </section>

      {/* Multi-verse playlist and individual voice studio */}
      <section className="rounded-xl border p-5 space-y-4" style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-surface)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">3. Multi-Verse Voice Playlist</h2><p className="text-xs mt-1" style={{color:'var(--text-muted)'}}>Build one reading queue from any Bible book and chapter. Add verses, assign a voice to each, and repeat the full sequence or individual verses.</p></div><span className="text-xs rounded-full px-3 py-1" style={{backgroundColor:'var(--bg-subtle)'}}>{playlist.length} selected</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1"><span className="block" style={{color:'var(--text-muted)'}}>Playlist name</span><input value={playlistName} onChange={e=>setPlaylistName(e.target.value)} className="w-full rounded-lg border px-3 py-2" style={{borderColor:'var(--border-hairline)',backgroundColor:'var(--bg-canvas)'}} /></label>
          <label className="space-y-1"><span className="block" style={{color:'var(--text-muted)'}}>Saved playlists</span><select className="w-full rounded-lg border px-3 py-2" style={{borderColor:'var(--border-hairline)',backgroundColor:'var(--bg-canvas)'}} value="" onChange={e=>{const p=savedPlaylists[Number(e.target.value)];if(p){setPlaylist(p.items);setPlaylistName(p.name);}}}><option value="">Open a saved playlist…</option>{savedPlaylists.map((p,i)=><option key={p.name+i} value={i}>{p.name} ({p.items.length} verses)</option>)}</select></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={()=>{const additions=chapterVerses.filter(v=>!playlist.some(p=>p.id===[bookId,chapter,v.verse].join('.'))).map(v=>({id:[bookId,chapter,v.verse].join('.'),bookId,chapter,verse:v.verse,text:v.text,repeatCount:1}));setPlaylist(p=>[...p,...additions]);}} className="rounded-lg border px-3 py-2 text-xs font-semibold">Add entire chapter</button>
          <button type="button" onClick={()=>{const lo=Math.min(verseStart,verseEnd),hi=Math.max(verseStart,verseEnd);const additions=chapterVerses.filter(v=>v.verse>=lo&&v.verse<=hi&&!playlist.some(p=>p.id===[bookId,chapter,v.verse].join('.'))).map(v=>({id:[bookId,chapter,v.verse].join('.'),bookId,chapter,verse:v.verse,text:v.text,repeatCount:1}));setPlaylist(p=>[...p,...additions]);}} className="rounded-lg border px-3 py-2 text-xs font-semibold">Add current verse range</button>
          <button type="button" onClick={()=>setPlaylist([])} className="rounded-lg border px-3 py-2 text-xs">Clear playlist</button>
        </div>
        <div className="rounded-lg border p-3 space-y-2" style={{borderColor:'var(--border-hairline)',backgroundColor:'var(--bg-subtle)'}}><div className="flex items-center justify-between"><strong className="text-xs">Current chapter verses</strong><span className="text-xs" style={{color:'var(--text-muted)'}}>Select individual verses to add</span></div><div className="max-h-64 overflow-y-auto space-y-2">
          {chapterVerses.map(v=>{const id=[bookId,chapter,v.verse].join('.');const exists=playlist.some(p=>p.id===id);return <label key={id} className="flex gap-2 items-start text-xs"><input type="checkbox" checked={exists} onChange={e=>setPlaylist(p=>e.target.checked?[...p,{id,bookId,chapter,verse:v.verse,text:v.text,repeatCount:1}]:p.filter(x=>x.id!==id))} className="mt-1"/><span className="font-semibold shrink-0">{v.verse}.</span><span>{v.text}</span></label>;})}
        </div></div>
        <div className="space-y-2"><strong className="text-xs">Playlist order and individual voice assignments</strong>
          {playlist.length===0?<p className="text-xs" style={{color:'var(--text-muted)'}}>Your playlist is empty. Choose a Bible book and chapter in the passage selector below, then tick verses or add a range. Repeat this for as many books and chapters as you need; all selections stay together in this playlist.</p>:playlist.map((item,index)=><div key={item.id} className="rounded-lg border p-3 space-y-2" style={{borderColor:'var(--border-hairline)'}}><div className="flex items-center gap-2"><strong className="text-xs flex-1">{index+1}. {formatRef(item.bookId,item.chapter,item.verse)}</strong><button type="button" disabled={index===0} onClick={()=>setPlaylist(p=>{const n=[...p];[n[index-1],n[index]]=[n[index],n[index-1]];return n;})} className="px-2 py-1 border rounded disabled:opacity-30">↑</button><button type="button" disabled={index===playlist.length-1} onClick={()=>setPlaylist(p=>{const n=[...p];[n[index+1],n[index]]=[n[index],n[index+1]];return n;})} className="px-2 py-1 border rounded disabled:opacity-30">↓</button><button type="button" onClick={()=>setPlaylist(p=>p.filter(x=>x.id!==item.id))} className="px-2 py-1 border rounded">Remove</button></div><p className="text-xs" style={{color:'var(--text-secondary)'}}>{item.text}</p><div className="grid grid-cols-2 gap-2 text-xs"><label className="space-y-1"><span className="block" style={{color:'var(--text-muted)'}}>Voice for this verse</span><select value={verseVoiceOverrides[item.id]||''} onChange={e=>setVerseVoiceOverrides(p=>({...p,[item.id]:e.target.value}))} className="w-full rounded border px-2 py-2" style={{backgroundColor:'var(--bg-canvas)',borderColor:'var(--border-hairline)'}}><option value="">Use default voice</option>{voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}</select></label><label className="space-y-1"><span className="block" style={{color:'var(--text-muted)'}}>Repeat this verse</span><select value={item.repeatCount} onChange={e=>setPlaylist(p=>p.map(x=>x.id===item.id?{...x,repeatCount:Number(e.target.value)}:x))} className="w-full rounded border px-2 py-2" style={{backgroundColor:'var(--bg-canvas)',borderColor:'var(--border-hairline)'}}>{[1,2,3,5,10,15,20].map(n=><option key={n} value={n}>{n} times</option>)}</select></label></div></div>) }
        </div>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={!playlist.length} onClick={()=>setSavedPlaylists(p=>[...p.filter(x=>x.name!==playlistName.trim()),{name:playlistName.trim()||'Untitled Playlist',items:playlist}])} className="rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-40" style={{backgroundColor:'var(--accent-navy)',color:'#fff'}}>Save playlist</button><button type="button" disabled={!playlist.length} onClick={()=>{audioEngine.configure({rate:prefs.audioRate,voiceUri:activeVersionVoice,pauseMs:prefs.audioPauseMs,speakerVoices:autoSpeakerVoiceMap});onPlayQueue(withSpeaker(playlist),'repeat_selection');}} className="rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-40" style={{backgroundColor:'var(--accent-gold)',color:'#171717'}}>Play selected playlist</button></div>
        <p className="text-[11px]" style={{color:'var(--text-muted)'}}>Selections, voice overrides and saved playlists are stored locally. Voice availability depends on the browser or Android text-to-speech engine.</p>
      </section>
      {/* Passage Scope & Precision Repetition Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <h2 className="text-base font-semibold">1. Select Passage Scope</h2>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { id: 'single', label: 'Single Verse (e.g. John 3:16)' },
              { id: 'range', label: 'Verse Range (e.g. 3:16–18)' },
              { id: 'chapter', label: 'Entire Chapter' },
              { id: 'highlights', label: `Highlighted Verses (${highlightCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setScope(item.id as typeof scope);
                  if (item.id === 'single') setRepeatMode('repeat_one');
                  else if (item.id === 'range') setRepeatMode('repeat_selection');
                  else if (item.id === 'chapter') setRepeatMode('repeat_chapter');
                  else if (item.id === 'highlights') setRepeatMode('repeat_highlights');
                }}
                className="rounded-lg border px-3 py-2 text-left font-medium cursor-pointer"
                style={{
                  borderColor: scope === item.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: scope === item.id ? 'var(--bg-subtle)' : 'transparent',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="text-xs">
            <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Bible Translation</label>
            <select
              aria-label="Audio Bible Translation"
              value={audioVersionId}
              onChange={(e) => setAudioVersionId(e.target.value)}
              className="w-full rounded-lg border px-2.5 py-2 font-medium"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <optgroup label="Public Domain & CC0 (Offline Ready)">
                {catalog
                  .filter((v) => v.sourceType === 'public_domain_local')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.shortLabel} — {v.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Authorised Commercial Translations (Online Only)">
                {catalog
                  .filter((v) => v.sourceType !== 'public_domain_local')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.shortLabel} — {v.name} ({v.availability === 'authorized_online' ? 'Online' : 'Licence Required'})
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {scope !== 'highlights' && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Book</label>
                <select
                  value={bookId}
                  onChange={(e) => {
                    setBookId(e.target.value);
                    setChapter(1);
                    setVerseStart(1);
                  }}
                  className="w-full rounded-lg border px-2.5 py-2"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  {CANONICAL_BOOKS.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Chapter</label>
                <select
                  value={chapter}
                  onChange={(e) => {
                    setChapter(Number(e.target.value));
                    setVerseStart(1);
                  }}
                  className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                >
                  {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((c) => (
                    <option key={c} value={c}>Chapter {c}</option>
                  ))}
                </select>
              </div>

              {(scope === 'single' || scope === 'range') && (
                <div>
                  <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                    {scope === 'single' ? 'Verse' : 'Start Verse'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={chapterVerses.length || 176}
                    value={verseStart}
                    onChange={(e) => setVerseStart(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                </div>
              )}

              {scope === 'range' && (
                <div>
                  <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>End Verse</label>
                  <input
                    type="number"
                    min={verseStart}
                    max={chapterVerses.length || 176}
                    value={verseEnd}
                    onChange={(e) => setVerseEnd(Math.max(verseStart, Number(e.target.value) || verseStart))}
                    className="w-full rounded-lg border px-2.5 py-2 font-mono-data"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                </div>
              )}
            </div>
          )}
        </section>

        <section
          className="rounded-xl border p-5 space-y-4"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <h2 className="text-base font-semibold">2. Precision Repetition &amp; Voice Controls</h2>

          <div className="space-y-2 text-xs">
            <label className="block" style={{ color: 'var(--text-muted)' }}>Repetition Mode</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'none', label: 'Read Once', icon: Play },
                { id: 'repeat_one', label: 'Repeat 1 Verse Only', icon: Repeat1 },
                { id: 'repeat_selection', label: 'Repeat Selected Group', icon: Repeat },
                { id: 'repeat_chapter', label: 'Repeat Chapter', icon: Repeat },
                { id: 'repeat_highlights', label: 'Repeat Highlights', icon: Repeat },
                { id: 'continuous', label: 'Continuous Chapters', icon: Volume2 },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const rm = m.id as AudioRepeatMode;
                    setRepeatMode(rm);
                    audioEngine.configure({ repeatMode: rm });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium cursor-pointer"
                  style={{
                    borderColor: repeatMode === m.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: repeatMode === m.id ? 'var(--bg-subtle)' : 'transparent',
                  }}
                >
                  <m.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                Speed ({prefs.audioRate.toFixed(2)}x)
              </label>
              <input
                type="range"
                min={0.65}
                max={1.75}
                step={0.05}
                value={prefs.audioRate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  onUpdatePrefs({ audioRate: r });
                  audioEngine.configure({ rate: r });
                }}
                className="w-full"
              />
            </div>

            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>
                Pause Between Repeats
              </label>
              <select
                value={prefs.audioPauseMs}
                onChange={(e) => {
                  const ms = Number(e.target.value);
                  onUpdatePrefs({ audioPauseMs: ms });
                  audioEngine.configure({ pauseMs: ms });
                }}
                className="w-full rounded-lg border px-2.5 py-1.5 font-mono-data"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value={0}>0 seconds</option>
                <option value={1000}>1 second</option>
                <option value={2000}>2 seconds</option>
                <option value={3000}>3 seconds</option>
                <option value={5000}>5 seconds</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Voice for {audioVersionId}</label>
              <select value={versionVoices[audioVersionId] || ''} onChange={(e) => setVersionVoices((prev) => ({ ...prev, [audioVersionId]: e.target.value }))} className="w-full rounded-lg border px-2.5 py-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                <option value="">Automatic — match translation language</option>
                {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
              </select>
              <p className="mt-1" style={{ color: 'var(--text-muted)' }}>Your choice is saved separately for each Bible translation.</p>
            </div>
            <div>
              <label className="block mb-1" style={{ color: 'var(--text-muted)' }}>Legacy main device voice</label>
              <select
                value={prefs.audioVoiceUri}
                onChange={(e) => {
                  onUpdatePrefs({ audioVoiceUri: e.target.value });
                  audioEngine.configure({ voiceUri: e.target.value });
                }}
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="">System Default Voice</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}>
                <Moon className="w-3.5 h-3.5" /> Sleep Timer
              </label>
              <select
                value={sleepMins}
                onChange={(e) => applySleep(Number(e.target.value))}
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value={0}>Off</option>
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border p-3 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
            <label className="flex items-center gap-2 font-semibold text-xs">
              <input type="checkbox" checked={dramatisedMode} onChange={(e) => setDramatisedMode(e.target.checked)} />
              Enable dramatized multi-speaker reading
            </label>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Choose from a large cast of Bible characters and assign speakers to each verse. Voices are automatically distributed from installed voices unless you choose a custom voice. Unassigned verses use the narrator.
            </p>
            {dramatisedMode && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {speakerRoles.map((role) => (
                    <label key={role.id} className="text-xs space-y-1">
                      <span className="block" style={{ color: 'var(--text-muted)' }}>{role.label} voice</span>
                      <select value={speakerVoices[role.id] || ''} onChange={(e) => setSpeakerVoices((prev) => ({ ...prev, [role.id]: e.target.value }))} className="w-full rounded-lg border px-2 py-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                        <option value="">Use main device voice</option>
                        {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {chapterVerses.map((verse) => {
                    const key = `${bookId}.${chapter}.${verse.verse}`;
                    return (
                      <div key={key} className="flex items-start gap-2 text-xs">
                        <span className="w-8 shrink-0 pt-2 font-semibold" style={{ color: 'var(--text-muted)' }}>{verse.verse}</span>
                        <p className="flex-1 py-1.5 leading-relaxed">{verse.text}</p>
                        <select aria-label={`Speaker for verse ${verse.verse}`} value={speakerAssignments[key] || 'NARRATOR'} onChange={(e) => setSpeakerAssignments((prev) => ({ ...prev, [key]: e.target.value }))} className="w-28 shrink-0 rounded-lg border px-1.5 py-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
                          {speakerRoles.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
