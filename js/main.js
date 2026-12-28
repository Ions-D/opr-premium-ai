/**
 * ============================================================================
 * OPR PREMIUM AI — Pengawal Utama Aplikasi (SPA Controller & Workflow Router)
 * ============================================================================
 */

import { analyzeDocumentsLocally, analyzeDocumentsWithGemini } from './ai-engine.js';
import {
  downloadDashboardSummaryPdf,
  generateDashboardSummaryPdfBlob,
  generateOprPdfBlob,
} from './exporter.js';
import {
  GOOGLE_SHEET_HEADERS,
  deleteRecordFromGoogleSheet,
  fetchAllFromGoogleSheet,
  isGoogleConnected,
  loadGoogleConfig,
  pingGoogleWebApp,
  pushRecordToGoogleSheet,
  saveGoogleConfig,
  sheetRecordToProject,
  uploadPdfBlobToGoogleDrive,
} from './google-sync.js';
import {
  createNewProject,
  getProject,
  listProjects,
  loadAISettings,
  saveAISettings,
  saveProject,
} from './storage.js';
import { renderDashboardView } from './views/dashboard.js';
import { renderDesignView } from './views/design.js';
import { renderExportView } from './views/export.js';
import { renderGuideView } from './views/guide.js';
import { renderHistoryView } from './views/history.js';
import { renderMediaView } from './views/media.js';
import { renderReviewView } from './views/review.js';
import { renderUploadView } from './views/upload.js';

const WORKSPACE_STEPS = [
  { id: 'upload', num: '1', label: 'Muat Naik & Analisis', sub: 'Langkah 2–3' },
  { id: 'review', num: '2', label: 'Semakan & Pengesahan', sub: 'Langkah 4–6' },
  { id: 'media', num: '3', label: 'Gambar & Logo', sub: 'Langkah 7' },
  { id: 'design', num: '4', label: 'Templat & Jana OPR', sub: 'Langkah 8–9' },
  { id: 'export', num: '5', label: 'Kualiti & Eksport', sub: 'Langkah 10–11' },
];

const appState = {
  route: 'dashboard', // 'dashboard' | 'workspace' | 'history' | 'guide'
  projects: [],
  activeProject: null,
  aiSettings: loadAISettings(),
  googleConfig: loadGoogleConfig(),
  lastSheetSyncAt: null,
  syncTimerId: null,
  lastMasterCanvas: null,
};

const viewRoot = document.getElementById('view-root');
const stepperSection = document.getElementById('workflow-stepper');
const stepperTrack = document.getElementById('stepper-track');
const toastRegion = document.getElementById('toast-region');
const modalOverlay = document.getElementById('modal-overlay');

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toastRegion.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3800);
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  modalOverlay.innerHTML = '';
}

function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  modalOverlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-head">
        <h3 id="modal-title">${title}</h3>
        <button class="btn btn-ghost btn-sm" data-close-modal type="button" aria-label="Tutup">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ''}
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  modalOverlay.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
  if (onMount) onMount(modalOverlay);
}

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

function updateTopbar() {
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.route === appState.route);
  });

  const chip = document.getElementById('active-project-chip');
  const chipName = document.getElementById('active-project-name');
  if (appState.activeProject) {
    chip.classList.remove('hidden');
    chipName.textContent = appState.activeProject.name;
  } else {
    chip.classList.add('hidden');
  }

  const dot = document.getElementById('ai-engine-indicator');
  const txt = document.getElementById('ai-engine-text');
  const isGemini = appState.aiSettings.mode === 'gemini' && appState.aiSettings.geminiApiKey;
  dot.className = `status-dot ${isGemini ? 'status-gemini' : 'status-local'}`;
  txt.textContent = isGemini ? 'Gemini API' : 'AI Tempatan';

  const gDot = document.getElementById('google-sync-indicator');
  const gTxt = document.getElementById('google-sync-text');
  const gConnected = isGoogleConnected(appState.googleConfig);
  if (gDot && gTxt) {
    gDot.style.background = gConnected ? 'var(--success-600)' : '#D97706';
    gTxt.textContent = gConnected ? 'Google Sync Aktif' : 'Google Drive & Sheet';
  }
}

function canEnterStep(stepId) {
  const p = appState.activeProject;
  if (!p) return false;
  if (stepId === 'upload') return true;
  if (stepId === 'review') return Boolean(p.analysis?.analyzedAt || (p.files || []).length > 0);
  // Gerbang Wajib Modul 4: tidak boleh teruskan ke media/design/export sebelum SAHKAN MAKLUMAT
  if (['media', 'design', 'export'].includes(stepId)) return Boolean(p.contentConfirmed);
  return false;
}

