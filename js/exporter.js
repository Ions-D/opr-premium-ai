/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 10: Eksport & Muat Turun PNG (300 DPI) & PDF A4
 * Menghasilkan fail PNG berkualiti tinggi (2480x3508 px) dan PDF A4 satu halaman
 * sedia cetak (210x297 mm / 595.28x841.89 pt) tanpa sebarang pustaka luaran.
 * ============================================================================
 */

import { renderOprToCanvas } from './opr-engine.js';

export function sanitizeFilename(name = 'OPR_Program') {
  const base = String(name || 'OPR_Program')
    .replace(/\[DATA DIPERLUKAN\]|\[PERLU PENGESAHAN\]/g, '')
    .replace(/[^a-zA-Z0-9\s\-_]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return base || 'OPR_Program_Pendidikan';
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 800);
}

/**
 * Eksport kanvas OPR A4 300 DPI kepada PNG berkualiti tinggi.
 */
export async function downloadOprPng(project, existingCanvas = null) {
  const canvas = existingCanvas || (await renderOprToCanvas(project)).canvas;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const name = sanitizeFilename(project.analysis?.fields?.tajuk || project.name);
  const filename = `OPR_${name}_A4_300DPI.png`;
  triggerDownload(blob, filename);
  return { filename, size: blob.size, width: canvas.width, height: canvas.height };
}

/**
 * Bina dokumen PDF 1.4 binari tulen bersaiz tepat A4 Potret (1 halaman tunggal)
 * dengan membenamkan strim imej JPEG berkualiti maksimum 300 DPI (/DCTDecode).
 */
