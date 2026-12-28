/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 9 & 10: Semakan Kualiti Automatik (12 Kriteria) & Eksport
 * Butang Wajib:
 * - MUAT TURUN PNG
 * - MUAT TURUN PDF
 * - KEMBALI KE EDITOR
 * - CIPTA OPR BAHARU
 * ============================================================================
 */

import { buildProjectThumbnail, downloadOprPdf, downloadOprPng } from '../exporter.js';
import { renderOprToCanvas } from '../opr-engine.js';
import { runQualityAudit } from '../qa-engine.js';

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusPill(status) {
  if (status === 'pass') return `<span class="badge badge-success">LULUS</span>`;
  if (status === 'warn') return `<span class="badge badge-warning">AMARAN</span>`;
  return `<span class="badge badge-danger">PERLU PEMBETULAN</span>`;
}

export function renderExportView(root, ctx) {
  const project = ctx.activeProject;

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 9 &amp; 10 • LANGKAH 10–11</div>
        <h1 class="page-title">Semakan Kualiti Automatik &amp; Eksport OPR</h1>
        <p class="page-desc">
          Sistem menjalankan audit menyeluruh merangkumi 12 kriteria kualiti sebelum anda memuat turun fail akhir PNG (300 DPI) atau PDF A4 satu halaman sedia cetak.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-rerun-qa" class="btn btn-outline" type="button">↻ Jalankan Semula Semakan</button>
      </div>
    </div>

    <div class="qa-export-layout">
      <!-- MODUL 9: LAPORAN SEMAKAN KUALITI 12 KRITERIA -->
      <div class="card">
        <div id="qa-score-slot"></div>
        <div id="qa-checks-list" class="qa-list">
          <div class="alert alert-info">Menjalankan pemeriksaan kualiti 12 kriteria pada kanvas OPR...</div>
        </div>
      </div>

      <!-- MODUL 10: PRATONTON AKHIR & EKSPORT PNG / PDF -->
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card">
          <div class="card-header" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">Eksport &amp; Muat Turun Hasil Akhir</h2>
              <p class="card-subtitle">Dijamin SATU halaman A4 potret (210 × 297 mm • 300 DPI).</p>
            </div>
            <span class="badge badge-gold">1 Halaman A4</span>
          </div>

          <div id="export-gate-warning" class="alert alert-danger hidden" style="margin-bottom:14px;">
            <div>
              <strong>Pembetulan Diperlukan Sebelum Eksport:</strong> Selesaikan item bertanda <em>PERLU PEMBETULAN</em> pada senarai semakan kualiti di sebelah kiri.
            </div>
          </div>

          <div class="export-actions-grid">
            <button id="btn-export-png" class="btn btn-primary btn-lg" type="button">
              ↓ MUAT TURUN PNG
            </button>
            <button id="btn-export-pdf" class="btn btn-navy btn-lg" type="button">
              ↓ MUAT TURUN PDF
            </button>
            <button id="btn-export-drive-pdf" class="btn btn-success btn-lg" type="button" style="grid-column:1 / -1;">
              ☁ JANA LAPORAN PDF INDIVIDU → GOOGLE DRIVE
            </button>
            <button id="btn-return-editor" class="btn btn-outline" type="button">
              ← KEMBALI KE EDITOR
            </button>
            <button id="btn-create-new-opr" class="btn btn-gold" type="button">
              + CIPTA OPR BAHARU
            </button>
          </div>

          <div id="export-receipt" style="margin-top:14px;font-size:0.8rem;color:var(--text-secondary);"></div>
        </div>

        <div class="a4-stage-card" style="padding:18px;">
          <div style="font-size:0.82rem;font-weight:700;color:var(--navy-900);">Pratonton Muktamad A4 Potret (300 DPI)</div>
          <div class="a4-paper-wrapper" style="max-width:460px;">
            <canvas id="export-master-canvas"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  const masterCanvas = root.querySelector('#export-master-canvas');
  const scoreSlot = root.querySelector('#qa-score-slot');
  const listSlot = root.querySelector('#qa-checks-list');
  const gateWarning = root.querySelector('#export-gate-warning');
  const btnPng = root.querySelector('#btn-export-png');
  const btnPdf = root.querySelector('#btn-export-pdf');
  const btnDrivePdf = root.querySelector('#btn-export-drive-pdf');
  const receipt = root.querySelector('#export-receipt');

  async function runAuditAndRender() {
    const { canvas, telemetry } = await renderOprToCanvas(project, masterCanvas);
    ctx.lastMasterCanvas = canvas;
    project.lastLayoutTelemetry = telemetry;
    project.previewThumbnail = buildProjectThumbnail(canvas);

    const report = runQualityAudit(project, telemetry);
    project.lastQualityReport = report;
    await ctx.persistProject();

    scoreSlot.innerHTML = `
      <div class="qa-score-banner">
        <div>
          <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.08em;color:#F5D680;">LAPORAN SEMAKAN KUALITI AUTOMATIK</div>
          <div style="font-size:1.2rem;font-weight:900;margin-top:3px;">
            ${report.canExport ? 'Sedia Untuk Eksport Cetak' : 'Amaran Kualiti Dikesan'}
          </div>
          <div style="font-size:0.8rem;color:rgba(255,255,255,0.82);margin-top:4px;">
            ${report.passCount} Lulus • ${report.warnCount} Amaran • ${report.failCount} Perlu Pembetulan
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:2.1rem;font-weight:900;line-height:1;color:${report.failCount === 0 ? '#6EE7B7' : '#FCA5A5'};">${report.score}%</div>
          <div style="font-size:0.72rem;color:rgba(255,255,255,0.75);">Skor Kualiti</div>
        </div>
      </div>
    `;

    listSlot.innerHTML = report.checks
      .map(
        (chk) => `
      <div class="qa-item ${chk.status}">
        <div>
          <div class="qa-item-title">${escapeHtml(chk.title)}</div>
          <div class="qa-item-msg">${escapeHtml(chk.message)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">
          ${statusPill(chk.status)}
          ${
            chk.status !== 'pass'
              ? `<button class="btn btn-outline btn-sm" data-fix-step="${chk.fixStep}" type="button">Betulkan</button>`
              : ''
          }
        </div>
      </div>
    `
      )
      .join('');

    listSlot.querySelectorAll('[data-fix-step]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.goToStep(btn.dataset.fixStep));
    });

    gateWarning.classList.toggle('hidden', report.canExport);
    btnPng.disabled = !report.canExport;
    btnPdf.disabled = !report.canExport;
    btnDrivePdf.disabled = !report.canExport;
  }

  btnPng.addEventListener('click', async () => {
    btnPng.disabled = true;
    btnPng.textContent = 'Menjana PNG 300 DPI...';
    try {
      const info = await downloadOprPng(project, ctx.lastMasterCanvas);
      project.status = 'Dieksport';
      project.exportedCount = (project.exportedCount || 0) + 1;
      project.lastExportedAt = new Date().toISOString();
      await ctx.persistProject();
      receipt.innerHTML = `<div class="alert alert-success">✓ Fail PNG berjaya dimuat turun: <strong>${escapeHtml(info.filename)}</strong> (${info.width}×${info.height} px • 300 DPI).</div>`;
      ctx.toast('Fail PNG 300 DPI berjaya dimuat turun!', 'success');
    } catch (err) {
      ctx.toast(`Gagal mengeksport PNG: ${err.message}`, 'danger');
    } finally {
      btnPng.disabled = false;
      btnPng.textContent = '↓ MUAT TURUN PNG';
    }
  });

  btnPdf.addEventListener('click', async () => {
    btnPdf.disabled = true;
    btnPdf.textContent = 'Menjana PDF A4...';
    try {
      const info = await downloadOprPdf(project, ctx.lastMasterCanvas);
      project.status = 'Dieksport';
      project.exportedCount = (project.exportedCount || 0) + 1;
      project.lastExportedAt = new Date().toISOString();
      await ctx.persistProject();
      if (ctx.googleConnected) {
        ctx.syncProjectToSheet(project, true);
      }
      receipt.innerHTML = `<div class="alert alert-success">✓ Fail PDF A4 berjaya dimuat turun: <strong>${escapeHtml(info.filename)}</strong> (${info.pages} halaman • ${info.format}).</div>`;
      ctx.toast('Fail PDF A4 satu halaman sedia cetak berjaya dimuat turun!', 'success');
    } catch (err) {
      ctx.toast(`Gagal mengeksport PDF: ${err.message}`, 'danger');
    } finally {
      btnPdf.disabled = false;
      btnPdf.textContent = '↓ MUAT TURUN PDF';
    }
  });

  btnDrivePdf.addEventListener('click', async () => {
    btnDrivePdf.disabled = true;
    btnDrivePdf.textContent = 'Menjana & Memuat Naik PDF ke Google Drive...';
    try {
      const res = await ctx.uploadIndividualPdfToDrive(project, ctx.lastMasterCanvas);
      if (res && res.fileUrl) {
        receipt.innerHTML = `<div class="alert alert-success"><div>✓ Laporan PDF Individu berjaya disimpan ke Google Drive &amp; direkodkan dalam Google Sheet!<br/><strong>${escapeHtml(res.fileName)}</strong> — <a href="${escapeHtml(res.fileUrl)}" target="_blank" rel="noopener" style="font-weight:800;color:var(--navy-900);">Buka Fail di Google Drive ↗</a></div></div>`;
      }
    } catch (err) {
      ctx.toast(`Muat naik Google Drive gagal: ${err.message}`, 'danger');
    } finally {
      btnDrivePdf.disabled = false;
      btnDrivePdf.textContent = '☁ JANA LAPORAN PDF INDIVIDU → GOOGLE DRIVE';
    }
  });

  root.querySelector('#btn-return-editor').addEventListener('click', () => ctx.goToStep('review'));
  root.querySelector('#btn-create-new-opr').addEventListener('click', () => ctx.startNewProject());
  root.querySelector('#btn-rerun-qa').addEventListener('click', runAuditAndRender);

  runAuditAndRender();
}