function renderStepper() {
  if (appState.route !== 'workspace' || !appState.activeProject) {
    stepperSection.classList.add('hidden');
    return;
  }
  stepperSection.classList.remove('hidden');
  const current = appState.activeProject.currentStep || 'upload';
  const currentIdx = WORKSPACE_STEPS.findIndex((s) => s.id === current);

  stepperTrack.innerHTML = WORKSPACE_STEPS.map((step, idx) => {
    const allowed = canEnterStep(step.id);
    const isActive = step.id === current;
    const isDone = idx < currentIdx && allowed;
    return `
      ${idx > 0 ? `<span class="step-sep" aria-hidden="true"></span>` : ''}
      <button
        class="step-pill ${isActive ? 'active' : isDone ? 'done' : ''}"
        data-step-target="${step.id}"
        type="button"
        ${allowed ? '' : 'disabled title="Sahkan maklumat pada Modul 4 terlebih dahulu"'}
      >
        <span class="step-num">${isDone ? '✓' : step.num}</span>
        <span>${step.label}</span>
      </button>
    `;
  }).join('');

  stepperTrack.querySelectorAll('[data-step-target]').forEach((btn) => {
    btn.addEventListener('click', () => goToStep(btn.dataset.stepTarget));
  });
}

async function refreshProjects() {
  appState.projects = await listProjects();
}

async function persistProject() {
  if (!appState.activeProject) return;
  appState.activeProject = await saveProject(appState.activeProject);
  await refreshProjects();
}

async function startNewProject() {
  const proj = createNewProject();
  appState.activeProject = await saveProject(proj);
  appState.lastMasterCanvas = null;
  await refreshProjects();
  appState.route = 'workspace';
  showToast('Projek OPR baharu dicipta. Sila muat naik dokumen sumber anda.', 'success');
  renderCurrentView();
}

async function openProject(projectId) {
  const proj = await getProject(projectId);
  if (!proj) {
    showToast('Projek tidak ditemui.', 'danger');
    return;
  }
  appState.activeProject = proj;
  appState.lastMasterCanvas = null;
  appState.route = 'workspace';
  renderCurrentView();
}

async function navigate(route) {
  if (route === 'workspace' && !appState.activeProject) {
    if (appState.projects.length > 0) {
      appState.activeProject = appState.projects[0];
    } else {
      await startNewProject();
      return;
    }
  }
  appState.route = route;
  renderCurrentView();
}

