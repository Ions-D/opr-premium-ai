/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 11: Sejarah dan Pengurusan Projek OPR
 * Fungsi: Buka semula, namakan semula, kemas kini, padam dengan pengesahan,
 * dan muat turun semula hasil PNG/PDF terdahulu.
 * ============================================================================
 */

import { downloadOprPdf, downloadOprPng } from '../exporter.js';
import { getTemplateById } from '../opr-engine.js';
import { deleteProject, renameProject } from '../storage.js';

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function renderHistoryView(root, ctx) {
  const projects = ctx.projects || [];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 11 • PENGURUSAN PROJEK</div>
        <h1 class="page-title">Sejarah &amp; Arkib Projek OPR</h1>
        <p class="page-desc">
          Setiap projek OPR disimpan secara berasingan dalam storan tempatan pelayar anda. Anda boleh membuka semula, menamakan semula, mengemas kini, memadam atau memuat turun semula hasil PNG/PDF pada bila-bila masa.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="hist-new-btn" class="btn btn-primary btn-lg" type="button">+ CIPTA OPR BAHARU</button>
      </div>
    </div>

    ${
      projects.length === 0
        ? `<div class="card">
            <div class="alert alert-info">
              <div>
                <strong>Tiada projek disimpan dalam sejarah lagi.</strong><br/>
                Klik <strong>CIPTA OPR BAHARU</strong> untuk menghasilkan One Page Report pertama anda.
              </div>
            </div>
          </div>`
        : `<div class="history-grid">
            ${projects
              .map((p) => {
                const tpl = getTemplateById(p.design?.templateId);
                return `
                <article class="history-card">
                  <div class="history-thumb-band">
                    ${
                      p.previewThumbnail
                        ? `<img src="${p.previewThumbnail}" alt="Pratonton ${escapeHtml(p.name)}" />`
                        : `<div style="color:rgba(255,255,255,0.75);font-size:0.82rem;font-weight:700;text-align:center;padding:16px;">
                            ${escapeHtml(p.status)}<br/>
                            <span style="font-weight:400;font-size:0.74rem;">Pratonton A4 belum dijana</span>
                          </div>`
                    }
                  </div>
                  <div class="history-body">
                    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                      <strong style="font-size:0.96rem;color:var(--navy-900);line-height:1.3;">${escapeHtml(p.name)}</strong>
                      <span class="badge ${p.status === 'Dieksport' ? 'badge-success' : 'badge-navy'}">${escapeHtml(p.status)}</span>
                    </div>
                    <div style="font-size:0.78rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:3px;">
                      <div><strong>Templat:</strong> ${escapeHtml(tpl.name)}</div>
                      <div><strong>Fail Dimuat Naik:</strong> ${(p.files || []).length} fail</div>
                      <div><strong>Kemaskini Terakhir:</strong> ${formatDate(p.updatedAt)}</div>
                      ${p.lastExportedAt ? `<div><strong>Eksport Terakhir:</strong> ${formatDate(p.lastExportedAt)} (${p.exportedCount || 1}×)</div>` : ''}
                    </div>
                    <div class="history-actions">
                      <button class="btn btn-navy btn-sm" data-hist-open="${p.id}" type="button">Buka / Kemas Kini</button>
                      <button class="btn btn-outline btn-sm" data-hist-rename="${p.id}" type="button">Namakan Semula</button>
                      ${
                        p.contentConfirmed
                          ? `<button class="btn btn-outline btn-sm" data-hist-png="${p.id}" type="button">↓ PNG</button>
                             <button class="btn btn-outline btn-sm" data-hist-pdf="${p.id}" type="button">↓ PDF</button>`
                          : ''
                      }
                      ${
                        p.drivePdfUrl
                          ? `<a class="btn btn-success btn-sm" href="${escapeHtml(p.drivePdfUrl)}" target="_blank" rel="noopener">Drive PDF ↗</a>`
                          : ''
                      }
                      <button class="btn btn-danger btn-sm" data-hist-delete="${p.id}" type="button">Padam</button>
                    </div>
                  </div>
                </article>
              `;
              })
              .join('')}
          </div>`
    }
  `;

  root.querySelector('#hist-new-btn').addEventListener('click', () => ctx.startNewProject());

  root.querySelectorAll('[data-hist-open]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openProject(btn.dataset.histOpen));
  });

  // Namakan semula projek
  root.querySelectorAll('[data-hist-rename]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = projects.find((p) => p.id === btn.dataset.histRename);
      if (!target) return;
      ctx.openModal({
        title: 'Namakan Semula Projek OPR',
        bodyHtml: `
          <div class="field-group">
            <label class="field-label" for="rename-input">Nama Baharu Projek</label>
            <input id="rename-input" class="input" type="text" value="${escapeHtml(target.name)}" />
          </div>
        `,
        footerHtml: `
          <button class="btn btn-outline" data-close-modal type="button">Batal</button>
          <button id="confirm-rename-btn" class="btn btn-primary" type="button">Simpan Nama</button>
        `,
        onMount: (el) => {
          const inp = el.querySelector('#rename-input');
          inp.focus();
          inp.select();
          el.querySelector('#confirm-rename-btn').addEventListener('click', async () => {
            const val = inp.value.trim();
            if (!val) return;
            await renameProject(target.id, val);
            if (ctx.activeProject?.id === target.id) {
              ctx.activeProject.name = val;
            }
            await ctx.refreshProjects();
            ctx.updateTopbar();
            ctx.closeModal();
            ctx.toast('Nama projek berjaya dikemas kini.', 'success');
            ctx.rerender();
          });
        },
      });
    });
  });

  // Padam projek dengan pengesahan pengguna
  root.querySelectorAll('[data-hist-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = projects.find((p) => p.id === btn.dataset.histDelete);
      if (!target) return;
      ctx.openModal({
        title: 'Sahkan Pemadaman Projek',
        bodyHtml: `
          <div class="alert alert-danger" style="margin-bottom:12px;">
            <div>Adakah anda pasti mahu memadam projek <strong>"${escapeHtml(target.name)}"</strong> secara kekal? Tindakan ini tidak boleh diundur.</div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-outline" data-close-modal type="button">Batal</button>
          <button id="confirm-delete-btn" class="btn btn-danger" type="button">Ya, Padam Projek</button>
        `,
        onMount: (el) => {
          el.querySelector('#confirm-delete-btn').addEventListener('click', async () => {
            await deleteProject(target.id);
            if (ctx.googleConnected) {
              ctx.deleteProjectFromSheet(target.id);
            }
            if (ctx.activeProject?.id === target.id) {
              ctx.activeProject = null;
            }
            await ctx.refreshProjects();
            ctx.updateTopbar();
            ctx.closeModal();
            ctx.toast('Projek OPR telah dipadam.', 'warning');
            ctx.rerender();
          });
        },
      });
    });
  });

  // Muat turun semula PNG / PDF terus daripada Sejarah
  root.querySelectorAll('[data-hist-png]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = projects.find((p) => p.id === btn.dataset.histPng);
      if (!target) return;
      btn.disabled = true;
      try {
        await downloadOprPng(target);
        ctx.toast(`PNG untuk "${target.name}" berjaya dimuat turun semula.`, 'success');
      } finally {
        btn.disabled = false;
      }
    });
  });

  root.querySelectorAll('[data-hist-pdf]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = projects.find((p) => p.id === btn.dataset.histPdf);
      if (!target) return;
      btn.disabled = true;
      try {
        await downloadOprPdf(target);
        ctx.toast(`PDF A4 untuk "${target.name}" berjaya dimuat turun semula.`, 'success');
      } finally {
        btn.disabled = false;
      }
    });
  });
}
