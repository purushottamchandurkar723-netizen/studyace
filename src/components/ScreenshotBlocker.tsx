import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ScreenshotBlocker() {
  const { user } = useAuth();
  const [warningActive, setWarningActive] = useState(false);
  const [isBlurred, setIsBlurred] = useState(false);

  useEffect(() => {
    // 1. Inject global CSS protection rules to block text selection & image dragging on mobile/desktop
    const styleEl = document.createElement('style');
    styleEl.innerHTML = `
      body, html {
        -webkit-touch-callout: none !important;
        -webkit-user-select: none !important;
        -khtml-user-select: none !important;
        -moz-user-select: none !important;
        -ms-user-select: none !important;
        user-select: none !important;
      }
      img, video {
        -webkit-user-drag: none !important;
        pointer-events: none !important;
      }
    `;
    document.head.appendChild(styleEl);

    // 2. Keyboard shortcuts blocker (desktop)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.keyCode === 44 || (e.ctrlKey && (e.key === 'p' || e.key === 's' || e.key === 'P' || e.key === 'S'))) {
        try {
          navigator.clipboard?.writeText('Protected content by Padhlo security.');
        } catch {}
        setWarningActive(true);
        setTimeout(() => setWarningActive(false), 3500);
        e.preventDefault();
        return false;
      }
    };

    // 3. Mobile / Tab switch blur protection (obstructs screen capture and screen recording when app loses focus)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsBlurred(true);
      } else {
        setTimeout(() => setIsBlurred(false), 400);
      }
    };

    const handleWindowBlur = () => {
      setIsBlurred(true);
    };

    const handleWindowFocus = () => {
      setIsBlurred(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      try {
        document.head.removeChild(styleEl);
      } catch {}
    };
  }, []);

  return (
    <>
      {/* Mobile Tab Switch / Background Blur Privacy Shield */}
      {isBlurred && (
        <div className="fixed inset-0 z-[9998] bg-black/90 backdrop-blur-xl flex items-center justify-center p-6 text-center select-none animate-fadeIn">
          <div className="space-y-3 max-w-xs">
            <div className="w-12 h-12 bg-orange/10 rounded-2xl flex items-center justify-center mx-auto text-orange text-xl">
              🛡️
            </div>
            <h4 className="font-display font-black text-white text-base">Padhlo Secure View</h4>
            <p className="text-xs text-white/70">Content is protected while app is in background or recording.</p>
          </div>
        </div>
      )}

      {/* Shortcut Warning Modal */}
      {warningActive && (
        <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn select-none">
          <div className="bg-surface max-w-sm w-full rounded-[32px] border border-red-500/30 p-8 text-center space-y-4 shadow-2xl animate-scaleIn">
            <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto text-red-500">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-display font-black text-ink">Content Protection Active</h3>
            <p className="text-xs text-ink2 leading-relaxed">
              Screenshots and screen captures are restricted by Padhlo security protocols to protect proprietary study materials.
            </p>
            <button
              onClick={() => setWarningActive(false)}
              className="w-full py-3 bg-orange hover:bg-orange-dark text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-orange/20"
            >
              I Understand
            </button>
          </div>
        </div>
      )}
    </>
  );
}
