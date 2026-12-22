import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

export default function InstallAppButton({ compact = false }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setDeferredPrompt(null);
    } else {
      setShowHelp(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-tealbrand-400/35 bg-tealbrand-500/15 text-tealbrand-400 font-semibold transition hover:bg-tealbrand-500/25 hover:text-ivory-50 ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        }`}
        title="Install Najam Print as a mobile app"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{compact ? 'App' : 'Install App'}</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div
            onClick={() => setShowHelp(false)}
            className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Najam Print App"
            className="relative z-10 w-full max-w-sm rounded-3xl glass-gold p-6 shadow-2xl border border-gold-400/35"
          >
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              aria-label="Close install instructions"
              className="absolute right-4 top-4 rounded-xl border border-white/10 bg-navy-950/60 p-1.5 text-ivory-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-500/15 border border-gold-400/35 text-gold-300">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-ivory-50">
                  Install Najam Print App
                </h3>
                <p className="text-[11px] font-mono text-brandgreen-300">
                  Free · Android &amp; iPhone
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-ivory-100/85">
              <div className="rounded-2xl bg-navy-950/70 border border-white/[0.08] p-3.5">
                <p className="font-bold text-gold-300 mb-1">Android (Chrome)</p>
                <p>
                  Tap the <strong>⋮ Menu</strong> at top-right → tap{' '}
                  <strong>“Install app”</strong> or <strong>“Add to Home screen”</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-navy-950/70 border border-white/[0.08] p-3.5">
                <p className="font-bold text-tealbrand-400 mb-1 flex items-center gap-1.5">
                  iPhone (Safari) <Share className="w-3.5 h-3.5" />
                </p>
                <p>
                  Tap <strong>Share</strong> at bottom → scroll down → tap{' '}
                  <strong>“Add to Home Screen”</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="mt-5 w-full rounded-xl bg-gold-500 py-2.5 text-sm font-bold text-navy-950 hover:bg-gold-400 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
