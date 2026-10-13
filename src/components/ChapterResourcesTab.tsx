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
  ShieldCheck,
  Tag,
  Paperclip,
  Trash2
} from 'lucide-react';
import { downloadFile } from '../utils/fileStorage';
import { ResourceFolder, ResourceItem, ResourceTier, ResourceType } from '../types';
import { 
  subscribeResourceFolders, 
  subscribeResourceItems,
  deleteResourceItem
} from '../services/resourceService';
import { useAuth, getUserTier, canAccessResource } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Screen } from '../App';

interface ChapterResourcesTabProps {
  subjectKey: string;
  subjectLabel: string;
  chapterName: string;
  navigateTo: (s: Screen, subKey?: string | null, chIdx?: number | null, topic?: string | null, tab?: string | null) => void;
  showToast: (msg: string) => void;
}

export default function ChapterResourcesTab({
  subjectKey,
  subjectLabel,
  chapterName,
  navigateTo,
  showToast
}: ChapterResourcesTabProps) {
  const { profile } = useAuth();
  const userTier = getUserTier(profile);
  const isStaff = profile?.role === 'owner' || profile?.role === 'teacher';

  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null);
  const [upgradeTargetTier, setUpgradeTargetTier] = useState<ResourceTier | null>(null);

  useEffect(() => {
    const unsubF = subscribeResourceFolders((f) => setFolders(f));
    const unsubR = subscribeResourceItems((r) => setResources(r));
    return () => {
      unsubF();
      unsubR();
    };
  }, []);

  // Filter folders matching this subject & chapter
  const relevantFolders = useMemo(() => {
    return folders.filter(f => {
      // Must match subject (or all)
      const matchesSubject = f.subject === 'all' || f.subject === subjectKey;
      if (!matchesSubject) return false;

      // Must match chapter (or all chapters)
      const matchesChapter = f.chapter === 'All Chapters' || f.chapter === chapterName;
      if (!matchesChapter) return false;

      // Hierarchy level
      if (currentFolderId === 'root') {
        if (f.parentFolderId && f.parentFolderId !== 'root') return false;
      } else {
        if (f.parentFolderId !== currentFolderId) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return f.name.toLowerCase().includes(q) || (f.description || '').toLowerCase().includes(q);
      }

      return true;
    });
  }, [folders, subjectKey, chapterName, currentFolderId, searchQuery]);

  // Filter resources matching this subject & chapter
  const relevantResources = useMemo(() => {
    return resources.filter(r => {
      // Must match subject
      const matchesSubject = r.subject === 'all' || r.subject === subjectKey;
      if (!matchesSubject) return false;

      // Must match chapter
      const matchesChapter = r.chapter === 'All Chapters' || r.chapter === chapterName;
      if (!matchesChapter) return false;

      // Folder location
      if (currentFolderId === 'root') {
        if (!searchQuery.trim() && r.folderId && r.folderId !== 'root') {
          return false;
        }
      } else {
        if (r.folderId !== currentFolderId) return false;
      }

      // Type filter
      if (selectedTypeFilter !== 'all' && r.type !== selectedTypeFilter) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = r.title.toLowerCase().includes(q);
        const matchesDesc = (r.description || '').toLowerCase().includes(q);
        const matchesTags = r.tags?.some(t => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesTags) return false;
      }

      return true;
    });
  }, [resources, subjectKey, chapterName, currentFolderId, selectedTypeFilter, searchQuery]);

  const activeFolder = useMemo(() => {
    if (currentFolderId === 'root') return null;
    return folders.find(f => f.id === currentFolderId) || null;
  }, [currentFolderId, folders]);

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

  const handleResourceClick = (item: ResourceItem) => {
    const hasAccess = canAccessResource(userTier, item.accessTier);
    if (hasAccess) {
      setPreviewItem(item);
    } else {
      setUpgradeTargetTier(item.accessTier);
    }
  };

  return (
    <div className="space-y-6 text-left animate-fadeIn">
      {/* Chapter Study Materials Header Banner */}
      <div className="bg-gradient-to-r from-orange/10 via-amber-500/5 to-bg border border-orange/20 rounded-3xl p-6 relative overflow-hidden shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-orange text-white rounded-lg">
                <BookOpen className="w-4 h-4" />
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest text-orange">
                Organized Curriculum Repository
              </span>
            </div>
            <h3 className="text-xl font-black font-display text-ink tracking-tight">
              {chapterName} Study Resources
            </h3>
            <p className="text-xs text-ink2 max-w-xl leading-relaxed">
              Curated CBSE topper notes, formula sheets, marking scheme question banks, and revision guides organized into categorized folders by the VidyPath faculty.
            </p>
          </div>

          {/* User Tier Status Chip */}
          <div className="shrink-0 bg-surface/80 backdrop-blur-xs p-3 rounded-2xl border border-border flex items-center gap-3">
            <div className="space-y-0.5">
              <span className="text-[9px] font-black uppercase tracking-wider text-ink3 block">Your Active Pass</span>
              <div className="flex items-center gap-1.5">
                {userTier === 'free' && (
                  <span className="text-xs font-black text-ink uppercase flex items-center gap-1">
                    <Unlock className="w-3.5 h-3.5 text-emerald-500" /> Free Plan
                  </span>
                )}
                {userTier === 'pro' && (
                  <span className="text-xs font-black text-blue-600 uppercase flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-blue-500" /> Pro Pass
                  </span>
                )}
                {userTier === 'infinity' && (
                  <span className="text-xs font-black text-purple-600 uppercase flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5 text-purple-500" /> Infinity VIP
                  </span>
                )}
              </div>
            </div>
            {userTier !== 'infinity' && (
              <button
                onClick={() => navigateTo('subscription')}
                className="px-3 py-1.5 bg-orange hover:bg-orange/95 text-white text-[10px] font-black uppercase tracking-wider rounded-xl cursor-pointer transition-all shadow-xs"
              >
                Upgrade
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Explorer Filter & Breadcrumb Navigation Bar */}
      <div className="bg-surface border border-border rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-ink3 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search resources, topics, tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface2 border border-border text-xs font-semibold text-ink placeholder:text-ink3 focus:outline-hidden focus:border-orange"
            />
          </div>

          {/* Type Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'notes', label: 'Notes' },
              { id: 'formula_sheet', label: 'Formulas' },
              { id: 'worksheet', label: 'Worksheets' },
              { id: 'practice', label: 'Question Bank' },
              { id: 'video', label: 'Lectures' }
            ].map(typeItem => (
              <button
                key={typeItem.id}
                onClick={() => setSelectedTypeFilter(typeItem.id)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer",
                  selectedTypeFilter === typeItem.id
                    ? "bg-ink text-white"
                    : "bg-surface2 text-ink3 hover:text-ink"
                )}
              >
                {typeItem.label}
              </button>
            ))}
          </div>
        </div>

        {/* Breadcrumb Bar */}
        <div className="flex items-center gap-2 pt-2 border-t border-border text-xs text-ink3 font-semibold">
          <button
            onClick={() => setCurrentFolderId('root')}
            className={cn(
              "hover:text-orange flex items-center gap-1 transition-colors cursor-pointer",
              currentFolderId === 'root' ? "text-orange font-bold" : "text-ink3"
            )}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {subjectLabel}
          </button>

          <ChevronRight className="w-3.5 h-3.5 text-ink3/40" />
          <button
            onClick={() => setCurrentFolderId('root')}
            className={cn(
              "hover:text-orange truncate max-w-[200px] cursor-pointer",
              currentFolderId === 'root' ? "text-ink font-bold" : "text-ink3"
            )}
          >
            {chapterName}
          </button>

          {activeFolder && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-ink3/40" />
              <span className="text-orange font-bold flex items-center gap-1.5 bg-orange/10 px-2 py-0.5 rounded-md truncate max-w-[220px]">
                <Folder className="w-3 h-3 text-orange" />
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

      {/* Folders in this Chapter */}
      {relevantFolders.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-orange" />
            Curated Folders ({relevantFolders.length})
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {relevantFolders.map(folder => {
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
                        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div>
                      <h5 className="font-bold text-sm text-ink group-hover:text-orange transition-colors line-clamp-1">
                        {folder.name}
                      </h5>
                      {folder.description && (
                        <p className="text-[11px] text-ink3 line-clamp-2 mt-0.5 leading-relaxed">
                          {folder.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 mt-2 border-t border-border flex items-center justify-between text-[10px] text-orange font-bold uppercase tracking-wider">
                    <span>Open Folder</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Resource Files List */}
      <div className="space-y-3">
        <h4 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-blue-500" />
          Study Materials & Downloads ({relevantResources.length})
        </h4>

        {relevantResources.length === 0 ? (
          <div className="bg-surface border border-dashed border-border rounded-2xl p-8 text-center space-y-2">
            <p className="text-xs text-ink3 font-medium">
              No materials match your selected filters in this folder.
            </p>
            {currentFolderId !== 'root' && (
              <button
                onClick={() => setCurrentFolderId('root')}
                className="text-xs font-bold text-orange hover:underline cursor-pointer"
              >
                ← Return to Chapter Main Directory
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {relevantResources.map(item => {
              const hasAccess = canAccessResource(userTier, item.accessTier);
              return (
                <div
                  key={item.id}
                  className={cn(
                    "bg-surface border rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between space-y-3",
                    hasAccess 
                      ? "border-border hover:border-slate-350 dark:hover:border-slate-700" 
                      : "border-border/80 bg-surface2/30"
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
                      <h5 className="font-bold text-sm text-ink hover:text-orange transition-colors">
                        {item.title}
                      </h5>
                      {item.description && (
                        <p className="text-xs text-ink2 line-clamp-2 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Metadata tags */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {item.fileSize && (
                        <span className="text-[10px] text-ink3 font-mono bg-surface2 px-1.5 py-0.5 rounded-md">
                          {item.fileSize}
                        </span>
                      )}
                      {item.pages && (
                        <span className="text-[10px] text-ink3 font-mono bg-surface2 px-1.5 py-0.5 rounded-md">
                          {item.pages} {item.pages === 1 ? 'page' : 'pages'}
                        </span>
                      )}
                      {item.tags?.slice(0, 2).map(tag => (
                        <span key={tag} className="text-[10px] text-ink3 bg-surface2 px-2 py-0.5 rounded-md">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Access Action Button */}
                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                    {hasAccess ? (
                      <>
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Unlocked
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleResourceClick(item)}
                            className="px-3.5 py-1.5 bg-orange hover:bg-orange/95 text-white text-[10px] font-black uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                          >
                            <Eye className="w-3 h-3" /> View Material
                          </button>
                          {isStaff && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                try {
                                  await deleteResourceItem(item.id);
                                  showToast(`🗑️ Resource "${item.title}" deleted.`);
                                } catch (err: any) {
                                  showToast(`❌ Failed to delete: ${err.message}`);
                                }
                              }}
                              className="p-1.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                              title="Delete Resource"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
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

      {/* ======================= MODAL: RESOURCE VIEWER ======================= */}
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

              {previewItem.tags && previewItem.tags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {previewItem.tags.map(t => (
                    <span key={t} className="text-[10px] text-orange bg-orange/10 font-bold px-2.5 py-0.5 rounded-full">
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              {/* Embedded Document / Image preview if uploaded */}
              {(previewItem.fileData || previewItem.url?.startsWith('data:image')) && (
                <div className="rounded-2xl border border-border overflow-hidden bg-black/5 p-2 flex items-center justify-center">
                  {previewItem.url?.startsWith('data:image') || previewItem.fileData?.startsWith('data:image') ? (
                    <img
                      src={previewItem.fileData || previewItem.url}
                      alt={previewItem.title}
                      className="max-h-[380px] max-w-full rounded-xl object-contain shadow-sm"
                    />
                  ) : (
                    <iframe
                      src={previewItem.fileData || previewItem.url}
                      className="w-full h-[400px] rounded-xl border-none bg-white"
                      title={previewItem.title}
                      sandbox="allow-scripts allow-same-origin allow-downloads"
                      referrerPolicy="no-referrer"
                    />
                  )}
                </div>
              )}

              <div className="pt-4 border-t border-border flex items-center justify-end gap-2">
                <button
                  onClick={() => setPreviewItem(null)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-bold hover:bg-surface2 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => downloadFile(previewItem.fileData || previewItem.url, previewItem.fileName || `${previewItem.title}.${previewItem.fileFormat?.toLowerCase() || 'pdf'}`)}
                  className="px-5 py-2.5 rounded-xl bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-orange/20 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download File
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= MODAL: TIER UPGRADE PROMPT ======================= */}
      {upgradeTargetTier && (
        <div 
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setUpgradeTargetTier(null)}
        >
          <div 
            className="w-full max-w-md bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 animate-scaleIn relative overflow-hidden"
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
                This study material has been restricted by the academic administration to{' '}
                <strong className="capitalize text-ink">
                  {upgradeTargetTier === 'infinity' ? 'Infinity VIP Scholars' : 'Pro Pass Scholars'}
                </strong>.
              </p>

              <div className={cn(
                "p-4 rounded-2xl border space-y-2",
                upgradeTargetTier === 'infinity' 
                  ? "bg-purple-500/10 border-purple-500/20" 
                  : "bg-blue-500/10 border-blue-500/20"
              )}>
                <span className="text-[10px] font-black uppercase tracking-wider block text-ink">
                  {upgradeTargetTier === 'infinity' ? 'Infinity VIP Benefits:' : 'Pro Pass Benefits:'}
                </span>
                <ul className="text-xs text-ink2 space-y-1.5 font-medium">
                  {upgradeTargetTier === 'infinity' ? (
                    <>
                      <li className="flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>All CBSE 2026 Predicted Board Paper leaks</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>State Toppers' 100/100 Handwritten answer copies</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>Priority 1-on-1 AI Doubt clearance & grading</span>
                      </li>
                    </>
                  ) : (
                    <>
                      <li className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Complete Top 50 repeated board questions & marking schemes</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>NCERT Exemplar step-by-step theorem proofs</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Unlimited VidyaGuru AI Doubt assistance</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  onClick={() => setUpgradeTargetTier(null)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-bold hover:bg-surface2 cursor-pointer"
                >
                  Maybe Later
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
                  <ShieldCheck className="w-4 h-4" /> View Subscription Plans
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
