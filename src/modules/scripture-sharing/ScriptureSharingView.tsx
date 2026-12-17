import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Copy, Download, Image as ImageIcon, Printer, RefreshCw } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import {
  DEFAULT_TRANSLATION_CATALOG,
  fetchTranslationRegistry,
  getChapterVerses,
  TranslationAccessError,
} from '../../services/datasetService';
import { escapeHtml, printDocumentView } from '../../services/exportBackupService';
import type { TranslationMetadata } from '../../types';

interface ScriptureSharingViewProps {
  primaryVersion: string;
  initialDraft?: { refStr: string; verseText: string; versionId: string } | null;
  onConsumeDraft?: () => void;
}

interface CardPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  category: string;
}

const CARD_PRESETS: CardPreset[] = [
  { id: 'social_square', label: 'Social Square (1:1)', width: 1080, height: 1080, category: 'Instagram / WhatsApp / Facebook' },
  { id: 'story_portrait', label: 'Story / Status (9:16)', width: 1080, height: 1920, category: 'WhatsApp Status / Instagram Story' },
  { id: 'teaching_wide', label: 'Teaching Slide (16:9)', width: 1600, height: 900, category: 'Projection / Teaching / Banner' },
  { id: 'devotional_card', label: 'Devotional Card (4:5)', width: 1080, height: 1350, category: 'Devotional / Church Bulletin' },
];

interface BackgroundTheme {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  textColor: string;
  accentColor: string;
  borderColor: string;
}

