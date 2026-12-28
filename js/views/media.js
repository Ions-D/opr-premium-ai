/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 5 & 6: Pengurusan Gambar & Logo Rasmi
 * - Galeri thumbnail, pilih 1 gambar utama, pilih 2–3 gambar sokongan
 * - Susun semula kedudukan gambar, buang, ganti & pangkas tanpa ubah identiti
 * - Logo rasmi 100% asal (atau ruang segi empat kosong jika tiada)
 * ============================================================================
 */

import { formatBytes, processUploadedFile } from '../doc-parser.js';
import {
  getActivityImages,
  getLogoFile,
  loadImageElement,
  moveSupportImage,
  setHeroImage,
  syncMediaSelections,
  toggleSupportImage,
} from '../media-logo.js';

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMediaView(root, ctx) {
  const project = ctx.activeProject;
  syncMediaSelections(project);

  const photos = getActivityImages(project);
  const heroId = project.media?.heroImageId;
  const supportIds = project.media?.supportImageIds || [];
  const crops = project.media?.crops || {};
  const logoFile = getLogoFile(project);

  // Susun galeri supaya gambar utama di hadapan diikuti gambar sokongan mengikut urutan
  const orderedPhotos = [...photos].sort((a, b) => {
    if (a.id === heroId) return -1;
    if (b.id === heroId) return 1;
    const ai = supportIds.indexOf(a.id);
    const bi = supportIds.indexOf(b.id);
    if (ai >= 0 && bi >= 0) return ai - bi;
    if (ai >= 0) return -1;
    if (bi >= 0) return 1;
    return 0;
  });

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 5 &amp; 6 • LANGKAH 7</div>
        <h1 class="page-title">Pengurusan Gambar Aktiviti &amp; Logo Rasmi</h1>
        <p class="page-desc">
          Pilih 1 gambar utama dan 2–3 gambar sokongan daripada gambar sebenar program. Wajah, pakaian dan identiti peserta kekal terpelihara sepenuhnya; logo rasmi dikekalkan 100% asli.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-media-back" class="btn btn-outline" type="button">← Semakan Kandungan</button>
        <button id="btn-media-next" class="btn btn-primary btn-lg" type="button">Pilih Templat Reka Bentuk →</button>
      </div>
    </div>

    <div class="media-layout">
      <!-- MODUL 5: GALERI GAMBAR AKTIVITI -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Galeri Gambar Aktiviti (${photos.length})</h2>
            <p class="card-subtitle">
              Gambar Utama: <strong>${heroId ? '1 dipilih' : 'Belum dipilih'}</strong> •
              Gambar Sokongan: <strong>${supportIds.length} / 2–3 dipilih</strong>
            </p>
          </div>
          <div>
            <button id="btn-add-photos" class="btn btn-navy btn-sm" type="button">+ Muat Naik Gambar</button>
            <input id="input-add-photos" type="file" multiple accept=".jpg,.jpeg,.png" class="hidden" />
            <input id="input-replace-photo" type="file" accept=".jpg,.jpeg,.png" class="hidden" />
          </div>
        </div>

        <div class="alert alert-info" style="margin-bottom:16px;">
          <div>
            <strong>Jaminan Ketulenan Gambar:</strong> Sistem tidak menjana individu atau gambar aktiviti palsu. Fungsi pangkas hanya melaras bingkai gambar tanpa mengubah wajah, pakaian atau identiti peserta.
          </div>
        </div>

        ${
          orderedPhotos.length === 0
            ? `<div class="alert alert-warning">
                <div>Tiada gambar aktiviti dimuat naik lagi. Klik <strong>+ Muat Naik Gambar</strong> untuk menambah gambar sebenar program (JPG, JPEG atau PNG).</div>
              </div>`
            : `<div class="photo-gallery-grid">
                ${orderedPhotos
                  .map((photo) => {
                    const isHero = photo.id === heroId;
                    const supIdx = supportIds.indexOf(photo.id);
                    const isSupport = supIdx >= 0;
                    const isCropped = Boolean(crops[photo.id]);
                    return `
                    <article class="photo-card ${isHero ? 'is-hero' : isSupport ? 'is-support' : ''}">
                      <div class="photo-frame">
                        <img src="${photo.dataUrl}" alt="${escapeHtml(photo.name)}" />
                        ${
                          isHero
                            ? `<span class="photo-role-ribbon">★ GAMBAR UTAMA</span>`
                            : isSupport
                            ? `<span class="photo-role-ribbon support">SOKONGAN #${supIdx + 1}</span>`
                            : ''
                        }
                      </div>
                      <div class="photo-card-body">
                        <div style="font-weight:700;font-size:0.83rem;color:var(--navy-900);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(photo.name)}">
                          ${escapeHtml(photo.name)}
                        </div>
                        <div class="photo-meta">
                          <span>${photo.width} × ${photo.height} px</span>
                          <span>${isCropped ? '✓ Dipangkas' : formatBytes(photo.size)}</span>
                        </div>
                        <div class="photo-actions">
                          ${
                            !isHero
                              ? `<button class="btn btn-primary btn-sm" data-set-hero="${photo.id}" type="button">Jadikan Utama</button>`
                              : `<span class="badge badge-orange">Utama Aktif</span>`
                          }
                          ${
                            !isHero
                              ? `<button class="btn ${isSupport ? 'btn-navy' : 'btn-outline'} btn-sm" data-toggle-support="${photo.id}" type="button">${isSupport ? '✓ Sokongan' : '+ Sokongan'}</button>`
                              : ''
                          }
                          ${
                            isSupport
                              ? `<button class="btn btn-outline btn-sm" data-move-left="${photo.id}" type="button" ${supIdx === 0 ? 'disabled' : ''} title="Gerak ke kiri">←</button>
                                 <button class="btn btn-outline btn-sm" data-move-right="${photo.id}" type="button" ${supIdx === supportIds.length - 1 ? 'disabled' : ''} title="Gerak ke kanan">→</button>`
                              : ''
                          }
                        </div>
                        <div class="photo-actions" style="padding-top:6px;border-top:1px solid var(--border-light);">
                          <button class="btn btn-outline btn-sm" data-crop-photo="${photo.id}" type="button">Pangkas</button>
                          <button class="btn btn-outline btn-sm" data-replace-photo="${photo.id}" type="button">Ganti</button>
                          <button class="btn btn-danger btn-sm" data-delete-photo="${photo.id}" type="button">Buang</button>
                        </div>
                      </div>
                    </article>
                  `;
                  })
                  .join('')}
              </div>`
        }
      </div>

      <!-- MODUL 6: PENGURUSAN LOGO RASMI -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Pengurusan Logo Rasmi</h2>
            <p class="card-subtitle">Fail logo asal sekolah/organisasi dikekalkan 100% tanpa herotan.</p>
          </div>
          <span class="badge ${logoFile ? 'badge-success' : 'badge-gold'}">
            ${logoFile ? 'Logo Asli Aktif' : 'Ruang Kosong'}
          </span>
        </div>

        <div class="logo-preview-stage">
          ${
            logoFile
              ? `<img src="${logoFile.dataUrl}" alt="Logo Rasmi ${escapeHtml(logoFile.name)}" />`
              : `<div class="logo-empty-box">Ruang Segi Empat Kosong<br/>(Kiri Atas OPR)</div>`
          }
        </div>

        ${
          logoFile
            ? `<div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:14px;">
                <div><strong>Fail Asal:</strong> ${escapeHtml(logoFile.name)}</div>
                <div><strong>Dimensi Asal:</strong> ${logoFile.width} × ${logoFile.height} px (${formatBytes(logoFile.size)})</div>
                <div><strong>Status Integriti:</strong> <span style="color:var(--success-700);font-weight:700;">100% Asli • Nisbah Terpelihara • Tiada Ubah Warna</span></div>
              </div>`
            : `<div class="alert alert-info" style="margin-bottom:14px;">
                <div>Tiada logo dimuat naik. Sistem akan memaparkan <strong>ruang segi empat kosong bersih</strong> di bahagian kiri atas OPR tanpa mencipta logo baharu.</div>
              </div>`
        }

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <button id="btn-upload-logo" class="btn btn-navy" type="button">${logoFile ? 'Gantikan Logo Rasmi' : '+ Muat Naik Logo Rasmi'}</button>
          ${logoFile ? `<button id="btn-remove-logo" class="btn btn-danger" type="button">Buang Logo</button>` : ''}
          <input id="input-upload-logo" type="file" accept=".png,.jpg,.jpeg" class="hidden" />
        </div>

        <div style="background:var(--bg-page);border:1px solid var(--border-light);border-radius:10px;padding:12px 14px;font-size:0.79rem;color:var(--text-secondary);">
          <strong style="color:var(--navy-900);display:block;margin-bottom:6px;">Peraturan Wajib Pengurusan Logo:</strong>
          <ul style="margin:0;padding-left:16px;display:flex;flex-direction:column;gap:4px;">
            <li>Logo diambil daripada fail pengguna sahaja (tiada logo rekaan).</li>
            <li>Tidak dilukis semula, tidak diubah warna, tidak ditambah/dibuang elemen.</li>
            <li>Perkadaran asal dikekalkan (<code>contain</code>) tanpa herotan.</li>
          </ul>
        </div>
      </div>
    </div>
  `;

  // Navigasi
  root.querySelector('#btn-media-back').addEventListener('click', () => ctx.goToStep('review'));
  root.querySelector('#btn-media-next').addEventListener('click', () => ctx.goToStep('design'));

  // Muat naik gambar baharu
  const addInput = root.querySelector('#input-add-photos');
  root.querySelector('#btn-add-photos').addEventListener('click', () => addInput.click());
  addInput.addEventListener('change', async (e) => {
    const arr = Array.from(e.target.files || []);
    for (const f of arr) {
      try {
        const rec = await processUploadedFile(f, 'gambar');
        project.files.push(rec);
      } catch (err) {
        ctx.toast(err.message, 'danger');
      }
    }
    syncMediaSelections(project);
    await ctx.persistProject();
    ctx.toast(`${arr.length} gambar aktiviti berjaya dimuat naik.`, 'success');
    ctx.rerender();
  });

  // Pilih gambar utama
  root.querySelectorAll('[data-set-hero]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setHeroImage(project, btn.dataset.setHero);
      await ctx.persistProject();
      ctx.toast('Gambar utama dikemas kini.', 'success');
      ctx.rerender();
    });
  });

  // Pilih / nyahpilih gambar sokongan
  root.querySelectorAll('[data-toggle-support]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = toggleSupportImage(project, btn.dataset.toggleSupport);
      if (!res.ok) {
        ctx.toast(res.reason, 'warning');
        return;
      }
      await ctx.persistProject();
      ctx.rerender();
    });
  });

  // Susun semula gambar sokongan
  root.querySelectorAll('[data-move-left]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      moveSupportImage(project, btn.dataset.moveLeft, -1);
      await ctx.persistProject();
      ctx.rerender();
    });
  });
  root.querySelectorAll('[data-move-right]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      moveSupportImage(project, btn.dataset.moveRight, 1);
      await ctx.persistProject();
      ctx.rerender();
    });
  });

  // Buang gambar
  root.querySelectorAll('[data-delete-photo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.deletePhoto;
      project.files = project.files.filter((f) => f.id !== id);
      if (project.media?.crops?.[id]) delete project.media.crops[id];
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.toast('Gambar dibuang daripada galeri.', 'warning');
      ctx.rerender();
    });
  });

  // Ganti gambar
  let replacePhotoId = null;
  const replacePhotoInput = root.querySelector('#input-replace-photo');
  replacePhotoInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file && replacePhotoId) {
      try {
        const rec = await processUploadedFile(file, 'gambar');
        const idx = project.files.findIndex((f) => f.id === replacePhotoId);
        if (idx >= 0) {
          rec.id = replacePhotoId; // Kekalkan slot utama/sokongan
          project.files[idx] = rec;
          delete project.media.crops[replacePhotoId];
        }
        await ctx.persistProject();
        ctx.toast('Gambar berjaya digantikan.', 'success');
        ctx.rerender();
      } catch (err) {
        ctx.toast(err.message, 'danger');
      }
    }
    replacePhotoId = null;
    replacePhotoInput.value = '';
  });
  root.querySelectorAll('[data-replace-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      replacePhotoId = btn.dataset.replacePhoto;
      replacePhotoInput.click();
    });
  });

  // Pangkas Gambar Bukan-Pemusnah (Modal Interaktif)
  root.querySelectorAll('[data-crop-photo]').forEach((btn) => {
    btn.addEventListener('click', () => openCropperModal(btn.dataset.cropPhoto, project, ctx));
  });

  // Muat naik / buang logo rasmi
  const logoInput = root.querySelector('#input-upload-logo');
  root.querySelector('#btn-upload-logo').addEventListener('click', () => logoInput.click());
  logoInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rec = await processUploadedFile(file, 'logo');
      project.files = project.files.filter((f) => f.category !== 'logo');
      project.files.push(rec);
      syncMediaSelections(project);
      await ctx.persistProject();
      ctx.toast('Logo rasmi asal dimuat naik tanpa sebarang perubahan.', 'success');
      ctx.rerender();
    } catch (err) {
      ctx.toast(err.message, 'danger');
    }
    logoInput.value = '';
  });

  root.querySelector('#btn-remove-logo')?.addEventListener('click', async () => {
    project.files = project.files.filter((f) => f.category !== 'logo');
    syncMediaSelections(project);
    await ctx.persistProject();
    ctx.toast('Logo dibuang. Ruang segi empat kosong akan dipaparkan di kiri atas OPR.', 'warning');
    ctx.rerender();
  });
}

async function openCropperModal(photoId, project, ctx) {
  const photo = (project.files || []).find((f) => f.id === photoId);
  if (!photo?.dataUrl) return;

  const img = await loadImageElement(photo.dataUrl);
  const existing = project.media?.crops?.[photoId] || { x: 0, y: 0, w: 1, h: 1 };
  const state = { ...existing };

  ctx.openModal({
    title: `Pangkas Bingkai Gambar — ${photo.name}`,
    bodyHtml: `
      <div class="alert alert-info" style="margin-bottom:12px;">
        <div>Pemangkasan ini hanya melaraskan bingkai gambar. Wajah, pakaian dan identiti peserta dikekalkan 100% asli.</div>
      </div>
      <div class="cropper-canvas-wrap">
        <canvas id="crop-preview-canvas" width="560" height="350"></canvas>
      </div>
      <div class="form-grid">
        <div class="field-group">
          <label class="field-label" for="crop-zoom">Skala Bingkai (<span id="crop-zoom-val">${Math.round(state.w * 100)}%</span>)</label>
          <input id="crop-zoom" type="range" min="40" max="100" value="${Math.round(state.w * 100)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="crop-x">Kedudukan Mendatar (X)</label>
          <input id="crop-x" type="range" min="0" max="100" value="${Math.round((state.x / Math.max(0.01, 1 - state.w)) * 100)}" />
        </div>
        <div class="field-group full">
          <label class="field-label" for="crop-y">Kedudukan Menegak (Y)</label>
          <input id="crop-y" type="range" min="0" max="100" value="${Math.round((state.y / Math.max(0.01, 1 - state.h)) * 100)}" />
        </div>
      </div>
    `,
    footerHtml: `
      <button id="btn-crop-reset" class="btn btn-outline" type="button">Set Semula Asal</button>
      <button class="btn btn-outline" data-close-modal type="button">Batal</button>
      <button id="btn-crop-save" class="btn btn-primary" type="button">Simpan Pangkas</button>
    `,
    onMount: (modalEl) => {
      const canvas = modalEl.querySelector('#crop-preview-canvas');
      const cctx = canvas.getContext('2d');
      const zoomEl = modalEl.querySelector('#crop-zoom');
      const xEl = modalEl.querySelector('#crop-x');
      const yEl = modalEl.querySelector('#crop-y');
      const zoomLbl = modalEl.querySelector('#crop-zoom-val');

      function drawPreview() {
        const cw = canvas.width;
        const ch = canvas.height;
        cctx.clearRect(0, 0, cw, ch);

        const scale = Math.min(cw / img.naturalWidth, ch / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const ox = (cw - dw) / 2;
        const oy = (ch - dh) / 2;

        cctx.drawImage(img, ox, oy, dw, dh);

        // Lapisan gelap di luar kawasan pangkas
        const rx = ox + state.x * dw;
        const ry = oy + state.y * dh;
        const rw = state.w * dw;
        const rh = state.h * dh;

        cctx.fillStyle = 'rgba(8,22,41,0.58)';
        cctx.fillRect(ox, oy, dw, ry - oy);
        cctx.fillRect(ox, ry + rh, dw, oy + dh - (ry + rh));
        cctx.fillRect(ox, ry, rx - ox, rh);
        cctx.fillRect(rx + rw, ry, ox + dw - (rx + rw), rh);

        cctx.strokeStyle = '#E86A17';
        cctx.lineWidth = 3;
        cctx.strokeRect(rx, ry, rw, rh);
      }

      function syncFromSliders() {
        const frac = Number(zoomEl.value) / 100;
        state.w = frac;
        state.h = frac;
        const maxOff = Math.max(0, 1 - frac);
        state.x = (Number(xEl.value) / 100) * maxOff;
        state.y = (Number(yEl.value) / 100) * maxOff;
        zoomLbl.textContent = `${zoomEl.value}%`;
        drawPreview();
      }

      zoomEl.addEventListener('input', syncFromSliders);
      xEl.addEventListener('input', syncFromSliders);
      yEl.addEventListener('input', syncFromSliders);

      modalEl.querySelector('#btn-crop-reset').addEventListener('click', () => {
        state.x = 0;
        state.y = 0;
        state.w = 1;
        state.h = 1;
        zoomEl.value = 100;
        xEl.value = 0;
        yEl.value = 0;
        zoomLbl.textContent = '100%';
        drawPreview();
      });

      modalEl.querySelector('#btn-crop-save').addEventListener('click', async () => {
        if (!project.media.crops) project.media.crops = {};
        if (state.w >= 0.99 && state.h >= 0.99) {
          delete project.media.crops[photoId];
        } else {
          project.media.crops[photoId] = { ...state };
        }
        await ctx.persistProject();
        ctx.closeModal();
        ctx.toast('Bingkai pangkas gambar disimpan.', 'success');
        ctx.rerender();
      });

      drawPreview();
    },
  });
}
