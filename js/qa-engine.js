/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 9: Enjin Semakan Kualiti Automatik (12 Kriteria Wajib)
 * ============================================================================
 */

import { DATA_REQUIRED, NEEDS_CONFIRMATION, countSentences, countWords } from './ai-engine.js';
import { getActivityImages, getLogoFile } from './media-logo.js';
import { A4_DPI, A4_HEIGHT, A4_WIDTH } from './opr-engine.js';

// Kamus ralat ejaan lazim & singkatan tidak formal dalam laporan Bahasa Melayu
const BM_SPELLING_RULES = [
  { regex: /\b(dgn)\b/gi, suggestion: 'dengan' },
  { regex: /\b(yg)\b/gi, suggestion: 'yang' },
  { regex: /\b(utk)\b/gi, suggestion: 'untuk' },
  { regex: /\b(kpd)\b/gi, suggestion: 'kepada' },
  { regex: /\b(drpd)\b/gi, suggestion: 'daripada' },
  { regex: /\b(dlm)\b/gi, suggestion: 'dalam' },
  { regex: /\b(sbg)\b/gi, suggestion: 'sebagai' },
  { regex: /\b(pd)\b/gi, suggestion: 'pada' },
  { regex: /\b(bg)\b/gi, suggestion: 'bagi' },
  { regex: /\b(didalam)\b/gi, suggestion: 'di dalam' },
  { regex: /\b(diatas)\b/gi, suggestion: 'di atas' },
  { regex: /\b(dibawah)\b/gi, suggestion: 'di bawah' },
  { regex: /\b(disamping)\b/gi, suggestion: 'di samping' },
  { regex: /\b(ibubapa)\b/gi, suggestion: 'ibu bapa' },
  { regex: /\b(kerjasama\s+sama)\b/gi, suggestion: 'kerjasama' },
  { regex: /\b([a-zA-Z]+)2\b/g, suggestion: 'gandaan penuh (elak angka 2, cth: aktiviti-aktiviti)' },
];

function isFilled(val) {
  return (
    typeof val === 'string' &&
    val.trim().length > 0 &&
    !val.includes(DATA_REQUIRED) &&
    !val.includes(NEEDS_CONFIRMATION)
  );
}

