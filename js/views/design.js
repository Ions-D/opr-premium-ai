/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 7 & 8: Pemilihan Reka Bentuk & Penjanaan OPR A4 Potret
 * 5 Templat Profesional (Lalai: Premium Editorial) + Pratonton Langsung 300 DPI
 * ============================================================================
 */

import { processUploadedFile } from '../doc-parser.js';
import { buildProjectThumbnail } from '../exporter.js';
import { extractVisualStyleHint, getReferenceFile, syncMediaSelections } from '../media-logo.js';
import { OPR_TEMPLATES, renderOprToCanvas } from '../opr-engine.js';

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderDesignView(root, ctx) {
  const project = ctx.activeProject;
  const selectedTpl = project.design?.templateId || 'premium-editorial';
  const refFile = getReferenceFile(project);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 7 &amp; 8 • LANGKAH 8–9</div>
        <h1 class="page-title">Pemilihan Reka Bentuk &amp; Penjanaan OPR Automatik</h1>
        <p class="page-desc">
          Pilih salah satu daripada 5 templat profesional (identiti biru tua, oren, putih &amp; sentuhan emas). Pratonton A4 potret (210:297, 300 DPI) dijana secara automatik dan menyembunyikan medan <code>[DATA DIPERLUKAN]</code>.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-design-back" class="btn btn-outline" type="button">← Gambar &amp; Logo</button>
        <button id="btn-goto-qa" class="btn btn-primary btn-lg" type="button">Semakan Kualiti &amp; Eksport →</button>
      </div>
    </div>

    <div class="design-workspace">
      <!-- PANEL KIRI: PILIHAN TEMPLAT & RUJUKAN GAYA -->
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card">
          <div class="card-header" style="margin-bottom:12px;">
            <div>
              <h2 class="card-title">5 Templat OPR Profesional</h2>
              <p class="card-subtitle">Premium Editorial ditetapkan sebagai reka bentuk lalai.</p>
            </div>
          </div>

          <div class="template-list">
            ${OPR_TEMPLATES.map(
              (tpl) => `
              <button class="template-card ${tpl.id === selectedTpl ? 'selected' : ''}" data-select-tpl="${tpl.id}" type="button">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <strong style="font-size:0.92rem;color:var(--navy-900);">${escapeHtml(tpl.name)}</strong>
                    ${tpl.isDefault ? `<span class="badge badge-gold">Lalai</span>` : ''}
                  </div>
                  <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:4px;line-height:1.35;">
                    ${escapeHtml(tpl.desc)}
                  </div>
                </div>
                <div class="template-swatch" aria-hidden="true">
                  ${tpl.swatches.map((hex) => `<span class="swatch-dot" style="background:${hex};"></span>`).join('')}
                </div>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <!-- Contoh Rujukan Gaya Visual OPR (Pilihan) -->
        <div class="card">
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title" style="font-size:0.98rem;">Contoh Reka Bentuk OPR (Pilihan)</h2>
              <p class="card-subtitle">Rujukan gaya visual sahaja — sistem tidak menyalin kandungan contoh tersebut.</p>
            </div>
          </div>

          ${
            refFile
              ? `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;padding:10px;background:var(--bg-page);border-radius:10px;border:1px solid var(--border-light);">
                  ${
                    refFile.dataUrl && refFile.ext !== 'pdf'
                      ? `<img src="${refFile.dataUrl}" alt="Contoh OPR" style="width:52px;height:72px;object-fit:cover;border-radius:4px;border:1px solid var(--border-strong);" />`
                      : `<span class="file-icon-box">REF</span>`
                  }
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(refFile.name)}</div>
                    <div style="font-size:0.74rem;color:var(--text-muted);margin-top:2px;">Rujukan gaya visual aktif (kandungan diabaikan 100%)</div>
                  </div>
                  <button id="btn-remove-ref" class="btn btn-danger btn-sm" type="button">Buang</button>
                </div>
                ${
                  project.referenceStyleHint
                    ? `<label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;cursor:pointer;margin-bottom:10px;">
                        <input id="chk-use-ref-accent" type="checkbox" ${project.design?.useReferenceAccent ? 'checked' : ''} />
                        <span>Serapkan tona warna aksen rujukan (<span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${project.referenceStyleHint.accent};vertical-align:middle;"></span> ${project.referenceStyleHint.accent})</span>
                      </label>`
                    : ''
                }`
              : `<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:10px;">Tiada contoh rujukan dimuat naik.</div>`
          }

          <button id="btn-upload-ref" class="btn btn-outline btn-sm" type="button">${refFile ? 'Ganti Contoh Rujukan' : '+ Muat Naik Contoh OPR'}</button>
          <input id="input-upload-ref" type="file" accept=".png,.jpg,.jpeg,.pdf" class="hidden" />
        </div>

        <!-- Ringkasan Telemetri A4 -->
        <div class="card" id="layout-telemetry-card" style="padding:16px;">
          <div style="font-size:0.8rem;font-weight:800;color:var(--navy-900);margin-bottom:8px;">SPESIFIKASI JANAAN A4 POTRET</div>
          <div id="telemetry-summary" style="font-size:0.8rem;color:var(--text-secondary);">Menjana pratonton 300 DPI...</div>
        </div>
      </div>

      <!-- PANEL KANAN: PRATONTON LANGSUNG A4 POTRET -->
      <div class="a4-stage-card">
        <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <strong style="color:var(--navy-900);font-size:0.92rem;">Pratonton Langsung OPR — A4 Potret (210 × 297 mm)</strong>
            <div style="font-size:0.76rem;color:var(--text-secondary);">1 Halaman Tunggal • Kanvas Master 2480 × 3508 px (300 DPI)</div>
          </div>
          <button id="btn-rerender-opr" class="btn btn-outline btn-sm" type="button">↻ Segarkan Pratonton</button>
        </div>

        <div class="a4-paper-wrapper">
          <canvas id="opr-live-canvas"></canvas>
        </div>
      </div>
    </div>
  `;

  const liveCanvas = root.querySelector('#opr-live-canvas');
  const telemetryBox = root.querySelector('#telemetry-summary');

  async function renderPreviewNow() {
    telemetryBox.textContent = 'Menjana kanvas A4 potret 300 DPI...';
    const { canvas, telemetry } = await renderOprToCanvas(project, liveCanvas);
    ctx.lastMasterCanvas = canvas;
    project.lastLayoutTelemetry = telemetry;
    project.previewThumbnail = buildProjectThumbnail(canvas);
    if (project.status === 'Disahkan') project.status = 'Sedia Eksport';
    await ctx.persistProject();

    telemetryBox.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <div><strong>Dimensi:</strong> ${telemetry.widthPx} × ${telemetry.heightPx} px</div>
        <div><strong>Resolusi:</strong> ${telemetry.dpi} DPI</div>
        <div><strong>Margin Selamat:</strong> ${telemetry.marginMm} mm</div>
        <div><strong>Pertindihan:</strong> ${telemetry.overlappingBlocks.length === 0 ? '<span style="color:var(--success-700);font-weight:700;">0 (Lulus)</span>' : `<span style="color:var(--danger-700);font-weight:700;">${telemetry.overlappingBlocks.length}</span>`}</div>
        <div><strong>Seksyen Aktif:</strong> ${telemetry.sectionsRendered.length} bahagian</div>
        <div><strong>Logo:</strong> ${telemetry.logoStatus === 'original' ? 'Logo Asli 100%' : 'Ruang Kosong'}</div>
      </div>
      ${
        telemetry.hiddenMissingFields.length > 0
          ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-light);font-size:0.75rem;color:var(--text-muted);">
              Medan <code>[DATA DIPERLUKAN]</code> disembunyikan secara automatik daripada OPR akhir (${telemetry.hiddenMissingFields.length} medan).
            </div>`
          : ''
      }
    `;
  }

  // Pilih templat
  root.querySelectorAll('[data-select-tpl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      project.design.templateId = btn.dataset.selectTpl;
      await ctx.persistProject();
      root.querySelectorAll('[data-select-tpl]').forEach((el) => {
        el.classList.toggle('selected', el.dataset.selectTpl === project.design.templateId);
      });
      await renderPreviewNow();
      ctx.toast(`Templat ditukar kepada ${OPR_TEMPLATES.find((t) => t.id === project.design.templateId)?.name}.`, 'success');
    });
  });

  // Muat naik / buang rujukan contoh OPR
  const refInput = root.querySelector('#input-upload-ref');
  root.querySelector('#btn-upload-ref').addEventListener('click', () => refInput.click());
  refInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rec = await processUploadedFile(file, 'contoh_opr');
      project.files = project.files.filter((f) => f.category !== 'contoh_opr');
      project.files.push(rec);
      project.referenceStyleHint = await extractVisualStyleHint(rec);
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.toast('Contoh OPR dimuat naik sebagai rujukan gaya visual sahaja.', 'success');
      ctx.rerender();
    } catch (err) {
      ctx.toast(err.message, 'danger');
    }
    refInput.value = '';
  });

  root.querySelector('#btn-remove-ref')?.addEventListener('click', async () => {
    project.files = project.files.filter((f) => f.category !== 'contoh_opr');
    project.referenceStyleHint = null;
    project.design.useReferenceAccent = false;
    syncMediaSelections(project);
    await ctx.persistProject();
    ctx.rerender();
  });

  root.querySelector('#chk-use-ref-accent')?.addEventListener('change', async (e) => {
    project.design.useReferenceAccent = e.target.checked;
    await ctx.persistProject();
    await renderPreviewNow();
  });

  root.querySelector('#btn-rerender-opr').addEventListener('click', renderPreviewNow);
  root.querySelector('#btn-design-back').addEventListener('click', () => ctx.goToStep('media'));
  root.querySelector('#btn-goto-qa').addEventListener('click', () => ctx.goToStep('export'));

  renderPreviewNow();
}
