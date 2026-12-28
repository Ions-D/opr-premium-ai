/**
 * ============================================================================
 * OPR PREMIUM AI — Panduan Pengguna Lengkap
 * ============================================================================
 */

export function renderGuideView(root, ctx) {
  root.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-kicker">DOKUMENTASI SISTEM</div>
        <h1 class="page-title">Panduan Pengguna OPR PREMIUM AI</h1>
        <p class="page-desc">
          Rujukan pantas aliran kerja 11 langkah dan 10 prinsip ketepatan serta integriti dokumentasi program pendidikan.
        </p>
      </div>
      <button id="guide-start-btn" class="btn btn-primary btn-lg" type="button">+ MULA CIPTA OPR</button>
    </div>

    <div class="dashboard-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Aliran Kerja 11 Langkah</h2>
            <p class="card-subtitle">Ikuti turutan berstruktur untuk menghasilkan OPR A4 yang tepat dan seragam.</p>
          </div>
        </div>
        <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:10px;font-size:0.88rem;color:var(--text-secondary);">
          <li><strong>Buka Sistem &amp; Mulakan Projek:</strong> Tekan <em>MULA CIPTA OPR</em> dari Dashboard untuk membuka projek baharu yang diasingkan.</li>
          <li><strong>Muat Naik Dokumen, Gambar &amp; Logo:</strong> Masukkan kertas kerja, surat rasmi, laporan, senarai kehadiran (PDF/DOCX/DOC), gambar aktiviti (JPG/JPEG/PNG) serta logo rasmi sekolah.</li>
          <li><strong>Analisis Dokumen AI:</strong> Tekan <em>ANALISIS DOKUMEN</em>. Enjin tempatan (atau Gemini API pilihan) membaca teks sebenar semua fail anda.</li>
          <li><strong>Penyediaan Rangka OPR:</strong> Sistem mengekstrak 16 medan wajib, menanda maklumat tiada dengan <code>[DATA DIPERLUKAN]</code> dan menanda percanggahan dengan <code>[PERLU PENGESAHAN]</code>.</li>
          <li><strong>Semakan &amp; Suntingan (Seksyen A–G):</strong> Semak sumber setiap fakta, selesaikan konflik antara dokumen, dan gunakan <em>Jana Semula Ringkasan</em> jika perlu.</li>
          <li><strong>Pengesahan Kandungan:</strong> Tekan butang wajib <em>SAHKAN MAKLUMAT</em> sebelum meneruskan ke pengurusan media dan reka bentuk.</li>
          <li><strong>Pengurusan Gambar &amp; Logo:</strong> Pilih 1 gambar utama, 2–3 gambar sokongan, laras pangkas bingkai tanpa mengubah identiti peserta, dan semak logo rasmi asal.</li>
          <li><strong>Pemilihan Templat:</strong> Pilih antara 5 templat profesional (<em>Premium Editorial</em> sebagai lalai) dengan pratonton langsung.</li>
          <li><strong>Penjanaan OPR Automatik:</strong> Kanvas A4 potret (210:297, 300 DPI) dibina secara automatik tanpa menampakkan medan <code>[DATA DIPERLUKAN]</code>.</li>
          <li><strong>Semakan Kualiti Automatik:</strong> Sistem menjalankan audit 12 kriteria (ejaan BM, nama, peranan, tarikh, tempat, statistik, keselarasan, logo, gambar, pertindihan teks, margin A4, resolusi).</li>
          <li><strong>Eksport PNG &amp; PDF:</strong> Muat turun fail akhir PNG (300 DPI) atau PDF A4 satu halaman sedia cetak.</li>
        </ol>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">10 Prinsip Ketepatan &amp; Integriti</h2>
            <p class="card-subtitle">Komitmen sistem terhadap ketulenan laporan pendidikan rasmi.</p>
          </div>
        </div>
        <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:10px;font-size:0.88rem;color:var(--text-secondary);">
          <li>Fakta mesti berdasarkan dokumen yang dimuat naik sahaja.</li>
          <li>Tiada maklumat boleh direka atau ditokok tambah.</li>
          <li>Tiada statistik atau peratus boleh dianggarkan; jumlah sasaran tidak dianggap sebagai kehadiran sebenar.</li>
          <li>Tiada nama atau jawatan boleh direka, serta tiada pertukaran antara Penyelaras, Penceramah dan Fasilitator.</li>
          <li>Maklumat yang tiada ditandakan <code>[DATA DIPERLUKAN]</code> dan disembunyikan pada hasil OPR akhir.</li>
          <li>Logo rasmi dikekalkan 100% seperti fail asal (atau ruang segi empat kosong jika tiada).</li>
          <li>Gambar peserta dikekalkan tanpa manipulasi wajah, pakaian atau identiti.</li>
          <li>Kandungan menggunakan Bahasa Melayu standard.</li>
          <li>Setiap OPR mestilah tepat SATU halaman A4 potret (210 × 297 mm).</li>
          <li>Pengguna memegang kawalan akhir melalui gerbang pengesahan sebelum eksport.</li>
        </ol>
      </div>
    </div>
  `;

  root.querySelector('#guide-start-btn').addEventListener('click', () => ctx.startNewProject());
}
