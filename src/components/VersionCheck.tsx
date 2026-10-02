import React, { useState, useEffect } from 'react';
import { useVersion, CURRENT_APP_VERSION } from '../context/VersionContext';
import { isVersionLessThan } from '../lib/versionUtils';
import { AlertTriangle, Download, X } from 'lucide-react';

export default function VersionCheck() {
  const { versionSettings, loading } = useVersion();
  const [showSoftUpdate, setShowSoftUpdate] = useState(false);
  const [hasDismissedSoftUpdate, setHasDismissedSoftUpdate] = useState(false);

  useEffect(() => {
    if (loading) return;

    const needsForceUpdate = 
      isVersionLessThan(CURRENT_APP_VERSION, versionSettings.minimumSupportedVersion) ||
      (versionSettings.forceUpdateEnabled && isVersionLessThan(CURRENT_APP_VERSION, versionSettings.latestVersion));
      
    const needsSoftUpdate = 
      !needsForceUpdate && 
      isVersionLessThan(CURRENT_APP_VERSION, versionSettings.latestVersion);

    if (needsSoftUpdate && !hasDismissedSoftUpdate) {
      setShowSoftUpdate(true);
    } else {
      setShowSoftUpdate(false);
    }
  }, [versionSettings, loading, hasDismissedSoftUpdate]);

  if (loading) return null;

  const needsForceUpdate = 
    isVersionLessThan(CURRENT_APP_VERSION, versionSettings.minimumSupportedVersion) ||
    (versionSettings.forceUpdateEnabled && isVersionLessThan(CURRENT_APP_VERSION, versionSettings.latestVersion));

  if (needsForceUpdate) {
    return (
      <div className="fixed inset-0 z-[1000] bg-bg flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface2 rounded-[32px] p-8 border border-border text-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-orange to-red-500" />
          
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-10 h-10 text-red-500" />
          </div>
          
          <h1 className="text-2xl font-display font-black text-ink mb-2">Update Required</h1>
          <p className="text-sm font-semibold text-ink2 mb-6">
            {versionSettings.updateMessage || 'A critical update is required to continue using Vidya Prabhat.'}
          </p>

          <div className="bg-surface rounded-2xl p-4 mb-8 text-left border border-border">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-ink3">Current Version</span>
              <span className="text-xs font-mono font-bold text-ink2">{CURRENT_APP_VERSION}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Latest Version</span>
              <span className="text-xs font-mono font-bold text-emerald-600">{versionSettings.latestVersion}</span>
            </div>
          </div>

          <button onClick={() => window.location.reload()} className="w-full py-4 bg-orange hover:bg-orange/95 text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-orange/20 active:scale-95 transition-all flex items-center justify-center gap-2">
            <Download className="w-4 h-4" />
            Update Now
          </button>
        </div>
      </div>
    );
  }

  if (showSoftUpdate) {
    return (
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-sm px-4 animate-in fade-in slide-in-from-bottom-5 duration-300">
        <div className="bg-surface2 border border-border p-4 rounded-2xl shadow-xl flex gap-3 relative">
          <button 
            onClick={() => setHasDismissedSoftUpdate(true)}
            className="absolute -top-2 -right-2 w-6 h-6 bg-surface border border-border rounded-full flex items-center justify-center text-ink3 hover:text-ink hover:bg-surface2 transition-all shadow-sm"
          >
            <X className="w-3 h-3" />
          </button>
          
          <div className="w-10 h-10 bg-emerald-500/10 rounded-full flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-emerald-600" />
          </div>
          
          <div>
            <h3 className="text-sm font-bold text-ink mb-1">Update Available ({versionSettings.latestVersion})</h3>
            <p className="text-[10px] text-ink3 mb-3 leading-relaxed">
              {versionSettings.updateMessage}
            </p>
            <button 
              onClick={() => {
                window.location.reload();
                setHasDismissedSoftUpdate(true);
              }}
              className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-lg transition-colors"
            >
              Update App
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
