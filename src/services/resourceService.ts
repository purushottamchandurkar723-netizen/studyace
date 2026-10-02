/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  db, 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  serverTimestamp 
} from '../lib/firebase';
import { ResourceFolder, ResourceItem, ResourceTier } from '../types';
import { loadItem, saveItem } from '../lib/utils';
import { saveFileBlob, getFileBlob, deleteFileBlob } from '../utils/fileStorage';

const FOLDERS_CACHE_KEY = 'vidypath_resource_folders_v1';
const RESOURCES_CACHE_KEY = 'vidypath_resource_items_v1';

// Initial curated seed resources organized by subject & chapter and tiered by Free, Pro, Infinity
export const DEFAULT_RESOURCE_FOLDERS: ResourceFolder[] = [
  {
    id: 'folder_sci_ch1_notes',
    name: 'Chemical Reactions & Equations - Topper Notes',
    description: 'Concise NCERT mindmaps, balanced equations cheat sheet and revision cards.',
    subject: 'science',
    chapter: 'Chemical Reactions and Equations',
    color: '#0284c7', // Sky blue
    icon: 'book-open',
    parentFolderId: 'root',
    createdAt: new Date().toISOString(),
    createdBy: 'Vidya Prabhat Academic Team'
  },
  {
    id: 'folder_sci_ch1_pyqs',
    name: 'CBSE 10-Year Repeated Board Questions',
    description: 'High-yield past year questions with model step-by-step marking scheme answers.',
    subject: 'science',
    chapter: 'Chemical Reactions and Equations',
    color: '#10b981', // Emerald
    icon: 'award',
    parentFolderId: 'root',
    createdAt: new Date().toISOString(),
    createdBy: 'Vidya Prabhat Academic Team'
  },
  {
    id: 'folder_math_real_num',
    name: 'Real Numbers - Mastery Dossier',
    description: 'Euclid lemma proofs, irrationality proofs, and step-by-step NCERT exemplar problems.',
    subject: 'math',
    chapter: 'Real Numbers',
    color: '#f97316', // Orange
    icon: 'calculator',
    parentFolderId: 'root',
    createdAt: new Date().toISOString(),
    createdBy: 'Vidya Prabhat Academic Team'
  },
  {
    id: 'folder_sst_nat_europe',
    name: 'Rise of Nationalism in Europe - Visual Timeline',
    description: 'Key dates, chronological events, treaty summaries, and character profiles.',
    subject: 'social_science',
    chapter: 'The Rise of Nationalism in Europe',
    color: '#8b5cf6', // Purple
    icon: 'compass',
    parentFolderId: 'root',
    createdAt: new Date().toISOString(),
    createdBy: 'Vidya Prabhat Academic Team'
  },
  {
    id: 'folder_general_topper',
    name: 'All-Subject CBSE 2026 Board Exam Strategy',
    description: 'Official CBSE blueprint, time management timetables, and answer presentation guides.',
    subject: 'all',
    chapter: 'All Chapters',
    color: '#ec4899', // Pink
    icon: 'sparkles',
    parentFolderId: 'root',
    createdAt: new Date().toISOString(),
    createdBy: 'Vidya Prabhat Academic Team'
  }
];

