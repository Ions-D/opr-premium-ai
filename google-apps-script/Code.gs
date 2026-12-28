/**
 * ============================================================================
 * OPR PREMIUM AI — Google Apps Script (Versi Penuh Google Drive & Google Sheet)
 * ============================================================================
 * Google Drive Folder ID : 11ayqS7mrODFLx5jnKyoP86xswz7QgngZ
 * Google Sheet ID        : 1bdKl-xdTsVLUPqot9MejAZ-sAH73w8jOCclbb5DDeIU
 *
 * FUNGSI UTAMA:
 * 1. doGet(e)  - Auto-sync data Dashboard & senarai rekod daripada Google Sheet
 * 2. doPost(e) - Hantar/kemas kini rekod ke Google Sheet, padam rekod, dan
 *                simpan Laporan PDF (Dashboard Keseluruhan & OPR Individu)
 *                terus ke Google Drive + log pautan automatik ke Google Sheet.
 *
 * CARA DEPLOY:
 * 1. Buka https://script.google.com -> New Project -> Tampal keseluruhan kod ini.
 * 2. Simpan (Ctrl+S), pilih fungsi "testSetup" dan klik Run sekali untuk beri izin
 *    akses Google Drive & Google Sheets.
 * 3. Klik Deploy -> New deployment -> Pilih jenis: Web app
 *    - Execute as: Me (akaun anda)
 *    - Who has access: Anyone
 * 4. Salin Web App URL (berakhir dengan /exec) dan tampal dalam tetapan
 *    "Google Drive & Sheet" pada aplikasi OPR PREMIUM AI.
 * ============================================================================
 */

const CONFIG = {
  SPREADSHEET_ID: '1bdKl-xdTsVLUPqot9MejAZ-sAH73w8jOCclbb5DDeIU',
  DRIVE_FOLDER_ID: '11ayqS7mrODFLx5jnKyoP86xswz7QgngZ',
  MAIN_SHEET_NAME: 'Rekod_OPR', // Jika tiada tab ini, sistem guna helaian pertama (cth: Sheet1)
  LOG_SHEET_NAME: 'Log_Laporan_Drive',
};

const MAIN_HEADERS = [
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

const LOG_HEADERS = [
  'Tarikh_Jana',
  'Jenis_Laporan',
  'ID_Projek',
  'Nama_Fail',
  'ID_Fail_Drive',
  'Pautan_Lihat',
  'Pautan_Muat_Turun',
  'Saiz_Bait',
];

/**
 * ============================================================================
 * FUNGSI doGet(e) — Membaca Data Google Sheet untuk Auto-Sync Dashboard
 * ============================================================================
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || 'getAll').trim();

    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const mainSheet = getOrInitMainSheet_(ss);
    const logSheet = getOrInitLogSheet_(ss);

    if (action === 'ping') {
      const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
      const count = Math.max(0, mainSheet.getLastRow() - 1);
      return jsonResponse_({
        ok: true,
        action: 'ping',
        message: 'Sambungan Google Sheet & Google Drive berjaya.',
        sheetId: CONFIG.SPREADSHEET_ID,
        sheetName: mainSheet.getName(),
        folderId: CONFIG.DRIVE_FOLDER_ID,
        folderName: folder.getName(),
        folderUrl: folder.getUrl(),
        recordCount: count,
        timestamp: new Date().toISOString(),
      });
    }

    const records = readSheetObjects_(mainSheet, MAIN_HEADERS);

    if (action === 'getById') {
      const targetId = String(params.id || '').trim();
      const found = records.find(function (r) {
        return String(r.ID_Projek) === targetId;
      }) || null;
      return jsonResponse_({
        ok: true,
        action: 'getById',
        record: found,
        timestamp: new Date().toISOString(),
      });
    }

    const driveLogs = readSheetObjects_(logSheet, LOG_HEADERS);
    const summary = computeDashboardSummary_(records, driveLogs);

    return jsonResponse_({
      ok: true,
      action: 'getAll',
      sheetName: mainSheet.getName(),
      folderId: CONFIG.DRIVE_FOLDER_ID,
      summary: summary,
      records: records,
      driveLogs: driveLogs,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * ============================================================================
 * FUNGSI doPost(e) — Hantar Data ke Google Sheet & Simpan PDF ke Google Drive
 * ============================================================================
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const body = parseRequestBody_(e);
    const action = String(body.action || 'saveRecord').trim();

    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const mainSheet = getOrInitMainSheet_(ss);
    const logSheet = getOrInitLogSheet_(ss);

    if (action === 'initHeaders') {
      return jsonResponse_({
        ok: true,
        action: 'initHeaders',
        sheetName: mainSheet.getName(),
        headers: MAIN_HEADERS,
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'saveRecord') {
      const rec = body.record || body.data || body;
      const result = upsertRecord_(mainSheet, rec);
      return jsonResponse_({
        ok: true,
        action: 'saveRecord',
        mode: result.mode,
        rowIndex: result.rowIndex,
        id: result.id,
        record: result.record,
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'uploadPdf') {
      const uploadResult = savePdfToDriveAndSheet_(mainSheet, logSheet, body);
      return jsonResponse_(uploadResult);
    }

    if (action === 'deleteRecord') {
      const id = String(body.id || body.ID_Projek || '').trim();
      if (!id) {
        return jsonResponse_({ ok: false, error: 'ID_Projek diperlukan untuk pemadaman.' });
      }
      const deleted = deleteRecordById_(mainSheet, id);
      return jsonResponse_({
        ok: true,
        action: 'deleteRecord',
        id: id,
        deleted: deleted,
        timestamp: new Date().toISOString(),
      });
    }

    return jsonResponse_({
      ok: false,
      error: 'Tindakan tidak dikenali: ' + action,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
      timestamp: new Date().toISOString(),
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

/**
 * ============================================================================
 * FUNGSI PEMBANTU GOOGLE DRIVE & GOOGLE SHEET
 * ============================================================================
 */

function getOrInitMainSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.MAIN_SHEET_NAME);
  if (!sheet) {
    // Cari helaian selain Log_Laporan_Drive; jika tiada, cipta tab Rekod_OPR baharu
    const sheets = ss.getSheets();
    sheet = sheets.find(function (s) {
      return s.getName() !== CONFIG.LOG_SHEET_NAME;
    }) || ss.insertSheet(CONFIG.MAIN_SHEET_NAME);
  }
  ensureHeaders_(sheet, MAIN_HEADERS);
  return sheet;
}

