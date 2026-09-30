/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  FolderPlus, 
  FilePlus, 
  Folder, 
  FileText, 
  Trash2, 
  Edit3, 
  ExternalLink, 
  Lock, 
  Unlock, 
  Sparkles, 
  Search, 
  Filter, 
  CheckCircle, 
  Layers, 
  Download, 
  ChevronRight, 
  Video, 
  Calculator, 
  BookOpen, 
  HelpCircle, 
  Plus, 
  X, 
  Eye, 
  EyeOff, 
  Tag, 
  FolderOpen,
  ArrowLeft,
  ShieldAlert,
  Zap,
  Crown,
  UploadCloud,
  FileUp,
  Paperclip,
  Check
} from 'lucide-react';
import { SUBJECTS, CLASS_SUBJECTS } from '../constants';
import { ResourceFolder, ResourceItem, ResourceTier, ResourceType } from '../types';
import { 
  subscribeResourceFolders, 
  subscribeResourceItems, 
  saveFolder, 
  deleteFolder, 
  saveResourceItem, 
  deleteResourceItem,
  DEFAULT_RESOURCE_FOLDERS,
  DEFAULT_RESOURCE_ITEMS
} from '../services/resourceService';
import { downloadFile, formatBytes } from '../utils/fileStorage';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface AdminResourceManagerProps {
  showToast: (msg: string) => void;
}

