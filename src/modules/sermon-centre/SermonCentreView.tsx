import React, { useEffect, useState } from 'react';
import { Download, Mic, Plus, Printer, Trash2 } from 'lucide-react';
import { SERMON_TEMPLATES } from '../../data/plansAndQuizzes';
import { getDB } from '../../database/db';
import { downloadTextFile, downloadWordDocument, escapeHtml, printDocumentView } from '../../services/exportBackupService';
import type { SermonRecord } from '../../types';

export const SermonCentreView: React.FC = () => {
  const [sermons, setSermons] = useState<SermonRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState(SERMON_TEMPLATES[0].name);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getDB()
      .then((db) => db.getAll('sermons'))
      .then((rows) => {
        const sorted = rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setSermons(sorted);
        if (sorted[0]) setActiveId(sorted[0].id);
      });
  }, []);

  const active = sermons.find((s) => s.id === activeId) || null;

  const createSermon = async (templateName = selectedTemplate) => {
    const tpl = SERMON_TEMPLATES.find((t) => t.name === templateName) || SERMON_TEMPLATES[0];
    const now = new Date().toISOString();
    const rec: SermonRecord = {
      id: `serm_${Date.now()}`,
      title: `${tpl.name} — Outline`,
      category: tpl.category,
      templateName: tpl.name,
      primaryScripture: 'John 3:16',
      supportingRefs: ['Romans 5:8', 'Ephesians 2:8'],
      introduction: '',
      points: [
        {
          heading: tpl.defaultHeading,
          subpoints: '',
          illustration: '',
          application: '',
        },
      ],
      conclusion: '',
      observations: '',
      createdAt: now,
      updatedAt: now,
    };
    const db = await getDB();
    await db.put('sermons', rec);
    setSermons((prev) => [rec, ...prev]);
    setActiveId(rec.id);
  };

  const updateActive = async (patch: Partial<SermonRecord>) => {
    if (!active) return;
    const updated: SermonRecord = {
      ...active,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setSermons((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    const db = await getDB();
    await db.put('sermons', updated);
  };

  const deleteSermon = async (id: string) => {
    const db = await getDB();
    await db.delete('sermons', id);
    const rem = sermons.filter((s) => s.id !== id);
    setSermons(rem);
    if (activeId === id) setActiveId(rem[0]?.id || null);
  };

  const buildSermonHtml = (s: SermonRecord) => `
    <p><strong>Category:</strong> ${escapeHtml(s.category)} · <strong>Template:</strong> ${escapeHtml(s.templateName)}</p>
    <p><strong>Primary Scripture:</strong> ${escapeHtml(s.primaryScripture)}</p>
    <p><strong>Supporting References:</strong> ${escapeHtml(s.supportingRefs.join(', '))}</p>
    <h2>Introduction</h2><p>${escapeHtml(s.introduction)}</p>
    ${s.points
      .map(
        (pt, idx) => `
      <h2>Point ${idx + 1}: ${escapeHtml(pt.heading)}</h2>
      <p><strong>Exposition / Subpoints:</strong> ${escapeHtml(pt.subpoints)}</p>
      <p><strong>Illustration:</strong> ${escapeHtml(pt.illustration)}</p>
      <p><strong>Practical Application:</strong> ${escapeHtml(pt.application)}</p>`
      )
      .join('')}
    <h2>Conclusion</h2><p>${escapeHtml(s.conclusion)}</p>
    <h2>Personal Observations</h2><p>${escapeHtml(s.observations)}</p>
  `;

  const filtered = sermons.filter(
    (s) =>
      !search.trim() ||
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.primaryScripture.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Mic className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Sermon Preparation &amp; Ministry Teaching Centre
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            8 ministry templates · Structured outline builder · Auto-saved locally · Print/PDF &amp; Word export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Sermon template"
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
            className="rounded-lg border px-2.5 py-2"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            {SERMON_TEMPLATES.map((t) => (
              <option key={t.name} value={t.name}>{t.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => createSermon(selectedTemplate)}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Plus className="w-3.5 h-3.5" /> New Outline
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className="lg:col-span-4 border-r overflow-y-auto p-4 space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sermons or passages..."
            className="w-full rounded-lg border px-3 py-1.5 text-xs"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          />
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs space-y-2" style={{ color: 'var(--text-muted)' }}>
              <p>No sermon outlines yet.</p>
              <button
                type="button"
                onClick={() => createSermon(selectedTemplate)}
                className="underline cursor-pointer"
                style={{ color: 'var(--accent-royal)' }}
              >
                Create your first sermon outline
              </button>
            </div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className="rounded-xl border p-3.5 cursor-pointer"
                style={{
                  borderColor: s.id === activeId ? 'var(--accent-gold)' : 'var(--border-hairline)',
                  backgroundColor: s.id === activeId ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{s.category}</div>
                    <div className="font-semibold text-sm">{s.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--accent-royal)' }}>{s.primaryScripture}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSermon(s.id);
                    }}
                    className="opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-8 overflow-y-auto p-6">
          {!active ? (
            <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Select a sermon template and click "New Outline" to begin preparing your message.
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-hairline)' }}>
                <input
                  type="text"
                  value={active.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  className="flex-1 text-2xl font-semibold bg-transparent outline-none"
                />
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => printDocumentView(active.title, buildSermonHtml(active))}
                    className="inline-flex items-center gap-1 rounded border px-2.5 py-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Printer className="w-3.5 h-3.5" /> PDF / Print
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadWordDocument(active.title, active.title, buildSermonHtml(active))}
                    className="inline-flex items-center gap-1 rounded border px-2.5 py-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Word
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${active.title}.txt`,
                        `${active.title}\nPrimary Scripture: ${active.primaryScripture}\n\nIntroduction:\n${active.introduction}\n\n` +
                          active.points
                            .map((p, i) => `Point ${i + 1}: ${p.heading}\n${p.subpoints}\nIllustration: ${p.illustration}\nApplication: ${p.application}`)
                            .join('\n\n') +
                          `\n\nConclusion:\n${active.conclusion}`
                      )
                    }
                    className="rounded border px-2.5 py-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    TXT
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Primary Scripture</label>
                  <input
                    type="text"
                    value={active.primaryScripture}
                    onChange={(e) => updateActive({ primaryScripture: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1" style={{ color: 'var(--text-muted)' }}>Supporting Cross-References</label>
                  <input
                    type="text"
                    value={active.supportingRefs.join(', ')}
                    onChange={(e) =>
                      updateActive({
                        supportingRefs: e.target.value.split(',').map((x) => x.trim()).filter(Boolean),
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Introduction</label>
                <textarea
                  rows={3}
                  value={active.introduction}
                  onChange={(e) => updateActive({ introduction: e.target.value })}
                  placeholder="Context, hook, and central biblical thesis..."
                  className="w-full rounded-lg border p-3 text-sm"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Main Teaching Points ({active.points.length})</h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        points: [
                          ...active.points,
                          { heading: `Point ${active.points.length + 1}`, subpoints: '', illustration: '', application: '' },
                        ],
                      })
                    }
                    className="rounded-lg border px-3 py-1 text-xs font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    + Add Point
                  </button>
                </div>

                {active.points.map((pt, idx) => (
                  <div key={idx} className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                    <input
                      type="text"
                      value={pt.heading}
                      onChange={(e) => {
                        const next = [...active.points];
                        next[idx] = { ...pt, heading: e.target.value };
                        updateActive({ points: next });
                      }}
                      placeholder={`Main Point ${idx + 1}`}
                      className="w-full font-semibold text-sm bg-transparent border-b pb-1.5 outline-none"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                    <textarea
                      rows={2}
                      value={pt.subpoints}
                      onChange={(e) => {
                        const next = [...active.points];
                        next[idx] = { ...pt, subpoints: e.target.value };
                        updateActive({ points: next });
                      }}
                      placeholder="Exposition, subpoints & original-language insights..."
                      className="w-full rounded border p-2 text-xs"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <textarea
                        rows={2}
                        value={pt.illustration}
                        onChange={(e) => {
                          const next = [...active.points];
                          next[idx] = { ...pt, illustration: e.target.value };
                          updateActive({ points: next });
                        }}
                        placeholder="Illustration..."
                        className="w-full rounded border p-2 text-xs"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                      />
                      <textarea
                        rows={2}
                        value={pt.application}
                        onChange={(e) => {
                          const next = [...active.points];
                          next[idx] = { ...pt, application: e.target.value };
                          updateActive({ points: next });
                        }}
                        placeholder="Practical application..."
                        className="w-full rounded border p-2 text-xs"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Conclusion &amp; Call to Response</label>
                  <textarea
                    rows={3}
                    value={active.conclusion}
                    onChange={(e) => updateActive({ conclusion: e.target.value })}
                    className="w-full rounded-lg border p-3 text-sm"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Personal Observations</label>
                  <textarea
                    rows={3}
                    value={active.observations}
                    onChange={(e) => updateActive({ observations: e.target.value })}
                    className="w-full rounded-lg border p-3 text-sm"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