const CARD_THEMES: BackgroundTheme[] = [
  {
    id: 'royal_navy',
    label: 'Royal Navy & Gold',
    bgStart: '#132347',
    bgEnd: '#1E3A70',
    textColor: '#FBF9F4',
    accentColor: '#DFBC68',
    borderColor: 'rgba(223, 188, 104, 0.45)',
  },
  {
    id: 'warm_ivory',
    label: 'Parchment Ivory',
    bgStart: '#FBF9F4',
    bgEnd: '#EFE8D8',
    textColor: '#131D33',
    accentColor: '#9A7020',
    borderColor: 'rgba(154, 112, 32, 0.4)',
  },
  {
    id: 'sepia_classic',
    label: 'Classic Sepia',
    bgStart: '#F4EAD5',
    bgEnd: '#E6D4B3',
    textColor: '#2B2014',
    accentColor: '#8C5E14',
    borderColor: 'rgba(140, 94, 20, 0.45)',
  },
  {
    id: 'midnight_slate',
    label: 'Midnight Slate',
    bgStart: '#0F1420',
    bgEnd: '#1B253B',
    textColor: '#F0ECE1',
    accentColor: '#C9A24D',
    borderColor: 'rgba(201, 162, 77, 0.4)',
  },
  {
    id: 'clean_editorial',
    label: 'Minimal White',
    bgStart: '#FFFFFF',
    bgEnd: '#F8FAFC',
    textColor: '#131D33',
    accentColor: '#162B56',
    borderColor: '#CBD5E1',
  },
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export const ScriptureSharingView: React.FC<ScriptureSharingViewProps> = ({
  primaryVersion,
  initialDraft,
  onConsumeDraft,
}) => {
  const [refInput, setRefInput] = useState(initialDraft?.refStr || 'John 3:16');
  const [versionId, setVersionId] = useState(initialDraft?.versionId || primaryVersion);
  const [verseText, setVerseText] = useState(
    initialDraft?.verseText ||
      'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'
  );
  const [customCaption, setCustomCaption] = useState('');
  const [branding, setBranding] = useState('BIBLE INSIGHT');
  const [presetId, setPresetId] = useState(CARD_PRESETS[0].id);
  const [themeId, setThemeId] = useState(CARD_THEMES[0].id);
  const [catalog, setCatalog] = useState<TranslationMetadata[]>(DEFAULT_TRANSLATION_CATALOG);
  const [fontStyle, setFontStyle] = useState<'serif' | 'sans'>('serif');
  const [fontScale, setFontScale] = useState(1);
  const [loadingVerse, setLoadingVerse] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState('');
  const [licenceNotice, setLicenceNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    fetchTranslationRegistry().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    if (initialDraft) {
      setRefInput(initialDraft.refStr);
      setVerseText(initialDraft.verseText);
      setVersionId(initialDraft.versionId || primaryVersion);
      onConsumeDraft?.();
    }
  }, [initialDraft, primaryVersion, onConsumeDraft]);

  const loadScriptureRange = async (targetRef = refInput, targetVer = versionId) => {
    setLoadingVerse(true);
    setLicenceNotice(null);
    try {
      const rangeMatch = targetRef.trim().match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?$/);
      if (rangeMatch) {
        const parsed = parseRefString(`${rangeMatch[1]} ${rangeMatch[2]}:${rangeMatch[3]}`);
        if (parsed) {
          const startV = Number(rangeMatch[3]);
          const endV = rangeMatch[4] ? Number(rangeMatch[4]) : startV;
          const chapterVerses = await getChapterVerses(targetVer, parsed.bookId, parsed.chapter);
          const picked = chapterVerses.filter((v) => v.verse >= startV && v.verse <= endV);
          if (picked.length > 0) {
            const combined =
              picked.length === 1
                ? picked[0].text
                : picked.map((v) => `[${v.verse}] ${v.text}`).join(' ');
            setVerseText(combined);
            setRefInput(
              endV > startV
                ? `${formatRef(parsed.bookId, parsed.chapter, startV)}-${endV}`
                : formatRef(parsed.bookId, parsed.chapter, startV)
            );
          }
        }
      } else {
        const parsed = parseRefString(targetRef);
        if (parsed) {
          const chapterVerses = await getChapterVerses(targetVer, parsed.bookId, parsed.chapter);
          const found = chapterVerses.find((v) => v.verse === parsed.verse);
          if (found) {
            setVerseText(found.text);
            setRefInput(formatRef(parsed.bookId, parsed.chapter, parsed.verse));
          }
        }
      }
    } catch (err) {
      if (err instanceof TranslationAccessError) {
        setLicenceNotice(err.message);
      }
    } finally {
      setLoadingVerse(false);
    }
  };

  useEffect(() => {
    if (!initialDraft) {
      loadScriptureRange(refInput, versionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionId]);

  const activePreset = CARD_PRESETS.find((p) => p.id === presetId) || CARD_PRESETS[0];
  const activeTheme = CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: W, height: H } = activePreset;
    canvas.width = W;
    canvas.height = H;

    // Gradient background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, activeTheme.bgStart);
    grad.addColorStop(1, activeTheme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial inner border frame
    const pad = Math.round(Math.min(W, H) * 0.06);
    ctx.strokeStyle = activeTheme.borderColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    // Corner gold ornament marks
    ctx.fillStyle = activeTheme.accentColor;
    const markLen = 28;
    ctx.fillRect(pad - 1, pad - 1, markLen, 4);
    ctx.fillRect(pad - 1, pad - 1, 4, markLen);
    ctx.fillRect(W - pad - markLen + 1, H - pad - 3, markLen, 4);
    ctx.fillRect(W - pad - 3, H - pad - markLen + 1, 4, markLen);

    const contentMaxWidth = W - pad * 3.2;
    const centerX = W / 2;
    const fontFamilyStr =
      fontStyle === 'serif'
        ? '"Source Serif 4", Georgia, "Times New Roman", serif'
        : '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

    // Top optional caption
    let cursorY = pad + Math.round(H * 0.1);
    if (customCaption.trim()) {
      ctx.fillStyle = activeTheme.accentColor;
      ctx.font = `600 ${Math.round(Math.min(W, H) * 0.026)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(customCaption.trim().toUpperCase(), centerX, cursorY);
      cursorY += Math.round(H * 0.06);
    }

    // Main verse text with adaptive sizing
    const lenFactor = verseText.length > 260 ? 0.72 : verseText.length > 150 ? 0.85 : 1;
    const baseSize = Math.round(Math.min(W, H) * 0.044 * fontScale * lenFactor);
    const lineHeight = Math.round(baseSize * 1.48);

    ctx.font = `500 ${baseSize}px ${fontFamilyStr}`;
    const quoted = `“${verseText.trim()}”`;
    const lines = wrapCanvasText(ctx, quoted, contentMaxWidth);
    const blockHeight = lines.length * lineHeight;

    // Vertically center the verse block cleanly
    const availableTop = customCaption.trim() ? cursorY + 20 : pad + 80;
    const availableBottom = H - pad - 140;
    let textStartY = Math.max(
      availableTop,
      availableTop + (availableBottom - availableTop - blockHeight) / 2
    );

    ctx.fillStyle = activeTheme.textColor;
    ctx.textAlign = 'center';
    for (const line of lines) {
      ctx.fillText(line, centerX, textStartY);
      textStartY += lineHeight;
    }

    // Divider rule
    const ruleY = Math.min(H - pad - 115, textStartY + Math.round(lineHeight * 0.45));
    ctx.fillStyle = activeTheme.accentColor;
    ctx.fillRect(centerX - 48, ruleY, 96, 3);

    // Scripture reference + Mandatory Translation Attribution
    const refSize = Math.round(Math.min(W, H) * 0.03);
    ctx.fillStyle = activeTheme.accentColor;
    ctx.font = `700 ${refSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`${refInput}  ·  ${versionId}`, centerX, ruleY + Math.round(refSize * 1.6));

    // Bottom subtle branding
    if (branding.trim()) {
      const brandSize = Math.round(Math.min(W, H) * 0.019);
      ctx.fillStyle = activeTheme.textColor;
      ctx.globalAlpha = 0.65;
      ctx.font = `600 ${brandSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(branding.trim().toUpperCase(), centerX, H - pad - 24);
      ctx.globalAlpha = 1;
    }
  }, [activePreset, activeTheme, branding, customCaption, fontScale, fontStyle, refInput, versionId, verseText]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${refInput.replace(/[^a-zA-Z0-9]+/g, '_')}_${versionId}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyText = async () => {
    const meta = catalog.find((c) => c.id === versionId);
    const attrLine = meta && !meta.offlinePermitted ? `\n${meta.copyrightAttribution}` : '';
    const payload = `"${verseText.trim()}"\n— ${refInput} (${versionId})${attrLine}`;
    await navigator.clipboard.writeText(payload);
    setCopiedNotice('Copied formatted Scripture with copyright attribution');
    setTimeout(() => setCopiedNotice(''), 2500);
  };

  const handlePrintCard = () => {
    const canvas = canvasRef.current;
    const imgUrl = canvas ? canvas.toDataURL('image/png') : '';
    printDocumentView(
      `${refInput} (${versionId})`,
      imgUrl
        ? `<div style="text-align:center"><img src="${imgUrl}" style="max-width:100%;max-height:780px;border:1px solid #ddd;" /></div>`
        : `<blockquote>${escapeHtml(verseText)}</blockquote><p><strong>${escapeHtml(refInput)} (${escapeHtml(versionId)})</strong></p>`
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
      <header className="border-b pb-5 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2.5">
            <ImageIcon className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            Verse Image &amp; Scripture Sharing Studio
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Create high-resolution verse cards locally on your device · Translation attribution is always included
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Text
          </button>
          <button
            type="button"
            onClick={handlePrintCard}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
        </div>
      </header>

      {copiedNotice && (
        <div
          role="status"
          className="rounded-lg border px-4 py-2 text-xs font-medium"
          style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'var(--bg-subtle)' }}
        >
          {copiedNotice}
        </div>
      )}

      {licenceNotice && (
        <div
          role="alert"
          className="rounded-lg border px-4 py-3 text-xs flex items-center gap-2"
          style={{ borderColor: '#D97706', backgroundColor: 'var(--bg-subtle)', color: '#B45309' }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{licenceNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div
          className="lg:col-span-5 rounded-xl border p-5 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Scripture Reference (Single or Range)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={refInput}
                onChange={(e) => setRefInput(e.target.value)}
                placeholder="e.g. Psalm 23:1-3 or John 3:16"
                className="flex-1 rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
              <button
                type="button"
                onClick={() => loadScriptureRange(refInput, versionId)}
                disabled={loadingVerse}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingVerse ? 'animate-spin' : ''}`} />
                Load
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Translation
              </label>
              <select
                value={versionId}
                onChange={(e) => setVersionId(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                {catalog.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.availability === 'licence_required' ? '(Licence Required)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Card Format
              </label>
              <select
                value={presetId}
                onChange={(e) => setPresetId(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                {CARD_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Verse Text Preview
            </label>
            <textarea
              rows={4}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              className="w-full rounded-lg border p-3 text-sm leading-relaxed"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Card Theme
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CARD_THEMES.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className="rounded-lg border p-2.5 text-left text-xs transition-all cursor-pointer"
                    style={{
                      borderColor: selected ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      backgroundColor: t.bgStart,
                      color: t.textColor,
                      boxShadow: selected ? '0 0 0 2px var(--accent-gold)' : 'none',
                    }}
                  >
                    <div className="font-semibold truncate">{t.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Typography
              </label>
              <select
                value={fontStyle}
                onChange={(e) => setFontStyle(e.target.value as 'serif' | 'sans')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="serif">Editorial Serif</option>
                <option value="sans">Clean Sans-Serif</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Text Scale ({Math.round(fontScale * 100)}%)
              </label>
              <input
                type="range"
                min={0.75}
                max={1.3}
                step={0.05}
                value={fontScale}
                onChange={(e) => setFontScale(Number(e.target.value))}
                className="w-full mt-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Top Caption (Optional)
              </label>
              <input
                type="text"
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                placeholder="e.g. Sunday Gathering"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Footer Branding (Optional)
              </label>
              <input
                type="text"
                value={branding}
                onChange={(e) => setBranding(e.target.value)}
                placeholder="BIBLE INSIGHT"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
              />
            </div>
          </div>
        </div>

        {/* Live Canvas Preview */}
        <div
          className="lg:col-span-7 rounded-xl border p-5 flex flex-col items-center justify-center"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="w-full flex items-center justify-between text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
            <span>{activePreset.category}</span>
            <span className="font-mono-data">
              {activePreset.width} × {activePreset.height} px
            </span>
          </div>
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[600px] w-auto h-auto rounded-lg shadow-md border"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
        </div>
      </div>
    </div>
  );
};