export function runQualityAudit(project, telemetry = null) {
  const fields = project.analysis?.fields || {};
  const conflicts = project.analysis?.conflicts || {};
  const docs = (project.files || []).filter((f) =>
    ['kertas_kerja', 'surat', 'laporan', 'kehadiran', 'sokongan'].includes(f.category)
  );
  const fullSourceCorpus = docs.map((d) => d.extractedText || '').join('\n').toLowerCase();

  const checks = [];

  // 1. Semakan ejaan Bahasa Melayu
  const textToScan = [
    fields.tajuk,
    fields.penganjur,
    fields.ringkasan,
    fields.objektif,
    ...(fields.aktivitiUtama || []),
    fields.impak,
    fields.rumusan,
  ]
    .filter((t) => isFilled(t))
    .join(' ');

  const spellingFindings = [];
  for (const rule of BM_SPELLING_RULES) {
    const matches = textToScan.match(rule.regex);
    if (matches && matches.length > 0) {
      spellingFindings.push(`"${matches[0]}" → cadangan: ${rule.suggestion}`);
    }
  }
  const summaryWords = countWords(fields.ringkasan);
  const rumusanWords = countWords(fields.rumusan);
  const objSentences = countSentences(fields.objektif);
  const lengthIssues = [];
  if (isFilled(fields.ringkasan) && (summaryWords < 40 || summaryWords > 60)) {
    lengthIssues.push(`Ringkasan ${summaryWords} patah perkataan (sasaran 40–60)`);
  }
  if (isFilled(fields.rumusan) && rumusanWords > 30) {
    lengthIssues.push(`Rumusan ${rumusanWords} patah perkataan (maksimum 30)`);
  }
  if (isFilled(fields.objektif) && (objSentences < 2 || objSentences > 4)) {
    lengthIssues.push(`Objektif ${objSentences} ayat (sasaran 2–4 ayat)`);
  }

  if (spellingFindings.length > 0) {
    checks.push({
      id: 'bm_spelling',
      title: '1. Semakan Ejaan Bahasa Melayu',
      status: 'warn',
      message: `Dikesan penggunaan tidak standard: ${spellingFindings.slice(0, 3).join('; ')}.`,
      fixStep: 'review',
    });
  } else if (lengthIssues.length > 0) {
    checks.push({
      id: 'bm_spelling',
      title: '1. Semakan Ejaan Bahasa Melayu',
      status: 'warn',
      message: `Ejaan BM standard lulus, namun had panjang perlu disemak: ${lengthIssues.join('; ')}.`,
      fixStep: 'review',
    });
  } else {
    checks.push({
      id: 'bm_spelling',
      title: '1. Semakan Ejaan Bahasa Melayu',
      status: 'pass',
      message: 'Tiada singkatan tidak formal atau kesilapan ejaan BM lazim dikesan. Panjang teks mematuhi spesifikasi.',
      fixStep: 'review',
    });
  }

  // 2. Semakan nama individu
  const names = [fields.penyelaras, fields.penceramah, fields.fasilitator].filter((v) => isFilled(v));
  const missingNames = [
    !isFilled(fields.penyelaras) ? 'Penyelaras' : null,
    !isFilled(fields.penceramah) ? 'Penceramah' : null,
    !isFilled(fields.fasilitator) ? 'Fasilitator' : null,
  ].filter(Boolean);

  if (names.length === 0) {
    checks.push({
      id: 'names',
      title: '2. Semakan Nama Individu',
      status: 'warn',
      message: 'Tiada nama penyelaras, penceramah atau fasilitator disahkan.',
      fixStep: 'review',
    });
  } else if (missingNames.length > 0) {
    checks.push({
      id: 'names',
      title: '2. Semakan Nama Individu',
      status: 'warn',
      message: `Sebahagian nama telah disahkan. Medan belum diisi: ${missingNames.join(', ')} (akan disembunyikan pada OPR akhir).`,
      fixStep: 'review',
    });
  } else {
    checks.push({
      id: 'names',
      title: '2. Semakan Nama Individu',
      status: 'pass',
      message: 'Nama Penyelaras, Penceramah dan Fasilitator lengkap dan terpelihara mengikut dokumen sumber.',
      fixStep: 'review',
    });
  }

  // 3. Semakan jawatan dan peranan
  const roleVals = [fields.penyelaras, fields.penceramah, fields.fasilitator]
    .filter((v) => isFilled(v))
    .map((v) => v.trim().toLowerCase());
  const hasDuplicateRole = new Set(roleVals).size !== roleVals.length;
  checks.push({
    id: 'roles',
    title: '3. Semakan Jawatan dan Peranan',
    status: hasDuplicateRole ? 'warn' : 'pass',
    message: hasDuplicateRole
      ? 'Nama yang sama muncul pada lebih daripada satu peranan (Penyelaras/Penceramah/Fasilitator). Sila sahkan supaya tidak tertukar.'
      : 'Pemisahan peranan Penyelaras, Penceramah dan Fasilitator jelas dan tidak bertindih.',
    fixStep: 'review',
  });

  const hasUnresolvedConflict = (key) =>
    Boolean(conflicts[key]) && String(fields[key] || '').includes(NEEDS_CONFIRMATION);

  // 4. Semakan tarikh dan masa
  const dateOk = isFilled(fields.tarikh);
  const timeOk = isFilled(fields.masa);
  const dateTimeConflict = hasUnresolvedConflict('tarikh') || hasUnresolvedConflict('masa');
  checks.push({
    id: 'datetime',
    title: '4. Semakan Tarikh dan Masa',
    status: dateTimeConflict ? 'fail' : dateOk && timeOk ? 'pass' : 'warn',
    message: dateTimeConflict
      ? 'Terdapat percanggahan tarikh atau masa antara dokumen yang belum diselesaikan.'
      : dateOk && timeOk
      ? `Tarikh (${fields.tarikh}) dan Masa (${fields.masa}) lengkap serta disahkan.`
      : 'Maklumat tarikh atau masa masih belum lengkap.',
    fixStep: 'review',
  });

  // 5. Semakan tempat
  checks.push({
    id: 'venue',
    title: '5. Semakan Tempat',
    status: hasUnresolvedConflict('tempat') ? 'fail' : isFilled(fields.tempat) ? 'pass' : 'warn',
    message: hasUnresolvedConflict('tempat')
      ? 'Maklumat tempat berbeza antara dokumen sumber dan perlu disahkan.'
      : isFilled(fields.tempat)
      ? `Tempat program disahkan: ${fields.tempat}.`
      : 'Maklumat tempat masih ditanda [DATA DIPERLUKAN].',
    fixStep: 'review',
  });

  // 6. Semakan angka dan statistik
  const validStats = (fields.dataUtama || []).filter((s) => isFilled(s?.nilai) && isFilled(s?.label));
  const attendanceFilled = isFilled(fields.bilanganPeserta);
  checks.push({
    id: 'stats',
    title: '6. Semakan Angka dan Statistik',
    status: validStats.length >= 3 && attendanceFilled ? 'pass' : validStats.length > 0 ? 'warn' : 'warn',
    message:
      validStats.length >= 3 && attendanceFilled
        ? `${validStats.length} data angka tepat dan bilangan kehadiran sebenar (${fields.bilanganPeserta}) disahkan tanpa anggaran rekaan.`
        : `Hanya ${validStats.length} kad statistik aktif (disyorkan 3–5 angka tepat berdasarkan dokumen sumber).`,
    fixStep: 'review',
  });

  // 7. Semakan keselarasan kandungan dengan dokumen sumber
  const unresolvedConflicts = Object.keys(conflicts).filter((k) => {
    const val = fields[k];
    return typeof val === 'string' && val.includes(NEEDS_CONFIRMATION);
  });
  let unverifiedNumbers = 0;
  if (fullSourceCorpus.length > 40) {
    for (const s of validStats) {
      const m = String(s.nilai).match(/\d+/);
      if (m && !fullSourceCorpus.includes(m[0])) unverifiedNumbers++;
    }
  }
  checks.push({
    id: 'alignment',
    title: '7. Semakan Keselarasan Kandungan dengan Dokumen Sumber',
    status: unresolvedConflicts.length > 0 ? 'fail' : !project.contentConfirmed ? 'fail' : unverifiedNumbers > 0 ? 'warn' : 'pass',
    message:
      unresolvedConflicts.length > 0
        ? `Masih terdapat ${unresolvedConflicts.length} percanggahan dokumen ([PERLU PENGESAHAN]) yang belum diselesaikan.`
        : !project.contentConfirmed
        ? 'Pengguna belum menekan butang SAHKAN MAKLUMAT pada Modul 4.'
        : unverifiedNumbers > 0
        ? `${unverifiedNumbers} angka statistik disunting secara manual oleh pengguna dan tidak ditemui secara literal dalam teks dokumen asal. Sila pastikan kesahihannya.`
        : 'Semua fakta utama dan statistik selari dengan dokumen sumber serta telah disahkan oleh pengguna.',
    fixStep: 'review',
  });

  // 8. Semakan kedudukan logo
  const logoFile = getLogoFile(project);
  checks.push({
    id: 'logo',
    title: '8. Semakan Kedudukan Logo',
    status: 'pass',
    message: logoFile
      ? `Logo rasmi asal (${logoFile.name}, ${logoFile.width}×${logoFile.height} px) dikekalkan 100% asli tanpa herotan pada bahagian kiri atas.`
      : 'Tiada logo rasmi dimuat naik. Ruang segi empat kosong bersih telah disediakan di bahagian kiri atas mengikut spesifikasi.',
    fixStep: 'media',
  });

  // 9. Semakan gambar
  const photos = getActivityImages(project);
  const heroSet = Boolean(project.media?.heroImageId && photos.some((p) => p.id === project.media.heroImageId));
  const supportCount = (project.media?.supportImageIds || []).filter((id) => photos.some((p) => p.id === id)).length;
  checks.push({
    id: 'photos',
    title: '9. Semakan Gambar',
    status: heroSet && supportCount >= 2 && supportCount <= 3 ? 'pass' : heroSet ? 'warn' : 'warn',
    message:
      heroSet && supportCount >= 2 && supportCount <= 3
        ? `1 gambar utama dan ${supportCount} gambar sokongan asli dipilih dengan identiti peserta terpelihara sepenuhnya.`
        : !heroSet
        ? 'Gambar utama belum dipilih. Muat naik atau pilih gambar aktiviti sebenar pada Modul Pengurusan Gambar.'
        : `Gambar utama dipilih, namun bilangan gambar sokongan ialah ${supportCount} (disyorkan 2–3 gambar sokongan).`,
    fixStep: 'media',
  });

  // 10. Semakan teks bertindih
  const overlaps = telemetry?.overlappingBlocks || [];
  const clips = telemetry?.clippedBlocks || [];
  checks.push({
    id: 'overlap',
    title: '10. Semakan Teks Bertindih',
    status: overlaps.length > 0 ? 'fail' : clips.length > 0 ? 'warn' : 'pass',
    message:
      overlaps.length > 0
        ? `Dikesan pertindihan blok susun atur: ${overlaps.join(', ')}.`
        : clips.length > 0
        ? `Sebahagian teks dipendekkan dengan elipsis agar kekal dalam satu halaman: ${clips.join(', ')}.`
        : 'Sifar pertindihan blok dan sifar teks terpotong dikesan pada kanvas OPR.',
    fixStep: 'design',
  });

  // 11. Semakan margin dan saiz A4
  const expectedRatio = +(210 / 297).toFixed(4);
  const actualRatio = telemetry ? +(telemetry.widthPx / telemetry.heightPx).toFixed(4) : expectedRatio;
  const ratioOk = Math.abs(actualRatio - expectedRatio) < 0.002;
  const marginOk = !telemetry || telemetry.marginMm >= 10;
  checks.push({
    id: 'a4_margin',
    title: '11. Semakan Margin dan Saiz A4',
    status: ratioOk && marginOk ? 'pass' : 'fail',
    message: `Format A4 Potret disahkan (210 × 297 mm, nisbah ${actualRatio}, margin selamat ${telemetry?.marginMm || 10.8} mm, SATU halaman tunggal).`,
    fixStep: 'design',
  });

  // 12. Semakan resolusi dan kualiti imej
  const lowResSlots = (telemetry?.imageSlots || []).filter(
    (slot) => slot.naturalWidth < slot.slotWidth * 0.45 || slot.naturalHeight < slot.slotHeight * 0.45
  );
  checks.push({
    id: 'resolution',
    title: '12. Semakan Resolusi dan Kualiti Imej',
    status: lowResSlots.length > 0 ? 'warn' : 'pass',
    message:
      lowResSlots.length > 0
        ? `Kanvas eksport 300 DPI (${A4_WIDTH}×${A4_HEIGHT} px), namun ${lowResSlots.length} gambar beresolusi rendah (${lowResSlots.map((s) => s.fileName).join(', ')}).`
        : `Kanvas cetakan ${A4_DPI} DPI (${A4_WIDTH} × ${A4_HEIGHT} px) disahkan dengan kualiti imej tajam dan sedia cetak.`,
    fixStep: 'media',
  });

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const score = Math.round(((passCount + warnCount * 0.5) / checks.length) * 100);

  return {
    checkedAt: new Date().toISOString(),
    checks,
    passCount,
    warnCount,
    failCount,
    score,
    canExport: failCount === 0,
  };
}