export const DEFAULT_RESOURCE_ITEMS: ResourceItem[] = [
  // 1. FREE RESOURCES (Available to all)
  {
    id: 'res_free_chem_rxn_summary',
    title: 'NCERT Core Summary & Balance Rule Guide',
    description: 'Comprehensive 1-page quick revision sheet of all 5 types of chemical reactions with colored indicator observations.',
    type: 'notes',
    fileFormat: 'PDF',
    url: 'https://ncert.nic.in/textbook/pdf/jesc101.pdf',
    subject: 'science',
    chapter: 'Chemical Reactions and Equations',
    folderId: 'folder_sci_ch1_notes',
    accessTier: 'free',
    fileSize: '1.4 MB',
    pages: 6,
    tags: ['NCERT', 'Free Revision', 'Reactions'],
    authorName: 'Vidya Prabhat Faculty',
    createdAt: new Date().toISOString(),
    downloadsCount: 342
  },
  {
    id: 'res_free_math_formula_sheet',
    title: 'Real Numbers & Fundamental Arithmetic Cheat Sheet',
    description: 'Complete breakdown of Prime Factorization, HCF x LCM formula, and rational decimal expansion criteria.',
    type: 'formula_sheet',
    fileFormat: 'PDF',
    url: 'https://ncert.nic.in/textbook/pdf/jemh101.pdf',
    subject: 'math',
    chapter: 'Real Numbers',
    folderId: 'folder_math_real_num',
    accessTier: 'free',
    fileSize: '890 KB',
    pages: 4,
    tags: ['Formulas', 'Quick Reference', 'Math Basics'],
    authorName: 'Math Department',
    createdAt: new Date().toISOString(),
    downloadsCount: 512
  },
  {
    id: 'res_free_sst_timeline',
    title: 'Nationalism in Europe: 1789-1914 Visual Chronology',
    description: 'Full timeline chart of the French Revolution, Napoleonic Code, Greek War of Independence, and German/Italian Unification.',
    type: 'worksheet',
    fileFormat: 'PDF',
    url: 'https://ncert.nic.in/textbook/pdf/jess301.pdf',
    subject: 'social_science',
    chapter: 'The Rise of Nationalism in Europe',
    folderId: 'folder_sst_nat_europe',
    accessTier: 'free',
    fileSize: '1.8 MB',
    pages: 5,
    tags: ['Timeline', 'History', 'Summary'],
    authorName: 'SST Master Educator',
    createdAt: new Date().toISOString(),
    downloadsCount: 289
  },

  // 2. PRO TIER RESOURCES (Unlocked with Pro & Infinity)
  {
    id: 'res_pro_chem_balanced_practice',
    title: 'Top 50 Most Repeated Board Equations & Redox Tricky Problems',
    description: 'Curated 50 board-repeated displacement, thermal decomposition and redox reaction questions with examiner marking scheme step solutions.',
    type: 'worksheet',
    fileFormat: 'PDF',
    url: 'https://cbseacademic.nic.in/web_material/Curriculum21/ClassX/Science_Curriculum.pdf',
    subject: 'science',
    chapter: 'Chemical Reactions and Equations',
    folderId: 'folder_sci_ch1_pyqs',
    accessTier: 'pro',
    fileSize: '3.2 MB',
    pages: 18,
    tags: ['Pro Curated', 'Top 50 Questions', 'Marking Scheme'],
    authorName: 'Board Paper Evaluator Panel',
    createdAt: new Date().toISOString(),
    downloadsCount: 820
  },
  {
    id: 'res_pro_math_irrational_proofs',
    title: 'Complete Proof Booklet: Irrationality of √2, √3, √5 & 3+2√5',
    description: 'Foolproof step-by-step theorem proofs by contradiction, eliminating deduction marks for CBSE 3-mark board questions.',
    type: 'document',
    fileFormat: 'PDF',
    url: 'https://cbseacademic.nic.in/web_material/Curriculum21/ClassX/Mathematics_Curriculum.pdf',
    subject: 'math',
    chapter: 'Real Numbers',
    folderId: 'folder_math_real_num',
    accessTier: 'pro',
    fileSize: '2.1 MB',
    pages: 12,
    tags: ['Pro Exclusive', 'Theorem Proofs', 'Guaranteed 3 Marks'],
    authorName: 'Dr. Sharma (CBSE Board Mentor)',
    createdAt: new Date().toISOString(),
    downloadsCount: 654
  },
  {
    id: 'res_pro_general_time_table',
    title: '90-Day CBSE Board Exam Time Management & Revision Planner',
    description: 'Systematic daily checklist template, prioritization matrix, and subject rotation calendar tailored for 95%+ targets.',
    type: 'notes',
    fileFormat: 'PDF',
    url: 'https://cbseacademic.nic.in',
    subject: 'all',
    chapter: 'All Chapters',
    folderId: 'folder_general_topper',
    accessTier: 'pro',
    fileSize: '2.7 MB',
    pages: 14,
    tags: ['Pro Blueprint', 'Study Schedule', 'Rank Booster'],
    authorName: 'Vidya Prabhat Senior Mentors',
    createdAt: new Date().toISOString(),
    downloadsCount: 1104
  },

  // 3. INFINITY TIER RESOURCES (Exclusive VIP Topper Materials)
  {
    id: 'res_infinity_sci_secret_leak_bank',
    title: 'Infinity Confidential: 2026 Board Examiner Predicted Question Bank',
    description: 'High-probability anticipated questions with official CBSE answer-key keywords, diagram labels that guarantee full marks, and common pitfalls.',
    type: 'practice',
    fileFormat: 'PDF',
    url: 'https://cbseacademic.nic.in/SQP_CLASSX_2025-26.html',
    subject: 'science',
    chapter: 'Chemical Reactions and Equations',
    folderId: 'folder_sci_ch1_pyqs',
    accessTier: 'infinity',
    fileSize: '5.8 MB',
    pages: 32,
    tags: ['Infinity VIP', 'Predicted 2026', 'Topper Secrets', 'Examiner Notes'],
    authorName: 'National Board Advisory Team',
    createdAt: new Date().toISOString(),
    downloadsCount: 1420
  },
  {
    id: 'res_infinity_math_exemplar_solutions',
    title: 'Infinity VIP: NCERT Exemplar & HOTS Step-By-Step Video Solutions',
    description: 'Exclusively engineered solutions for standard and basic mathematics with shortcut verification tricks by senior CBSE Olympiad evaluators.',
    type: 'video',
    fileFormat: 'VIDEO',
    url: 'https://www.youtube.com/watch?v=3-E_aR7K9sc',
    subject: 'math',
    chapter: 'Real Numbers',
    folderId: 'folder_math_real_num',
    accessTier: 'infinity',
    fileSize: '45 mins HD',
    pages: 1,
    tags: ['Infinity VIP', 'HOTS Masterclass', 'Video Breakdown'],
    authorName: 'Chief Mathematics Officer',
    createdAt: new Date().toISOString(),
    downloadsCount: 980
  },
  {
    id: 'res_infinity_topper_handwritten_bundle',
    title: 'AIR 1 CBSE Board 100/100 Handwritten Answer Copy & Presentation Secrets',
    description: 'Scanned official answer sheet of past year national topper showing exact margin notes, underlines, formula highlighting, and rough column layout.',
    type: 'document',
    fileFormat: 'PDF',
    url: 'https://cbseacademic.nic.in',
    subject: 'all',
    chapter: 'All Chapters',
    folderId: 'folder_general_topper',
    accessTier: 'infinity',
    fileSize: '12.4 MB',
    pages: 48,
    tags: ['Infinity Exclusive', 'Topper Answer Copy', '100/100 Scorecard'],
    authorName: 'CBSE State Topper Network',
    createdAt: new Date().toISOString(),
    downloadsCount: 2410
  }
];