async function goToStep(stepId) {
  if (!appState.activeProject) return;
  if (!canEnterStep(stepId)) {
    showToast('Sila tekan butang SAHKAN MAKLUMAT pada Modul Semakan terlebih dahulu sebelum meneruskan.', 'warning');
    return;
  }
  appState.activeProject.currentStep = stepId;
  await persistProject();
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function runDocumentAnalysis() {
  const project = appState.activeProject;
  if (!project) return;

  const docFiles = (project.files || []).filter((f) =>
    ['kertas_kerja', 'surat', 'laporan', 'kehadiran', 'sokongan'].includes(f.category)
  );
  if (docFiles.length === 0) {
    showToast('Sila muat naik sekurang-kurangnya satu dokumen program dahulu.', 'warning');
    return;
  }

  openModal({
    title: 'Menganalisis Dokumen Sumber...',
    bodyHtml: `
      <div style="text-align:center;padding:18px 8px;">
        <div style="font-size:1.1rem;font-weight:800;color:var(--navy-900);margin-bottom:8px;">
          Membaca ${docFiles.length} dokumen &amp; mengekstrak 16 maklumat tepat...
        </div>
        <p style="margin:0;font-size:0.86rem;color:var(--text-secondary);">
          Mengesahkan fakta, memisahkan peranan jawatankuasa, menyemak konflik antara dokumen dan menyusun rangka OPR tanpa rekaan.
        </p>
      </div>
    `,
  });

  try {
    let result;
    if (appState.aiSettings.mode === 'gemini' && appState.aiSettings.geminiApiKey) {
      try {
        result = await analyzeDocumentsWithGemini(
          project.files,
          appState.aiSettings.geminiApiKey,
          appState.aiSettings.geminiModel || 'gemini-2.5-flash'
        );
      } catch (gemErr) {
        showToast(`Gemini API gagal (${gemErr.message}). Beralih kepada Enjin Tempatan.`, 'warning');
        result = analyzeDocumentsLocally(project.files);
      }
    } else {
      // Beri sedikit ruang supaya status analisis sempat dilihat pengguna
      await new Promise((r) => setTimeout(r, 250));
      result = analyzeDocumentsLocally(project.files);
    }

    project.analysis = result;
    project.contentConfirmed = false;
    project.status = 'Dianalisis';
    project.currentStep = 'review';

    // Kemas kini nama projek secara automatik jika masih nama lalai & tajuk program ditemui
    if (
      project.name.startsWith('Projek OPR') &&
      result.fields?.tajuk &&
      !result.fields.tajuk.includes('[DATA DIPERLUKAN]') &&
      !result.fields.tajuk.includes('[PERLU PENGESAHAN]')
    ) {
      project.name = result.fields.tajuk.slice(0, 72);
    }

    await persistProject();
    closeModal();

    const conflictCount = Object.keys(result.conflicts || {}).length;
    showToast(
      conflictCount > 0
        ? `Analisis selesai! ${conflictCount} percanggahan antara dokumen dikesan untuk pengesahan anda.`
        : 'Analisis dokumen selesai! Sila semak dan sahkan maklumat.',
      conflictCount > 0 ? 'warning' : 'success'
    );
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    closeModal();
    showToast(`Ralat analisis: ${err.message}`, 'danger');
  }
}

function openAISettingsModal() {
  const s = appState.aiSettings;
  openModal({
    title: 'Tetapan Enjin Analisis Dokumen AI',
    bodyHtml: `
      <div class="alert alert-info" style="margin-bottom:14px;">
        <div>
          <strong>Enjin Tempatan (Lalai)</strong> berfungsi 100% tanpa internet dan tanpa kunci API. Anda juga boleh mengaktifkan <strong>Google Gemini API</strong> untuk bacaan lanjutan termasuk PDF imbasan (OCR).
        </div>
      </div>
      <div class="form-grid">
        <div class="field-group full">
          <label class="field-label" for="ai-mode-select">Mod Enjin Analisis</label>
          <select id="ai-mode-select" class="select">
            <option value="local" ${s.mode === 'local' ? 'selected' : ''}>Enjin Tempatan (100% Luar Talian — Lalai)</option>
            <option value="gemini" ${s.mode === 'gemini' ? 'selected' : ''}>Google Gemini API (Sokongan Multimodal &amp; PDF Imbasan)</option>
          </select>
        </div>
        <div class="field-group full">
          <label class="field-label" for="ai-gemini-key">Kunci API Google Gemini (Disimpan secara setempat sahaja)</label>
          <input id="ai-gemini-key" class="input" type="password" value="${s.geminiApiKey || ''}" placeholder="AIza..." />
        </div>
        <div class="field-group full">
          <label class="field-label" for="ai-gemini-model">Model Gemini</label>
          <input id="ai-gemini-model" class="input" type="text" value="${s.geminiModel || 'gemini-2.5-flash'}" />
        </div>
      </div>
    `,
    footerHtml: `
      <button class="btn btn-outline" data-close-modal type="button">Batal</button>
      <button id="btn-save-ai-settings" class="btn btn-primary" type="button">Simpan Tetapan</button>
    `,
    onMount: (el) => {
      el.querySelector('#btn-save-ai-settings').addEventListener('click', () => {
        appState.aiSettings = {
          mode: el.querySelector('#ai-mode-select').value,
          geminiApiKey: el.querySelector('#ai-gemini-key').value.trim(),
          geminiModel: el.querySelector('#ai-gemini-model').value.trim() || 'gemini-2.5-flash',
        };
        saveAISettings(appState.aiSettings);
        updateTopbar();
        closeModal();
        showToast('Tetapan enjin analisis disimpan.', 'success');
      });
    },
  });
}

async function syncFromGoogleSheet(silent = false) {
  if (!isGoogleConnected(appState.googleConfig)) {
    if (!silent) {
      openGoogleConfigModal();
      showToast('Sila masukkan Web App URL Apps Script untuk menyambung Google Sheet.', 'warning');
    }
    return false;
  }
  try {
    const data = await fetchAllFromGoogleSheet(appState.googleConfig);
    const localMap = new Map(appState.projects.map((p) => [p.id, p]));
    const remoteRecords = Array.isArray(data.records) ? data.records : [];

    for (const row of remoteRecords) {
      if (!row.ID_Projek) continue;
      const existing = localMap.get(String(row.ID_Projek)) || null;
      const merged = sheetRecordToProject(row, existing);
      await saveProject(merged);
    }

    await refreshProjects();
    appState.lastSheetSyncAt = new Date().toISOString();
    if (!silent) {
      showToast(`Auto-sync Google Sheet berjaya (${remoteRecords.length} rekod disegerakkan).`, 'success');
    }
    if (appState.route === 'dashboard' || appState.route === 'history') {
      renderCurrentView();
    }
    return true;
  } catch (err) {
    if (!silent) {
      showToast(`Gagal sync Google Sheet: ${err.message}`, 'danger');
    }
    return false;
  }
}

async function syncProjectToSheet(project, silent = false) {
  if (!isGoogleConnected(appState.googleConfig)) {
    if (!silent) {
      openGoogleConfigModal();
      showToast('Tampal Web App URL Apps Script dahulu untuk menghantar data ke Google Sheet.', 'warning');
    }
    return null;
  }
  try {
    const res = await pushRecordToGoogleSheet(project, appState.googleConfig);
    appState.lastSheetSyncAt = new Date().toISOString();
    if (!silent) {
      showToast(`Rekod "${project.name}" berjaya dihantar ke Google Sheet (${res.mode === 'updated' ? 'dikemas kini' : 'baris baharu'}).`, 'success');
    }
    return res;
  } catch (err) {
    if (!silent) {
      showToast(`Gagal menghantar ke Google Sheet: ${err.message}`, 'danger');
    }
    return null;
  }
}

async function deleteProjectFromSheet(projectId) {
  try {
    await deleteRecordFromGoogleSheet(projectId, appState.googleConfig);
  } catch {
    // Abaikan jika luar talian
  }
}

async function generateOverallDashboardReport(btnEl = null) {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = 'Menjana Laporan PDF...';
  }
  try {
    const connected = isGoogleConnected(appState.googleConfig);
    if (connected) {
      await syncFromGoogleSheet(true);
    }
    const res = await generateDashboardSummaryPdfBlob(appState.projects, {
      sourceLabel: connected ? 'Auto-Sync Google Sheet Rasmi' : 'Storan Tempatan OPR PREMIUM AI',
    });

    // Muat turun salinan tempatan
    const url = URL.createObjectURL(res.pdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 800);

    if (connected) {
      const driveRes = await uploadPdfBlobToGoogleDrive(
        {
          pdfBlob: res.pdfBlob,
          fileName: res.filename,
          reportType: 'keseluruhan',
          project: null,
        },
        appState.googleConfig
      );
      showToast('Laporan PDF Dashboard Keseluruhan berjaya dimuat turun & disimpan ke Google Drive!', 'success');
      openModal({
        title: 'Laporan PDF Dashboard Disimpan ke Google Drive',
        bodyHtml: `
          <div class="alert alert-success" style="margin-bottom:12px;">
            <div>Fail <strong>${driveRes.fileName}</strong> telah masuk terus ke folder Google Drive anda dan direkodkan dalam tab <code>Log_Laporan_Drive</code>.</div>
          </div>
          <div style="font-size:0.84rem;color:var(--text-secondary);">
            <div><strong>ID Fail Drive:</strong> <code>${driveRes.fileId}</code></div>
            <div style="margin-top:6px;"><a href="${driveRes.fileUrl}" target="_blank" rel="noopener" class="btn btn-navy btn-sm">Buka PDF di Google Drive ↗</a></div>
          </div>
        `,
        footerHtml: `<button class="btn btn-outline" data-close-modal type="button">Tutup</button>`,
      });
    } else {
      showToast(`Laporan PDF Dashboard (${res.filename}) dijana! Tetapkan Web App URL untuk auto-simpan ke Google Drive.`, 'success');
    }
  } catch (err) {
    showToast(`Gagal menjana Laporan Dashboard: ${err.message}`, 'danger');
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.textContent = '📄 Jana Laporan PDF Dashboard → Drive';
    }
  }
}

