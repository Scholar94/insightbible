import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--accent-navy)',
          color: '#FFFFFF',
        }}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:opacity-80"
        style={{
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isIOS ? 'Install on iOS' : compact ? 'Install' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div
            className="w-full max-w-md rounded-xl border p-6 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-install-title" className="text-xl font-semibold">
                  Install BIBLE INSIGHT Offline App
                </h3>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Works offline on Android, iOS, Windows, macOS, and Linux
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close installation guide"
                className="p-1.5 rounded-lg hover:opacity-70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {isIOS ? (
                <ol className="list-decimal pl-5 space-y-2">
                  <li>Open BIBLE INSIGHT in Safari on your iPhone or iPad.</li>
                  <li>Tap the <strong>Share</strong> icon in Safari’s toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                </ol>
              ) : (
                <ol className="list-decimal pl-5 space-y-2">
                  <li><strong>Android (Chrome / Edge):</strong> Open the browser menu and select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li><strong>Windows / macOS / Linux (Chrome / Edge):</strong> Click the install icon in the address bar or choose <strong>Install BIBLE INSIGHT</strong> from the browser menu.</li>
                  <li><strong>Offline Library:</strong> Visit <em>Settings &amp; Storage</em> to pre-cache all translations, Strong’s lexicons, and interlinear books for airplane-mode study.</li>
                </ol>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent-navy)', color: '#FFFFFF' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