// Helper to seed initial resources into local storage or Firestore
export function getInitialFolders(): ResourceFolder[] {
  const cached = loadItem<ResourceFolder[]>(FOLDERS_CACHE_KEY, []);
  if (cached && cached.length > 0) return cached;
  saveItem(FOLDERS_CACHE_KEY, DEFAULT_RESOURCE_FOLDERS);
  return DEFAULT_RESOURCE_FOLDERS;
}

export function getInitialResources(): ResourceItem[] {
  const cached = loadItem<ResourceItem[]>(RESOURCES_CACHE_KEY, []);
  if (cached && cached.length > 0) return cached;
  saveItem(RESOURCES_CACHE_KEY, DEFAULT_RESOURCE_ITEMS);
  return DEFAULT_RESOURCE_ITEMS;
}

/**
 * Real-time listener for Resource Folders from Firestore with local fallback
 */
export function subscribeResourceFolders(onUpdate: (folders: ResourceFolder[]) => void): () => void {
  // Call immediately with cached data
  const initial = getInitialFolders();
  onUpdate(initial);

  try {
    const unsub = onSnapshot(collection(db, 'resourceFolders'), (snap) => {
      if (!snap.empty) {
        const firestoreFolders = snap.docs.map(d => ({ id: d.id, ...d.data() } as ResourceFolder));
        saveItem(FOLDERS_CACHE_KEY, firestoreFolders);
        onUpdate(firestoreFolders);
      } else {
        // If firestore is empty, seed defaults into Firestore asynchronously
        seedDefaultFoldersToFirestore();
      }
    }, (err) => {
      console.warn('[ResourceService] Firestore folders snapshot warning (using cache):', err.message);
      onUpdate(getInitialFolders());
    });
    return unsub;
  } catch (err) {
    console.warn('[ResourceService] Could not establish Firestore listener for folders:', err);
    return () => {};
  }
}

/**
 * Real-time listener for Resource Items from Firestore with local fallback
 */
export function subscribeResourceItems(onUpdate: (resources: ResourceItem[]) => void): () => void {
  // Call immediately with cached data
  const initial = getInitialResources();
  onUpdate(initial);

  try {
    const unsub = onSnapshot(collection(db, 'resources'), (snap) => {
      if (!snap.empty) {
        const firestoreResources = snap.docs.map(d => ({ id: d.id, ...d.data() } as ResourceItem));
        saveItem(RESOURCES_CACHE_KEY, firestoreResources);
        onUpdate(firestoreResources);
      } else {
        // If firestore is empty, seed defaults into Firestore asynchronously
        seedDefaultResourcesToFirestore();
      }
    }, (err) => {
      console.warn('[ResourceService] Firestore resources snapshot warning (using cache):', err.message);
      onUpdate(getInitialResources());
    });
    return unsub;
  } catch (err) {
    console.warn('[ResourceService] Could not establish Firestore listener for resources:', err);
    return () => {};
  }
}

