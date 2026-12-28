/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 11: Pengurusan Storan Projek Berasingan (IndexedDB)
 * Setiap projek OPR disimpan secara berasingan dengan sokongan buka semula,
 * namakan semula, kemas kini, padam dengan pengesahan, dan muat turun semula.
 * ============================================================================
 */

import { createEmptyFields } from './ai-engine.js';
import { generateId } from './doc-parser.js';

const DB_NAME = 'OPR_PREMIUM_AI_DB_V1';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const SETTINGS_KEY = 'opr_premium_ai_settings_v1';
const FALLBACK_KEY = 'opr_premium_ai_projects_fallback_v1';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak disokong'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka pangkalan data projek.'));
  });
  return dbPromise;
}

export function createNewProject(initialName = '') {
  const now = new Date().toISOString();
  const dateLabel = new Date().toLocaleDateString('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return {
    id: generateId('opr'),
    name: initialName || `Projek OPR — ${dateLabel}`,
    createdAt: now,
    updatedAt: now,
    status: 'Draf', // 'Draf' | 'Dianalisis' | 'Disahkan' | 'Sedia Eksport' | 'Dieksport'
    currentStep: 'upload', // 'upload' | 'review' | 'media' | 'design' | 'export'
    files: [],
    analysis: {
      fields: createEmptyFields(),
      sources: {},
      conflicts: {},
      notes: [],
      analyzedAt: null,
      engine: null,
      docCount: 0,
    },
    contentConfirmed: false,
    confirmedAt: null,
    media: {
      heroImageId: null,
      supportImageIds: [],
      crops: {}, // { [fileId]: { x, y, w, h } } nisbah 0..1 (tanpa mengubah identiti individu)
    },
    logoFileId: null,
    referenceFileId: null,
    referenceStyleHint: null, // { primary, accent, toneLabel } — rujukan gaya visual sahaja
    design: {
      templateId: 'premium-editorial', // Lalai wajib: Premium Editorial
      useReferenceAccent: false,
    },
    lastQualityReport: null,
    lastLayoutTelemetry: null,
    previewThumbnail: null,
    exportedCount: 0,
    lastExportedAt: null,
  };
}

export async function listProjects() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result || []).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch {
      return [];
    }
  }
}

export async function getProject(projectId) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(projectId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const list = await listProjects();
    return list.find((p) => p.id === projectId) || null;
  }
}

export async function saveProject(project) {
  project.updatedAt = new Date().toISOString();
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return project;
  } catch {
    const list = await listProjects();
    const idx = list.findIndex((p) => p.id === project.id);
    if (idx >= 0) list[idx] = project;
    else list.unshift(project);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(list));
    return project;
  }
}

export async function deleteProject(projectId) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = (await listProjects()).filter((p) => p.id !== projectId);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(list));
  }
}

export async function renameProject(projectId, newName) {
  const proj = await getProject(projectId);
  if (!proj) return null;
  proj.name = newName.trim() || proj.name;
  return saveProject(proj);
}

export function loadAISettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Abaikan ralat storan
  }
  return {
    mode: 'local', // 'local' | 'gemini'
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
  };
}

export function saveAISettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Abaikan ralat storan
  }
}
