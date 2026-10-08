import React, { useState, useEffect } from 'react';
import { 
  Layers, Check, X, Edit2, Plus, Trash2, ShieldCheck, DollarSign, 
  Sparkles, Lock, Unlock, Users, Calendar, AlertCircle, Save, RefreshCw, Award
} from 'lucide-react';
import { db, collection, doc, setDoc, deleteDoc, onSnapshot, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BatchItem, BatchCategory, TierPermissionsConfig, TierEntitlements } from '../types';
import { DEFAULT_BATCHES, DEFAULT_TIER_PERMISSIONS } from '../services/batchService';
import { cn } from '../lib/utils';

interface BatchTierManagerProps {
  showToast: (msg: string) => void;
}

export default function BatchTierManager({ showToast }: BatchTierManagerProps) {
  const [activeTab, setActiveTab] = useState<'tiers' | 'batches'>('tiers');
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [tierConfig, setTierConfig] = useState<TierPermissionsConfig>(DEFAULT_TIER_PERMISSIONS);
  const [savingConfig, setSavingConfig] = useState(false);
  const [isCreatingBatch, setIsCreatingBatch] = useState(false);
  const [editingBatch, setEditingBatch] = useState<BatchItem | null>(null);

  // New batch form state
  const [batchForm, setBatchForm] = useState<Partial<BatchItem>>({
    name: '',
    code: '',
    targetClass: 'CBSE Class 10',
    description: '',
    academicYear: '2025-2026',
    isActive: true,
    pricing: {
      basic: 999,
      standard: 1999,
      advanced: 3499
    }
  });

  // Listen to Tier Permissions in real-time
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'systemSettings', 'tier_permissions'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as TierPermissionsConfig;
        setTierConfig({
          basic: { ...DEFAULT_TIER_PERMISSIONS.basic, ...(data.basic || {}) },
          standard: { ...DEFAULT_TIER_PERMISSIONS.standard, ...(data.standard || {}) },
          advanced: { ...DEFAULT_TIER_PERMISSIONS.advanced, ...(data.advanced || {}) },
        });
      } else {
        // Initialize with default
        setTierConfig(DEFAULT_TIER_PERMISSIONS);
      }
    }, (err) => {
      console.warn("Using local default tier permissions:", err);
      setTierConfig(DEFAULT_TIER_PERMISSIONS);
    });

    return () => unsub();
  }, []);

  // Listen to Batches in real-time
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'batches'), (snapshot) => {
      if (!snapshot.empty) {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BatchItem));
        setBatches(list);
      } else {
        // Fallback default batches
        setBatches(DEFAULT_BATCHES);
      }
    }, (err) => {
      console.warn("Using local default batches:", err);
      setBatches(DEFAULT_BATCHES);
    });

    return () => unsub();
  }, []);

  // Toggle a permission for a category
  const togglePermission = (category: BatchCategory, key: keyof TierEntitlements) => {
    setTierConfig(prev => {
      const currentVal = prev[category][key];
      return {
        ...prev,
        [category]: {
          ...prev[category],
          [key]: !currentVal
        }
      };
    });
  };

  // Change numeric limit (e.g. daily doubts limit, test limit)
  const changeLimit = (category: BatchCategory, key: keyof TierEntitlements, val: number) => {
    setTierConfig(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: val
      }
    }));
  };

  // Save Permissions to Firestore
  const handleSaveTierConfig = async () => {
    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'systemSettings', 'tier_permissions'), {
        ...tierConfig,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      showToast('Tier access permissions saved successfully!');
    } catch (e: any) {
      console.error(e);
      showToast('Failed to save tier permissions to Cloud.');
    } finally {
      setSavingConfig(false);
    }
  };

  // Reset to default
  const handleResetToDefault = () => {
    setTierConfig(DEFAULT_TIER_PERMISSIONS);
    showToast("Reset to default configuration. Click 'Save Changes' to push to Cloud.");
  };

  // Create or Update Batch
  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchForm.name || !batchForm.code) {
      showToast("Please provide batch name and code.");
      return;
    }

    try {
      const batchId = editingBatch ? editingBatch.id : `batch_${Date.now()}`;
      const payload: BatchItem = {
        id: batchId,
        name: batchForm.name || 'New Batch',
        code: (batchForm.code || 'BATCH').toUpperCase(),
        targetClass: batchForm.targetClass || 'CBSE Class 10',
        description: batchForm.description || '',
        academicYear: batchForm.academicYear || '2025-2026',
        isActive: batchForm.isActive !== undefined ? batchForm.isActive : true,
        pricing: {
          basic: Number(batchForm.pricing?.basic) || 999,
          standard: Number(batchForm.pricing?.standard) || 1999,
          advanced: Number(batchForm.pricing?.advanced) || 3499,
        },
        enrolledCount: editingBatch?.enrolledCount || 0,
        createdAt: editingBatch?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'batches', batchId), payload, { merge: true });
      showToast(editingBatch ? 'Batch updated successfully!' : 'New Batch created successfully!');
      setIsCreatingBatch(false);
      setEditingBatch(null);
      setBatchForm({
        name: '',
        code: '',
        targetClass: 'CBSE Class 10',
        description: '',
        academicYear: '2025-2026',
        isActive: true,
        pricing: { basic: 999, standard: 1999, advanced: 3499 }
      });
    } catch (e) {
      console.error(e);
      showToast('Failed to save batch in Cloud.');
    }
  };

  // Delete Batch
  const handleDeleteBatch = async (batchId: string) => {
    try {
      await deleteDoc(doc(db, 'batches', batchId));
      showToast('🗑️ Academic Batch removed.');
    } catch (e) {
      console.error(e);
      showToast('Failed to delete batch.');
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Header Card */}
      <div className="p-6 bg-surface border border-border rounded-3xl shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-lt text-orange text-[10px] font-black uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" />
              Batch & Tier Access Engine
            </div>
            <h2 className="text-xl font-display font-black text-ink">Batch & Access Control</h2>
            <p className="text-xs text-ink3">
              Configure student payment categories (Basic, Standard, Advanced) and control exactly what features each tier unlocks in real time.
            </p>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-surface2 border border-border rounded-2xl shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('tiers')}
              className={cn(
                "px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2",
                activeTab === 'tiers' 
                  ? "bg-surface text-orange shadow-xs font-black" 
                  : "text-ink3 hover:text-ink"
              )}
            >
              <ShieldCheck className="w-4 h-4" />
              Tier Entitlements Matrix
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batches')}
              className={cn(
                "px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2",
                activeTab === 'batches' 
                  ? "bg-surface text-orange shadow-xs font-black" 
                  : "text-ink3 hover:text-ink"
              )}
            >
              <Users className="w-4 h-4" />
              Batch Directory ({batches.length})
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: TIER PERMISSION MATRIX */}
      {activeTab === 'tiers' && (
        <div className="space-y-6">
          {/* Action Ribbon */}
          <div className="flex items-center justify-between p-4 bg-surface2 border border-border rounded-2xl flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-ink">
                Admin-Controlled Gate: Changes take effect immediately for all students across the app
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetToDefault}
                className="px-3.5 py-1.5 text-xs font-bold text-ink3 hover:text-ink bg-surface border border-border rounded-xl transition-all cursor-pointer"
              >
                Reset Default
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={handleSaveTierConfig}
                className="px-4 py-2 text-xs font-black text-white bg-orange hover:bg-orange-dk rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {savingConfig ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {savingConfig ? 'Saving to Cloud...' : 'Save Matrix to Cloud'}
              </button>
            </div>
          </div>

          {/* Pricing & Tier Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Basic Card */}
            <div className="p-5 bg-surface border-2 border-emerald-500/20 rounded-3xl space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50">
                  🟢 Basic Tier
                </span>
                <span className="text-[10px] font-bold text-ink3">Self-Study</span>
              </div>
              <h3 className="text-lg font-black text-ink font-display">Starter Scholar</h3>
              <p className="text-[11px] text-ink3">Includes core textbook lectures, fundamental formula sheets, and essential 5-question daily DPPs.</p>
            </div>

            {/* Standard Card */}
            <div className="p-5 bg-surface border-2 border-blue-500/30 rounded-3xl space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50">
                  🔵 Standard Tier
                </span>
                <span className="text-[10px] font-black text-blue-600 uppercase">Most Popular</span>
              </div>
              <h3 className="text-lg font-black text-ink font-display">Board Pro Master</h3>
              <p className="text-[11px] text-ink3">Unlocks Live Classes, Hotspot polls, full 15-question DPPs, and weekly parent WhatsApp report cards.</p>
            </div>

            {/* Advanced Card */}
            <div className="p-5 bg-surface border-2 border-purple-500/40 rounded-3xl space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200/50">
                  🟣 Advanced Tier
                </span>
                <span className="text-[10px] font-black text-purple-600 uppercase">VIP Topper</span>
              </div>
              <h3 className="text-lg font-black text-ink font-display">Infinity Topper Club</h3>
              <p className="text-[11px] text-ink3">All features unlocked: 1-on-1 Faculty Doubt Desk (Saarthi), unlimited AI doubts, and 15 All-India Ranked Mocks.</p>
            </div>
          </div>

          {/* Interactive Entitlements Table */}
          <div className="bg-surface border border-border rounded-3xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-border bg-surface2 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-ink">Feature Access & Quota Control Table</h3>
              <span className="text-[10px] font-semibold text-ink3">Click any checkbox to toggle access</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-[10px] font-black uppercase tracking-wider text-ink3 bg-surface">
                    <th className="p-4 w-1/3">Platform Feature / Resource</th>
                    <th className="p-4 text-center text-emerald-600">🟢 Basic (Starter)</th>
                    <th className="p-4 text-center text-blue-600">🔵 Standard (Pro)</th>
                    <th className="p-4 text-center text-purple-600">🟣 Advanced (VIP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {/* Category 1: Classes & Lectures */}
                  <tr className="bg-surface2/50 font-bold text-[11px] text-ink2">
                    <td colSpan={4} className="px-4 py-2 uppercase tracking-wider text-[9px] font-black text-orange">
                      📹 Video Lectures & Classes
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-ink">Recorded NCERT Concept Lectures</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.recordedLectures} 
                        onChange={() => togglePermission('basic', 'recordedLectures')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.recordedLectures} 
                        onChange={() => togglePermission('standard', 'recordedLectures')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.recordedLectures} 
                        onChange={() => togglePermission('advanced', 'recordedLectures')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">Live Interactive Classes with Teachers</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.liveClasses} 
                        onChange={() => togglePermission('basic', 'liveClasses')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.liveClasses} 
                        onChange={() => togglePermission('standard', 'liveClasses')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.liveClasses} 
                        onChange={() => togglePermission('advanced', 'liveClasses')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">Live Hotspot Polls & Fast-Finger Rankings</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.livePolls} 
                        onChange={() => togglePermission('basic', 'livePolls')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.livePolls} 
                        onChange={() => togglePermission('standard', 'livePolls')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.livePolls} 
                        onChange={() => togglePermission('advanced', 'livePolls')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  {/* Category 2: Notes & Study Material */}
                  <tr className="bg-surface2/50 font-bold text-[11px] text-ink2">
                    <td colSpan={4} className="px-4 py-2 uppercase tracking-wider text-[9px] font-black text-orange">
                      📚 Notes & Study Guides
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-ink">Chapter Revision Notes & Formula Sheets</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.chapterNotes} 
                        onChange={() => togglePermission('basic', 'chapterNotes')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.chapterNotes} 
                        onChange={() => togglePermission('standard', 'chapterNotes')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.chapterNotes} 
                        onChange={() => togglePermission('advanced', 'chapterNotes')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">Handwritten CBSE Topper Secret Notes</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.handwrittenTopperNotes} 
                        onChange={() => togglePermission('basic', 'handwrittenTopperNotes')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.handwrittenTopperNotes} 
                        onChange={() => togglePermission('standard', 'handwrittenTopperNotes')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.handwrittenTopperNotes} 
                        onChange={() => togglePermission('advanced', 'handwrittenTopperNotes')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  {/* Category 3: Practice & Tests */}
                  <tr className="bg-surface2/50 font-bold text-[11px] text-ink2">
                    <td colSpan={4} className="px-4 py-2 uppercase tracking-wider text-[9px] font-black text-orange">
                      📝 Practice Quizzes & Exam Simulations
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-ink">
                      Daily Practice Problems (DPP) Limit
                      <span className="block text-[10px] text-ink3 font-normal">Number of questions enabled per day (-1 = unlimited)</span>
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.basic.dailyDPPLimit} 
                        onChange={(e) => changeLimit('basic', 'dailyDPPLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.standard.dailyDPPLimit} 
                        onChange={(e) => changeLimit('standard', 'dailyDPPLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.advanced.dailyDPPLimit} 
                        onChange={(e) => changeLimit('advanced', 'dailyDPPLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">10-Year Repeated Board PYQ Solutions & Marking Schemes</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.pyqBankSolutions} 
                        onChange={() => togglePermission('basic', 'pyqBankSolutions')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.pyqBankSolutions} 
                        onChange={() => togglePermission('standard', 'pyqBankSolutions')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.pyqBankSolutions} 
                        onChange={() => togglePermission('advanced', 'pyqBankSolutions')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">
                      Full-Length Mock Board Exam Papers
                      <span className="block text-[10px] text-ink3 font-normal">Number of full-length mock papers unlocked</span>
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.basic.mockTestsLimit} 
                        onChange={(e) => changeLimit('basic', 'mockTestsLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.standard.mockTestsLimit} 
                        onChange={(e) => changeLimit('standard', 'mockTestsLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.advanced.mockTestsLimit} 
                        onChange={(e) => changeLimit('advanced', 'mockTestsLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                  </tr>

                  {/* Category 4: Doubts & Mentorship */}
                  <tr className="bg-surface2/50 font-bold text-[11px] text-ink2">
                    <td colSpan={4} className="px-4 py-2 uppercase tracking-wider text-[9px] font-black text-orange">
                      🤖 Doubts, AI & Teacher Support
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-ink">
                      Daily AI Doubt Solver Limit
                      <span className="block text-[10px] text-ink3 font-normal">Number of questions per day (-1 = unlimited)</span>
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.basic.aiDoubtsDailyLimit} 
                        onChange={(e) => changeLimit('basic', 'aiDoubtsDailyLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.standard.aiDoubtsDailyLimit} 
                        onChange={(e) => changeLimit('standard', 'aiDoubtsDailyLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="number" 
                        value={tierConfig.advanced.aiDoubtsDailyLimit} 
                        onChange={(e) => changeLimit('advanced', 'aiDoubtsDailyLimit', Number(e.target.value))}
                        className="w-16 px-2 py-1 text-center bg-surface border border-border rounded-lg text-xs font-bold"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">
                      1-on-1 Faculty Doubt Desk (Saarthi Queue)
                      <span className="block text-[10px] text-ink3 font-normal">Direct human teacher review with step explanation</span>
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.teacherSaarthiDesk} 
                        onChange={() => togglePermission('basic', 'teacherSaarthiDesk')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.teacherSaarthiDesk} 
                        onChange={() => togglePermission('standard', 'teacherSaarthiDesk')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.teacherSaarthiDesk} 
                        onChange={() => togglePermission('advanced', 'teacherSaarthiDesk')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-ink">Weekly Parent WhatsApp Progress Report</td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.basic.parentWeeklyWhatsAppReport} 
                        onChange={() => togglePermission('basic', 'parentWeeklyWhatsAppReport')} 
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.standard.parentWeeklyWhatsAppReport} 
                        onChange={() => togglePermission('standard', 'parentWeeklyWhatsAppReport')} 
                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </td>
                    <td className="p-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={tierConfig.advanced.parentWeeklyWhatsAppReport} 
                        onChange={() => togglePermission('advanced', 'parentWeeklyWhatsAppReport')} 
                        className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BATCH DIRECTORY & PRICING */}
      {activeTab === 'batches' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-ink">Active Batches ({batches.length})</h3>
            <button
              type="button"
              onClick={() => {
                setEditingBatch(null);
                setBatchForm({
                  name: '',
                  code: '',
                  targetClass: 'CBSE Class 10',
                  description: '',
                  academicYear: '2025-2026',
                  isActive: true,
                  pricing: { basic: 999, standard: 1999, advanced: 3499 }
                });
                setIsCreatingBatch(true);
              }}
              className="px-4 py-2 text-xs font-black text-white bg-orange hover:bg-orange-dk rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create New Batch
            </button>
          </div>

          {/* Create / Edit Batch Modal */}
          {isCreatingBatch && (
            <div className="p-6 bg-surface border-2 border-orange/20 rounded-3xl space-y-4 shadow-md animate-scaleIn">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h4 className="text-sm font-black text-ink uppercase tracking-wider">
                  {editingBatch ? 'Edit Batch Details' : 'Create New Academic Batch'}
                </h4>
                <button 
                  type="button" 
                  onClick={() => setIsCreatingBatch(false)} 
                  className="p-1 hover:bg-surface2 rounded-full cursor-pointer text-ink3 hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBatch} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Batch Name *</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="e.g. CBSE Class 10 Board Toppers 2026"
                      value={batchForm.name || ''}
                      onChange={(e) => setBatchForm(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-bold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Batch Code *</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="e.g. TOPPERS-10"
                      value={batchForm.code || ''}
                      onChange={(e) => setBatchForm(prev => ({ ...prev, code: e.target.value }))}
                      className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-bold uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Target Class</label>
                    <select
                      value={batchForm.targetClass || 'CBSE Class 10'}
                      onChange={(e) => setBatchForm(prev => ({ ...prev, targetClass: e.target.value }))}
                      className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-bold"
                    >
                      <option value="CBSE Class 10">CBSE Class 10</option>
                      <option value="CBSE Class 9">CBSE Class 9</option>
                      <option value="CBSE Class 8">CBSE Class 8</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Academic Year</label>
                    <input 
                      type="text" 
                      placeholder="2025-2026"
                      value={batchForm.academicYear || '2025-2026'}
                      onChange={(e) => setBatchForm(prev => ({ ...prev, academicYear: e.target.value }))}
                      className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-bold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Status</label>
                    <select
                      value={batchForm.isActive ? 'active' : 'inactive'}
                      onChange={(e) => setBatchForm(prev => ({ ...prev, isActive: e.target.value === 'active' }))}
                      className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-bold"
                    >
                      <option value="active">Active & Open for Enrollment</option>
                      <option value="inactive">Archived / Closed</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3">Description</label>
                  <textarea 
                    rows={2}
                    placeholder="Batch syllabus coverage and study schedule summary..."
                    value={batchForm.description || ''}
                    onChange={(e) => setBatchForm(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full p-3 bg-surface2 border border-border rounded-xl text-xs text-ink font-medium"
                  />
                </div>

                {/* Pricing Tiers Section */}
                <div className="p-4 bg-surface2 rounded-2xl border border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-ink3 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-orange" />
                      Set Tier Pricing for this Batch (in INR ₹)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-emerald-600">🟢 Basic Tier (₹)</label>
                      <input 
                        type="number"
                        min="0"
                        value={batchForm.pricing?.basic ?? 999}
                        onChange={(e) => setBatchForm(prev => ({
                          ...prev,
                          pricing: { ...prev.pricing!, basic: Number(e.target.value) }
                        }))}
                        className="w-full p-2.5 bg-surface border border-border rounded-xl text-xs font-bold text-ink"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-blue-600">🔵 Standard Tier (₹)</label>
                      <input 
                        type="number"
                        min="0"
                        value={batchForm.pricing?.standard ?? 1999}
                        onChange={(e) => setBatchForm(prev => ({
                          ...prev,
                          pricing: { ...prev.pricing!, standard: Number(e.target.value) }
                        }))}
                        className="w-full p-2.5 bg-surface border border-border rounded-xl text-xs font-bold text-ink"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-purple-600">🟣 Advanced Tier (₹)</label>
                      <input 
                        type="number"
                        min="0"
                        value={batchForm.pricing?.advanced ?? 3499}
                        onChange={(e) => setBatchForm(prev => ({
                          ...prev,
                          pricing: { ...prev.pricing!, advanced: Number(e.target.value) }
                        }))}
                        className="w-full p-2.5 bg-surface border border-border rounded-xl text-xs font-bold text-ink"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button 
                    type="button" 
                    onClick={() => setIsCreatingBatch(false)}
                    className="px-4 py-2 text-xs font-bold text-ink3 hover:text-ink bg-surface border border-border rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-5 py-2 text-xs font-black text-white bg-orange hover:bg-orange-dk rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    Save Batch
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Batches Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {batches.map((batch) => (
              <div 
                key={batch.id} 
                className="p-5 bg-surface border border-border rounded-3xl shadow-xs space-y-4 hover:border-orange/30 transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-orange-lt text-orange border border-orange/15 font-mono">
                      {batch.code}
                    </span>
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider",
                      batch.isActive ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : "bg-neutral-100 text-neutral-600"
                    )}>
                      {batch.isActive ? '● Enrolling' : 'Closed'}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-black text-ink leading-tight">{batch.name}</h4>
                    <span className="text-[10px] font-bold text-ink3">{batch.targetClass} • {batch.academicYear}</span>
                  </div>

                  <p className="text-[11px] text-ink2 line-clamp-2 leading-relaxed">
                    {batch.description || 'Targeted syllabus curriculum with curated faculty notes and test series.'}
                  </p>

                  {/* Tier Pricing Grid */}
                  <div className="p-3 bg-surface2 rounded-2xl border border-border space-y-2">
                    <span className="text-[9px] font-black uppercase tracking-wider text-ink3">Tier Price Breakdown</span>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-1.5 bg-surface rounded-xl border border-border">
                        <span className="text-[9px] font-bold text-emerald-600 block">Basic</span>
                        <span className="text-xs font-black text-ink">₹{batch.pricing?.basic ?? 999}</span>
                      </div>
                      <div className="p-1.5 bg-surface rounded-xl border border-border">
                        <span className="text-[9px] font-bold text-blue-600 block">Standard</span>
                        <span className="text-xs font-black text-ink">₹{batch.pricing?.standard ?? 1999}</span>
                      </div>
                      <div className="p-1.5 bg-surface rounded-xl border border-border">
                        <span className="text-[9px] font-bold text-purple-600 block">Advanced</span>
                        <span className="text-xs font-black text-ink">₹{batch.pricing?.advanced ?? 3499}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-[10px] font-bold text-ink3 flex items-center gap-1">
                    <Users className="w-3 h-3 text-orange" />
                    {batch.enrolledCount || 0} Students
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBatch(batch);
                        setBatchForm(batch);
                        setIsCreatingBatch(true);
                      }}
                      className="p-1.5 hover:bg-surface2 text-ink3 hover:text-ink rounded-lg transition-all cursor-pointer"
                      title="Edit Batch"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBatch(batch.id)}
                      className="p-1.5 hover:bg-red-50 text-ink3 hover:text-red-500 rounded-lg transition-all cursor-pointer"
                      title="Delete Batch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