function buildSinglePageA4PdfBlob(jpegUint8Array, imgWidth, imgHeight) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushStr = (str) => {
    const b = encoder.encode(str);
    chunks.push(b);
    offset += b.length;
  };

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  // A4 Potret dalam unit poin PDF (1 inch = 72 pt; 210mm x 297mm = 595.28 x 841.89 pt)
  const pageW = 595.28;
  const pageH = 841.89;

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const offsets = [0];

  // 1: Catalog
  offsets.push(offset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages (SATU halaman sahaja)
  offsets.push(offset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page A4 Potret
  offsets.push(offset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (JPEG 300 DPI)
  offsets.push(offset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegUint8Array.length} >>\nstream\n`
  );
  pushBytes(jpegUint8Array);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream — lukis imej penuh memenuhi helaian A4 tunggal
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(offset);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Cross-reference table
  const xrefOffset = offset;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

/**
 * Bina Blob PDF A4 satu halaman sedia cetak bagi OPR Individu (untuk muat turun & Google Drive).
 */
export async function generateOprPdfBlob(project, existingCanvas = null) {
  const canvas = existingCanvas || (await renderOprToCanvas(project)).canvas;
  const jpegBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.96));
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBlob = buildSinglePageA4PdfBlob(jpegBytes, canvas.width, canvas.height);
  const name = sanitizeFilename(project.analysis?.fields?.tajuk || project.name);
  const filename = `OPR_${name}_A4_SediaCetak.pdf`;
  return { pdfBlob, filename, size: pdfBlob.size, pages: 1, format: 'A4 Potret (210 × 297 mm)' };
}

/**
 * Eksport kanvas OPR A4 300 DPI kepada PDF A4 satu halaman sedia cetak.
 */
export async function downloadOprPdf(project, existingCanvas = null) {
  const res = await generateOprPdfBlob(project, existingCanvas);
  triggerDownload(res.pdfBlob, res.filename);
  return res;
}

/**
 * Bina Laporan PDF Dashboard Keseluruhan (A4 Potret 300 DPI) daripada semua rekod projek / Google Sheet.
 */
export async function generateDashboardSummaryPdfBlob(projects = [], meta = {}) {
  const W = 2480;
  const H = 3508;
  const M = 130;
  const CW = W - M * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Pengepala Rasmi Navy + Emas + Oren
  const hg = ctx.createLinearGradient(0, 0, W, 380);
  hg.addColorStop(0, '#081629');
  hg.addColorStop(1, '#163763');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, 370);
  ctx.fillStyle = '#C99A2E';
  ctx.fillRect(0, 0, W, 14);
  ctx.fillStyle = '#E86A17';
  ctx.fillRect(M, 356, 480, 14);
  ctx.fillStyle = '#C99A2E';
  ctx.fillRect(M + 480, 356, CW - 480, 14);

  ctx.fillStyle = '#E86A17';
  ctx.beginPath();
  ctx.roundRect(M, 66, 520, 50, 25);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('LAPORAN DASHBOARD KESELURUHAN', M + 32, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 62px Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText('OPR PREMIUM AI — Ringkasan Eksekutif Program', M, 142);

  const dateNow = new Date().toLocaleString('ms-MY', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 26px "Segoe UI", sans-serif';
  ctx.fillText(
    `Tarikh Jana: ${dateNow}  •  Sumber: ${meta.sourceLabel || 'OPR PREMIUM AI (Google Sheet Sync)'}`,
    M,
    244
  );

  // Kad KPI Utama (4 kad)
  const total = projects.length;
  const exported = projects.filter((p) => p.exportedCount > 0 || p.status === 'Dieksport').length;
  const confirmed = projects.filter((p) => p.contentConfirmed || ['Disahkan', 'Sedia Eksport', 'Dieksport'].includes(p.status)).length;
  const totalParticipants = projects.reduce((acc, p) => {
    const m = String(p.analysis?.fields?.bilanganPeserta || '').match(/\d+/);
    return acc + (m ? parseInt(m[0], 10) : 0);
  }, 0);

  const kpis = [
    { label: 'JUMLAH PROGRAM OPR', value: String(total), accent: '#0F2747', dark: true },
    { label: 'OPR BERJAYA DIJANA', value: String(exported), accent: '#E86A17', dark: false },
    { label: 'KANDUNGAN DISAHKAN', value: String(confirmed), accent: '#C99A2E', dark: false },
    { label: 'JUMLAH KEHADIRAN', value: `${totalParticipants} Orang`, accent: '#16875B', dark: false },
  ];

  const kpiY = 425;
  const kpiGap = 24;
  const kpiW = (CW - kpiGap * 3) / 4;
  const kpiH = 195;

  kpis.forEach((k, idx) => {
    const kx = M + idx * (kpiW + kpiGap);
    ctx.fillStyle = k.dark ? '#0F2747' : '#F6F8FC';
    ctx.strokeStyle = k.dark ? '#C99A2E' : '#D7E0EC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(kx, kpiY, kpiW, kpiH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = k.accent;
    ctx.beginPath();
    ctx.roundRect(kx + 26, kpiY + 24, 68, 9, 4);
    ctx.fill();

    ctx.fillStyle = k.dark ? '#FFFFFF' : '#0F2747';
    ctx.font = '900 54px "Segoe UI", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(k.value, kx + 26, kpiY + 52);

    ctx.fillStyle = k.dark ? 'rgba(255,255,255,0.82)' : '#52637C';
    ctx.font = '800 21px "Segoe UI", sans-serif';
    ctx.fillText(k.label, kx + 26, kpiY + 132);
  });

  // Jadual Senarai Program
  let ty = kpiY + kpiH + 54;
  ctx.fillStyle = '#E86A17';
  ctx.beginPath();
  ctx.roundRect(M, ty + 4, 12, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#0F2747';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('SENARAI REKOD PROGRAM PENDIDIKAN', M + 28, ty);
  ty += 64;

  // Header Jadual
  const cols = [
    { title: 'BIL', w: 90 },
    { title: 'TAJUK PROGRAM / PROJEK', w: 790 },
    { title: 'TARIKH', w: 280 },
    { title: 'TEMPAT', w: 460 },
    { title: 'PESERTA', w: 300 },
    { title: 'STATUS', w: CW - (90 + 790 + 280 + 460 + 300) },
  ];

  ctx.fillStyle = '#0F2747';
  ctx.beginPath();
  ctx.roundRect(M, ty, CW, 70, [14, 14, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  let cx = M;
  cols.forEach((col) => {
    ctx.fillText(col.title, cx + 18, ty + 36);
    cx += col.w;
  });
  ty += 70;

  const trimText = (str, maxW) => {
    let s = String(str || '-').replace(/\[DATA DIPERLUKAN\]|\[PERLU PENGESAHAN\]/g, '-').trim() || '-';
    while (ctx.measureText(s).width > maxW && s.length > 4) {
      s = s.slice(0, -2).trim() + '…';
    }
    return s;
  };

  const maxRows = Math.min(projects.length, 24);
  const rowH = 92;

  if (maxRows === 0) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(M, ty, CW, 120);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 28px "Segoe UI", sans-serif';
    ctx.fillText('Tiada rekod program direkodkan setakat ini.', M + 30, ty + 60);
  } else {
    for (let i = 0; i < maxRows; i++) {
      const p = projects[i];
      const f = p.analysis?.fields || {};
      const ry = ty + i * rowH;

      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F6F8FC';
      ctx.fillRect(M, ry, CW, rowH);
      ctx.strokeStyle = '#DCE3EE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(M, ry + rowH);
      ctx.lineTo(M + CW, ry + rowH);
      ctx.stroke();

      const cells = [
        String(i + 1),
        f.tajuk && !f.tajuk.includes('[DATA') ? f.tajuk : p.name,
        f.tarikh || '-',
        f.tempat || '-',
        f.bilanganPeserta || '-',
        p.status || 'Draf',
      ];

      cx = M;
      cells.forEach((val, ci) => {
        ctx.font = ci === 1 || ci === 5 ? '700 23px "Segoe UI", sans-serif' : '400 23px "Segoe UI", sans-serif';
        ctx.fillStyle =
          ci === 5
            ? val === 'Dieksport'
              ? '#116645'
              : '#0F2747'
            : '#102036';
        ctx.fillText(trimText(val, cols[ci].w - 30), cx + 18, ry + rowH / 2);
        cx += cols[ci].w;
      });
    }
  }

  // Footer
  const fy = H - 118;
  ctx.strokeStyle = '#C99A2E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(M, fy);
  ctx.lineTo(W - M, fy);
  ctx.stroke();

  ctx.fillStyle = '#0F2747';
  ctx.font = '700 24px "Segoe UI", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('OPR PREMIUM AI • Integrasi Google Sheet & Google Drive Rasmi', M, fy + 26);

  ctx.fillStyle = '#52637C';
  ctx.font = '600 22px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('A4 Potret (300 DPI) • Halaman 1 daripada 1', W - M, fy + 26);
  ctx.textAlign = 'left';

  const jpegBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBlob = buildSinglePageA4PdfBlob(jpegBytes, W, H);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `Laporan_Dashboard_Keseluruhan_OPR_${stamp}.pdf`;

  return { pdfBlob, filename, size: pdfBlob.size, pages: 1, format: 'A4 Potret (210 × 297 mm)' };
}

export async function downloadDashboardSummaryPdf(projects = [], meta = {}) {
  const res = await generateDashboardSummaryPdfBlob(projects, meta);
  triggerDownload(res.pdfBlob, res.filename);
  return res;
}

/**
 * Jana imej lakaran kecil (thumbnail) untuk simpanan sejarah projek.
 */
export function buildProjectThumbnail(masterCanvas) {
  const thumb = document.createElement('canvas');
  thumb.width = 350;
  thumb.height = Math.round(350 * (297 / 210));
  const tctx = thumb.getContext('2d');
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(masterCanvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.82);
}