async function uploadIndividualPdfToDrive(project, masterCanvas = null) {
  if (!isGoogleConnected(appState.googleConfig)) {
    openGoogleConfigModal();
    showToast('Sila tampal Web App URL Apps Script untuk menghantar PDF ke Google Drive.', 'warning');
    return null;
  }
  const pdfInfo = await generateOprPdfBlob(project, masterCanvas);
  const driveRes = await uploadPdfBlobToGoogleDrive(
    {
      pdfBlob: pdfInfo.pdfBlob,
      fileName: pdfInfo.filename,
      reportType: 'individu',
      project,
    },
    appState.googleConfig
  );

  project.status = 'Dieksport';
  project.exportedCount = (project.exportedCount || 0) + 1;
  project.lastExportedAt = new Date().toISOString();
  project.drivePdfFileId = driveRes.fileId;
  project.drivePdfUrl = driveRes.fileUrl;
  await persistProject();
  showToast('Laporan PDF Individu berjaya disimpan ke Google Drive & dikemas kini dalam Google Sheet!', 'success');
  return driveRes;
}

function setupAutoSyncLoop() {
  if (appState.syncTimerId) {
    clearInterval(appState.syncTimerId);
    appState.syncTimerId = null;
  }
  if (isGoogleConnected(appState.googleConfig) && appState.googleConfig.autoSync) {
    const ms = Math.max(15, Number(appState.googleConfig.syncIntervalSec || 45)) * 1000;
    appState.syncTimerId = setInterval(() => {
      if (document.visibilityState === 'visible' && (appState.route === 'dashboard' || appState.route === 'history')) {
        syncFromGoogleSheet(true);
      }
    }, ms);
  }
}

