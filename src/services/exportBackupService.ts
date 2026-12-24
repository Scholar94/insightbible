import { getDB, loadPreferences, savePreferences } from '../database/db';
import type { UserPreferences } from '../types';

export interface WorkspaceBackupPayload {
  app: 'BIBLE INSIGHT';
  schemaVersion: number;
  exportedAt: string;
  integrityChecksum: string;
  data: {
    preferences: UserPreferences;
    highlights: unknown[];
    bookmarks: unknown[];
    notebooks: unknown[];
    notes: unknown[];
    collections: unknown[];
    readingPlans: unknown[];
    readingProgress: unknown[];
    readingHistory: unknown[];
    sermons: unknown[];
    prayers: unknown[];
    memoryVerses: unknown[];
    savedSearches: unknown[];
  };
}

async function computeChecksum(obj: unknown): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure backup verification is unavailable in this browser. Open BIBLE INSIGHT in a secure browser and try again.');
  }
  const serialized = JSON.stringify(obj);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function exportFullWorkspaceBackup(): Promise<WorkspaceBackupPayload> {
  const db = await getDB();
  const [
    preferences,
    highlights,
    bookmarks,
    notebooks,
    notes,
    collections,
    readingPlans,
    readingProgress,
    readingHistory,
    sermons,
    prayers,
    memoryVerses,
    savedSearches,
  ] = await Promise.all([
    loadPreferences(),
    db.getAll('highlights'),
    db.getAll('bookmarks'),
    db.getAll('notebooks'),
    db.getAll('notes'),
    db.getAll('collections'),
    db.getAll('readingPlans'),
    db.getAll('readingProgress'),
    db.getAll('readingHistory'),
    db.getAll('sermons'),
    db.getAll('prayers'),
    db.getAll('memoryVerses'),
    db.getAll('savedSearches'),
  ]);

  const data = {
    preferences,
    highlights,
    bookmarks,
    notebooks,
    notes,
    collections,
    readingPlans,
    readingProgress,
    readingHistory,
    sermons,
    prayers,
    memoryVerses,
    savedSearches,
  };

  const integrityChecksum = await computeChecksum(data);

  return {
    app: 'BIBLE INSIGHT',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    integrityChecksum,
    data,
  };
}

export async function restoreWorkspaceBackup(
  jsonText: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ restoredItems: number }> {
  let parsed: WorkspaceBackupPayload;
  try {
    parsed = JSON.parse(jsonText) as WorkspaceBackupPayload;
  } catch {
    throw new Error('The selected backup is not valid JSON.');
  }
  if (!parsed || parsed.app !== 'BIBLE INSIGHT' || parsed.schemaVersion !== 1 ||
      !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
    throw new Error('Unsupported or invalid BIBLE INSIGHT backup format.');
  }
  if (typeof parsed.integrityChecksum !== 'string' || !/^[a-f0-9]{64}$/i.test(parsed.integrityChecksum)) {
    throw new Error('This backup has no valid SHA-256 integrity checksum. Restore was stopped to protect your data.');
  }
  const expectedHash = await computeChecksum(parsed.data);
  if (parsed.integrityChecksum.toLowerCase() !== expectedHash) {
    throw new Error('Backup integrity verification failed. The file may be corrupted or modified.');
  }

  const stores = [
    'highlights', 'bookmarks', 'notebooks', 'notes', 'collections',
    'readingPlans', 'readingProgress', 'readingHistory', 'sermons',
    'prayers', 'memoryVerses', 'savedSearches',
  ] as const;
  for (const store of stores) {
    const items = parsed.data[store];
    if (!Array.isArray(items)) throw new Error(`Backup data for "${store}" is missing or invalid.`);
    for (const [index, item] of items.entries()) {
      if (!item || typeof item !== 'object' || Array.isArray(item) ||
          !('id' in item || store === 'readingProgress' && 'planId' in item)) {
        throw new Error(`Invalid record in "${store}" at item ${index + 1}.`);
      }
    }
  }
  if (!parsed.data.preferences || typeof parsed.data.preferences !== 'object' || Array.isArray(parsed.data.preferences)) {
    throw new Error('Backup preferences are missing or invalid.');
  }

  const db = await getDB();
  const tx = db.transaction([...stores, 'kv'] as const, 'readwrite');
  let count = 0;
  try {
    await Promise.all(stores.map(async (store) => {
      const objectStore = tx.objectStore(store);
      if (mode === 'replace') await objectStore.clear();
      for (const item of parsed.data[store]) {
        await objectStore.put(item as never);
        count += 1;
      }
    }));
    await tx.objectStore('kv').put({ key: 'preferences', value: parsed.data.preferences });
    await tx.done;
  } catch (error) {
    try { tx.abort(); } catch { /* transaction may already have aborted */ }
    throw new Error(`Backup restore failed; no partial restore was committed. ${error instanceof Error ? error.message : 'Unknown storage error'}`);
  }
  return { restoredItems: count };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadWordDocument(filename: string, title: string, htmlBody: string) {
  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:Georgia,serif;line-height:1.6;color:#141b2d;margin:1in;}h1{color:#162b56;border-bottom:1px solid #c9a24d;padding-bottom:6px;}</style>
</head><body><h1>${escapeHtml(title)}</h1>${htmlBody}</body></html>`;
  downloadTextFile(filename.endsWith('.doc') ? filename : `${filename}.doc`, docHtml, 'application/msword');
}

export function printDocumentView(title: string, htmlBody: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title>
    <style>body{font-family:Georgia,serif;color:#141b2d;max-width:740px;margin:40px auto;line-height:1.65;}
    h1{font-size:24px;border-bottom:1px solid #ccc;padding-bottom:8px;}
    .meta{font-size:12px;color:#555;margin-bottom:20px;}</style></head>
    <body><h1>${escapeHtml(title)}</h1><div class="meta">Exported from BIBLE INSIGHT</div>${htmlBody}</body></html>`);
  doc.close();
  iframe.contentWindow?.focus();
  iframe.contentWindow?.print();
  setTimeout(() => document.body.removeChild(iframe), 1500);
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
