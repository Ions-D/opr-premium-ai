/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 4: Semakan dan Pengesahan Pengguna
 * Seksyen Wajib A–G + Penyelesai Konflik + Jana Semula Ringkasan + SAHKAN MAKLUMAT
 * ============================================================================
 */

import {
  DATA_REQUIRED,
  FIELD_LABELS,
  NEEDS_CONFIRMATION,
  countSentences,
  countWords,
  generateGroundedSummary,
} from '../ai-engine.js';

function escapeHtml(str = '') {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fieldStateClass(val = '') {
  const s = String(val || '');
  if (s.includes(NEEDS_CONFIRMATION)) return 'needs-verify';
  if (s.includes(DATA_REQUIRED) || !s.trim()) return 'needs-data';
  return '';
}

function renderProvenance(sources, key) {
  const src = sources?.[key];
  if (!src) return `<span class="provenance-chip">Tiada padanan dalam dokumen sumber</span>`;
  return `<span class="provenance-chip" title="${escapeHtml(src.snippet || '')}">Sumber: <strong>${escapeHtml(src.fileName)}</strong></span>`;
}

function renderConflictBox(conflicts, key, currentVal) {
  const list = conflicts?.[key];
  if (!list || list.length < 2) return '';
  const isUnresolved = String(currentVal || '').includes(NEEDS_CONFIRMATION);
  return `
    <div class="conflict-box">
      <div style="font-size:0.8rem;font-weight:800;color:var(--danger-700);">
        ${isUnresolved ? '⚠ PERLU PENGESAHAN: Maklumat berbeza antara dokumen sumber' : 'ℹ Rujukan Percanggahan Dokumen (telah dipilih)'}
      </div>
      ${list
        .map(
          (opt, idx) => `
        <div class="conflict-option">
          <div>
            <strong>${escapeHtml(opt.value)}</strong>
            <div style="font-size:0.74rem;color:var(--text-muted);">Sumber: ${escapeHtml(opt.fileName)} — "${escapeHtml(opt.snippet)}"</div>
          </div>
          <button class="btn btn-navy btn-sm" type="button" data-resolve-field="${key}" data-resolve-idx="${idx}">
            Guna Nilai Ini
          </button>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export function renderReviewView(root, ctx) {
  const project = ctx.activeProject;
  const analysis = project.analysis || {};
  const fields = analysis.fields || {};
  const sources = analysis.sources || {};
  const conflicts = analysis.conflicts || {};
  const notes = analysis.notes || [];

  const aktiviti = Array.isArray(fields.aktivitiUtama) ? fields.aktivitiUtama : [];
  const dataUtama = Array.isArray(fields.dataUtama) ? fields.dataUtama : [];

  // Kumpul senarai Seksyen G: Maklumat masih diperlukan atau perlu pengesahan
  const requiredItems = [];
  const singleKeys = [
    'tajuk', 'tarikh', 'masa', 'tempat', 'penganjur', 'kumpulanSasaran',
    'bilanganPeserta', 'penyelaras', 'penceramah', 'fasilitator',
    'ringkasan', 'objektif', 'impak', 'rumusan', 'kreditPenyedia',
  ];
  for (const key of singleKeys) {
    const val = String(fields[key] || '');
    if (val.includes(NEEDS_CONFIRMATION)) {
      requiredItems.push({ key, label: FIELD_LABELS[key] || key, type: 'conflict', badge: NEEDS_CONFIRMATION });
    } else if (val.includes(DATA_REQUIRED) || !val.trim()) {
      requiredItems.push({ key, label: FIELD_LABELS[key] || key, type: 'missing', badge: DATA_REQUIRED });
    }
  }
  if (aktiviti.length < 3) {
    requiredItems.push({ key: 'aktivitiUtama', label: FIELD_LABELS.aktivitiUtama, type: 'missing', badge: `${aktiviti.length}/3–5 item` });
  }
  if (dataUtama.length < 3) {
    requiredItems.push({ key: 'dataUtama', label: FIELD_LABELS.dataUtama, type: 'missing', badge: `${dataUtama.length}/3–5 angka` });
  }

  const unresolvedConflictCount = requiredItems.filter((i) => i.type === 'conflict').length;
  const ringkasanWords = countWords(fields.ringkasan);
  const rumusanWords = countWords(fields.rumusan);
  const objSentences = countSentences(fields.objektif);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">MODUL 4 • LANGKAH 4–6</div>
        <h1 class="page-title">Semakan dan Pengesahan Kandungan OPR</h1>
        <p class="page-desc">
          Semak ketepatan semua 16 maklumat yang diekstrak daripada dokumen sumber anda. Sistem tidak akan meneruskan proses reka bentuk sebelum anda menekan butang <strong>SAHKAN MAKLUMAT</strong>.
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-back-analysis" class="btn btn-outline" type="button">← Kembali ke Analisis / Dokumen</button>
        <button id="btn-save-review-top" class="btn btn-navy" type="button">Simpan Perubahan</button>
      </div>
    </div>

    ${
      notes.length > 0
        ? `<div class="alert alert-info" style="margin-bottom:18px;">
            <div>
              <strong>Laporan Enjin Analisis (${escapeHtml(analysis.engine || 'Enjin Tempatan')}):</strong>
              <ul style="margin:6px 0 0;padding-left:18px;">
                ${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
              </ul>
            </div>
          </div>`
        : ''
    }

    <!-- SEKSYEN A: MAKLUMAT PROGRAM -->
    <section class="review-section-card" id="sec-A">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">A</span>
          <div>
            <h2 class="card-title">Maklumat Program</h2>
            <p class="card-subtitle">Fakta asas program berdasarkan dokumen rasmi. Jumlah kehadiran sebenar diasingkan daripada sasaran.</p>
          </div>
        </div>
      </div>

      <div class="form-grid">
        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-tajuk">1. Tajuk Program</label>
            ${renderProvenance(sources, 'tajuk')}
          </div>
          <input id="f-tajuk" data-field="tajuk" class="input ${fieldStateClass(fields.tajuk)}" type="text" value="${escapeHtml(fields.tajuk)}" />
          ${renderConflictBox(conflicts, 'tajuk', fields.tajuk)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-tarikh">2. Tarikh</label>
            ${renderProvenance(sources, 'tarikh')}
          </div>
          <input id="f-tarikh" data-field="tarikh" class="input ${fieldStateClass(fields.tarikh)}" type="text" value="${escapeHtml(fields.tarikh)}" />
          ${renderConflictBox(conflicts, 'tarikh', fields.tarikh)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-masa">3. Masa</label>
            ${renderProvenance(sources, 'masa')}
          </div>
          <input id="f-masa" data-field="masa" class="input ${fieldStateClass(fields.masa)}" type="text" value="${escapeHtml(fields.masa)}" />
          ${renderConflictBox(conflicts, 'masa', fields.masa)}
        </div>

        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-tempat">4. Tempat</label>
            ${renderProvenance(sources, 'tempat')}
          </div>
          <input id="f-tempat" data-field="tempat" class="input ${fieldStateClass(fields.tempat)}" type="text" value="${escapeHtml(fields.tempat)}" />
          ${renderConflictBox(conflicts, 'tempat', fields.tempat)}
        </div>

        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-penganjur">5. Penganjur</label>
            ${renderProvenance(sources, 'penganjur')}
          </div>
          <input id="f-penganjur" data-field="penganjur" class="input ${fieldStateClass(fields.penganjur)}" type="text" value="${escapeHtml(fields.penganjur)}" />
          ${renderConflictBox(conflicts, 'penganjur', fields.penganjur)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-kumpulanSasaran">6. Kumpulan Sasaran</label>
            ${renderProvenance(sources, 'kumpulanSasaran')}
          </div>
          <input id="f-kumpulanSasaran" data-field="kumpulanSasaran" class="input ${fieldStateClass(fields.kumpulanSasaran)}" type="text" value="${escapeHtml(fields.kumpulanSasaran)}" />
          ${renderConflictBox(conflicts, 'kumpulanSasaran', fields.kumpulanSasaran)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-bilanganPeserta">7. Bilangan Peserta (Kehadiran Sebenar)</label>
            ${renderProvenance(sources, 'bilanganPeserta')}
          </div>
          <input id="f-bilanganPeserta" data-field="bilanganPeserta" class="input ${fieldStateClass(fields.bilanganPeserta)}" type="text" value="${escapeHtml(fields.bilanganPeserta)}" />
          ${renderConflictBox(conflicts, 'bilanganPeserta', fields.bilanganPeserta)}
        </div>

        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-kreditPenyedia">Kredit Penyedia (Disediakan oleh)</label>
            ${renderProvenance(sources, 'kreditPenyedia')}
          </div>
          <input id="f-kreditPenyedia" data-field="kreditPenyedia" class="input ${fieldStateClass(fields.kreditPenyedia)}" type="text" value="${escapeHtml(fields.kreditPenyedia)}" placeholder="Nama / Unit / Sekolah" />
        </div>
      </div>
    </section>

    <!-- SEKSYEN B: PERANAN DAN JAWATANKUASA -->
    <section class="review-section-card" id="sec-B">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">B</span>
          <div>
            <h2 class="card-title">Peranan dan Jawatankuasa</h2>
            <p class="card-subtitle">Pastikan peranan Penyelaras, Penceramah dan Fasilitator tidak tertukar.</p>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-penyelaras">8. Penyelaras</label>
          </div>
          <input id="f-penyelaras" data-field="penyelaras" class="input ${fieldStateClass(fields.penyelaras)}" type="text" value="${escapeHtml(fields.penyelaras)}" />
          ${renderProvenance(sources, 'penyelaras')}
          ${renderConflictBox(conflicts, 'penyelaras', fields.penyelaras)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-penceramah">9. Penceramah</label>
          </div>
          <input id="f-penceramah" data-field="penceramah" class="input ${fieldStateClass(fields.penceramah)}" type="text" value="${escapeHtml(fields.penceramah)}" />
          ${renderProvenance(sources, 'penceramah')}
          ${renderConflictBox(conflicts, 'penceramah', fields.penceramah)}
        </div>

        <div class="field-group">
          <div class="field-label-row">
            <label class="field-label" for="f-fasilitator">10. Fasilitator</label>
          </div>
          <input id="f-fasilitator" data-field="fasilitator" class="input ${fieldStateClass(fields.fasilitator)}" type="text" value="${escapeHtml(fields.fasilitator)}" />
          ${renderProvenance(sources, 'fasilitator')}
          ${renderConflictBox(conflicts, 'fasilitator', fields.fasilitator)}
        </div>
      </div>
    </section>

    <!-- SEKSYEN C: RINGKASAN DAN OBJEKTIF -->
    <section class="review-section-card" id="sec-C">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">C</span>
          <div>
            <h2 class="card-title">Ringkasan dan Objektif</h2>
            <p class="card-subtitle">Bahasa Melayu standard — Ringkasan 40–60 patah perkataan dan Objektif 2–4 ayat.</p>
          </div>
        </div>
        <button id="btn-regen-summary" class="btn btn-gold btn-sm" type="button">↻ Jana Semula Ringkasan</button>
      </div>

      <div class="form-grid">
        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-ringkasan">11. Ringkasan Program (40–60 patah perkataan)</label>
            <span id="wc-ringkasan" class="badge ${ringkasanWords >= 40 && ringkasanWords <= 60 ? 'badge-success' : 'badge-warning'}">${ringkasanWords} perkataan</span>
          </div>
          <textarea id="f-ringkasan" data-field="ringkasan" class="textarea ${fieldStateClass(fields.ringkasan)}" rows="3">${escapeHtml(fields.ringkasan)}</textarea>
        </div>

        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-objektif">12. Objektif Program (2–4 ayat)</label>
            <span id="sc-objektif" class="badge ${objSentences >= 2 && objSentences <= 4 ? 'badge-success' : 'badge-warning'}">${objSentences} ayat</span>
          </div>
          <textarea id="f-objektif" data-field="objektif" class="textarea ${fieldStateClass(fields.objektif)}" rows="4">${escapeHtml(fields.objektif)}</textarea>
          ${renderProvenance(sources, 'objektif')}
        </div>
      </div>
    </section>

    <!-- SEKSYEN D: AKTIVITI UTAMA -->
    <section class="review-section-card" id="sec-D">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">D</span>
          <div>
            <h2 class="card-title">Aktiviti Utama (3–5 aktiviti sebenar)</h2>
            <p class="card-subtitle">Senaraikan aktiviti sebenar yang dilaksanakan sepanjang program.</p>
          </div>
        </div>
        <button id="btn-add-activity" class="btn btn-outline btn-sm" type="button" ${aktiviti.length >= 5 ? 'disabled' : ''}>+ Tambah Aktiviti</button>
      </div>

      <div id="activity-list-editor">
        ${
          aktiviti.length === 0
            ? `<div class="alert alert-warning">Tiada aktiviti ditemui secara automatik. Klik <strong>+ Tambah Aktiviti</strong> untuk menambah aktiviti sebenar daripada dokumen anda.</div>`
            : aktiviti
                .map(
                  (act, idx) => `
                <div class="list-editor-row">
                  <span class="badge badge-navy" style="margin-top:10px;">${idx + 1}</span>
                  <input class="input" data-activity-idx="${idx}" type="text" value="${escapeHtml(act)}" placeholder="Huraian aktiviti sebenar..." />
                  <button class="btn btn-danger btn-sm" data-del-activity="${idx}" type="button" style="margin-top:4px;">Buang</button>
                </div>
              `
                )
                .join('')
        }
      </div>
    </section>

    <!-- SEKSYEN E: DATA DAN STATISTIK -->
    <section class="review-section-card" id="sec-E">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">E</span>
          <div>
            <h2 class="card-title">Data dan Statistik (3–5 angka tepat)</h2>
            <p class="card-subtitle">Hanya angka sahih daripada dokumen sumber dibenarkan. Jangan mereka statistik atau peratus.</p>
          </div>
        </div>
        <button id="btn-add-stat" class="btn btn-outline btn-sm" type="button" ${dataUtama.length >= 5 ? 'disabled' : ''}>+ Tambah Data</button>
      </div>

      <div id="stat-list-editor">
        ${
          dataUtama.length === 0
            ? `<div class="alert alert-warning">Tiada angka statistik diekstrak. Klik <strong>+ Tambah Data</strong> hanya jika angka tepat wujud dalam rekod program anda.</div>`
            : dataUtama
                .map(
                  (st, idx) => `
                <div class="stat-editor-row">
                  <input class="input" data-stat-val="${idx}" type="text" value="${escapeHtml(st.nilai)}" placeholder="Cth: 108 Orang / 96%" />
                  <input class="input" data-stat-lbl="${idx}" type="text" value="${escapeHtml(st.label)}" placeholder="Label data (cth: Kehadiran Sebenar)" />
                  <input class="input" data-stat-src="${idx}" type="text" value="${escapeHtml(st.sumber || '')}" placeholder="Sumber dokumen" />
                  <button class="btn btn-danger btn-sm" data-del-stat="${idx}" type="button">Buang</button>
                </div>
              `
                )
                .join('')
        }
      </div>
    </section>

    <!-- SEKSYEN F: IMPAK DAN RUMUSAN -->
    <section class="review-section-card" id="sec-F">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">F</span>
          <div>
            <h2 class="card-title">Impak dan Rumusan</h2>
            <p class="card-subtitle">Keberhasilan program dan tindakan susulan yang padat (maksimum 30 patah perkataan).</p>
          </div>
        </div>
      </div>

      <div class="form-grid">
        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-impak">15. Impak Program</label>
            ${renderProvenance(sources, 'impak')}
          </div>
          <textarea id="f-impak" data-field="impak" class="textarea ${fieldStateClass(fields.impak)}" rows="3">${escapeHtml(fields.impak)}</textarea>
          ${renderConflictBox(conflicts, 'impak', fields.impak)}
        </div>

        <div class="field-group full">
          <div class="field-label-row">
            <label class="field-label" for="f-rumusan">16. Rumusan dan Tindakan Susulan (maksimum 30 patah perkataan)</label>
            <span id="wc-rumusan" class="badge ${rumusanWords > 0 && rumusanWords <= 30 ? 'badge-success' : 'badge-warning'}">${rumusanWords}/30 perkataan</span>
          </div>
          <textarea id="f-rumusan" data-field="rumusan" class="textarea ${fieldStateClass(fields.rumusan)}" rows="2">${escapeHtml(fields.rumusan)}</textarea>
          ${renderProvenance(sources, 'rumusan')}
          ${renderConflictBox(conflicts, 'rumusan', fields.rumusan)}
        </div>
      </div>
    </section>

    <!-- SEKSYEN G: SENARAI MAKLUMAT YANG MASIH DIPERLUKAN -->
    <section class="review-section-card" id="sec-G">
      <div class="section-title-row">
        <div class="section-title-left">
          <span class="section-tag">G</span>
          <div>
            <h2 class="card-title">Senarai Maklumat Yang Masih Diperlukan (${requiredItems.length})</h2>
            <p class="card-subtitle">Medan bertanda <code>[DATA DIPERLUKAN]</code> yang tidak diisi akan disembunyikan secara automatik pada OPR akhir. Konflik <code>[PERLU PENGESAHAN]</code> mesti diselesaikan terlebih dahulu.</p>
          </div>
        </div>
      </div>

      ${
        requiredItems.length === 0
          ? `<div class="alert alert-success"><strong>Tahniah!</strong> Semua 16 maklumat utama lengkap dan tiada percanggahan belum selesai.</div>`
          : `<div style="display:flex;flex-direction:column;gap:8px;">
              ${requiredItems
                .map(
                  (item) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:10px;border:1px solid var(--border-light);background:${item.type === 'conflict' ? '#FFF5F5' : '#FFFDF5'};">
                  <div>
                    <strong style="font-size:0.88rem;color:var(--navy-900);">${escapeHtml(item.label)}</strong>
                    <span class="badge ${item.type === 'conflict' ? 'badge-danger' : 'badge-warning'}" style="margin-left:8px;">${escapeHtml(item.badge)}</span>
                  </div>
                  <button class="btn btn-outline btn-sm" data-jump-field="${item.key}" type="button">Lompat ke Medan ↑</button>
                </div>
              `
                )
                .join('')}
            </div>`
      }
    </section>

    <!-- BAR PENGESAHAN WAJIB -->
    <div class="confirm-gate-bar">
      <div>
        <div style="font-weight:800;font-size:0.98rem;">
          ${project.contentConfirmed ? '✓ Kandungan Telah Disahkan — Sedia ke Pengurusan Gambar &amp; Reka Bentuk' : 'Kawalan Integriti Wajib Sebelum Reka Bentuk'}
        </div>
        <div style="font-size:0.8rem;color:rgba(255,255,255,0.82);margin-top:3px;">
          ${
            unresolvedConflictCount > 0
              ? `Selesaikan ${unresolvedConflictCount} konflik [PERLU PENGESAHAN] terlebih dahulu sebelum mengesahkan kandungan.`
              : 'Saya mengesahkan bahawa semua fakta, tarikh, nama dan statistik di atas adalah tepat mengikut dokumen asal.'
          }
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button id="btn-push-sheet-review" class="btn btn-gold" type="button">☁ Hantar Rekod ke Google Sheet</button>
        <button id="btn-save-review" class="btn hero-btn-secondary" type="button">Simpan Perubahan</button>
        <button id="btn-confirm-content" class="btn btn-primary btn-lg" type="button" ${unresolvedConflictCount > 0 ? 'disabled' : ''}>
          ✓ SAHKAN MAKLUMAT &amp; TERUSKAN →
        </button>
      </div>
    </div>
  `;

  // Kumpul semua nilai borang semasa
  function collectFormIntoProject() {
    root.querySelectorAll('[data-field]').forEach((el) => {
      fields[el.dataset.field] = el.value.trim() || DATA_REQUIRED;
    });

    const newActs = [];
    root.querySelectorAll('[data-activity-idx]').forEach((el) => {
      const v = el.value.trim();
      if (v) newActs.push(v);
    });
    fields.aktivitiUtama = newActs;

    const newStats = [];
    root.querySelectorAll('[data-stat-val]').forEach((el) => {
      const idx = el.dataset.statVal;
      const val = el.value.trim();
      const lbl = root.querySelector(`[data-stat-lbl="${idx}"]`)?.value.trim() || '';
      const src = root.querySelector(`[data-stat-src="${idx}"]`)?.value.trim() || '';
      if (val || lbl) {
        newStats.push({ nilai: val, label: lbl, sumber: src });
      }
    });
    fields.dataUtama = newStats;
    project.analysis.fields = fields;
  }

  // Kaunter langsung perkataan/ayat
  root.querySelector('#f-ringkasan')?.addEventListener('input', (e) => {
    const wc = countWords(e.target.value);
    const badge = root.querySelector('#wc-ringkasan');
    badge.textContent = `${wc} perkataan`;
    badge.className = `badge ${wc >= 40 && wc <= 60 ? 'badge-success' : 'badge-warning'}`;
  });
  root.querySelector('#f-rumusan')?.addEventListener('input', (e) => {
    const wc = countWords(e.target.value);
    const badge = root.querySelector('#wc-rumusan');
    badge.textContent = `${wc}/30 perkataan`;
    badge.className = `badge ${wc > 0 && wc <= 30 ? 'badge-success' : 'badge-warning'}`;
  });
  root.querySelector('#f-objektif')?.addEventListener('input', (e) => {
    const sc = countSentences(e.target.value);
    const badge = root.querySelector('#sc-objektif');
    badge.textContent = `${sc} ayat`;
    badge.className = `badge ${sc >= 2 && sc <= 4 ? 'badge-success' : 'badge-warning'}`;
  });

  // Sebarang suntingan memerlukan pengesahan semula sebelum eksport
  root.querySelectorAll('input, textarea').forEach((inp) => {
    inp.addEventListener('change', () => {
      collectFormIntoProject();
      project.contentConfirmed = false;
    });
  });

  // Penyelesaian konflik satu klik
  root.querySelectorAll('[data-resolve-field]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      collectFormIntoProject();
      const fieldKey = btn.dataset.resolveField;
      const idx = Number(btn.dataset.resolveIdx);
      const chosen = conflicts[fieldKey]?.[idx];
      if (!chosen) return;
      fields[fieldKey] = chosen.value;
      sources[fieldKey] = { fileName: chosen.fileName, snippet: chosen.snippet };
      project.contentConfirmed = false;
      await ctx.persistProject();
      ctx.toast(`Medan "${FIELD_LABELS[fieldKey]}" disahkan daripada ${chosen.fileName}.`, 'success');
      ctx.rerender();
    });
  });

  // Tambah / buang aktiviti
  root.querySelector('#btn-add-activity').addEventListener('click', async () => {
    collectFormIntoProject();
    if (fields.aktivitiUtama.length < 5) {
      fields.aktivitiUtama.push('');
      await ctx.persistProject();
      ctx.rerender();
    }
  });
  root.querySelectorAll('[data-del-activity]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      collectFormIntoProject();
      fields.aktivitiUtama.splice(Number(btn.dataset.delActivity), 1);
      await ctx.persistProject();
      ctx.rerender();
    });
  });

  // Tambah / buang statistik
  root.querySelector('#btn-add-stat').addEventListener('click', async () => {
    collectFormIntoProject();
    if (fields.dataUtama.length < 5) {
      fields.dataUtama.push({ nilai: '', label: '', sumber: 'Disahkan pengguna' });
      await ctx.persistProject();
      ctx.rerender();
    }
  });
  root.querySelectorAll('[data-del-stat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      collectFormIntoProject();
      fields.dataUtama.splice(Number(btn.dataset.delStat), 1);
      await ctx.persistProject();
      ctx.rerender();
    });
  });

  // Jana semula ringkasan
  root.querySelector('#btn-regen-summary').addEventListener('click', async () => {
    collectFormIntoProject();
    fields.ringkasan = generateGroundedSummary(fields);
    await ctx.persistProject();
    ctx.toast(`Ringkasan dijana semula daripada fakta sahih (${countWords(fields.ringkasan)} patah perkataan).`, 'success');
    ctx.rerender();
  });

  // Lompat ke medan daripada Seksyen G
  root.querySelectorAll('[data-jump-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.jumpField;
      const target =
        root.querySelector(`#f-${key}`) ||
        (key === 'aktivitiUtama' ? root.querySelector('#sec-D') : root.querySelector('#sec-E'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (target.focus) target.focus();
      }
    });
  });

  // Simpan perubahan
  const handleSave = async () => {
    collectFormIntoProject();
    await ctx.persistProject();
    if (ctx.googleConnected) {
      await ctx.syncProjectToSheet(project, true);
    }
    ctx.toast('Perubahan kandungan disimpan.', 'success');
    ctx.rerender();
  };
  root.querySelector('#btn-save-review').addEventListener('click', handleSave);
  root.querySelector('#btn-save-review-top').addEventListener('click', handleSave);

  // Hantar rekod terus ke Google Sheet
  root.querySelector('#btn-push-sheet-review')?.addEventListener('click', async () => {
    collectFormIntoProject();
    await ctx.persistProject();
    await ctx.syncProjectToSheet(project, false);
  });

  // Kembali ke analisis
  root.querySelector('#btn-back-analysis').addEventListener('click', async () => {
    collectFormIntoProject();
    await ctx.persistProject();
    ctx.goToStep('upload');
  });

  // SAHKAN MAKLUMAT (Gerbang Wajib!)
  root.querySelector('#btn-confirm-content').addEventListener('click', async () => {
    collectFormIntoProject();
    // Semak jika masih ada [PERLU PENGESAHAN]
    const stillConflicted = singleKeys.filter((k) => String(fields[k] || '').includes(NEEDS_CONFIRMATION));
    if (stillConflicted.length > 0) {
      ctx.toast('Sila selesaikan semua konflik [PERLU PENGESAHAN] terlebih dahulu.', 'danger');
      return;
    }

    project.contentConfirmed = true;
    project.confirmedAt = new Date().toISOString();
    if (project.status === 'Draf' || project.status === 'Dianalisis') {
      project.status = 'Disahkan';
    }
    await ctx.persistProject();
    if (ctx.googleConnected) {
      ctx.syncProjectToSheet(project, true);
    }
    ctx.toast('Kandungan OPR disahkan! Seterusnya: Pengurusan Gambar & Logo Rasmi.', 'success');
    ctx.goToStep('media');
  });
}