function openGoogleConfigModal() {
  const cfg = appState.googleConfig;
  const headerTsv = GOOGLE_SHEET_HEADERS.join('\t');
  openModal({
    title: 'Sambungan Google Sheet & Google Drive (Apps Script)',
    bodyHtml: `
      <div class="alert alert-info" style="margin-bottom:14px;">
        <div>
          <strong>ID Google Anda Sudah Dipra-konfigurasi:</strong><br/>
          Google Sheet ID: <code>${cfg.sheetId}</code><br/>
          Google Drive Folder ID: <code>${cfg.driveFolderId}</code>
        </div>
      </div>
      <div class="form-grid">
        <div class="field-group full">
          <label class="field-label" for="gs-webapp-url">URL Web App Google Apps Script (berakhir dengan /exec)</label>
          <input id="gs-webapp-url" class="input" type="url" value="${cfg.webAppUrl || ''}" placeholder="https://script.google.com/macros/s/AKfycb.../exec" />
          <span class="field-hint">Deploy fail <code>google-apps-script/Code.gs</code> sebagai Web App (Execute as: Me, Who has access: Anyone), kemudian tampal URL di sini.</span>
        </div>
        <div class="field-group">
          <label class="field-label" for="gs-sheet-id">Google Sheet ID</label>
          <input id="gs-sheet-id" class="input" type="text" value="${cfg.sheetId}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="gs-drive-id">Google Drive Folder ID</label>
          <input id="gs-drive-id" class="input" type="text" value="${cfg.driveFolderId}" />
        </div>
        <div class="field-group full">
          <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;cursor:pointer;">
            <input id="gs-autosync-chk" type="checkbox" ${cfg.autoSync ? 'checked' : ''} />
            <span>Aktifkan Auto-Sync Dashboard automatik daripada Google Sheet setiap 45 saat</span>
          </label>
        </div>
        <div class="field-group full">
          <label class="field-label">Header Google Sheet (Tampal di sel A1 baris pertama)</label>
          <textarea id="gs-headers-box" class="textarea" rows="2" readonly style="font-family:var(--font-mono);font-size:0.75rem;">${headerTsv}</textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            <button id="btn-copy-headers" class="btn btn-outline btn-sm" type="button">📋 Salin Header Google Sheet (TSV)</button>
            <button id="btn-test-gs-ping" class="btn btn-navy btn-sm" type="button">⚡ Uji Sambungan (doGet Ping)</button>
          </div>
          <div id="gs-test-result" style="font-size:0.8rem;margin-top:6px;"></div>
        </div>
      </div>
    `,
    footerHtml: `
      <button class="btn btn-outline" data-close-modal type="button">Batal</button>
      <button id="btn-save-gs-config" class="btn btn-primary" type="button">Simpan &amp; Sync Sekarang</button>
    `,
    onMount: (el) => {
      el.querySelector('#btn-copy-headers').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(headerTsv);
          showToast('Header 26 lajur disalin! Tampal (Ctrl+V) di sel A1 Google Sheet anda.', 'success');
        } catch {
          el.querySelector('#gs-headers-box').select();
          document.execCommand('copy');
          showToast('Header disalin ke papan keratan.', 'success');
        }
      });

      el.querySelector('#btn-test-gs-ping').addEventListener('click', async () => {
        const url = el.querySelector('#gs-webapp-url').value.trim();
        const resBox = el.querySelector('#gs-test-result');
        if (!url) {
          resBox.innerHTML = `<span style="color:var(--danger-700);font-weight:700;">Sila tampal URL Web App Apps Script terlebih dahulu.</span>`;
          return;
        }
        resBox.textContent = 'Menguji sambungan ke Google Sheet & Google Drive...';
        try {
          const ping = await pingGoogleWebApp(url);
          resBox.innerHTML = `<span style="color:var(--success-700);font-weight:700;">✓ Berjaya! Sheet: "${ping.sheetName}" (${ping.recordCount} rekod) • Folder Drive: "${ping.folderName}"</span>`;
        } catch (err) {
          resBox.innerHTML = `<span style="color:var(--danger-700);font-weight:700;">✕ Sambungan gagal: ${err.message}</span>`;
        }
      });

      el.querySelector('#btn-save-gs-config').addEventListener('click', async () => {
        appState.googleConfig = saveGoogleConfig({
          webAppUrl: el.querySelector('#gs-webapp-url').value.trim(),
          sheetId: el.querySelector('#gs-sheet-id').value.trim() || cfg.sheetId,
          driveFolderId: el.querySelector('#gs-drive-id').value.trim() || cfg.driveFolderId,
          autoSync: el.querySelector('#gs-autosync-chk').checked,
        });
        updateTopbar();
        setupAutoSyncLoop();
        closeModal();
        showToast('Tetapan Google Drive & Sheet disimpan.', 'success');
        if (isGoogleConnected(appState.googleConfig)) {
          await syncFromGoogleSheet(false);
        } else {
          renderCurrentView();
        }
      });
    },
  });
}