function getOrInitLogSheet_(ss) {
  let sheet = ss.getSheetByName(CONFIG.LOG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.LOG_SHEET_NAME);
  }
  ensureHeaders_(sheet, LOG_HEADERS);
  return sheet;
}

function ensureHeaders_(sheet, expectedHeaders) {
  const lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    styleHeaderRow_(sheet, expectedHeaders.length);
    return;
  }
  const firstCell = String(sheet.getRange(1, 1).getValue() || '').trim();
  if (!firstCell) {
    sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
    styleHeaderRow_(sheet, expectedHeaders.length);
  }
}

function styleHeaderRow_(sheet, colCount) {
  const range = sheet.getRange(1, 1, 1, colCount);
  range
    .setFontWeight('bold')
    .setBackground('#0F2747')
    .setFontColor('#FFFFFF')
    .setHorizontalAlignment('left');
  sheet.setFrozenRows(1);
}

function parseRequestBody_(e) {
  if (!e) return {};
  if (e.postData && e.postData.contents) {
    const raw = e.postData.contents.trim();
    if (raw.charAt(0) === '{' || raw.charAt(0) === '[') {
      return JSON.parse(raw);
    }
  }
  if (e.parameter && e.parameter.payload) {
    return JSON.parse(e.parameter.payload);
  }
  return e.parameter || {};
}

function readSheetObjects_(sheet, fallbackHeaders) {
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), fallbackHeaders.length);
  if (lastRow <= 1) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h, idx) {
    const trimmed = String(h || '').trim();
    return trimmed || fallbackHeaders[idx] || ('Col_' + (idx + 1));
  });

  const rows = [];
  for (var r = 1; r < values.length; r++) {
    const rowArr = values[r];
    const hasAny = rowArr.some(function (cell) {
      return cell !== '' && cell !== null && cell !== undefined;
    });
    if (!hasAny) continue;

    const obj = {};
    for (var c = 0; c < headers.length; c++) {
      var val = rowArr[c];
      if (val instanceof Date) {
        val = val.toISOString();
      }
      obj[headers[c]] = val === undefined || val === null ? '' : val;
    }
    rows.push(obj);
  }

  // Susun terkini di atas
  return rows.reverse();
}

