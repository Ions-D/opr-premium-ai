/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 2 & 3: Muat Naik Dokumen & Pencetus Analisis AI
 * ============================================================================
 */

import {
  DOC_CATEGORIES,
  buildSampleEducationFiles,
  formatBytes,
  processUploadedFile,
} from '../doc-parser.js';
import { extractVisualStyleHint, syncMediaSelections } from '../media-logo.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCategoryLabel(catId) {
  return DOC_CATEGORIES.find((c) => c.id === catId)?.label || catId;
}

export function renderUploadView(root, ctx) {
  const project = ctx.activeProject;
  const files = project.files || [];

  const docFiles = files.filter((f) => ['kertas_kerja', 'surat', 'laporan', 'kehadiran', 'sokongan'].includes(f.category));
  const photoFiles = files.filter((f) => f.category === 'gambar');
  const logoFiles = files.filter((f) => f.category === 'logo');

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 2 &amp; 3 • LANGKAH 2–3</div>
        <h1 class="page-title">Muat Naik Dokumen &amp; Analisis AI</h1>
        <p class="page-desc">
          Muat naik dokumen rasmi program (PDF, DOCX, DOC), gambar aktiviti (JPG, JPEG, PNG) dan logo sekolah. Sistem akan mengekstrak fakta sebenar tanpa sebarang andaian atau rekaan.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-load-sample" class="btn btn-outline" type="button" title="Jana fail PDF, DOCX, logo dan gambar sebenar untuk menguji keseluruhan aliran kerja">
          Muatkan Contoh Dokumen Sebenar
        </button>
        <button id="btn-run-analysis" class="btn btn-primary btn-lg" type="button" ${docFiles.length === 0 ? 'disabled' : ''}>
          ANALISIS DOKUMEN →
        </button>
      </div>
    </div>

    <!-- Nama Projek -->
    <div class="card" style="margin-bottom:18px;padding:16px 20px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
        <div style="flex:1;min-width:240px;">
          <label class="field-label" for="project-name-input">Nama Projek OPR</label>
          <input id="project-name-input" class="input" type="text" value="${escapeHtml(project.name)}" placeholder="Contoh: OPR Bengkel Inovasi STEM 2026" style="margin-top:5px;" />
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:18px;">
          <span class="badge badge-navy">${docFiles.length} Dokumen Teks</span>
          <span class="badge badge-orange">${photoFiles.length} Gambar Aktiviti</span>
          <span class="badge ${logoFiles.length ? 'badge-success' : 'badge-gold'}">${logoFiles.length ? 'Logo Rasmi Dimuat Naik' : 'Tiada Logo (Ruang Kosong)'}</span>
        </div>
      </div>
    </div>

    <!-- 8 Kategori Slot Muat Naik -->
    <div class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">Pilih Kategori &amp; Muat Naik Fail</h2>
          <p class="card-subtitle">Format disokong: PDF, DOCX, DOC, JPG, JPEG, PNG. Anda boleh memuat naik beberapa fail serentak dalam satu sesi.</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <label for="bulk-cat-select" class="field-label">Kategori Pantas:</label>
          <select id="bulk-cat-select" class="select" style="width:auto;padding:7px 10px;font-size:0.82rem;">
            ${DOC_CATEGORIES.map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div id="main-dropzone" class="dropzone-main">
        <div style="font-size:1rem;font-weight:800;color:var(--navy-900);margin-bottom:6px;">
          Seret &amp; Lepas Fail Di Sini atau Klik Slot Kategori Di Bawah
        </div>
        <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:14px;">
          PDF • DOCX • DOC • JPG • JPEG • PNG (Muat naik berbilang fail disokong)
        </div>
        <button id="btn-browse-bulk" class="btn btn-navy btn-sm" type="button">Pilih Fail daripada Komputer</button>
        <input id="hidden-bulk-input" type="file" multiple accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" class="hidden" />
      </div>

      <div class="upload-categories">
        ${DOC_CATEGORIES.map((cat) => {
          const count = files.filter((f) => f.category === cat.id).length;
          return `
            <div class="category-slot ${count > 0 ? 'has-files' : ''}" data-cat-slot="${cat.id}" tabindex="0" role="button">
              <div class="category-head">
                <span class="category-title">${escapeHtml(cat.label)}</span>
                <span class="badge ${count > 0 ? 'badge-success' : 'badge-navy'}">${count}</span>
              </div>
              <div class="category-desc">${escapeHtml(cat.desc)}</div>
              <div style="font-size:0.72rem;color:var(--orange-700);font-weight:700;margin-top:auto;">
                + Muat naik (${cat.accept.replace(/\./g, '').toUpperCase().replace(/,/g, ', ')})
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <input id="hidden-cat-input" type="file" multiple class="hidden" />
      <input id="hidden-replace-input" type="file" class="hidden" />
    </div>

    <!-- Senarai Fail Dimuat Naik -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Senarai Fail Berjaya Dimuat Naik (${files.length})</h2>
          <p class="card-subtitle">Semak teks yang berjaya diekstrak, tukar kategori, gantikan atau buang fail sebelum analisis AI dijalankan.</p>
        </div>
        ${
          files.length > 0
            ? `<button id="btn-clear-all-files" class="btn btn-danger btn-sm" type="button">Kosongkan Semua Fail</button>`
            : ''
        }
      </div>

      ${
        files.length === 0
          ? `<div class="alert alert-info">
              <div>
                <strong>Tiada fail dimuat naik lagi.</strong> Muat naik sekurang-kurangnya satu dokumen program (Kertas Kerja / Surat / Laporan / Kehadiran) untuk memulakan Analisis Dokumen AI.
              </div>
            </div>`
          : `<div class="file-table-wrap">
              <table class="file-table">
                <thead>
                  <tr>
                    <th>Fail</th>
                    <th>Kategori</th>
                    <th>Saiz</th>
                    <th>Status Pemprosesan</th>
                    <th style="text-align:right;">Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  ${files
                    .map(
                      (f) => `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                          ${
                            f.dataUrl && ['jpg', 'jpeg', 'png'].includes(f.ext)
                              ? `<img class="file-thumb-sm" src="${f.dataUrl}" alt="${escapeHtml(f.name)}" />`
                              : `<span class="file-icon-box">${escapeHtml(f.ext.toUpperCase())}</span>`
                          }
                          <div>
                            <div style="font-weight:700;color:var(--navy-900);">${escapeHtml(f.name)}</div>
                            <div style="font-size:0.74rem;color:var(--text-muted);">${f.width ? `${f.width} × ${f.height} px` : 'Dokumen teks'}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <select class="select" data-change-cat="${f.id}" style="padding:5px 8px;font-size:0.78rem;min-width:170px;">
                          ${DOC_CATEGORIES.map(
                            (c) =>
                              `<option value="${c.id}" ${c.id === f.category ? 'selected' : ''}>${escapeHtml(c.label)}</option>`
                          ).join('')}
                        </select>
                      </td>
                      <td>${formatBytes(f.size)}</td>
                      <td>
                        <span style="font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(f.extractionNote || 'Sedia')}</span>
                      </td>
                      <td style="text-align:right;white-space:nowrap;">
                        ${
                          f.extractedText
                            ? `<button class="btn btn-outline btn-sm" data-preview-text="${f.id}" type="button">Lihat Teks</button>`
                            : ''
                        }
                        <button class="btn btn-outline btn-sm" data-replace-file="${f.id}" type="button">Ganti</button>
                        <button class="btn btn-danger btn-sm" data-remove-file="${f.id}" type="button">Buang</button>
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;gap:12px;flex-wrap:wrap;">
        <button id="btn-back-dash" class="btn btn-outline" type="button">← Kembali ke Dashboard</button>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${
            project.analysis?.analyzedAt
              ? `<button id="btn-goto-review" class="btn btn-navy" type="button">Lihat Hasil Analisis Sedia Ada →</button>`
              : ''
          }
          <button id="btn-run-analysis-bottom" class="btn btn-primary btn-lg" type="button" ${docFiles.length === 0 ? 'disabled' : ''}>
            ANALISIS DOKUMEN →
          </button>
        </div>
      </div>
    </div>
  `;

  // Kawalan nama projek
  root.querySelector('#project-name-input').addEventListener('change', async (e) => {
    const val = e.target.value.trim();
    if (val) {
      project.name = val;
      await ctx.persistProject();
      ctx.updateTopbar();
      ctx.toast('Nama projek dikemas kini.', 'success');
    }
  });

  // Fungsi pemprosesan fail dimuat naik
  async function handleIncomingFiles(fileList, categoryId, replaceId = null) {
    const arr = Array.from(fileList || []);
    if (arr.length === 0) return;

    let added = 0;
    for (const file of arr) {
      try {
        const record = await processUploadedFile(file, categoryId);
        // Jika muat naik logo rasmi, ganti logo terdahulu supaya sentiasa satu logo rasmi aktif
        if (categoryId === 'logo' && !replaceId) {
          project.files = project.files.filter((f) => f.category !== 'logo');
        }
        if (replaceId) {
          const idx = project.files.findIndex((f) => f.id === replaceId);
          if (idx >= 0) {
            record.category = project.files[idx].category;
            project.files[idx] = record;
          } else {
            project.files.push(record);
          }
        } else {
          project.files.push(record);
        }

        if (record.category === 'contoh_opr' && record.dataUrl) {
          project.referenceStyleHint = await extractVisualStyleHint(record);
        }
        added++;
      } catch (err) {
        ctx.toast(err.message || `Gagal memproses ${file.name}`, 'danger');
      }
    }

    if (added > 0) {
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.toast(`${added} fail berjaya dimuat naik dan diproses.`, 'success');
      ctx.rerender();
    }
  }

  // Slot kategori
  let pendingCategory = 'kertas_kerja';
  const catInput = root.querySelector('#hidden-cat-input');
  catInput.addEventListener('change', (e) => {
    handleIncomingFiles(e.target.files, pendingCategory);
    catInput.value = '';
  });

  root.querySelectorAll('[data-cat-slot]').forEach((slot) => {
    const catId = slot.dataset.catSlot;
    const catMeta = DOC_CATEGORIES.find((c) => c.id === catId);

    const openPicker = () => {
      pendingCategory = catId;
      catInput.accept = catMeta?.accept || '.pdf,.docx,.doc,.jpg,.jpeg,.png';
      catInput.multiple = catId !== 'logo';
      catInput.click();
    };
    slot.addEventListener('click', openPicker);
    slot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPicker();
      }
    });
    slot.addEventListener('dragover', (e) => {
      e.preventDefault();
      slot.classList.add('drag-over');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
    slot.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.classList.remove('drag-over');
      handleIncomingFiles(e.dataTransfer.files, catId);
    });
  });

  // Dropzone utama
  const bulkInput = root.querySelector('#hidden-bulk-input');
  const bulkCatSelect = root.querySelector('#bulk-cat-select');
  const dropzone = root.querySelector('#main-dropzone');
  root.querySelector('#btn-browse-bulk').addEventListener('click', () => bulkInput.click());
  bulkInput.addEventListener('change', (e) => {
    handleIncomingFiles(e.target.files, bulkCatSelect.value);
    bulkInput.value = '';
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    handleIncomingFiles(e.dataTransfer.files, bulkCatSelect.value);
  });

  // Ganti fail
  let replaceTargetId = null;
  const replaceInput = root.querySelector('#hidden-replace-input');
  replaceInput.addEventListener('change', (e) => {
    if (replaceTargetId && e.target.files?.length) {
      const target = project.files.find((f) => f.id === replaceTargetId);
      handleIncomingFiles([e.target.files[0]], target?.category || 'sokongan', replaceTargetId);
    }
    replaceTargetId = null;
    replaceInput.value = '';
  });

  root.querySelectorAll('[data-replace-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      replaceTargetId = btn.dataset.replaceFile;
      const target = project.files.find((f) => f.id === replaceTargetId);
      const catMeta = DOC_CATEGORIES.find((c) => c.id === target?.category);
      replaceInput.accept = catMeta?.accept || '.pdf,.docx,.doc,.jpg,.jpeg,.png';
      replaceInput.click();
    });
  });

  // Buang fail
  root.querySelectorAll('[data-remove-file]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.removeFile;
      project.files = project.files.filter((f) => f.id !== id);
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.toast('Fail dibuang daripada sesi ini.', 'warning');
      ctx.rerender();
    });
  });

  // Tukar kategori fail
  root.querySelectorAll('[data-change-cat]').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const target = project.files.find((f) => f.id === sel.dataset.changeCat);
      if (target) {
        target.category = e.target.value;
        if (target.category === 'contoh_opr' && target.dataUrl) {
          project.referenceStyleHint = await extractVisualStyleHint(target);
        }
        syncMediaSelections(project);
        await ctx.persistProject();
        ctx.rerender();
      }
    });
  });

  // Pratonton teks diekstrak
  root.querySelectorAll('[data-preview-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = project.files.find((f) => f.id === btn.dataset.previewText);
      if (!target) return;
      ctx.openModal({
        title: `Teks Diekstrak — ${target.name}`,
        bodyHtml: `
          <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">
            Kategori: <strong>${escapeHtml(getCategoryLabel(target.category))}</strong> • ${escapeHtml(target.extractionNote)}
          </div>
          <pre style="white-space:pre-wrap;background:var(--bg-page);border:1px solid var(--border-light);padding:14px;border-radius:10px;font-family:var(--font-mono);font-size:0.8rem;max-height:55vh;overflow:auto;margin:0;">${escapeHtml(target.extractedText)}</pre>
        `,
        footerHtml: `<button class="btn btn-navy" data-close-modal type="button">Tutup</button>`,
      });
    });
  });

  // Kosongkan semua fail
  root.querySelector('#btn-clear-all-files')?.addEventListener('click', () => {
    ctx.openModal({
      title: 'Kosongkan Semua Fail?',
      bodyHtml: `<p style="margin:0;">Semua fail yang dimuat naik dalam projek ini akan dibuang. Anda boleh memuat naik semula pada bila-bila masa.</p>`,
      footerHtml: `
        <button class="btn btn-outline" data-close-modal type="button">Batal</button>
        <button id="confirm-clear-files" class="btn btn-danger" type="button">Ya, Kosongkan</button>
      `,
      onMount: (el) => {
        el.querySelector('#confirm-clear-files').addEventListener('click', async () => {
          project.files = [];
          syncMediaSelections(project);
          await ctx.persistProject();
          ctx.closeModal();
          ctx.toast('Semua fail telah dikosongkan.', 'warning');
          ctx.rerender();
        });
      },
    });
  });

  // Muatkan Pakej Contoh Dokumen Sebenar (PDF, DOCX, Logo & Gambar)
  root.querySelector('#btn-load-sample').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Menjana fail contoh sebenar...';
    try {
      const sampleItems = await buildSampleEducationFiles();
      project.files = [];
      for (const item of sampleItems) {
        const rec = await processUploadedFile(item.file, item.category);
        project.files.push(rec);
      }
      project.name = 'OPR Bengkel Inovasi STEM & Robotik 2026';
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.updateTopbar();
      ctx.toast('Pakej contoh sebenar (DOCX, 2 PDF, logo rasmi & 4 gambar) berjaya dimuat naik!', 'success');
      ctx.rerender();
    } catch (err) {
      ctx.toast(`Gagal menjana contoh: ${err.message}`, 'danger');
      btn.disabled = false;
      btn.textContent = 'Muatkan Contoh Dokumen Sebenar';
    }
  });

  // Pencetus Analisis AI
  const triggerAnalysis = () => ctx.runDocumentAnalysis();
  root.querySelector('#btn-run-analysis').addEventListener('click', triggerAnalysis);
  root.querySelector('#btn-run-analysis-bottom').addEventListener('click', triggerAnalysis);
  root.querySelector('#btn-back-dash').addEventListener('click', () => ctx.navigate('dashboard'));
  root.querySelector('#btn-goto-review')?.addEventListener('click', () => ctx.goToStep('review'));
}