function getViewContext() {
  return {
    get projects() {
      return appState.projects;
    },
    get activeProject() {
      return appState.activeProject;
    },
    set activeProject(v) {
      appState.activeProject = v;
    },
    get lastMasterCanvas() {
      return appState.lastMasterCanvas;
    },
    set lastMasterCanvas(v) {
      appState.lastMasterCanvas = v;
    },
    get googleConfig() {
      return appState.googleConfig;
    },
    get googleConnected() {
      return isGoogleConnected(appState.googleConfig);
    },
    get lastSheetSyncAt() {
      return appState.lastSheetSyncAt;
    },
    navigate,
    goToStep,
    startNewProject,
    openProject,
    persistProject,
    refreshProjects,
    runDocumentAnalysis,
    syncFromGoogleSheet,
    syncProjectToSheet,
    deleteProjectFromSheet,
    generateOverallDashboardReport,
    uploadIndividualPdfToDrive,
    openGoogleConfigModal,
    rerender: renderCurrentView,
    updateTopbar,
    toast: showToast,
    openModal,
    closeModal,
  };
}

function renderCurrentView() {
  updateTopbar();
  renderStepper();
  const ctx = getViewContext();

  if (appState.route === 'dashboard') {
    renderDashboardView(viewRoot, ctx);
  } else if (appState.route === 'history') {
    renderHistoryView(viewRoot, ctx);
  } else if (appState.route === 'guide') {
    renderGuideView(viewRoot, ctx);
  } else if (appState.route === 'workspace' && appState.activeProject) {
    const step = appState.activeProject.currentStep || 'upload';
    if (step === 'upload') renderUploadView(viewRoot, ctx);
    else if (step === 'review') renderReviewView(viewRoot, ctx);
    else if (step === 'media') renderMediaView(viewRoot, ctx);
    else if (step === 'design') renderDesignView(viewRoot, ctx);
    else if (step === 'export') renderExportView(viewRoot, ctx);
    else renderUploadView(viewRoot, ctx);
  } else {
    renderDashboardView(viewRoot, ctx);
  }
}

async function bootstrap() {
  document.getElementById('nav-brand').addEventListener('click', () => navigate('dashboard'));
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });
  document.getElementById('btn-ai-config').addEventListener('click', openAISettingsModal);
  document.getElementById('btn-google-config').addEventListener('click', openGoogleConfigModal);

  await refreshProjects();
  renderCurrentView();
  setupAutoSyncLoop();

  if (isGoogleConnected(appState.googleConfig) && appState.googleConfig.autoSync) {
    syncFromGoogleSheet(true);
  }
}

bootstrap();