function upsertRecord_(sheet, rec) {
  const nowIso = new Date().toISOString();
  const id = String(rec.ID_Projek || rec.id || ('opr_' + Date.now())).trim();

  const normalized = {
    ID_Projek: id,
    Tarikh_Kemaskini: rec.Tarikh_Kemaskini || nowIso,
    Nama_Projek: rec.Nama_Projek || rec.name || '',
    Status: rec.Status || rec.status || 'Draf',
    Tajuk_Program: rec.Tajuk_Program || '',
    Tarikh_Program: rec.Tarikh_Program || '',
    Masa: rec.Masa || '',
    Tempat: rec.Tempat || '',
    Penganjur: rec.Penganjur || '',
    Kumpulan_Sasaran: rec.Kumpulan_Sasaran || '',
    Bilangan_Peserta: rec.Bilangan_Peserta || '',
    Penyelaras: rec.Penyelaras || '',
    Penceramah: rec.Penceramah || '',
    Fasilitator: rec.Fasilitator || '',
    Ringkasan_Program: rec.Ringkasan_Program || '',
    Objektif_Program: rec.Objektif_Program || '',
    Aktiviti_Utama: Array.isArray(rec.Aktiviti_Utama)
      ? rec.Aktiviti_Utama.join(' | ')
      : String(rec.Aktiviti_Utama || ''),
    Data_Utama: Array.isArray(rec.Data_Utama)
      ? rec.Data_Utama.map(function (d) {
          return (d.label || '') + ': ' + (d.nilai || '');
        }).join(' | ')
      : String(rec.Data_Utama || ''),
    Impak_Program: rec.Impak_Program || '',
    Rumusan_Tindakan: rec.Rumusan_Tindakan || '',
    Kredit_Penyedia: rec.Kredit_Penyedia || '',
    Templat_OPR: rec.Templat_OPR || 'premium-editorial',
    Skor_Kualiti: rec.Skor_Kualiti !== undefined && rec.Skor_Kualiti !== null ? rec.Skor_Kualiti : '',
    Bilangan_Eksport: Number(rec.Bilangan_Eksport || 0),
    ID_Fail_PDF_Drive: rec.ID_Fail_PDF_Drive || '',
    Pautan_PDF_Drive: rec.Pautan_PDF_Drive || '',
  };

  const lastRow = sheet.getLastRow();
  let existingRowIdx = -1;

  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === id) {
        existingRowIdx = i + 2;
        break;
      }
    }
  }

  // Kekalkan pautan Drive sedia ada jika kemaskini borang tidak menghantar pautan baharu
  if (existingRowIdx > 0) {
    const oldRow = sheet.getRange(existingRowIdx, 1, 1, MAIN_HEADERS.length).getValues()[0];
    if (!normalized.ID_Fail_PDF_Drive && oldRow[24]) normalized.ID_Fail_PDF_Drive = oldRow[24];
    if (!normalized.Pautan_PDF_Drive && oldRow[25]) normalized.Pautan_PDF_Drive = oldRow[25];
    if (normalized.Bilangan_Eksport === 0 && Number(oldRow[23]) > 0) {
      normalized.Bilangan_Eksport = Number(oldRow[23]);
    }
  }

  const rowValues = MAIN_HEADERS.map(function (h) {
    return normalized[h] !== undefined ? normalized[h] : '';
  });

  if (existingRowIdx > 0) {
    sheet.getRange(existingRowIdx, 1, 1, MAIN_HEADERS.length).setValues([rowValues]);
    return { mode: 'updated', rowIndex: existingRowIdx, id: id, record: normalized };
  } else {
    sheet.appendRow(rowValues);
    return { mode: 'inserted', rowIndex: sheet.getLastRow(), id: id, record: normalized };
  }
}

