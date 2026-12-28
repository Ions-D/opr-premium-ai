/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 1: Dashboard Utama
 * ============================================================================
 */

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('ms-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function statusBadgeClass(status) {
  if (status === 'Dieksport') return 'badge-success';
  if (status === 'Disahkan' || status === 'Sedia Eksport') return 'badge-navy';
  if (status === 'Dianalisis') return 'badge-gold';
  return 'badge-orange';
}

export function renderDashboardView(root, ctx) {
  const projects = ctx.projects || [];
  const totalProjects = projects.length;
  const exportedTotal = projects.filter((p) => p.exportedCount > 0 || p.status === 'Dieksport').length;
  const confirmedTotal = projects.filter((p) => p.contentConfirmed).length;
  const latest = projects[0] || null;

  root.innerHTML = `
    <section class="hero-banner">
      <div>
        <div class="hero-badge">
          <span>★</span>
          <span>INTELLIGENT ONE PAGE REPORT GENERATOR</span>
        </div>
        <h1 class="hero-title">OPR PREMIUM <span>AI</span></h1>
        <p class="hero-subtitle">
          Sistem Pintar Penjanaan Laporan Program Pendidikan. Muat naik dokumen asal sekolah, sahkan fakta tanpa rekaan, pilih gambar serta logo rasmi dan jana OPR format A4 potret 300 DPI secara automatik.
        </p>
        <div class="hero-actions">
          <button id="dash-start-btn" class="btn btn-primary btn-lg" type="button">
            + MULA CIPTA OPR
          </button>
          <button id="dash-history-btn" class="btn hero-btn-secondary btn-lg" type="button">
            SEJARAH OPR (${totalProjects})
          </button>
          <button id="dash-guide-btn" class="btn hero-btn-secondary btn-lg" type="button">
            PANDUAN PENGGUNA
          </button>
        </div>
      </div>

      <div class="hero-mini-preview">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:0.9rem;color:#F5D680;letter-spacing:0.04em;">PIAWAIAN INTEGRITI SISTEM</strong>
          <span class="badge badge-gold">A4 • 300 DPI</span>
        </div>
        <ul class="hero-checklist">
          <li><span class="hero-check-icon">✓</span><span>Ekstrak 16 maklumat tepat daripada PDF, DOCX &amp; DOC</span></li>
          <li><span class="hero-check-icon">✓</span><span>Sifar andaian — kesan konflik [PERLU PENGESAHAN] automatik</span></li>
          <li><span class="hero-check-icon">✓</span><span>Auto-sync Dashboard &amp; rekod terus dengan Google Sheet</span></li>
          <li><span class="hero-check-icon">✓</span><span>Laporan PDF Keseluruhan &amp; Individu masuk terus ke Google Drive</span></li>
          <li><span class="hero-check-icon">✓</span><span>Logo sekolah 100% asal &amp; audit kualiti 12 kriteria</span></li>
        </ul>
      </div>
    </section>

    <!-- BAR INTEGRASI GOOGLE SHEET & GOOGLE DRIVE -->
    <section class="card" style="margin-bottom:20px;padding:16px 20px;border-left:5px solid ${ctx.googleConnected ? 'var(--success-600)' : 'var(--gold-600)'};">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--navy-900);font-size:0.95rem;">Integrasi Google Sheet &amp; Google Drive</strong>
            <span class="badge ${ctx.googleConnected ? 'badge-success' : 'badge-warning'}">
              ${ctx.googleConnected ? '● Bersambung (Auto-Sync Aktif)' : 'Belum Dipautkan — Tampal Web App URL'}
            </span>
            ${ctx.lastSheetSyncAt ? `<span style="font-size:0.76rem;color:var(--text-muted);">Sync terakhir: ${formatDate(ctx.lastSheetSyncAt)}</span>` : ''}
          </div>
          <div style="font-size:0.79rem;color:var(--text-secondary);margin-top:4px;">
            Sheet ID: <code>${escapeHtml(ctx.googleConfig.sheetId)}</code> •
            Drive Folder ID: <code>${escapeHtml(ctx.googleConfig.driveFolderId)}</code>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="dash-sync-sheet-btn" class="btn btn-outline btn-sm" type="button">↻ Sync Google Sheet</button>
          <button id="dash-gen-overall-pdf" class="btn btn-navy btn-sm" type="button">📄 Jana Laporan PDF Dashboard → Drive</button>
          <button id="dash-google-settings" class="btn btn-gold btn-sm" type="button">⚙ Tetapan Drive &amp; Sheet</button>
        </div>
      </div>
    </section>

    <section class="stats-row" aria-label="Statistik penghasilan OPR">
      <div class="stat-card">
        <div class="stat-label">Jumlah Projek OPR</div>
        <div class="stat-value">${totalProjects}</div>
        <div class="stat-meta">Disimpan berasingan dalam sistem</div>
      </div>
      <div class="stat-card accent-orange">
        <div class="stat-label">OPR Berjaya Dijana</div>
        <div class="stat-value">${exportedTotal}</div>
        <div class="stat-meta">Sedia cetak format A4 (PNG / PDF)</div>
      </div>
      <div class="stat-card accent-gold">
        <div class="stat-label">Kandungan Disahkan</div>
        <div class="stat-value">${confirmedTotal}</div>
        <div class="stat-meta">Melepasi semakan pengesahan fakta</div>
      </div>
      <div class="stat-card accent-green">
        <div class="stat-label">Status Projek Terkini</div>
        <div class="stat-value" style="font-size:1.25rem;margin-top:10px;">
          ${latest ? escapeHtml(latest.status) : 'Tiada Projek'}
        </div>
        <div class="stat-meta">${latest ? escapeHtml(latest.name) : 'Klik Mula Cipta OPR untuk bermula'}</div>
      </div>
    </section>

    <section class="dashboard-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Status Projek Terkini</h2>
            <p class="card-subtitle">Sambung suntingan atau muat turun semula laporan program terdahulu.</p>
          </div>
          ${totalProjects > 0 ? `<button id="dash-see-all" class="btn btn-outline btn-sm" type="button">Lihat Semua</button>` : ''}
        </div>

        ${
          projects.length === 0
            ? `<div class="alert alert-info">
                <div>
                  <strong>Belum ada projek OPR direkodkan.</strong><br/>
                  Klik butang <strong>MULA CIPTA OPR</strong> di atas untuk memuat naik kertas kerja, surat rasmi, laporan atau gambar aktiviti anda.
                </div>
              </div>`
            : `<div class="project-list">
                ${projects
                  .slice(0, 5)
                  .map(
                    (p) => `
                  <div class="project-row">
                    <div>
                      <div class="project-row-title">${escapeHtml(p.name)}</div>
                      <div class="project-row-meta">
                        Kemaskini: ${formatDate(p.updatedAt)} • ${(p.files || []).length} fail • Templat: ${escapeHtml(p.design?.templateId || 'premium-editorial')}
                      </div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                      ${p.drivePdfUrl ? `<a class="btn btn-outline btn-sm" href="${escapeHtml(p.drivePdfUrl)}" target="_blank" rel="noopener">Drive PDF</a>` : ''}
                      <span class="badge ${statusBadgeClass(p.status)}">${escapeHtml(p.status)}</span>
                      <button class="btn btn-navy btn-sm" data-open-project="${p.id}" type="button">Buka</button>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Aliran Kerja 11 Langkah</h2>
            <p class="card-subtitle">Kawalan penuh daripada dokumen asal hingga eksport cetak.</p>
          </div>
        </div>
        <ol style="margin:0;padding-left:18px;font-size:0.86rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:7px;">
          <li><strong>Buka Sistem &amp; Cipta Projek</strong> — Setiap program diasingkan secara kemas.</li>
          <li><strong>Muat Naik Dokumen, Gambar &amp; Logo</strong> — PDF, DOCX, DOC, JPG, JPEG, PNG.</li>
          <li><strong>Analisis Dokumen AI</strong> — Pengekstrakan 16 medan fakta tepat.</li>
          <li><strong>Rangka OPR Automatik</strong> — Penandaan <code>[DATA DIPERLUKAN]</code> &amp; <code>[PERLU PENGESAHAN]</code>.</li>
          <li><strong>Semakan &amp; Penyuntingan</strong> — Borang 7 seksyen (A–G) mudah sunting.</li>
          <li><strong>Pengesahan Kandungan</strong> — Kawalan wajib <em>SAHKAN MAKLUMAT</em>.</li>
          <li><strong>Pilihan Gambar &amp; Logo</strong> — 1 gambar utama, 2–3 sokongan &amp; logo asal.</li>
          <li><strong>Pemilihan Templat</strong> — 5 gaya profesional (lalai: Premium Editorial).</li>
          <li><strong>Penjanaan OPR A4 Potret</strong> — Susun atur automatik satu halaman.</li>
          <li><strong>Semakan Kualiti Automatik</strong> — Audit 12 kriteria ejaan, fakta &amp; margin.</li>
          <li><strong>Eksport PNG &amp; PDF</strong> — Muat turun 300 DPI sedia cetak.</li>
        </ol>
      </div>
    </section>
  `;

  root.querySelector('#dash-start-btn').addEventListener('click', () => ctx.startNewProject());
  root.querySelector('#dash-history-btn').addEventListener('click', () => ctx.navigate('history'));
  root.querySelector('#dash-guide-btn').addEventListener('click', () => ctx.navigate('guide'));
  root.querySelector('#dash-see-all')?.addEventListener('click', () => ctx.navigate('history'));
  root.querySelector('#dash-google-settings')?.addEventListener('click', () => ctx.openGoogleConfigModal());
  root.querySelector('#dash-sync-sheet-btn')?.addEventListener('click', () => ctx.syncFromGoogleSheet(false));
  root.querySelector('#dash-gen-overall-pdf')?.addEventListener('click', (e) => ctx.generateOverallDashboardReport(e.currentTarget));

  root.querySelectorAll('[data-open-project]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openProject(btn.dataset.openProject));
  });
}
