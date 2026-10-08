import { db, doc, onSnapshot, setDoc, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BatchItem, BatchCategory, TierPermissionsConfig, TierEntitlements } from '../types';

export const DEFAULT_TIER_PERMISSIONS: TierPermissionsConfig = {
  basic: {
    recordedLectures: true,
    liveClasses: false,
    livePolls: false,
    chapterNotes: true,
    handwrittenTopperNotes: false,
    formulaSheets: true,
    dailyDPP: true,
    dailyDPPLimit: 5,
    pyqBankSolutions: false, // can view questions, not step-by-step model keys
    mockBoardTests: true,
    mockTestsLimit: 1,
    aiDoubtSolver: true,
    aiDoubtsDailyLimit: 10,
    teacherSaarthiDesk: false,
    parentWeeklyWhatsAppReport: false,
    adaptivePlanner: false,
  },
  standard: {
    recordedLectures: true,
    liveClasses: true,
    livePolls: true,
    chapterNotes: true,
    handwrittenTopperNotes: true,
    formulaSheets: true,
    dailyDPP: true,
    dailyDPPLimit: 15,
    pyqBankSolutions: true,
    mockBoardTests: true,
    mockTestsLimit: 5,
    aiDoubtSolver: true,
    aiDoubtsDailyLimit: 50,
    teacherSaarthiDesk: false,
    parentWeeklyWhatsAppReport: true,
    adaptivePlanner: true,
  },
  advanced: {
    recordedLectures: true,
    liveClasses: true,
    livePolls: true,
    chapterNotes: true,
    handwrittenTopperNotes: true,
    formulaSheets: true,
    dailyDPP: true,
    dailyDPPLimit: -1, // Unlimited
    pyqBankSolutions: true,
    mockBoardTests: true,
    mockTestsLimit: 15,
    aiDoubtSolver: true,
    aiDoubtsDailyLimit: -1, // Unlimited
    teacherSaarthiDesk: true, // 1-on-1 Teacher Doubt Resolution
    parentWeeklyWhatsAppReport: true,
    adaptivePlanner: true,
  },
};

export const DEFAULT_BATCHES: BatchItem[] = [
  {
    id: 'batch_cbse10_topper_2026',
    name: 'CBSE Class 10 Toppers Batch 2026',
    code: 'TOPPERS-10',
    targetClass: 'CBSE Class 10',
    description: 'Comprehensive year-long foundation + board mastery batch covering Science, Maths, SST & English.',
    academicYear: '2025-2026',
    startDate: '2025-04-01',
    endDate: '2026-03-31',
    isActive: true,
    pricing: {
      basic: 999,
      standard: 1999,
      advanced: 3499,
    },
    enrolledCount: 340,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'batch_cbse10_crash_2026',
    name: 'Target 95+ Board Exam Fast-Track Crash Course',
    code: 'CRASH-95',
    targetClass: 'CBSE Class 10',
    description: 'High-intensity 60-day syllabus revision with repeated board questions, formula sprints, and predicted papers.',
    academicYear: '2025-2026',
    startDate: '2025-12-01',
    endDate: '2026-03-15',
    isActive: true,
    pricing: {
      basic: 499,
      standard: 1199,
      advanced: 2199,
    },
    enrolledCount: 185,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'batch_cbse9_foundation_2026',
    name: 'Class 9 Foundation Olympiad & School Batch',
    code: 'FOUNDATION-9',
    targetClass: 'CBSE Class 9',
    description: 'Rigorous foundation preparation for Class 9 school exams and early NTSE/Olympiad readiness.',
    academicYear: '2025-2026',
    startDate: '2025-04-15',
    endDate: '2026-03-31',
    isActive: true,
    pricing: {
      basic: 799,
      standard: 1599,
      advanced: 2899,
    },
    enrolledCount: 95,
    createdAt: new Date().toISOString(),
  },
];

/**
 * Checks whether a given user tier has permission to access a feature according to admin config
 */
export function checkFeatureAccess(
  feature: keyof TierEntitlements,
  tier: BatchCategory | undefined | null,
  config: TierPermissionsConfig = DEFAULT_TIER_PERMISSIONS
): boolean {
  // If user has no tier, they default to basic or locked depending on configuration
  const activeTier: BatchCategory = tier || 'basic';
  const entitlements = config[activeTier] || config.basic;
  const val = entitlements[feature];
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  return true;
}