function savePdfToDriveAndSheet_(mainSheet, logSheet, body) {
  const base64Raw = String(body.pdfBase64 || '').trim();
  if (!base64Raw) {
    throw new Error('Data pdfBase64 tidak dibekalkan.');
  }

  // Buang awalan data URI jika ada
  const cleanBase64 = base64Raw.indexOf(',') >= 0 ? base64Raw.split(',')[1] : base64Raw;
  const decodedBytes = Utilities.base64Decode(cleanBase64);

  const reportType = String(body.reportType || 'individu').trim(); // 'individu' | 'keseluruhan'
  const projectId = String(body.projectId || body.ID_Projek || '').trim();
  const safeFileName = String(
    body.fileName ||
      ('OPR_' + reportType.toUpperCase() + '_' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyyMMdd_HHmmss') + '.pdf')
  ).replace(/[\\/:*?"<>|]/g, '_');

  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const blob = Utilities.newBlob(decodedBytes, 'application/pdf', safeFileName);
  const createdFile = folder.createFile(blob);

  // Benarkan pautan dilihat (abaikan jika dasar Google Workspace menyekat perkongsian awam)
  try {
    createdFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {}

  const fileId = createdFile.getId();
  const fileUrl = createdFile.getUrl();
  const downloadUrl = 'https://drive.google.com/uc?export=download&id=' + fileId;
  const nowIso = new Date().toISOString();

  // 1. Log fail PDF ke tab Log_Laporan_Drive
  logSheet.appendRow([
    nowIso,
    reportType === 'keseluruhan' ? 'Dashboard Keseluruhan' : 'OPR Individu',
    projectId || 'DASHBOARD_KESELURUHAN',
    safeFileName,
    fileId,
    fileUrl,
    downloadUrl,
    decodedBytes.length,
  ]);

  // 2. Jika laporan individu & rekod dibekalkan/wujud, kemas kini pautan PDF Drive dalam Google Sheet utama
  if (reportType === 'individu' && projectId) {
    if (body.record) {
      const recToSave = Object.assign({}, body.record, {
        ID_Projek: projectId,
        Status: 'Dieksport',
        ID_Fail_PDF_Drive: fileId,
        Pautan_PDF_Drive: fileUrl,
        Bilangan_Eksport: Math.max(1, Number(body.record.Bilangan_Eksport || 0)),
      });
      upsertRecord_(mainSheet, recToSave);
    } else {
      const lastRow = mainSheet.getLastRow();
      if (lastRow >= 2) {
        const ids = mainSheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === projectId) {
            const rowNum = i + 2;
            const prevExport = Number(mainSheet.getRange(rowNum, 24).getValue() || 0);
            mainSheet.getRange(rowNum, 2).setValue(nowIso);
            mainSheet.getRange(rowNum, 4).setValue('Dieksport');
            mainSheet.getRange(rowNum, 24).setValue(prevExport + 1);
            mainSheet.getRange(rowNum, 25).setValue(fileId);
            mainSheet.getRange(rowNum, 26).setValue(fileUrl);
            break;
          }
        }
      }
    }
  }

  return {
    ok: true,
    action: 'uploadPdf',
    reportType: reportType,
    projectId: projectId || 'DASHBOARD_KESELURUHAN',
    fileId: fileId,
    fileName: safeFileName,
    fileUrl: fileUrl,
    downloadUrl: downloadUrl,
    folderId: CONFIG.DRIVE_FOLDER_ID,
    folderUrl: folder.getUrl(),
    sizeBytes: decodedBytes.length,
    timestamp: nowIso,
  };
}

function deleteRecordById_(sheet, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).trim() === targetId) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function computeDashboardSummary_(records, driveLogs) {
  var exported = 0;
  var confirmed = 0;
  var totalPeserta = 0;

  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    if (String(r.Status) === 'Dieksport' || Number(r.Bilangan_Eksport) > 0) exported++;
    if (String(r.Status) === 'Disahkan' || String(r.Status) === 'Sedia Eksport' || String(r.Status) === 'Dieksport') {
      confirmed++;
    }
    var m = String(r.Bilangan_Peserta || '').match(/\d+/);
    if (m) totalPeserta += parseInt(m[0], 10);
  }

  return {
    totalProjek: records.length,
    jumlahDieksport: exported,
    jumlahDisahkan: confirmed,
    jumlahPesertaKeseluruhan: totalPeserta,
    jumlahPdfDrive: driveLogs.length,
    projekTerkini: records.length > 0 ? records[0] : null,
  };
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Jalankan fungsi ini SEKALI di editor Apps Script (Klik Run)
 * untuk mengesahkan kebenaran akses Google Sheet & Google Drive anda.
 */
function testSetup() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const mainSheet = getOrInitMainSheet_(ss);
  const logSheet = getOrInitLogSheet_(ss);
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);

  Logger.log('BERJAYA! Google Sheet: ' + ss.getName() + ' (Tab: ' + mainSheet.getName() + ', ' + logSheet.getName() + ')');
  Logger.log('BERJAYA! Google Drive Folder: ' + folder.getName() + ' (' + folder.getUrl() + ')');
}
