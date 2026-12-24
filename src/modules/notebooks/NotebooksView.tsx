import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookPlus,
  Download,
  FolderPlus,
  Heading2,
  Italic,
  List,
  ListOrdered,
  NotebookPen,
  Plus,
  Printer,
  Search,
  Trash2,
  Underline,
} from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { ensureDefaultNotebooks, getDB } from '../../database/db';
import { getSingleVerseText } from '../../services/datasetService';
import { downloadTextFile, downloadWordDocument, escapeHtml, printDocumentView } from '../../services/exportBackupService';
import type { NotebookRecord, NoteRecord } from '../../types';

const SAFE_NOTE_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'H1', 'H2', 'H3',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'CODE', 'PRE', 'HR',
]);

/** Keep a small formatting-only HTML subset; remove active content and unsafe links. */
export function sanitizeNoteHtml(input: string): string {
  if (typeof DOMParser === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(input || '', 'text/html');
  const clean = (parent: ParentNode) => {
    Array.from(parent.childNodes).forEach((node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as HTMLElement;
      if (!SAFE_NOTE_TAGS.has(element.tagName)) {
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'VIDEO', 'AUDIO', 'IMG'].includes(element.tagName)) {
          element.remove();
        } else {
          clean(element);
          element.replaceWith(...Array.from(element.childNodes));
        }
        return;
      }
      clean(element);
      for (const attribute of Array.from(element.attributes)) {
        if (element.tagName === 'A' && attribute.name.toLowerCase() === 'href') continue;
        element.removeAttribute(attribute.name);
      }
      if (element.tagName === 'A') {
        const href = element.getAttribute('href')?.trim() || '';
        if (!/^(https?:|mailto:|#)/i.test(href)) element.removeAttribute('href');
        if (element.hasAttribute('href') && /^https?:/i.test(href)) {
          element.setAttribute('target', '_blank');
          element.setAttribute('rel', 'noopener noreferrer');
        }
      }
    });
  };
  clean(parsed.body);
  return parsed.body.innerHTML;
}

interface NotebooksViewProps {
  primaryVersion: string;
  draftAttachment?: { refStr: string; verseText: string } | null;
  onConsumeAttachment?: () => void;
}

export const NotebooksView: React.FC<NotebooksViewProps> = ({
  primaryVersion,
  draftAttachment,
  onConsumeAttachment,
}) => {
  const [notebooks, setNotebooks] = useState<NotebookRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>('ALL');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newNotebookName, setNewNotebookName] = useState('');
  const [showNewNotebook, setShowNewNotebook] = useState(false);

  // Editor state
  const [title, setTitle] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [insertRefInput, setInsertRefInput] = useState('John 3:16');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const editorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    async function init() {
      const nbs = await ensureDefaultNotebooks();
      const db = await getDB();
      const allNotes = await db.getAll('notes');
      allNotes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      setNotebooks(nbs);
      setNotes(allNotes);
      if (allNotes.length > 0) {
        selectNote(allNotes[0]);
      }
    }
    init();
  }, []);

  // Handle incoming Scripture attachment from Bible Reader
  useEffect(() => {
    if (!draftAttachment) return;
    createNewNote(
      `Study on ${draftAttachment.refStr}`,
      `<p><strong>${escapeHtml(draftAttachment.refStr)} (${escapeHtml(primaryVersion)}):</strong> ${escapeHtml(draftAttachment.verseText)}</p><p><br/></p>`,
      [draftAttachment.refStr]
    ).then(() => {
      onConsumeAttachment?.();
    });
  }, [draftAttachment]);

  const selectNote = (n: NoteRecord) => {
    setActiveNoteId(n.id);
    setTitle(n.title);
    setTagsInput(n.tags.join(', '));
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeNoteHtml(n.contentHtml || '<p></p>');
    }
  };

  const activeNote = useMemo(() => notes.find((n) => n.id === activeNoteId) || null, [notes, activeNoteId]);

  const createNewNote = async (initialTitle = 'Untitled Study Note', initialHtml = '<p>Begin your Scripture reflections...</p>', refs: string[] = []) => {
    const nbId = selectedNotebookId !== 'ALL' ? selectedNotebookId : notebooks[0]?.id || 'nb_default_1';
    const now = new Date().toISOString();
    const rec: NoteRecord = {
      id: `note_${Date.now()}`,
      notebookId: nbId,
      title: initialTitle,
      contentHtml: sanitizeNoteHtml(initialHtml),
      contentText: initialHtml.replace(/<[^>]+>/g, ' ').trim(),
      scriptureRefs: refs,
      crossRefs: [],
      tags: [],
      isFamilyShared: false,
      createdAt: now,
      updatedAt: now,
    };
    const db = await getDB();
    await db.put('notes', rec);
    setNotes((prev) => [rec, ...prev]);
    selectNote(rec);
  };

  const persistActiveNote = async (nextTitle = title, nextTags = tagsInput) => {
    if (!activeNote) return;
    setSaveStatus('saving');
    const html = sanitizeNoteHtml(editorRef.current?.innerHTML || activeNote.contentHtml);
    const text = editorRef.current?.innerText || html.replace(/<[^>]+>/g, ' ');
    const updated: NoteRecord = {
      ...activeNote,
      title: nextTitle || 'Untitled Note',
      contentHtml: html,
      contentText: text,
      tags: nextTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString(),
    };
    const db = await getDB();
    await db.put('notes', updated);
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    setSaveStatus('saved');
  };

  const handleDeleteNote = async (id: string) => {
    const db = await getDB();
    await db.delete('notes', id);
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (activeNoteId === id) {
      if (remaining[0]) selectNote(remaining[0]);
      else setActiveNoteId(null);
    }
  };

  const handleCreateNotebook = async () => {
    if (!newNotebookName.trim()) return;
    const nb: NotebookRecord = {
      id: `nb_${Date.now()}`,
      title: newNotebookName.trim(),
      category: newNotebookName.trim(),
      createdAt: new Date().toISOString(),
    };
    const db = await getDB();
    await db.put('notebooks', nb);
    setNotebooks((prev) => [...prev, nb]);
    setSelectedNotebookId(nb.id);
    setNewNotebookName('');
    setShowNewNotebook(false);
  };

  const execFormat = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    persistActiveNote();
  };

  const handleInsertScripture = async () => {
    const parsed = parseRefString(insertRefInput);
    if (!parsed || !editorRef.current || !activeNote) return;
    const text = await getSingleVerseText(primaryVersion, parsed.bookId, parsed.chapter, parsed.verse);
    const label = formatRef(parsed.bookId, parsed.chapter, parsed.verse);
    const snippet = `<blockquote><strong>${escapeHtml(label)} (${escapeHtml(primaryVersion)}):</strong> ${escapeHtml(text || 'Passage loaded')}</blockquote><p><br/></p>`;
    editorRef.current.focus();
    document.execCommand('insertHTML', false, snippet);
    const updatedRefs = Array.from(new Set([...activeNote.scriptureRefs, label]));
    const db = await getDB();
    const updated: NoteRecord = {
      ...activeNote,
      scriptureRefs: updatedRefs,
      contentHtml: sanitizeNoteHtml(editorRef.current.innerHTML),
      contentText: editorRef.current.innerText,
      updatedAt: new Date().toISOString(),
    };
    await db.put('notes', updated);
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (selectedNotebookId !== 'ALL' && n.notebookId !== selectedNotebookId) return false;
      if (q && !n.title.toLowerCase().includes(q) && !n.contentText.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notes, selectedNotebookId, searchQuery]);

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 flex flex-wrap items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <NotebookPen className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Personal Bible Notebook &amp; Digital Journal
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewNotebook((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Folder</span>
          </button>
          <button
            type="button"
            onClick={() => createNewNote()}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {showNewNotebook && (
        <div className="border-b px-6 py-3 flex items-center gap-2" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hairline)' }}>
          <input
            type="text"
            value={newNotebookName}
            onChange={(e) => setNewNotebookName(e.target.value)}
            placeholder="Custom notebook or folder name..."
            className="rounded-lg border px-3 py-1.5 text-xs w-64"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          />
          <button
            type="button"
            onClick={handleCreateNotebook}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
          >
            Create
          </button>
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Folders / Categories Sidebar */}
        <div className="lg:col-span-3 border-r overflow-y-auto p-4 space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
          <button
            type="button"
            onClick={() => setSelectedNotebookId('ALL')}
            className="w-full text-left rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: selectedNotebookId === 'ALL' ? 'var(--accent-navy)' : 'transparent',
              color: selectedNotebookId === 'ALL' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            All Notebooks ({notes.length})
          </button>
          {notebooks.map((nb) => {
            const count = notes.filter((n) => n.notebookId === nb.id).length;
            const active = selectedNotebookId === nb.id;
            return (
              <button
                key={nb.id}
                type="button"
                onClick={() => setSelectedNotebookId(nb.id)}
                className="w-full flex items-center justify-between text-left rounded-lg px-3 py-2 text-xs cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span className="truncate">{nb.title}</span>
                <span className="font-mono-data text-[11px]" style={{ color: 'var(--text-muted)' }}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Notes List */}
        <div className="lg:col-span-3 border-r overflow-y-auto p-4 space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs"
              style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
            />
          </div>

          {filteredNotes.length === 0 ? (
            <div className="py-8 text-center text-xs space-y-2" style={{ color: 'var(--text-muted)' }}>
              <p>No notes in this folder yet.</p>
              <button
                type="button"
                onClick={() => createNewNote()}
                className="underline font-medium cursor-pointer"
                style={{ color: 'var(--accent-royal)' }}
              >
                Create your first study note
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredNotes.map((n) => {
                const active = n.id === activeNoteId;
                return (
                  <div
                    key={n.id}
                    onClick={() => selectNote(n)}
                    className="rounded-lg border p-3 cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold truncate">{n.title}</div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNote(n.id);
                        }}
                        aria-label="Delete note"
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {n.contentText || 'Empty note'}
                    </p>
                    <div className="mt-1.5 text-[10px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
                      {new Date(n.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rich-Text Editor */}
        <div className="lg:col-span-6 flex flex-col overflow-hidden">
          {!activeNote ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Select a note or start a new study entry.
              </p>
              <button
                type="button"
                onClick={() => createNewNote()}
                className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                Create Study Note
              </button>
            </div>
          ) : (
            <>
              <div className="border-b p-4 space-y-3" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      persistActiveNote(e.target.value, tagsInput);
                    }}
                    className="flex-1 text-lg font-semibold bg-transparent outline-none"
                    placeholder="Note title..."
                  />
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {saveStatus === 'saving' ? 'Saving...' : 'Saved locally'}
                  </span>
                </div>

                {/* Rich Text Formatting Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button type="button" onClick={() => execFormat('bold')} title="Bold" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><Bold className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => execFormat('italic')} title="Italic" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><Italic className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => execFormat('underline')} title="Underline" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><Underline className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => execFormat('formatBlock', '<h2>')} title="Heading" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><Heading2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => execFormat('insertUnorderedList')} title="Bulleted List" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><List className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => execFormat('insertOrderedList')} title="Numbered List" className="p-1.5 rounded border cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}><ListOrdered className="w-3.5 h-3.5" /></button>

                  <span className="mx-1" style={{ color: 'var(--border-hairline)' }}>|</span>

                  <input
                    type="text"
                    value={insertRefInput}
                    onChange={(e) => setInsertRefInput(e.target.value)}
                    placeholder="Ref e.g. Rom 8:28"
                    className="w-28 rounded border px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
                  />
                  <button
                    type="button"
                    onClick={handleInsertScripture}
                    className="inline-flex items-center gap-1 rounded border px-2 py-1 font-medium cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <BookPlus className="w-3.5 h-3.5" />
                    Insert Verse
                  </button>

                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => printDocumentView(title, sanitizeNoteHtml(editorRef.current?.innerHTML || ''))}
                      title="Print / Save PDF"
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      PDF / Print
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadWordDocument(title, title, sanitizeNoteHtml(editorRef.current?.innerHTML || ''))}
                      className="inline-flex items-center gap-1 rounded border px-2 py-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Word
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile(`${title}.txt`, `${title}\n\n${editorRef.current?.innerText || ''}`)}
                      className="rounded border px-2 py-1 cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      TXT
                    </button>
                  </div>
                </div>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={() => persistActiveNote()}
                className="flex-1 overflow-y-auto p-6 text-sm leading-relaxed outline-none font-serif-editorial"
              />

              <div className="border-t px-4 py-2.5 flex flex-wrap items-center gap-3 text-xs" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Tags:</span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => {
                    setTagsInput(e.target.value);
                    persistActiveNote(title, e.target.value);
                  }}
                  placeholder="grace, study, sermon..."
                  className="flex-1 min-w-[140px] bg-transparent outline-none"
                />
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!activeNote.isFamilyShared}
                    onChange={async (e) => {
                      const updated: NoteRecord = {
                        ...activeNote,
                        isFamilyShared: e.target.checked,
                        updatedAt: new Date().toISOString(),
                      };
                      const db = await getDB();
                      await db.put('notes', updated);
                      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
                    }}
                  />
                  <span>{activeNote.isFamilyShared ? 'Shared for Family Study' : 'Private (Default)'}</span>
                </label>
                {activeNote.scriptureRefs.length > 0 && (
                  <span style={{ color: 'var(--text-muted)' }}>
                    Attached: {activeNote.scriptureRefs.join(', ')}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