/**
 * Seed initial folders to Firestore
 */
async function seedDefaultFoldersToFirestore() {
  try {
    for (const folder of DEFAULT_RESOURCE_FOLDERS) {
      await setDoc(doc(db, 'resourceFolders', folder.id), folder, { merge: true });
    }
  } catch (e) {
    console.warn('[ResourceService] Cloud seed folders notice:', e);
  }
}

/**
 * Seed initial resources to Firestore
 */
async function seedDefaultResourcesToFirestore() {
  try {
    for (const res of DEFAULT_RESOURCE_ITEMS) {
      await setDoc(doc(db, 'resources', res.id), res, { merge: true });
    }
  } catch (e) {
    console.warn('[ResourceService] Cloud seed resources notice:', e);
  }
}

/**
 * Create or update a folder
 */
export async function saveFolder(folder: ResourceFolder): Promise<void> {
  // Save to local cache first for instant feedback
  const current = loadItem<ResourceFolder[]>(FOLDERS_CACHE_KEY, DEFAULT_RESOURCE_FOLDERS);
  const existingIdx = current.findIndex(f => f.id === folder.id);
  let updated: ResourceFolder[];
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = folder;
  } else {
    updated = [folder, ...current];
  }
  saveItem(FOLDERS_CACHE_KEY, updated);

  // Sync to Firestore
  try {
    await setDoc(doc(db, 'resourceFolders', folder.id), {
      ...folder,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (err) {
    console.warn('[ResourceService] Firestore folder sync notice:', err);
  }
}

/**
 * Delete a folder
 */
export async function deleteFolder(folderId: string): Promise<void> {
  const current = loadItem<ResourceFolder[]>(FOLDERS_CACHE_KEY, DEFAULT_RESOURCE_FOLDERS);
  const updated = current.filter(f => f.id !== folderId);
  saveItem(FOLDERS_CACHE_KEY, updated);

  try {
    await deleteDoc(doc(db, 'resourceFolders', folderId));
  } catch (err) {
    console.warn('[ResourceService] Firestore folder deletion notice:', err);
  }
}

/**
 * Create or update a resource item
 */
export async function saveResourceItem(item: ResourceItem): Promise<void> {
  // If item has uploaded fileData, store in IndexedDB
  if (item.fileData) {
    try {
      const approxBytes = Math.round((item.fileData.length * 3) / 4);
      await saveFileBlob(
        item.id,
        item.fileData,
        item.fileName || `${item.title}.pdf`,
        item.mimeType || 'application/pdf',
        approxBytes
      );
    } catch (e) {
      console.warn('[ResourceService] File blob save warning:', e);
    }
  }

  const current = loadItem<ResourceItem[]>(RESOURCES_CACHE_KEY, DEFAULT_RESOURCE_ITEMS);
  const existingIdx = current.findIndex(r => r.id === item.id);
  let updated: ResourceItem[];
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = item;
  } else {
    updated = [item, ...current];
  }
  saveItem(RESOURCES_CACHE_KEY, updated);

  try {
    // If fileData is larger than ~600KB, omit fileData from firestore to protect against 1MB limit
    const firestoreItem = { ...item };
    if (firestoreItem.fileData && firestoreItem.fileData.length > 700000) {
      delete (firestoreItem as any).fileData;
    }

    await setDoc(doc(db, 'resources', item.id), {
      ...firestoreItem,
      updatedAt: serverTimestamp()
    }, { merge: true });
  } catch (err) {
    console.warn('[ResourceService] Firestore resource sync notice:', err);
  }
}

/**
 * Delete a resource item
 */
export async function deleteResourceItem(itemId: string): Promise<void> {
  const current = loadItem<ResourceItem[]>(RESOURCES_CACHE_KEY, DEFAULT_RESOURCE_ITEMS);
  const updated = current.filter(r => r.id !== itemId);
  saveItem(RESOURCES_CACHE_KEY, updated);

  try {
    await deleteFileBlob(itemId);
  } catch (e) {
    console.warn('[ResourceService] File blob deletion error:', e);
  }

  try {
    await deleteDoc(doc(db, 'resources', itemId));
  } catch (err) {
    console.warn('[ResourceService] Firestore resource deletion notice:', err);
  }
}
