/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Chapter {
  name: string;
}

export interface Subject {
  key: string;
  label: string;
  icon: string;
  color: string;
  light: string;
  chapters: Chapter[];
}

export interface ProgressRecord {
  subjectKey: string;
  chapterName: string;
  bestScore: number;
  lastScore: number;
  totalOut: number;
  attempts: number;
  lastDate: string;
}

export interface Mistake {
  id: string | number;
  question: string;
  correctAnswer: string;
  subject: string;
  chapterName: string;
  practiced: boolean;
  date: string;
  questionType?: string;
  originalSolved?: boolean;
  similarSolved?: boolean;
  similarQuestion?: string;
  similarAnswer?: string;
  fixed?: boolean;
}

export interface Question {
  question: string;
  options: string[];
  answer: string;
}

export interface BoardQuestion {
  id: string;
  sectionId: string;
  sectionName: string;
  type: string;
  marks: number;
  num: number;
  isWeak: boolean;
  q: string;
  opts?: string[];
  ans?: string;
  ans_hint?: string;
  passage?: string;
}

export interface TestHistoryItem {
  id: number;
  type: string;
  subject: string;
  scored: number;
  total: number;
  pct: number;
  mcqCorrect: number;
  mcqTotal: number;
  date: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type ResourceTier = 'free' | 'pro' | 'infinity';

export type ResourceType = 
  | 'pdf' 
  | 'document' 
  | 'video' 
  | 'link' 
  | 'notes' 
  | 'worksheet' 
  | 'formula_sheet' 
  | 'practice';

export interface ResourceFolder {
  id: string;
  name: string;
  description?: string;
  subject: string; // subject key like 'math', 'science', or 'all'
  chapter: string; // chapter name or 'All Chapters'
  color?: string;
  icon?: string;
  parentFolderId?: string; // for nested organization ('root' if top-level)
  createdAt: string;
  createdBy?: string;
}

export interface ResourceItem {
  id: string;
  title: string;
  description?: string;
  type: ResourceType;
  fileFormat?: string; // 'PDF', 'DOCX', 'LINK', 'VIDEO', 'IMAGE', 'MD'
  url: string; // Direct URL, Google Drive preview, web link, or data URI
  fileName?: string; // Original uploaded file name (e.g. 'Class10_Ch1_Notes.pdf')
  fileData?: string; // Base64 data URI of the uploaded file for direct viewing/download
  mimeType?: string; // e.g. 'application/pdf', 'image/png'
  isUploadedFile?: boolean; // true if uploaded directly from admin's device
  content?: string; // Optional embedded text or markdown
  folderId?: string; // 'root' or specific folder ID
  subject: string; // subject key like 'math', 'science', or 'all'
  chapter: string; // chapter name or 'All Chapters'
  accessTier: ResourceTier; // 'free' | 'pro' | 'infinity'
  fileSize?: string; // e.g. '2.4 MB'
  pages?: number;
  tags?: string[];
  authorId?: string;
  authorName?: string;
  createdAt: string;
  updatedAt?: string;
  downloadsCount?: number;
}

export type BillingCycle = 'monthly' | 'quarterly' | 'annual';

export interface PaymentOrder {
  id: string;
  amount: number; // in INR
  amountInPaise: number;
  currency: string; // 'INR'
  plan: ResourceTier;
  billingCycle: BillingCycle;
  userId: string;
  userEmail: string;
  userName?: string;
  status: 'created' | 'paid' | 'failed';
  keyId?: string;
  orderToken?: string;
  isSandbox?: boolean;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string; // payment ID, e.g. 'pay_XXXX'
  orderId: string;
  userId: string;
  userEmail: string;
  userName: string;
  amount: number; // in INR
  currency: string; // 'INR'
  plan: ResourceTier;
  billingCycle: BillingCycle;
  method: 'upi' | 'card' | 'netbanking' | 'wallet';
  status: 'SUCCESS' | 'FAILED';
  invoiceNumber: string;
  signature?: string;
  couponCode?: string;
  discountAmount?: number;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'announcement' | 'exam' | 'reminder' | 'update' | 'streak';
  targetAudience?: 'all' | 'class10' | 'pro' | 'infinity';
  actionUrl?: string; // e.g. 'sample-papers', 'planner', 'resources', 'revision-center'
  actionLabel?: string;
  senderName: string;
  senderRole?: 'owner' | 'teacher' | 'system';
  createdAt: string;
  read?: boolean;
}

export type BatchCategory = 'basic' | 'standard' | 'advanced';

export interface BatchPricing {
  basic: number;
  standard: number;
  advanced: number;
}

export interface BatchItem {
  id: string;
  name: string;
  code: string;
  targetClass: string; // e.g. 'CBSE Class 10'
  description: string;
  academicYear: string; // e.g. '2025-2026'
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  pricing: BatchPricing;
  enrolledCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface TierEntitlements {
  // Video & Classes
  recordedLectures: boolean;
  liveClasses: boolean;
  livePolls: boolean;
  // Notes & Resources
  chapterNotes: boolean;
  handwrittenTopperNotes: boolean;
  formulaSheets: boolean;
  // Question & Tests
  dailyDPP: boolean;
  dailyDPPLimit: number; // e.g. 5, 15, -1 for unlimited
  pyqBankSolutions: boolean;
  mockBoardTests: boolean;
  mockTestsLimit: number; // e.g. 1, 5, 15
  // Doubt & Mentorship
  aiDoubtSolver: boolean;
  aiDoubtsDailyLimit: number; // e.g. 10, 50, -1 for unlimited
  teacherSaarthiDesk: boolean; // 1-on-1 teacher doubt queue
  // Guidance
  parentWeeklyWhatsAppReport: boolean;
  adaptivePlanner: boolean;
}

export interface TierPermissionsConfig {
  basic: TierEntitlements;
  standard: TierEntitlements;
  advanced: TierEntitlements;
  updatedAt?: string;
  updatedBy?: string;
}

