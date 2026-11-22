/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Folder, 
  FileText, 
  ExternalLink, 
  Lock, 
  Unlock, 
  Zap, 
  Crown, 
  Download, 
  Eye, 
  Sparkles, 
  Search, 
  Filter, 
  ArrowLeft, 
  ChevronRight, 
  Video, 
  Calculator, 
  BookOpen, 
  CheckCircle, 
  X,
  Layers,
  FolderOpen,
  ShieldCheck,
  Paperclip
} from 'lucide-react';
import { downloadFile } from '../utils/fileStorage';
import { SUBJECTS, CLASS_SUBJECTS } from '../constants';
import { ResourceFolder, ResourceItem, ResourceTier, ResourceType } from '../types';
import { 
  subscribeResourceFolders, 
  subscribeResourceItems,
  fetchUnlockedResourceUrl
} from '../services/resourceService';
import { useAuth, getUserTier, canAccessResource } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Screen } from '../App';
import SafeResourcePreview from './SafeResourcePreview';

interface ResourceLibraryProps {
  navigateTo: (s: Screen, subKey?: string | null, chIdx?: number | null, topic?: string | null, tab?: string | null) => void;
  showToast: (msg: string) => void;
}

export default function ResourceLibrary({ navigateTo, showToast }: ResourceLibraryProps) {
  const { profile, selectedClass } = useAuth();
  const userTier = getUserTier(profile);

  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<'all' | ResourceTier>('all');
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null);
  const [upgradeTargetTier, setUpgradeTargetTier] = useState<ResourceTier | null>(null);

  const isStaff = profile?.role === 'owner' || profile?.role === 'teacher';

  useEffect(() => {
    const unsubF = subscribeResourceFolders((f) => setFolders(f), { isStaff });
    const unsubR = subscribeResourceItems((r) => setResources(r), { isStaff });
    return () => {
      unsubF();
      unsubR();
    };
  }, [isStaff]);

  const availableSubjects = useMemo(() => {
    const subsObj = CLASS_SUBJECTS[selectedClass] || SUBJECTS;
    return Object.values(subsObj);
  }, [selectedClass]);

  const availableChapters = useMemo(() => {
    if (selectedSubject === 'all') return [];
    const sub = availableSubjects.find(s => s.key === selectedSubject);
    return sub?.chapters.map(c => c.name) || [];
  }, [selectedSubject, availableSubjects]);

  const activeFolder = useMemo(() => {
    if (currentFolderId === 'root') return null;
    return folders.find(f => f.id === currentFolderId) || null;
  }, [currentFolderId, folders]);

  // Filtered folders
  const displayedFolders = useMemo(() => {
    return folders.filter(f => {
      if (currentFolderId !== 'root') {
        if (f.parentFolderId !== currentFolderId) return false;
      } else {
        if (f.parentFolderId && f.parentFolderId !== 'root') return false;
      }

      if (selectedSubject !== 'all' && f.subject !== 'all' && f.subject !== selectedSubject) {
        return false;
      }

      if (selectedChapter !== 'all' && f.chapter !== 'All Chapters' && f.chapter !== selectedChapter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return f.name.toLowerCase().includes(q) || (f.description || '').toLowerCase().includes(q);
      }

      return true;
    });
  }, [folders, currentFolderId, selectedSubject, selectedChapter, searchQuery]);

  // Filtered resources
  const displayedResources = useMemo(() => {
    return resources.filter(r => {
      if (currentFolderId === 'root') {
        if (!searchQuery.trim() && r.folderId && r.folderId !== 'root') {
          return false;
        }
      } else {
        if (r.folderId !== currentFolderId) return false;
      }

      if (selectedSubject !== 'all' && r.subject !== 'all' && r.subject !== selectedSubject) {
        return false;
      }

      if (selectedChapter !== 'all' && r.chapter !== 'All Chapters' && r.chapter !== selectedChapter) {
        return false;
      }

      if (selectedTier !== 'all' && r.accessTier !== selectedTier) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = r.title.toLowerCase().includes(q);
        const matchesDesc = (r.description || '').toLowerCase().includes(q);
        const matchesTag = r.tags?.some(t => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesTag) return false;
      }

      return true;
    });
  }, [resources, currentFolderId, selectedSubject, selectedChapter, selectedTier, searchQuery]);

  const getTypeIcon = (type: ResourceType) => {
    switch (type) {
      case 'video': return <Video className="w-4 h-4 text-rose-500" />;
      case 'formula_sheet': return <Calculator className="w-4 h-4 text-amber-500" />;
      case 'worksheet': return <CheckCircle className="w-4 h-4 text-emerald-500" />;
      case 'practice': return <Sparkles className="w-4 h-4 text-purple-500" />;
      case 'document': return <FileText className="w-4 h-4 text-blue-500" />;
      default: return <BookOpen className="w-4 h-4 text-indigo-500" />;
    }
  };

  const handleResourceClick = async (item: ResourceItem) => {
    const hasAccess = canAccessResource(userTier, item.accessTier);
    if (!hasAccess) {
      setUpgradeTargetTier(item.accessTier);
      return;
    }
    if (!item.url && !item.fileData && item.accessTier !== 'free') {
      try {
        const unlockedUrl = await fetchUnlockedResourceUrl(item.id);
        setPreviewItem({ ...item, url: unlockedUrl });
        return;
      } catch (err: any) {
        showToast('❌ ' + (err?.message || 'Unable to unlock resource'));
        return;
      }
    }
    setPreviewItem(item);
  };

  return (
    <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-6 pb-28 space-y-6 text-left animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigateTo('home')}
            className="w-10 h-10 rounded-2xl bg-surface border border-border flex items-center justify-center hover:bg-surface2 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-ink2" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-display font-black text-ink">
                Organized Resource Library
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange/10 text-orange border border-orange/20">
                Official Materials
              </span>
            </div>
            <p className="text-xs text-ink3 font-medium mt-0.5">
              Explore folders and files organized by CBSE Subject, Chapter, and Tier access level.
            </p>
          </div>
        </div>

        {/* User Tier Status */}
        <div className="bg-surface border border-border px-4 py-2.5 rounded-2xl flex items-center gap-3 self-start sm:self-auto shadow-xs">
          <div>
            <span className="text-[9px] font-black uppercase tracking-wider text-ink3 block">Current Plan</span>
            <div className="flex items-center gap-1.5 font-bold text-xs">
              {userTier === 'free' && <span className="text-ink">Free Scholar</span>}
              {userTier === 'pro' && <span className="text-blue-600 flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Pro Pass</span>}
              {userTier === 'infinity' && <span className="text-purple-600 flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> Infinity VIP</span>}
            </div>
          </div>
          {userTier !== 'infinity' && (
            <button
              onClick={() => navigateTo('subscription')}
              className="px-3 py-1.5 bg-orange hover:bg-orange/95 text-white text-[10px] font-black uppercase tracking-wider rounded-xl cursor-pointer"
            >
              Upgrade
            </button>
          )}
        </div>
      </div>

      {/* Explorer Controls Filter Card */}
      <div className="bg-surface border border-border rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative w-full sm:flex-1">
            <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search resources across all subjects and chapters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink placeholder:text-ink3 focus:outline-hidden focus:border-orange"
            />
          </div>

          {/* Tier Filter */}
          <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
            <span className="text-[10px] font-black uppercase tracking-wider text-ink3 mr-1">Tier:</span>
            {(['all', 'free', 'pro', 'infinity'] as const).map(t => (
              <button
                key={t}
                onClick={() => setSelectedTier(t)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap",
                  selectedTier === t
                    ? t === 'free'
                      ? 'bg-emerald-500 text-white'
                      : t === 'pro'
                        ? 'bg-blue-600 text-white'
                        : t === 'infinity'
                          ? 'bg-purple-600 text-white'
                          : 'bg-ink text-white'
                    : 'bg-surface2 text-ink3 hover:text-ink'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Subject & Chapter Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Subject</label>
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setSelectedChapter('all');
              }}
              className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
            >
              <option value="all">All Subjects (Science, Math, SST, English, etc.)</option>
              {availableSubjects.map(s => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Chapter</label>
            <select
              value={selectedChapter}
              onChange={(e) => setSelectedChapter(e.target.value)}
              disabled={selectedSubject === 'all'}
              className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange disabled:opacity-50"
            >
              <option value="all">All Chapters ({selectedSubject === 'all' ? 'Select subject first' : 'Showing all'})</option>
              {availableChapters.map(ch => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Breadcrumb Path Navigation */}
        <div className="flex items-center gap-2 pt-2 border-t border-border text-xs text-ink3 font-semibold">
          <button
            onClick={() => setCurrentFolderId('root')}
            className={cn(
              "hover:text-orange flex items-center gap-1 cursor-pointer transition-colors",
              currentFolderId === 'root' ? "text-orange font-bold" : "text-ink3"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            Root Library
          </button>

          {activeFolder && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-ink3/40" />
              <span className="text-ink font-bold flex items-center gap-1.5 bg-surface2 px-2.5 py-1 rounded-lg">
                <Folder className="w-3.5 h-3.5 text-orange" />
                {activeFolder.name}
              </span>
            </>
          )}

          {currentFolderId !== 'root' && (
            <button
              onClick={() => setCurrentFolderId('root')}
              className="ml-auto text-[10px] font-black uppercase tracking-wider text-ink3 hover:text-ink flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" /> Back
            </button>
          )}
        </div>
      </div>

      {/* Folders Section */}
      {displayedFolders.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-orange" />
            Curated Folders ({displayedFolders.length})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {displayedFolders.map(folder => {
              const itemsCount = resources.filter(r => r.folderId === folder.id).length;
              return (
                <div
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  className="group bg-surface hover:bg-surface2/60 border border-border hover:border-orange/40 rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between cursor-pointer active:scale-99"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div 
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: folder.color || '#f97316' }}
                      >
                        <Folder className="w-5 h-5 fill-white/20" />
                      </div>
                      <span className="text-[10px] font-mono font-bold bg-surface2 px-2 py-0.5 rounded-md text-ink3">
                        {itemsCount} {itemsCount === 1 ? 'file' : 'files'}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-ink group-hover:text-orange transition-colors line-clamp-1">
                        {folder.name}
                      </h4>
                      {folder.description && (
                        <p className="text-[11px] text-ink3 line-clamp-2 mt-0.5 leading-relaxed">
                          {folder.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 mt-2 border-t border-border flex items-center justify-between text-[10px] text-ink3 font-medium">
                    <span className="capitalize truncate max-w-[120px]">{folder.subject}</span>
                    <span className="text-orange font-bold flex items-center gap-0.5">
                      Open <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Resources Section */}
      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-blue-500" />
          Study Materials ({displayedResources.length})
        </h3>

        {displayedResources.length === 0 ? (
          <div className="bg-surface border border-dashed border-border rounded-3xl p-8 text-center space-y-2">
            <p className="text-xs text-ink3 font-medium">
              No materials match your current subject, chapter, or tier filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayedResources.map(item => {
              const hasAccess = canAccessResource(userTier, item.accessTier);
              return (
                <div
                  key={item.id}
                  className={cn(
                    "bg-surface border rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between space-y-3",
                    hasAccess ? "border-border hover:border-slate-350" : "border-border/70 bg-surface2/30"
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-surface2 flex items-center justify-center shrink-0">
                          {getTypeIcon(item.type)}
                        </div>
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-ink3 px-2 py-0.5 bg-surface2 rounded-md">
                          {item.fileFormat || 'PDF'}
                        </span>
                        {(item.isUploadedFile || item.fileData) && (
                          <span className="text-[9px] font-bold text-orange bg-orange/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Paperclip className="w-2.5 h-2.5" /> Uploaded File
                          </span>
                        )}
                      </div>

                      {/* Tier Pill */}
                      <div>
                        {item.accessTier === 'free' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <Unlock className="w-2.5 h-2.5" /> Free
                          </span>
                        )}
                        {item.accessTier === 'pro' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                            <Zap className="w-2.5 h-2.5" /> Pro Tier
                          </span>
                        )}
                        {item.accessTier === 'infinity' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20 shadow-xs">
                            <Crown className="w-2.5 h-2.5" /> Infinity VIP
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-ink hover:text-orange transition-colors">
                        {item.title}
                      </h4>
                      {item.description && (
                        <p className="text-xs text-ink2 line-clamp-2 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[10px] text-ink3">
                      <span className="bg-surface2 px-2 py-0.5 rounded-md font-medium capitalize">
                        {item.subject} • {item.chapter}
                      </span>
                      {item.fileSize && (
                        <span className="bg-surface2 px-1.5 py-0.5 rounded-md font-mono">
                          {item.fileSize}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Access Button */}
                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                    {hasAccess ? (
                      <>
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Unlocked
                        </span>
                        <button
                          onClick={() => handleResourceClick(item)}
                          className="px-3.5 py-1.5 bg-orange hover:bg-orange/95 text-white text-[10px] font-black uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                        >
                          <Eye className="w-3 h-3" /> View Material
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] font-bold text-ink3 flex items-center gap-1">
                          <Lock className="w-3 h-3 text-amber-500" />
                          {item.accessTier === 'infinity' ? 'Requires Infinity VIP' : 'Requires Pro Pass'}
                        </span>
                        <button
                          onClick={() => handleResourceClick(item)}
                          className={cn(
                            "px-3.5 py-1.5 text-white text-[10px] font-black uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95",
                            item.accessTier === 'infinity'
                              ? "bg-purple-600 hover:bg-purple-700"
                              : "bg-blue-600 hover:bg-blue-700"
                          )}
                        >
                          <Lock className="w-3 h-3" />
                          Unlock
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================= PREVIEW MODAL ======================= */}
      {previewItem && (
        <div 
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPreviewItem(null)}
        >
          <div 
            className="w-full max-w-lg bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 animate-scaleIn"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-orange/10 text-orange rounded-xl">
                  {getTypeIcon(previewItem.type)}
                </span>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-ink3">Study Material</span>
                  <h3 className="text-base font-display font-black text-ink line-clamp-1">{previewItem.title}</h3>
                </div>
              </div>
              <button 
                onClick={() => setPreviewItem(null)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-surface2 text-ink2 rounded-md font-mono">
                  {previewItem.fileFormat || 'PDF'}
                </span>
                <span className="text-[10px] text-ink3 font-medium">
                  {previewItem.fileSize || 'Standard Size'} {previewItem.pages ? `• ${previewItem.pages} Pages` : ''}
                </span>
                <span className="text-[10px] text-ink3 font-medium">
                  By {previewItem.authorName || 'Padhlo Faculty'}
                </span>
              </div>

              {previewItem.description && (
                <div className="p-4 bg-surface2/60 border border-border rounded-2xl space-y-1">
                  <span className="text-[9px] font-black uppercase tracking-widest text-ink3 block">Teacher Guidance</span>
                  <p className="text-xs text-ink2 leading-relaxed font-sans">{previewItem.description}</p>
                </div>
              )}

              {/* Safe document / image preview */}
              <SafeResourcePreview
                title={previewItem.title}
                url={previewItem.url}
                fileData={previewItem.fileData}
                fileFormat={previewItem.fileFormat}
              />

              <div className="pt-4 border-t border-border flex items-center justify-end gap-2">
                <button
                  onClick={() => setPreviewItem(null)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-bold hover:bg-surface2 cursor-pointer"
                >
                  Close
                </button>
                {(previewItem.fileData || previewItem.url) && (
                  <button
                    onClick={() => {
                      try {
                        downloadFile(previewItem.fileData || previewItem.url, previewItem.fileName || `${previewItem.title}.${previewItem.fileFormat?.toLowerCase() || 'pdf'}`);
                      } catch (err: any) {
                        showToast('⚠️ ' + (err?.message || 'Download blocked'));
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-orange/20 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download File
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= TIER UPGRADE MODAL ======================= */}
      {upgradeTargetTier && (
        <div 
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setUpgradeTargetTier(null)}
        >
          <div 
            className="w-full max-w-md bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 animate-scaleIn"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                {upgradeTargetTier === 'infinity' ? (
                  <Crown className="w-5 h-5 text-purple-600" />
                ) : (
                  <Zap className="w-5 h-5 text-blue-600" />
                )}
                <h3 className="text-base font-display font-black text-ink">
                  {upgradeTargetTier === 'infinity' ? 'Infinity VIP Exclusive' : 'Unlock with Pro Pass'}
                </h3>
              </div>
              <button 
                onClick={() => setUpgradeTargetTier(null)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-ink2 leading-relaxed">
                This study resource is reserved for{' '}
                <strong className="capitalize text-ink">
                  {upgradeTargetTier === 'infinity' ? 'Infinity VIP Scholars' : 'Pro Pass Scholars'}
                </strong>.
              </p>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  onClick={() => setUpgradeTargetTier(null)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-bold hover:bg-surface2 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setUpgradeTargetTier(null);
                    navigateTo('subscription');
                  }}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md cursor-pointer",
                    upgradeTargetTier === 'infinity'
                      ? "bg-purple-600 hover:bg-purple-700 shadow-purple-600/20"
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20"
                  )}
                >
                  <ShieldCheck className="w-4 h-4" /> Upgrade Plan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
