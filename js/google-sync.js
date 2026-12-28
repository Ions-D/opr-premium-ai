/**
 * ============================================================================
 * OPR PREMIUM AI — Modul Integrasi Google Sheet & Google Drive (Apps Script)
 * - Auto-sync paparan Dashboard daripada Google Sheet (doGet)
 * - Hantar & kemas kini rekod OPR ke Google Sheet (doPost action=saveRecord)
 * - Muat naik Laporan PDF Dashboard Keseluruhan & OPR Individu ke Google Drive
 *   (doPost action=uploadPdf)
 * ============================================================================
 */

import { createNewProject } from './storage.js';

export const GOOGLE_DEFAULTS = {
  driveFolderId: '11ayqS7mrODFLx5jnKyoP86xswz7QgngZ',
  sheetId: '1bdKl-xdTsVLUPqot9MejAZ-sAH73w8jOCclbb5DDeIU',
  webAppUrl: 'https://script.google.com/macros/s/AKfycbx2-iiS-ZhMysHeypL3Pfkm2vss8jHK--IMj7POO8_hzSJdpof9OfSxbHl1VnSJqeI9/exec',
  autoSync: true,
  syncIntervalSec: 45,
};

export const GOOGLE_SHEET_HEADERS = [
  'ID_Projek',
  'Tarikh_Kemaskini',
  'Nama_Projek',
  'Status',
  'Tajuk_Program',
  'Tarikh_Program',
  'Masa',
  'Tempat',
  'Penganjur',
  'Kumpulan_Sasaran',
  'Bilangan_Peserta',
  'Penyelaras',
  'Penceramah',
  'Fasilitator',
  'Ringkasan_Program',
  'Objektif_Program',
  'Aktiviti_Utama',
  'Data_Utama',
  'Impak_Program',
  'Rumusan_Tindakan',
  'Kredit_Penyedia',
  'Templat_OPR',
  'Skor_Kualiti',
  'Bilangan_Eksport',
  'ID_Fail_PDF_Drive',
  'Pautan_PDF_Drive',
];

const GOOGLE_SETTINGS_KEY = 'opr_premium_ai_google_sync_v1';

export function loadGoogleConfig() {
  try {
    const raw = localStorage.getItem(GOOGLE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...GOOGLE_DEFAULTS,
        ...parsed,
        webAppUrl: parsed.webAppUrl && parsed.webAppUrl.trim() ? parsed.webAppUrl.trim() : GOOGLE_DEFAULTS.webAppUrl,
      };
    }
  } catch {
    // Abaikan ralat storan
  }
  return { ...GOOGLE_DEFAULTS };
}

