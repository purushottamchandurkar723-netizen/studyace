import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';

export default function ScreenshotBlocker() {
  const [warningActive, setWarningActive] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Detect PrintScreen
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        try {
          navigator.clipboard?.writeText('Screenshot blocked by Padhlo Content Protection System.');
        } catch {}
        setWarningActive(true);
        setTimeout(() => setWarningActive(false), 3500);
        e.preventDefault();
        return false;
      }

      // Detect Ctrl+P (Print) or Ctrl+S (Save)
      if (e.ctrlKey && (e.key === 'p' || e.key === 's' || e.key === 'P' || e.key === 'S')) {
        setWarningActive(true);
        setTimeout(() => setWarningActive(false), 3500);
        e.preventDefault();
        return false;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        try {
          navigator.clipboard?.writeText('');
        } catch {}
        setWarningActive(true);
        setTimeout(() => setWarningActive(false), 3500);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <>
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