export default function AdminResourceManager({ showToast }: AdminResourceManagerProps) {
  const { user, profile, selectedClass } = useAuth();

  const [folders, setFolders] = useState<ResourceFolder[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  
  // Navigation / Filter states
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>('all');
  const [selectedChapterName, setSelectedChapterName] = useState<string>('all');
  const [selectedTierFilter, setSelectedTierFilter] = useState<'all' | ResourceTier>('all');
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [showFolderModal, setShowFolderModal] = useState<boolean>(false);
  const [showFileModal, setShowFileModal] = useState<boolean>(false);
  const [previewFile, setPreviewFile] = useState<ResourceItem | null>(null);

  // Edit states
  const [editingFolder, setEditingFolder] = useState<ResourceFolder | null>(null);
  const [editingFile, setEditingFile] = useState<ResourceItem | null>(null);

  // Folder Form states
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [folderSubject, setFolderSubject] = useState('science');
  const [folderChapter, setFolderChapter] = useState('All Chapters');
  const [folderColor, setFolderColor] = useState('#f97316');

  // File Form states - Direct Device Upload
  const [uploadMode, setUploadMode] = useState<'upload' | 'url'>('upload');
  const [uploadedFileData, setUploadedFileData] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileMime, setUploadedFileMime] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessingFile, setIsProcessingFile] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileTitle, setFileTitle] = useState('');
  const [fileDesc, setFileDesc] = useState('');
  const [fileType, setFileType] = useState<ResourceType>('notes');
  const [fileFormat, setFileFormat] = useState('PDF');
  const [fileUrl, setFileUrl] = useState('');
  const [fileSubject, setFileSubject] = useState('science');
  const [fileChapter, setFileChapter] = useState('All Chapters');
  const [fileFolderId, setFileFolderId] = useState('root');
  const [fileTier, setFileTier] = useState<ResourceTier>('free');
  const [fileSize, setFileSize] = useState('');
  const [filePages, setFilePages] = useState<number | ''>('');
  const [fileTags, setFileTags] = useState('');

  // Subscribe to real-time resources & folders
  useEffect(() => {
    const unsubFolders = subscribeResourceFolders((f) => setFolders(f));
    const unsubResources = subscribeResourceItems((r) => setResources(r));
    return () => {
      unsubFolders();
      unsubResources();
    };
  }, []);

  // Get active subjects list for the selected class as an array
  const availableSubjects = useMemo(() => {
    const subsObj = CLASS_SUBJECTS[selectedClass] || SUBJECTS;
    return Object.values(subsObj);
  }, [selectedClass]);

  // Dynamic chapters list for selected subject in folder form
  const folderAvailableChapters = useMemo(() => {
    if (folderSubject === 'all') return ['All Chapters'];
    const sub = availableSubjects.find(s => s.key === folderSubject);
    return ['All Chapters', ...(sub?.chapters.map(c => c.name) || [])];
  }, [folderSubject, availableSubjects]);

  // Dynamic chapters list for selected subject in file form
  const fileAvailableChapters = useMemo(() => {
    if (fileSubject === 'all') return ['All Chapters'];
    const sub = availableSubjects.find(s => s.key === fileSubject);
    return ['All Chapters', ...(sub?.chapters.map(c => c.name) || [])];
  }, [fileSubject, availableSubjects]);

  // Dynamic chapters list for header filter
  const filterChapters = useMemo(() => {
    if (selectedSubjectKey === 'all') return [];
    const sub = availableSubjects.find(s => s.key === selectedSubjectKey);
    return sub?.chapters.map(c => c.name) || [];
  }, [selectedSubjectKey, availableSubjects]);

  // Currently active folder object
  const activeFolder = useMemo(() => {
    if (currentFolderId === 'root') return null;
    return folders.find(f => f.id === currentFolderId) || null;
  }, [currentFolderId, folders]);

  // Clean filename to human readable title
  const cleanFileNameToTitle = (filename: string): string => {
    const base = filename.replace(/\.[^/.]+$/, "");
    const spaced = base.replace(/[-_.]+/g, " ").trim();
    return spaced
      .split(' ')
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  };

  // Process file upload from device with cybersecurity validation
  const handleProcessFile = (file: File) => {
    if (!file) return;

    // Security: Block executable and script files that could execute malicious code (Stored XSS)
    const fileNameLower = file.name.toLowerCase();
    const dangerousExtensions = ['.html', '.htm', '.svg', '.exe', '.js', '.jsx', '.ts', '.tsx', '.sh', '.bat', '.cmd', '.php', '.py', '.vbs', '.apk'];
    const isDangerous = dangerousExtensions.some(ext => fileNameLower.endsWith(ext));
    
    if (isDangerous) {
      showToast('⚠️ Security Block: Script, HTML, and executable files are not permitted.');
      return;
    }

    // Allowed study resource extensions
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt', '.ppt', '.pptx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.mov', '.mp3', '.zip'];
    const isAllowed = allowedExtensions.some(ext => fileNameLower.endsWith(ext));
    if (!isAllowed) {
      showToast('⚠️ Unsupported file type. Please upload PDF, Document, Image, or Video files.');
      return;
    }

    if (file.size > 45 * 1024 * 1024) {
      showToast('⚠️ File is too large. Max size is 45MB.');
      return;
    }

    setIsProcessingFile(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      const result = e.target?.result as string;
      setUploadedFileData(result);
      setUploadedFileName(file.name);
      setUploadedFileMime(file.type || 'application/octet-stream');
      
      const humanSize = formatBytes(file.size);
      setUploadedFileSize(humanSize);
      setFileSize(humanSize);

      // Extract file format extension
      const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
      setFileFormat(ext);

      // Auto-set title if blank
      if (!fileTitle.trim()) {
        setFileTitle(cleanFileNameToTitle(file.name));
      }

      // Auto-select type
      const lower = file.name.toLowerCase();
      if (lower.includes('formula') || lower.includes('cheat_sheet')) {
        setFileType('formula_sheet');
      } else if (lower.includes('worksheet') || lower.includes('practice') || lower.includes('test')) {
        setFileType('worksheet');
      } else if (lower.includes('pyq') || lower.includes('question')) {
        setFileType('practice');
      } else if (ext === 'MP4' || ext === 'MOV' || ext === 'MKV' || file.type.startsWith('video/')) {
        setFileType('video');
      } else if (ext === 'DOC' || ext === 'DOCX' || ext === 'TXT') {
        setFileType('document');
      } else {
        setFileType('notes');
      }

      setIsProcessingFile(false);
      if (file.size > 750 * 1024) {
        showToast(`📎 Uploaded "${file.name}" (${humanSize}). Saved to local fast storage.`);
      } else {
        showToast(`📎 Uploaded "${file.name}" (${humanSize})`);
      }
    };

    reader.onerror = () => {
      setIsProcessingFile(false);
      showToast('❌ Failed to read file. Please try again.');
    };

    reader.readAsDataURL(file);
  };

  // Filtered folders
  const displayedFolders = useMemo(() => {
    return folders.filter(folder => {
      if (currentFolderId !== 'root') {
        if (folder.parentFolderId !== currentFolderId) return false;
      } else {
        if (folder.parentFolderId && folder.parentFolderId !== 'root') return false;
      }

      if (selectedSubjectKey !== 'all' && folder.subject !== 'all' && folder.subject !== selectedSubjectKey) {
        return false;
      }

      if (selectedChapterName !== 'all' && folder.chapter !== 'All Chapters' && folder.chapter !== selectedChapterName) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = folder.name.toLowerCase().includes(q);
        const matchesDesc = (folder.description || '').toLowerCase().includes(q);
        if (!matchesName && !matchesDesc) return false;
      }

      return true;
    });
  }, [folders, currentFolderId, selectedSubjectKey, selectedChapterName, searchQuery]);

  // Filtered resource items
  const displayedResources = useMemo(() => {
    return resources.filter(res => {
      if (currentFolderId === 'root') {
        if (!searchQuery.trim() && res.folderId && res.folderId !== 'root') {
          return false;
        }
      } else {
        if (res.folderId !== currentFolderId) return false;
      }

      if (selectedSubjectKey !== 'all' && res.subject !== 'all' && res.subject !== selectedSubjectKey) {
        return false;
      }

      if (selectedChapterName !== 'all' && res.chapter !== 'All Chapters' && res.chapter !== selectedChapterName) {
        return false;
      }

      if (selectedTierFilter !== 'all' && res.accessTier !== selectedTierFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = res.title.toLowerCase().includes(q);
        const matchesDesc = (res.description || '').toLowerCase().includes(q);
        const matchesTag = res.tags?.some(t => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesTag) return false;
      }

      return true;
    });
  }, [resources, currentFolderId, selectedSubjectKey, selectedChapterName, selectedTierFilter, searchQuery]);

  // Metrics summary
  const counts = useMemo(() => {
    const total = resources.length;
    const free = resources.filter(r => r.accessTier === 'free').length;
    const pro = resources.filter(r => r.accessTier === 'pro').length;
    const infinity = resources.filter(r => r.accessTier === 'infinity').length;
    const folderCount = folders.length;
    return { total, free, pro, infinity, folderCount };
  }, [resources, folders]);

  // Reset folder modal
  const openNewFolderModal = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderDesc('');
    setFolderSubject(selectedSubjectKey === 'all' ? 'science' : selectedSubjectKey);
    setFolderChapter(selectedChapterName === 'all' ? 'All Chapters' : selectedChapterName);
    setFolderColor('#f97316');
    setShowFolderModal(true);
  };

  const openEditFolderModal = (f: ResourceFolder) => {
    setEditingFolder(f);
    setFolderName(f.name);
    setFolderDesc(f.description || '');
    setFolderSubject(f.subject);
    setFolderChapter(f.chapter);
    setFolderColor(f.color || '#f97316');
    setShowFolderModal(true);
  };

  // Reset file modal
  const openNewFileModal = () => {
    setEditingFile(null);
    setUploadMode('upload');
    setUploadedFileData(null);
    setUploadedFileName('');
    setUploadedFileMime('');
    setUploadedFileSize('');
    setFileTitle('');
    setFileDesc('');
    setFileType('notes');
    setFileFormat('PDF');
    setFileUrl('');
    setFileSubject(selectedSubjectKey === 'all' ? 'science' : selectedSubjectKey);
    setFileChapter(selectedChapterName === 'all' ? 'All Chapters' : selectedChapterName);
    setFileFolderId(currentFolderId);
    setFileTier('free');
    setFileSize('');
    setFilePages('');
    setFileTags('');
    setShowFileModal(true);
  };

  const openEditFileModal = (item: ResourceItem) => {
    setEditingFile(item);
    setFileTitle(item.title);
    setFileDesc(item.description || '');
    setFileType(item.type);
    setFileFormat(item.fileFormat || 'PDF');
    setFileUrl(item.url || '');
    setFileSubject(item.subject);
    setFileChapter(item.chapter);
    setFileFolderId(item.folderId || 'root');
    setFileTier(item.accessTier);
    setFileSize(item.fileSize || '');
    setFilePages(item.pages || '');
    setFileTags(item.tags?.join(', ') || '');

    if (item.fileData || item.isUploadedFile) {
      setUploadMode('upload');
      setUploadedFileData(item.fileData || null);
      setUploadedFileName(item.fileName || `${item.title}.${item.fileFormat?.toLowerCase() || 'pdf'}`);
      setUploadedFileMime(item.mimeType || '');
      setUploadedFileSize(item.fileSize || '');
    } else {
      setUploadMode('url');
      setUploadedFileData(null);
      setUploadedFileName('');
    }

    setShowFileModal(true);
  };

  // Handle Save Folder
  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) {
      showToast('⚠️ Folder name is required');
      return;
    }

    const folderData: ResourceFolder = {
      id: editingFolder ? editingFolder.id : `folder_${Date.now()}`,
      name: folderName.trim(),
      description: folderDesc.trim(),
      subject: folderSubject,
      chapter: folderChapter,
      color: folderColor,
      parentFolderId: currentFolderId === 'root' ? 'root' : currentFolderId,
      createdAt: editingFolder ? editingFolder.createdAt : new Date().toISOString(),
      createdBy: profile?.name || user?.displayName || 'Admin'
    };

    try {
      await saveFolder(folderData);
      showToast(`📁 Folder "${folderData.name}" saved!`);
      setShowFolderModal(false);
    } catch (err: any) {
      showToast(`❌ Error: ${err.message}`);
    }
  };

  // Handle Delete Folder
  const handleDeleteFolder = async (folderId: string, folderNameStr: string) => {
    if (!window.confirm(`Are you sure you want to delete folder "${folderNameStr}"? Items inside will remain accessible.`)) {
      return;
    }
    try {
      await deleteFolder(folderId);
      showToast(`Deleted folder "${folderNameStr}"`);
      if (currentFolderId === folderId) {
        setCurrentFolderId('root');
      }
    } catch (err: any) {
      showToast(`❌ Error: ${err.message}`);
    }
  };

  // Handle Save File
  const handleSaveFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileTitle.trim()) {
      showToast('⚠️ Resource title is required');
      return;
    }

    const isDirectUpload = uploadMode === 'upload' && !!uploadedFileData;
    const finalUrl = isDirectUpload ? uploadedFileData : fileUrl.trim();

    if (!finalUrl && !editingFile?.fileData && !editingFile?.url) {
      showToast(uploadMode === 'upload' ? '⚠️ Please choose or drop a file to upload from your device' : '⚠️ Please enter a file link');
      return;
    }

    const tagsArray = fileTags
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    const itemData: ResourceItem = {
      id: editingFile ? editingFile.id : `res_${Date.now()}`,
      title: fileTitle.trim(),
      description: fileDesc.trim(),
      type: fileType,
      fileFormat: fileFormat.toUpperCase(),
      url: finalUrl || editingFile?.url || '',
      fileName: uploadedFileName || editingFile?.fileName || undefined,
      fileData: uploadedFileData || editingFile?.fileData || undefined,
      mimeType: uploadedFileMime || editingFile?.mimeType || undefined,
      isUploadedFile: isDirectUpload || !!editingFile?.isUploadedFile,
      folderId: fileFolderId,
      subject: fileSubject,
      chapter: fileChapter,
      accessTier: fileTier,
      fileSize: fileSize.trim() || uploadedFileSize || undefined,
      pages: filePages ? Number(filePages) : undefined,
      tags: tagsArray.length > 0 ? tagsArray : undefined,
      authorId: user?.uid || 'admin',
      authorName: profile?.name || user?.displayName || 'Educator Admin',
      createdAt: editingFile ? editingFile.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      downloadsCount: editingFile?.downloadsCount || 0
    };

    try {
      await saveResourceItem(itemData);
      showToast(`📄 Uploaded "${itemData.title}" with ${itemData.accessTier.toUpperCase()} access!`);
      setShowFileModal(false);
    } catch (err: any) {
      showToast(`❌ Error: ${err.message}`);
    }
  };

  // Handle Delete File
  const handleDeleteFile = async (itemId: string, itemTitle: string) => {
    if (!window.confirm(`Delete resource "${itemTitle}"?`)) {
      return;
    }
    try {
      await deleteResourceItem(itemId);
      showToast(`Deleted resource "${itemTitle}"`);
    } catch (err: any) {
      showToast(`❌ Error: ${err.message}`);
    }
  };

  // Helper for type icons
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

  // Helper for tier badge
  const renderTierBadge = (tier: ResourceTier) => {
    switch (tier) {
      case 'free':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <Unlock className="w-2.5 h-2.5" /> Free
          </span>
        );
      case 'pro':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
            <Zap className="w-2.5 h-2.5" /> Pro Tier
          </span>
        );
      case 'infinity':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20 shadow-xs">
            <Crown className="w-2.5 h-2.5 text-purple-600" /> Infinity VIP
          </span>
        );
    }
  };

  // Seed sample materials if empty
  const handleSeedDefaults = async () => {
    try {
      for (const f of DEFAULT_RESOURCE_FOLDERS) {
        await saveFolder(f);
      }
      for (const r of DEFAULT_RESOURCE_ITEMS) {
        await saveResourceItem(r);
      }
      showToast('🎉 Seeded standard CBSE study resources across Free, Pro, and Infinity tiers!');
    } catch (e: any) {
      showToast(`Error seeding: ${e.message}`);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Banner & Quick Metrics */}
      <div className="bg-surface border border-border rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-orange/10 text-orange rounded-xl">
                <FolderOpen className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-xl font-display font-black text-ink">
                  Admin Resource & Upload Manager
                </h2>
                <p className="text-xs text-ink3 font-medium">
                  Directly upload files (PDFs, worksheets, diagrams, notes) and organize into Subject & Chapter folders for <span className="font-bold text-emerald-600">Free</span>, <span className="font-bold text-blue-600">Pro</span>, and <span className="font-bold text-purple-600">Infinity</span> scholars.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={openNewFolderModal}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-surface2 hover:bg-surface border border-border hover:border-orange text-ink text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <FolderPlus className="w-4 h-4 text-orange" />
              New Folder
            </button>
            <button
              onClick={openNewFileModal}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-orange/20 cursor-pointer active:scale-95"
            >
              <FileUp className="w-4 h-4" />
              Upload Resource File
            </button>
          </div>
        </div>

        {/* Tier Stats Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-border">
          <div className="bg-surface2/60 p-3 rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase tracking-wider text-ink3 block">Total Folders</span>
            <span className="text-xl font-black text-ink font-mono">{counts.folderCount}</span>
          </div>
          <div className="bg-surface2/60 p-3 rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase tracking-wider text-ink3 block">Total Materials</span>
            <span className="text-xl font-black text-ink font-mono">{counts.total}</span>
          </div>
          <div className="bg-emerald-500/5 p-3 rounded-2xl border border-emerald-500/20">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">🟢 Free Access</span>
            <span className="text-xl font-black text-emerald-600 font-mono">{counts.free}</span>
          </div>
          <div className="bg-blue-500/5 p-3 rounded-2xl border border-blue-500/20">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 block">🔵 Pro Tier</span>
            <span className="text-xl font-black text-blue-600 font-mono">{counts.pro}</span>
          </div>
          <div className="bg-purple-500/5 p-3 rounded-2xl border border-purple-500/20">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-400 block">🟣 Infinity VIP</span>
            <span className="text-xl font-black text-purple-600 font-mono">{counts.infinity}</span>
          </div>
        </div>
      </div>

      {/* Control Filter Bar */}
      <div className="bg-surface border border-border rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search resource titles, uploaded files, tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink placeholder:text-ink3 focus:outline-hidden focus:border-orange transition-all"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink3 hover:text-ink text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Tier Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-ink3 mr-1">Tier:</span>
            {(['all', 'free', 'pro', 'infinity'] as const).map(t => (
              <button
                key={t}
                onClick={() => setSelectedTierFilter(t)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer",
                  selectedTierFilter === t
                    ? t === 'free'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : t === 'pro'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : t === 'infinity'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'bg-ink text-white shadow-xs'
                    : 'bg-surface2 text-ink3 hover:text-ink hover:bg-surface2/80'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Subject & Chapter Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Filter by Subject</label>
            <select
              value={selectedSubjectKey}
              onChange={(e) => {
                setSelectedSubjectKey(e.target.value);
                setSelectedChapterName('all');
              }}
              className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
            >
              <option value="all">All Subjects (Science, Math, SST, English, etc.)</option>
              {availableSubjects.map(sub => (
                <option key={sub.key} value={sub.key}>{sub.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Filter by Chapter</label>
            <select
              value={selectedChapterName}
              onChange={(e) => setSelectedChapterName(e.target.value)}
              disabled={selectedSubjectKey === 'all'}
              className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange disabled:opacity-50"
            >
              <option value="all">All Chapters ({selectedSubjectKey === 'all' ? 'Select a subject first' : 'Showing all'})</option>
              {filterChapters.map(ch => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 pt-2 border-t border-border text-xs text-ink3 font-semibold">
          <button
            onClick={() => setCurrentFolderId('root')}
            className={cn(
              "hover:text-orange flex items-center gap-1 cursor-pointer transition-colors",
              currentFolderId === 'root' ? "text-orange font-bold" : "text-ink3"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            Root Explorer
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
              <ArrowLeft className="w-3 h-3" /> Back to Root
            </button>
          )}
        </div>
      </div>

      {/* Explorer: Folders Grid */}
      {displayedFolders.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5 text-orange" />
              Folders ({displayedFolders.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {displayedFolders.map(folder => {
              const itemsInFolder = resources.filter(r => r.folderId === folder.id).length;
              return (
                <div
                  key={folder.id}
                  className="group bg-surface hover:bg-surface2/50 border border-border hover:border-orange/40 rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between cursor-pointer"
                  onClick={() => setCurrentFolderId(folder.id)}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div 
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: folder.color || '#f97316' }}
                      >
                        <Folder className="w-5 h-5 fill-white/20" />
                      </div>

                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openEditFolderModal(folder)}
                          title="Edit Folder"
                          className="p-1.5 rounded-lg text-ink3 hover:text-ink hover:bg-surface3 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteFolder(folder.id, folder.name)}
                          title="Delete Folder"
                          className="p-1.5 rounded-lg text-ink3 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-ink group-hover:text-orange transition-colors line-clamp-1">
                        {folder.name}
                      </h4>
                      {folder.description && (
                        <p className="text-[11px] text-ink3 line-clamp-2 mt-0.5">
                          {folder.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 mt-2 border-t border-border flex items-center justify-between text-[10px] text-ink3 font-semibold">
                    <span className="capitalize text-ink2 truncate max-w-[130px]">
                      {folder.subject === 'all' ? 'All Subjects' : folder.subject} • {folder.chapter}
                    </span>
                    <span className="font-mono bg-surface2 px-2 py-0.5 rounded-md font-bold">
                      {itemsInFolder} {itemsInFolder === 1 ? 'file' : 'files'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Explorer: Files / Resources Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-widest text-ink3 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-blue-500" />
            Uploaded Resources & Materials ({displayedResources.length})
          </h3>

          {displayedResources.length === 0 && displayedFolders.length === 0 && (
            <button
              onClick={handleSeedDefaults}
              className="text-[10px] font-black uppercase tracking-wider text-orange hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" /> Populate Sample Materials
            </button>
          )}
        </div>

        {displayedResources.length === 0 ? (
          <div className="bg-surface border border-dashed border-border rounded-3xl p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-orange/10 text-orange flex items-center justify-center mx-auto">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-ink">No resources uploaded yet</h4>
              <p className="text-xs text-ink3 max-w-sm mx-auto">
                Upload your files directly from your computer or drop them into folders.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={openNewFileModal}
                className="px-4 py-2 bg-orange text-white text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer hover:bg-orange/95 flex items-center gap-1.5 shadow-md shadow-orange/20"
              >
                <FileUp className="w-4 h-4" /> Upload Resource File
              </button>
              <button
                onClick={handleSeedDefaults}
                className="px-4 py-2 bg-surface2 text-ink text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer hover:bg-surface3 border border-border"
              >
                Seed Sample Materials
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayedResources.map(item => {
              const parentFolder = folders.find(f => f.id === item.folderId);
              const isDirectUpload = !!item.fileData || !!item.isUploadedFile;
              return (
                <div
                  key={item.id}
                  className="bg-surface border border-border hover:border-slate-350 dark:hover:border-slate-700 rounded-2xl p-4 transition-all shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="w-8 h-8 rounded-xl bg-surface2 flex items-center justify-center shrink-0">
                          {getTypeIcon(item.type)}
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-ink3 px-2 py-0.5 bg-surface2 rounded-md font-mono">
                          {item.fileFormat || 'PDF'}
                        </span>
                        {renderTierBadge(item.accessTier)}
                        {isDirectUpload && (
                          <span className="text-[9px] font-bold text-orange bg-orange/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Paperclip className="w-2.5 h-2.5" /> Uploaded File
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setPreviewFile(item)}
                          title="Preview Resource"
                          className="p-1.5 rounded-lg text-ink3 hover:text-ink hover:bg-surface2 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEditFileModal(item)}
                          title="Edit Resource"
                          className="p-1.5 rounded-lg text-ink3 hover:text-ink hover:bg-surface2 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteFile(item.id, item.title)}
                          title="Delete Resource"
                          className="p-1.5 rounded-lg text-ink3 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-ink hover:text-orange transition-colors">
                        {item.title}
                      </h4>
                      {item.fileName && (
                        <p className="text-[11px] font-mono text-ink3 flex items-center gap-1 mt-0.5">
                          <Paperclip className="w-3 h-3 text-ink3/60" /> {item.fileName}
                        </p>
                      )}
                      {item.description && (
                        <p className="text-xs text-ink2 line-clamp-2 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Metadata tags */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {parentFolder && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-ink3 bg-surface2 px-2 py-0.5 rounded-md font-medium">
                          <Folder className="w-2.5 h-2.5 text-orange" />
                          {parentFolder.name}
                        </span>
                      )}
                      <span className="text-[10px] text-ink3 bg-surface2 px-2 py-0.5 rounded-md font-medium capitalize">
                        {item.subject === 'all' ? 'All Subjects' : item.subject}
                      </span>
                      {item.chapter && item.chapter !== 'All Chapters' && (
                        <span className="text-[10px] text-ink3 bg-surface2 px-2 py-0.5 rounded-md font-medium truncate max-w-[150px]">
                          {item.chapter}
                        </span>
                      )}
                      {item.fileSize && (
                        <span className="text-[10px] text-ink3 font-mono bg-surface2 px-1.5 py-0.5 rounded-md">
                          {item.fileSize}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions & Target Tier details */}
                  <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                    <span className="text-[10px] font-semibold text-ink3">
                      Target: <strong className="capitalize text-ink">{item.accessTier}</strong> Users
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => downloadFile(item.fileData || item.url, item.fileName || `${item.title}.${item.fileFormat?.toLowerCase() || 'pdf'}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface2 hover:bg-orange hover:text-white text-ink text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> Download
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================= MODAL: CREATE / EDIT FOLDER ======================= */}
      {showFolderModal && (
        <div 
          className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowFolderModal(false)}
        >
          <div 
            className="w-full max-w-lg bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-orange" />
                <h3 className="text-base font-display font-black text-ink">
                  {editingFolder ? 'Edit Folder' : 'Create New Folder'}
                </h3>
              </div>
              <button 
                onClick={() => setShowFolderModal(false)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFolder} className="space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Folder Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CBSE 2026 Sample Solutions, Topper Notes"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Folder Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description of what files are organized inside..."
                  value={folderDesc}
                  onChange={(e) => setFolderDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Target Subject</label>
                  <select
                    value={folderSubject}
                    onChange={(e) => {
                      setFolderSubject(e.target.value);
                      setFolderChapter('All Chapters');
                    }}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    <option value="all">All Subjects (General)</option>
                    {availableSubjects.map(s => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Target Chapter</label>
                  <select
                    value={folderChapter}
                    onChange={(e) => setFolderChapter(e.target.value)}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    {folderAvailableChapters.map(ch => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Folder Accent Color</label>
                <div className="flex items-center gap-2">
                  {['#f97316', '#0284c7', '#10b981', '#8b5cf6', '#ec4899', '#eab308'].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFolderColor(c)}
                      className={cn(
                        "w-7 h-7 rounded-xl transition-all cursor-pointer",
                        folderColor === c ? "ring-2 ring-ink ring-offset-2 scale-110" : "opacity-80 hover:opacity-100"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-black uppercase tracking-wider hover:bg-surface2 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-orange/20 cursor-pointer"
                >
                  {editingFolder ? 'Update Folder' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================= MODAL: CREATE / EDIT FILE WITH DIRECT UPLOAD ======================= */}
      {showFileModal && (
        <div 
          className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowFileModal(false)}
        >
          <div 
            className="w-full max-w-xl bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FileUp className="w-5 h-5 text-orange" />
                <h3 className="text-base font-display font-black text-ink">
                  {editingFile ? 'Edit Resource' : 'Upload Resource File'}
                </h3>
              </div>
              <button 
                onClick={() => setShowFileModal(false)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFile} className="space-y-4">
              
              {/* FILE UPLOAD DROPZONE (PRIMARY) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 block">
                    Upload Resource Material *
                  </label>
                  <div className="flex items-center gap-1 bg-surface2 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setUploadMode('upload')}
                      className={cn(
                        "px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer",
                        uploadMode === 'upload' ? "bg-orange text-white shadow-xs" : "text-ink3 hover:text-ink"
                      )}
                    >
                      📁 Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadMode('url')}
                      className={cn(
                        "px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer",
                        uploadMode === 'url' ? "bg-orange text-white shadow-xs" : "text-ink3 hover:text-ink"
                      )}
                    >
                      🔗 Paste Link
                    </button>
                  </div>
                </div>

                {uploadMode === 'upload' ? (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt,.md"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleProcessFile(file);
                      }}
                      className="hidden"
                    />

                    {uploadedFileData ? (
                      <div className="p-4 bg-emerald-500/10 border-2 border-emerald-500/30 rounded-2xl flex items-center justify-between gap-3 animate-fadeIn">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-500 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Check className="w-2.5 h-2.5" /> File Loaded
                              </span>
                              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                {uploadedFileSize}
                              </span>
                            </div>
                            <h5 className="font-bold text-xs text-ink truncate mt-0.5" title={uploadedFileName}>
                              {uploadedFileName}
                            </h5>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-surface2 text-xs font-bold text-ink cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedFileData(null);
                              setUploadedFileName('');
                              setUploadedFileSize('');
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className="p-1.5 rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer"
                            title="Remove File"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleProcessFile(file);
                        }}
                        className={cn(
                          "border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 group",
                          isDragging
                            ? "border-orange bg-orange/10 scale-[1.01]"
                            : "border-border hover:border-orange hover:bg-orange/5 bg-surface2/50"
                        )}
                      >
                        <div className="w-14 h-14 rounded-2xl bg-orange/10 text-orange flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
                          {isProcessingFile ? (
                            <div className="w-6 h-6 border-2 border-orange border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <UploadCloud className="w-7 h-7" />
                          )}
                        </div>

                        <div className="space-y-1">
                          <h4 className="font-bold text-sm text-ink font-display">
                            {isProcessingFile ? 'Reading file...' : 'Click or drag & drop to upload your study file'}
                          </h4>
                          <p className="text-xs text-ink3 max-w-sm mx-auto leading-relaxed">
                            Supports PDF notes, worksheets, question banks, formula sheets (<span className="font-mono font-bold text-ink2">.pdf, .doc, .docx, .png, .jpg</span> up to 45MB).
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md shadow-orange/20 group-hover:bg-orange/95">
                          <FileUp className="w-4 h-4" />
                          Select File from Computer
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="url"
                      placeholder="https://... (Google Drive, Web Link, etc.)"
                      value={fileUrl}
                      onChange={(e) => setFileUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Resource Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CBSE 2026 Most Repeated Questions & Model Solutions"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Description & Study Guidance</label>
                <textarea
                  rows={2}
                  placeholder="Brief summary of key concepts covered, exam weightage, or recommendations..."
                  value={fileDesc}
                  onChange={(e) => setFileDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                />
              </div>

              {/* TIER SELECTION - USER SPECIFIED HIGHLIGHT */}
              <div className="p-3.5 bg-surface2/60 rounded-2xl border border-border space-y-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 block">
                  🎯 Access Tier Targeting (Which users can view this material?) *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFileTier('free')}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                      fileTier === 'free'
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-400 font-bold ring-2 ring-emerald-500/20"
                        : "bg-surface border-border text-ink3 hover:text-ink"
                    )}
                  >
                    <Unlock className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-bold">Free</span>
                    <span className="text-[9px] text-ink3 leading-tight">All Users</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFileTier('pro')}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                      fileTier === 'pro'
                        ? "bg-blue-500/10 border-blue-500 text-blue-700 dark:text-blue-400 font-bold ring-2 ring-blue-500/20"
                        : "bg-surface border-border text-ink3 hover:text-ink"
                    )}
                  >
                    <Zap className="w-4 h-4 text-blue-500" />
                    <span className="text-xs font-bold">Pro Tier</span>
                    <span className="text-[9px] text-ink3 leading-tight">Pro + Infinity</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFileTier('infinity')}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                      fileTier === 'infinity'
                        ? "bg-purple-500/10 border-purple-500 text-purple-700 dark:text-purple-400 font-bold ring-2 ring-purple-500/20"
                        : "bg-surface border-border text-ink3 hover:text-ink"
                    )}
                  >
                    <Crown className="w-4 h-4 text-purple-600" />
                    <span className="text-xs font-bold">Infinity VIP</span>
                    <span className="text-[9px] text-ink3 leading-tight">Exclusive</span>
                  </button>
                </div>
              </div>

              {/* Subject, Chapter & Folder assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Subject</label>
                  <select
                    value={fileSubject}
                    onChange={(e) => {
                      setFileSubject(e.target.value);
                      setFileChapter('All Chapters');
                    }}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    <option value="all">All Subjects</option>
                    {availableSubjects.map(s => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Chapter</label>
                  <select
                    value={fileChapter}
                    onChange={(e) => setFileChapter(e.target.value)}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    {fileAvailableChapters.map(ch => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Parent Folder</label>
                  <select
                    value={fileFolderId}
                    onChange={(e) => setFileFolderId(e.target.value)}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    <option value="root">Root / No Folder</option>
                    {folders.map(f => (
                      <option key={f.id} value={f.id}>📁 {f.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Resource Type & Format */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Material Type</label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value as ResourceType)}
                    className="w-full px-3 py-2 bg-surface2 border border-border rounded-xl text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  >
                    <option value="notes">Study Notes</option>
                    <option value="formula_sheet">Formula Sheet</option>
                    <option value="worksheet">Practice Worksheet</option>
                    <option value="practice">Question Bank</option>
                    <option value="document">Reference Document</option>
                    <option value="video">Video Lecture</option>
                    <option value="link">Web Link</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Format</label>
                  <input
                    type="text"
                    placeholder="PDF, DOCX, VIDEO, etc."
                    value={fileFormat}
                    onChange={(e) => setFileFormat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Est. Size / Duration</label>
                  <input
                    type="text"
                    placeholder="e.g. 2.4 MB or 45 mins"
                    value={fileSize}
                    onChange={(e) => setFileSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  />
                </div>
              </div>

              {/* Tags & Pages */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Search Tags (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. NCERT, Formula, 2026 Board, Exemplar"
                    value={fileTags}
                    onChange={(e) => setFileTags(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 mb-1 block">Number of Pages (optional)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 12"
                    value={filePages}
                    onChange={(e) => setFilePages(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface2 text-xs font-semibold text-ink focus:outline-hidden focus:border-orange"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFileModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-border text-ink2 text-xs font-black uppercase tracking-wider hover:bg-surface2 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-orange/20 cursor-pointer"
                >
                  {editingFile ? 'Update Resource' : 'Publish Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================= MODAL: PREVIEW FILE ======================= */}
      {previewFile && (
        <div 
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPreviewFile(null)}
        >
          <div 
            className="w-full max-w-2xl bg-surface border border-border rounded-3xl shadow-2xl p-6 text-left space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-orange" />
                <h3 className="text-base font-display font-black text-ink">Resource Preview & Reader</h3>
              </div>
              <button 
                onClick={() => setPreviewFile(null)}
                className="w-8 h-8 rounded-xl bg-surface2 hover:bg-surface3 flex items-center justify-center text-ink3 hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                {renderTierBadge(previewFile.accessTier)}
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-surface2 text-ink2 rounded-md font-mono">
                  {previewFile.fileFormat || 'PDF'}
                </span>
                <span className="text-[10px] text-ink3 font-medium capitalize">
                  {previewFile.subject} • {previewFile.chapter}
                </span>
                {previewFile.fileName && (
                  <span className="text-[10px] text-ink3 font-mono bg-surface2 px-2 py-0.5 rounded-md">
                    {previewFile.fileName}
                  </span>
                )}
              </div>

              <h4 className="text-lg font-bold text-ink font-display">{previewFile.title}</h4>
              
              {previewFile.description && (
                <p className="text-xs text-ink2 leading-relaxed bg-surface2/50 p-3 rounded-xl border border-border">
                  {previewFile.description}
                </p>
              )}

              {/* Embedded Document / Image preview if uploaded */}
              {(previewFile.fileData || previewFile.url?.startsWith('data:image')) && (
                <div className="rounded-2xl border border-border overflow-hidden bg-black/5 p-2 flex items-center justify-center">
                  {previewFile.url?.startsWith('data:image') || previewFile.fileData?.startsWith('data:image') ? (
                    <img
                      src={previewFile.fileData || previewFile.url}
                      alt={previewFile.title}
                      className="max-h-[420px] max-w-full rounded-xl object-contain shadow-sm"
                    />
                  ) : (
                    <iframe
                      src={previewFile.fileData || previewFile.url}
                      className="w-full h-[450px] rounded-xl border-none bg-white"
                      title={previewFile.title}
                    />
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                <button
                  onClick={() => setPreviewFile(null)}
                  className="px-4 py-2 rounded-xl border border-border text-ink text-xs font-bold hover:bg-surface2 cursor-pointer"
                >
                  Close
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => downloadFile(previewFile.fileData || previewFile.url, previewFile.fileName || `${previewFile.title}.${previewFile.fileFormat?.toLowerCase() || 'pdf'}`)}
                    className="px-4 py-2 rounded-xl bg-orange text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-orange/20 hover:bg-orange/95 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download File
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