export function saveGoogleConfig(cfg) {
  const merged = { ...GOOGLE_DEFAULTS, ...cfg };
  try {
    localStorage.setItem(GOOGLE_SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // Abaikan ralat storan
  }
  return merged;
}

export function isGoogleConnected(cfg = loadGoogleConfig()) {
  return Boolean(cfg.webAppUrl && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(cfg.webAppUrl.trim()));
}

/**
 * Tukar objek projek tempatan kepada baris rekod Google Sheet (26 lajur).
 */
export function projectToSheetRecord(project) {
  const f = project.analysis?.fields || {};
  return {
    ID_Projek: project.id,
    Tarikh_Kemaskini: project.updatedAt || new Date().toISOString(),
    Nama_Projek: project.name || '',
    Status: project.status || 'Draf',
    Tajuk_Program: f.tajuk || '',
    Tarikh_Program: f.tarikh || '',
    Masa: f.masa || '',
    Tempat: f.tempat || '',
    Penganjur: f.penganjur || '',
    Kumpulan_Sasaran: f.kumpulanSasaran || '',
    Bilangan_Peserta: f.bilanganPeserta || '',
    Penyelaras: f.penyelaras || '',
    Penceramah: f.penceramah || '',
    Fasilitator: f.fasilitator || '',
    Ringkasan_Program: f.ringkasan || '',
    Objektif_Program: f.objektif || '',
    Aktiviti_Utama: Array.isArray(f.aktivitiUtama) ? f.aktivitiUtama.join(' | ') : String(f.aktivitiUtama || ''),
    Data_Utama: Array.isArray(f.dataUtama)
      ? f.dataUtama.map((d) => `${d.label || ''}: ${d.nilai || ''}`).join(' | ')
      : String(f.dataUtama || ''),
    Impak_Program: f.impak || '',
    Rumusan_Tindakan: f.rumusan || '',
    Kredit_Penyedia: f.kreditPenyedia || '',
    Templat_OPR: project.design?.templateId || 'premium-editorial',
    Skor_Kualiti: project.lastQualityReport?.score ?? '',
    Bilangan_Eksport: Number(project.exportedCount || 0),
    ID_Fail_PDF_Drive: project.drivePdfFileId || '',
    Pautan_PDF_Drive: project.drivePdfUrl || '',
  };
}

/**
 * Tukar baris rekod daripada Google Sheet kepada struktur projek OPR PREMIUM AI.
 */
export function sheetRecordToProject(row, existingLocal = null) {
  const base = existingLocal ? { ...existingLocal } : createNewProject(row.Nama_Projek || row.Tajuk_Program || 'Projek Google Sheet');
  base.id = String(row.ID_Projek || base.id);
  base.name = String(row.Nama_Projek || row.Tajuk_Program || base.name);
  base.updatedAt = row.Tarikh_Kemaskini || base.updatedAt;
  base.status = String(row.Status || base.status || 'Draf');
  base.exportedCount = Math.max(Number(row.Bilangan_Eksport || 0), Number(base.exportedCount || 0));
  base.drivePdfFileId = String(row.ID_Fail_PDF_Drive || base.drivePdfFileId || '');
  base.drivePdfUrl = String(row.Pautan_PDF_Drive || base.drivePdfUrl || '');
  base.syncedFromSheet = true;

  const parseActivities = (str) =>
    String(str || '')
      .split(/\s*\|\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

  const parseStats = (str) =>
    String(str || '')
      .split(/\s*\|\s*/)
      .map((entry) => {
        const idx = entry.indexOf(':');
        if (idx < 0) return null;
        return {
          label: entry.slice(0, idx).trim(),
          nilai: entry.slice(idx + 1).trim(),
          sumber: 'Google Sheet',
        };
      })
      .filter((x) => x && (x.label || x.nilai));

  base.analysis = {
    ...(base.analysis || {}),
    fields: {
      ...(base.analysis?.fields || {}),
      tajuk: row.Tajuk_Program || base.analysis?.fields?.tajuk || '[DATA DIPERLUKAN]',
      tarikh: row.Tarikh_Program || base.analysis?.fields?.tarikh || '[DATA DIPERLUKAN]',
      masa: row.Masa || base.analysis?.fields?.masa || '[DATA DIPERLUKAN]',
      tempat: row.Tempat || base.analysis?.fields?.tempat || '[DATA DIPERLUKAN]',
      penganjur: row.Penganjur || base.analysis?.fields?.penganjur || '[DATA DIPERLUKAN]',
      kumpulanSasaran: row.Kumpulan_Sasaran || base.analysis?.fields?.kumpulanSasaran || '[DATA DIPERLUKAN]',
      bilanganPeserta: row.Bilangan_Peserta || base.analysis?.fields?.bilanganPeserta || '[DATA DIPERLUKAN]',
      penyelaras: row.Penyelaras || base.analysis?.fields?.penyelaras || '[DATA DIPERLUKAN]',
      penceramah: row.Penceramah || base.analysis?.fields?.penceramah || '[DATA DIPERLUKAN]',
      fasilitator: row.Fasilitator || base.analysis?.fields?.fasilitator || '[DATA DIPERLUKAN]',
      ringkasan: row.Ringkasan_Program || base.analysis?.fields?.ringkasan || '[DATA DIPERLUKAN]',
      objektif: row.Objektif_Program || base.analysis?.fields?.objektif || '[DATA DIPERLUKAN]',
      aktivitiUtama: row.Aktiviti_Utama ? parseActivities(row.Aktiviti_Utama) : (base.analysis?.fields?.aktivitiUtama || []),
      dataUtama: row.Data_Utama ? parseStats(row.Data_Utama) : (base.analysis?.fields?.dataUtama || []),
      impak: row.Impak_Program || base.analysis?.fields?.impak || '[DATA DIPERLUKAN]',
      rumusan: row.Rumusan_Tindakan || base.analysis?.fields?.rumusan || '[DATA DIPERLUKAN]',
      kreditPenyedia: row.Kredit_Penyedia || base.analysis?.fields?.kreditPenyedia || '[DATA DIPERLUKAN]',
    },
    analyzedAt: base.analysis?.analyzedAt || row.Tarikh_Kemaskini || new Date().toISOString(),
    engine: base.analysis?.engine || 'Disegerak daripada Google Sheet',
  };

  if (['Disahkan', 'Sedia Eksport', 'Dieksport'].includes(base.status)) {
    base.contentConfirmed = true;
  }
  if (row.Templat_OPR) {
    base.design = { ...(base.design || {}), templateId: row.Templat_OPR };
  }
  if (row.Skor_Kualiti !== '' && row.Skor_Kualiti !== undefined) {
    base.lastQualityReport = base.lastQualityReport || { score: Number(row.Skor_Kualiti) };
  }
  return base;
}

/**
 * Uji sambungan doGet?action=ping ke Google Apps Script Web App.
 */
export async function pingGoogleWebApp(webAppUrl) {
  const url = `${webAppUrl.trim()}?action=ping&_t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Sambungan gagal.');
  return json;
}

/**
 * Tarik semua rekod daripada Google Sheet untuk Auto-Sync Dashboard (doGet).
 */
export async function fetchAllFromGoogleSheet(cfg = loadGoogleConfig()) {
  if (!isGoogleConnected(cfg)) {
    throw new Error('URL Web App Apps Script belum dikonfigurasi.');
  }
  const url = `${cfg.webAppUrl.trim()}?action=getAll&_t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  if (!res.ok) throw new Error(`Ralat rangkaian Google Sheet (HTTP ${res.status})`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal membaca data Google Sheet.');
  return json;
}

/**
 * Hantar/kemas kini rekod borang ke Google Sheet (doPost action=saveRecord).
 * Menggunakan Content-Type text/plain untuk mengelakkan CORS preflight pada Apps Script.
 */
export async function pushRecordToGoogleSheet(project, cfg = loadGoogleConfig()) {
  if (!isGoogleConnected(cfg)) {
    throw new Error('URL Web App Apps Script belum dikonfigurasi.');
  }
  const payload = {
    action: 'saveRecord',
    record: projectToSheetRecord(project),
  };
  const res = await fetch(cfg.webAppUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Gagal menghantar ke Google Sheet (HTTP ${res.status})`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Apps Script menolak permintaan simpan rekod.');
  return json;
}

/**
 * Padam rekod daripada Google Sheet (doPost action=deleteRecord).
 */
export async function deleteRecordFromGoogleSheet(projectId, cfg = loadGoogleConfig()) {
  if (!isGoogleConnected(cfg)) return null;
  const res = await fetch(cfg.webAppUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'deleteRecord', id: projectId }),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error('Gagal menukar PDF kepada Base64.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Muat naik fail PDF (Dashboard Keseluruhan atau OPR Individu) terus ke Google Drive
 * (ID Folder: 11ayqS7mrODFLx5jnKyoP86xswz7QgngZ) & rekodkan pautan ke Google Sheet!
 */
export async function uploadPdfBlobToGoogleDrive(
  { pdfBlob, fileName, reportType = 'individu', project = null },
  cfg = loadGoogleConfig()
) {
  if (!isGoogleConnected(cfg)) {
    throw new Error('URL Web App Apps Script belum dikonfigurasi. Buka tetapan "Google Drive & Sheet" di penjuru kanan atas.');
  }
  const pdfBase64 = await blobToBase64(pdfBlob);
  const payload = {
    action: 'uploadPdf',
    reportType,
    projectId: project?.id || 'DASHBOARD_KESELURUHAN',
    fileName,
    pdfBase64,
    record: project ? projectToSheetRecord(project) : null,
  };

  const res = await fetch(cfg.webAppUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Gagal memuat naik PDF ke Google Drive (HTTP ${res.status})`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Muat naik PDF ke Google Drive gagal.');
  return json;
}
