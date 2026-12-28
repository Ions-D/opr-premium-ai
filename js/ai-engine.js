/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 3: Enjin Analisis Dokumen AI
 * Prinsip Wajib:
 * - Tiada andaian, tiada rekaan fakta, tiada statistik rekaan
 * - Memisahkan Penyelaras, Penceramah & Fasilitator secara ketat
 * - Tidak menganggap jumlah sasaran sebagai jumlah kehadiran sebenar
 * - Menanda maklumat tiada dengan [DATA DIPERLUKAN]
 * - Mengesan percanggahan antara dokumen dan menanda [PERLU PENGESAHAN]
 * ============================================================================
 */

export const DATA_REQUIRED = '[DATA DIPERLUKAN]';
export const NEEDS_CONFIRMATION = '[PERLU PENGESAHAN]';

export const FIELD_LABELS = {
  tajuk: 'Tajuk Program',
  tarikh: 'Tarikh',
  masa: 'Masa',
  tempat: 'Tempat',
  penganjur: 'Penganjur',
  kumpulanSasaran: 'Kumpulan Sasaran',
  bilanganPeserta: 'Bilangan Peserta (Kehadiran Sebenar)',
  penyelaras: 'Penyelaras',
  penceramah: 'Penceramah',
  fasilitator: 'Fasilitator',
  ringkasan: 'Ringkasan Program (40–60 patah perkataan)',
  objektif: 'Objektif Program (2–4 ayat)',
  aktivitiUtama: 'Aktiviti Utama (3–5 aktiviti sebenar)',
  dataUtama: 'Data Utama (3–5 angka tepat)',
  impak: 'Impak Program',
  rumusan: 'Rumusan dan Tindakan Susulan (maksimum 30 perkataan)',
  kreditPenyedia: 'Kredit Penyedia',
};

export function createEmptyFields() {
  return {
    tajuk: DATA_REQUIRED,
    tarikh: DATA_REQUIRED,
    masa: DATA_REQUIRED,
    tempat: DATA_REQUIRED,
    penganjur: DATA_REQUIRED,
    kumpulanSasaran: DATA_REQUIRED,
    bilanganPeserta: DATA_REQUIRED,
    penyelaras: DATA_REQUIRED,
    penceramah: DATA_REQUIRED,
    fasilitator: DATA_REQUIRED,
    ringkasan: DATA_REQUIRED,
    objektif: DATA_REQUIRED,
    aktivitiUtama: [],
    dataUtama: [],
    impak: DATA_REQUIRED,
    rumusan: DATA_REQUIRED,
    kreditPenyedia: DATA_REQUIRED,
  };
}

export function countWords(text = '') {
  const clean = String(text)
    .replace(/\[DATA DIPERLUKAN\]|\[PERLU PENGESAHAN\]/g, '')
    .trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function countSentences(text = '') {
  const clean = String(text)
    .replace(/\[DATA DIPERLUKAN\]|\[PERLU PENGESAHAN\]/g, '')
    .trim();
  if (!clean) return 0;
  return clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3).length;
}

function normalizeCompare(val = '') {
  return String(val)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;]+$/g, '')
    .trim();
}

function cleanValue(val = '') {
  return String(val)
    .replace(/^[:\-–—\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Cari nilai berdasarkan corak label pada setiap baris dokumen.
 */
function findLabeledValues(docs, patterns, excludeRegex = null) {
  const found = [];

  for (const doc of docs) {
    const lines = (doc.extractedText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (excludeRegex && excludeRegex.test(line)) continue;

      for (const regex of patterns) {
        const m = line.match(regex);
        if (m && m[1]) {
          let val = cleanValue(m[1]);
          // Jika baris label kosong, cuba baris seterusnya jika bukan label baharu
          if (!val && lines[i + 1] && !/^[A-Za-z\s]{3,35}:/.test(lines[i + 1])) {
            val = cleanValue(lines[i + 1]);
          }
          if (val && val.length >= 2) {
            found.push({ value: val, fileName: doc.name, snippet: line });
            break;
          }
        }
      }
    }
  }
  return found;
}

/**
 * Selesaikan senarai calon nilai daripada beberapa dokumen:
 * - Tiada calon -> [DATA DIPERLUKAN]
 * - Semua dokumen selari -> nilai tersebut + sumber
 * - Berbeza antara dokumen -> [PERLU PENGESAHAN] + senarai konflik bersumber
 */
function resolveCandidates(candidates) {
  if (!candidates || candidates.length === 0) {
    return { value: DATA_REQUIRED, source: null, conflict: null };
  }

  // Nyahduplikasi nilai yang sama daripada fail sama/berbeza
  const uniqueByNorm = new Map();
  for (const item of candidates) {
    const key = normalizeCompare(item.value);
    if (!key) continue;
    if (!uniqueByNorm.has(key)) {
      uniqueByNorm.set(key, item);
    }
  }

  const distinct = Array.from(uniqueByNorm.values());
  if (distinct.length === 1) {
    return {
      value: distinct[0].value,
      source: { fileName: distinct[0].fileName, snippet: distinct[0].snippet },
      conflict: null,
    };
  }

  // Semak sama ada satu nilai ialah substring bagi nilai lebih lengkap dalam dokumen yang sama
  // Hanya anggap konflik apabila nilai berbeza secara hakiki (contoh tarikh/masa/angka berbeza)
  const filesSet = new Set(distinct.map((d) => d.fileName));
  if (filesSet.size === 1) {
    // Dalam fail yang sama, ambil calon paling lengkap pertama
    return {
      value: distinct[0].value,
      source: { fileName: distinct[0].fileName, snippet: distinct[0].snippet },
      conflict: null,
    };
  }

  return {
    value: NEEDS_CONFIRMATION,
    source: {
      fileName: distinct.map((d) => d.fileName).join(', '),
      snippet: 'Terdapat perbezaan maklumat antara dokumen sumber.',
    },
    conflict: distinct,
  };
}

/**
 * Ekstrak blok berbilang baris selepas pengepala seksyen (contoh Objektif, Aktiviti, Data Utama).
 */
function extractSectionBlock(docs, headerRegex, stopRegex, maxItems = 6) {
  const items = [];
  let sourceFile = null;

  for (const doc of docs) {
    const lines = (doc.extractedText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      if (headerRegex.test(lines[i])) {
        // Semak jika ada teks sebaris selepas titik bertindih
        const inlineMatch = lines[i].match(/^[^:]+:\s*(.+)$/);
        if (inlineMatch && inlineMatch[1].trim().length > 8) {
          items.push(cleanValue(inlineMatch[1]));
          sourceFile = sourceFile || doc.name;
        }
        for (let j = i + 1; j < lines.length; j++) {
          const next = lines[j];
          if (stopRegex.test(next)) break;
          const cleaned = next.replace(/^(\d+[.)]|[-•*–—])\s*/, '').trim();
          if (cleaned.length > 4) {
            items.push(cleaned);
            sourceFile = sourceFile || doc.name;
          }
          if (items.length >= maxItems) break;
        }
      }
      if (items.length >= maxItems) break;
    }
    if (items.length >= maxItems) break;
  }

  // Nyahduplikasi
  const seen = new Set();
  const deduped = [];
  for (const it of items) {
    const k = normalizeCompare(it);
    if (!seen.has(k)) {
      seen.add(k);
      deduped.push(it);
    }
  }
  return { items: deduped, sourceFile };
}

/**
 * Ekstrak data angka tepat daripada dokumen tanpa sebarang rekaan atau anggaran.
 */
function extractExactStats(docs, actualAttendance) {
  const stats = [];
  const seenKey = new Set();

  const addStat = (nilai, label, sumber) => {
    const key = normalizeCompare(`${nilai}|${label}`);
    if (seenKey.has(key)) return;
    seenKey.add(key);
    stats.push({ nilai: nilai.trim(), label: label.trim(), sumber });
  };

  // 1. Cari seksyen Data Utama / Statistik secara eksplisit
  const dataBlock = extractSectionBlock(
    docs,
    /^(data utama|statistik|pencapaian angka|rumusan data)\s*:?/i,
    /^(impak|rumusan|tindakan susulan|disediakan oleh|objektif|aktiviti|penutup|lampiran)\b/i,
    6
  );

  for (const line of dataBlock.items) {
    const m = line.match(/^([^:]{3,50}):\s*(.+)$/);
    if (m) {
      const label = cleanValue(m[1]);
      const rhs = cleanValue(m[2]);
      const numMatch = rhs.match(/(\d+(?:[.,]\d+)?\s*(?:%|orang|murid|peserta|guru|unit|pasukan|buah|jam|RM)?)/i);
      if (numMatch) {
        addStat(numMatch[0].trim(), label, dataBlock.sourceFile || 'Dokumen sumber');
      }
    }
  }

  // 2. Jika masih kurang daripada 3, cari baris berangka tepat yang disebut dalam laporan/kehadiran
  if (stats.length < 3) {
    const numericPatterns = [
      { regex: /(?:peratus kehadiran|kadar kehadiran)\s*[:\-]\s*(\d+(?:[.,]\d+)?\s*%)/i, label: 'Peratus Kehadiran' },
      { regex: /(?:tahap kepuasan|kepuasan peserta|maklum balas positif)\s*[:\-]\s*(\d+(?:[.,]\d+)?\s*%)/i, label: 'Tahap Kepuasan' },
      { regex: /(?:bilangan|jumlah)\s+(?:prototaip|projek|kumpulan|pasukan|slot|bengkel|aktiviti)\s*[^:\n]{0,25}[:\-]\s*(\d+\s*[a-zA-Z]*)/i, label: 'Hasil / Aktiviti' },
      { regex: /(\d+(?:[.,]\d+)?%)\s+(?:peserta|murid|guru)\s+(?:menyatakan|mencapai|berpuas hati|menunjukkan)/i, label: 'Maklum Balas Positif' },
    ];

    for (const doc of docs) {
      const text = doc.extractedText || '';
      for (const pat of numericPatterns) {
        if (stats.length >= 5) break;
        const m = text.match(pat.regex);
        if (m && m[1]) {
          addStat(m[1].trim(), pat.label, doc.name);
        }
      }
    }
  }

  // 3. Masukkan kehadiran sebenar jika ada dan belum disenaraikan
  if (
    actualAttendance &&
    actualAttendance !== DATA_REQUIRED &&
    actualAttendance !== NEEDS_CONFIRMATION &&
    stats.length < 5
  ) {
    const numOnly = actualAttendance.match(/\d[\d,]*/);
    if (numOnly && !stats.some((s) => /kehadiran|peserta/i.test(s.label))) {
      stats.unshift({
        nilai: `${numOnly[0]} Orang`,
        label: 'Kehadiran Sebenar',
        sumber: 'Rekod kehadiran dokumen',
      });
    }
  }

  return stats.slice(0, 5);
}

/**
 * Bina ringkasan program Bahasa Melayu standard (40–60 patah perkataan)
 * hanya daripada fakta sahih yang wujud dalam medan yang diekstrak.
 */
export function generateGroundedSummary(fields) {
  const ok = (v) =>
    v &&
    typeof v === 'string' &&
    !v.includes(DATA_REQUIRED) &&
    !v.includes(NEEDS_CONFIRMATION) &&
    v.trim().length > 1;

  const parts = [];
  if (ok(fields.tajuk)) {
    let s1 = `${fields.tajuk} telah dilaksanakan`;
    if (ok(fields.penganjur)) s1 += ` anjuran ${fields.penganjur}`;
    if (ok(fields.tarikh)) s1 += ` pada ${fields.tarikh}`;
    if (ok(fields.tempat)) s1 += ` bertempat di ${fields.tempat}`;
    s1 += '.';
    parts.push(s1);
  }

  if (ok(fields.kumpulanSasaran) || ok(fields.bilanganPeserta)) {
    let s2 = 'Program ini melibatkan';
    if (ok(fields.bilanganPeserta)) {
      const cleanAttend = fields.bilanganPeserta
        .replace(/^(seramai|jumlah)\s+/i, '')
        .replace(/\s*\([^)]*\)\s*/g, '')
        .trim();
      s2 += ` seramai ${cleanAttend}`;
      if (ok(fields.kumpulanSasaran)) s2 += ` daripada kalangan ${fields.kumpulanSasaran}`;
    } else if (ok(fields.kumpulanSasaran)) {
      s2 += ` kumpulan sasaran ${fields.kumpulanSasaran}`;
    }
    s2 += '.';
    parts.push(s2);
  }

  const tryAppendSentence = (sentence) => {
    if (!sentence) return;
    const candidate = [...parts, sentence].join(' ').replace(/\s+/g, ' ').trim();
    if (countWords(candidate) <= 60) {
      parts.push(sentence);
    }
  };

  if (ok(fields.objektif) && countWords(parts.join(' ')) < 46) {
    const firstObj = fields.objektif.split(/(?<=[.!?])\s+/)[0].replace(/^\d+[.)]\s*/, '').trim();
    if (firstObj) {
      const normalized = firstObj.charAt(0).toLowerCase() + firstObj.slice(1).replace(/\.$/, '');
      tryAppendSentence(`Program ini bertujuan ${normalized}.`);
    }
  }

  if (Array.isArray(fields.aktivitiUtama) && fields.aktivitiUtama.length > 0 && countWords(parts.join(' ')) < 45) {
    const firstAct = fields.aktivitiUtama[0].replace(/\.$/, '');
    tryAppendSentence(`Antara aktiviti utama termasuklah ${firstAct.charAt(0).toLowerCase()}${firstAct.slice(1)}.`);
  }

  if (ok(fields.impak) && countWords(parts.join(' ')) < 45) {
    const firstImp = fields.impak.split(/(?<=[.!?])\s+/)[0].trim();
    tryAppendSentence(firstImp);
  }

  if (parts.length === 0) return DATA_REQUIRED;

  let summary = parts.join(' ').replace(/\s+/g, ' ').trim();
  const words = summary.split(/\s+/);
  if (words.length > 60) {
    const danglingEnd = /^(untuk|yang|dan|dengan|di|ke|pada|daripada|bagi|serta|atau|sebagai|dalam|kepada|oleh|ialah|adalah|akan|telah)$/i;
    let sliceLen = 58;
    while (sliceLen > 40 && danglingEnd.test(words[sliceLen - 1].replace(/[,;:.]+$/, ''))) {
      sliceLen--;
    }
    let trimmed = words.slice(0, sliceLen).join(' ').replace(/[,;:\s]+$/, '');
    if (!/[.!?]$/.test(trimmed)) trimmed += '.';
    summary = trimmed;
  }
  return summary;
}

/**
 * Pastikan rumusan maksimum 30 patah perkataan tanpa menambah fakta baharu.
 */
function enforceMaxWords(text, maxWords = 30) {
  if (!text || text === DATA_REQUIRED || text === NEEDS_CONFIRMATION) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  let cut = words.slice(0, maxWords).join(' ').replace(/[,;:\s]+$/, '');
  if (!/[.!?]$/.test(cut)) cut += '.';
  return cut;
}

/**
 * ============================================================================
 * ENJIN ANALISIS TEMPATAN (100% Luar Talian & Tanpa Rekaan Fakta)
 * ============================================================================
 */
export function analyzeDocumentsLocally(uploadedFiles) {
  // Hanya dokumen sumber dibaca — contoh reka bentuk OPR TIDAK PERNAH disalin kandungannya!
  const docs = uploadedFiles.filter(
    (f) =>
      ['kertas_kerja', 'surat', 'laporan', 'kehadiran', 'sokongan'].includes(f.category) &&
      f.extractedText &&
      f.extractedText.trim().length > 0
  );

  const fields = createEmptyFields();
  const sources = {};
  const conflicts = {};
  const notes = [];

  if (docs.length === 0) {
    return {
      fields,
      sources,
      conflicts,
      notes: ['Tiada teks dokumen ditemui untuk dianalisis. Muat naik PDF/DOCX/DOC atau gunakan Mod Gemini API bagi PDF imbasan.'],
      analyzedAt: new Date().toISOString(),
      engine: 'Enjin Tempatan (Bahasa Melayu Standard)',
      docCount: 0,
    };
  }

  // 1. Tajuk Program
  const tajukRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:tajuk\s+program|nama\s+program|tajuk\s+aktiviti|tajuk)\s*[:\-]\s*(.+)$/i,
      /^program\s*[:\-]\s*(.+)$/i,
    ])
  );
  fields.tajuk = tajukRes.value;
  if (tajukRes.source) sources.tajuk = tajukRes.source;
  if (tajukRes.conflict) conflicts.tajuk = tajukRes.conflict;

  // 2. Tarikh
  const tarikhRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:tarikh\s+pelaksanaan|tarikh\s+program|tarikh)\s*[:\-]\s*(.+)$/i,
    ])
  );
  fields.tarikh = tarikhRes.value;
  if (tarikhRes.source) sources.tarikh = tarikhRes.source;
  if (tarikhRes.conflict) conflicts.tarikh = tarikhRes.conflict;

  // 3. Masa
  const masaRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:masa\s+pelaksanaan|masa\s+program|masa|waktu)\s*[:\-]\s*(.+)$/i,
    ])
  );
  fields.masa = masaRes.value;
  if (masaRes.source) sources.masa = masaRes.source;
  if (masaRes.conflict) conflicts.masa = masaRes.conflict;

  // 4. Tempat
  const tempatRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:tempat\s+pelaksanaan|tempat\s+program|tempat|lokasi)\s*[:\-]\s*(.+)$/i,
    ])
  );
  fields.tempat = tempatRes.value;
  if (tempatRes.source) sources.tempat = tempatRes.source;
  if (tempatRes.conflict) conflicts.tempat = tempatRes.conflict;

  // 5. Penganjur
  const penganjurRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:penganjur|anjuran|unit\s+penganjur)\s*[:\-]\s*(.+)$/i,
    ])
  );
  fields.penganjur = penganjurRes.value;
  if (penganjurRes.source) sources.penganjur = penganjurRes.source;
  if (penganjurRes.conflict) conflicts.penganjur = penganjurRes.conflict;

  // 6. Kumpulan Sasaran
  const sasaranRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:kumpulan\s+sasaran|sasaran\s+peserta|sasaran)\s*[:\-]\s*(.+)$/i,
    ], /^(?:jumlah|bilangan)\s+sasaran/i)
  );
  fields.kumpulanSasaran = sasaranRes.value;
  if (sasaranRes.source) sources.kumpulanSasaran = sasaranRes.source;
  if (sasaranRes.conflict) conflicts.kumpulanSasaran = sasaranRes.conflict;

  // 7. Bilangan Peserta (STRICT: Hanya kehadiran sebenar — dilarang anggap jumlah sasaran sebagai kehadiran!)
  const kehadiranRes = resolveCandidates(
    findLabeledValues(
      docs,
      [
        /^(?:bilangan\s+peserta\s+hadir|jumlah\s+kehadiran\s+sebenar|kehadiran\s+sebenar|bilangan\s+kehadiran|jumlah\s+hadir|peserta\s+hadir)\s*[:\-]\s*(.+)$/i,
        /^(?:bilangan\s+peserta)\s*[:\-]\s*(.+)$/i,
      ],
      /sasaran\s+peserta|jumlah\s+sasaran|anggaran\s+peserta|jangkaan\s+peserta/i
    )
  );
  // Semak sama ada jumlah sasaran ada disebut untuk catatan telus
  const targetCountCandidates = findLabeledValues(docs, [
    /^(?:jumlah\s+sasaran\s+peserta|jumlah\s+sasaran|anggaran\s+peserta)\s*[:\-]\s*(.+)$/i,
  ]);
  fields.bilanganPeserta = kehadiranRes.value;
  if (kehadiranRes.source) sources.bilanganPeserta = kehadiranRes.source;
  if (kehadiranRes.conflict) conflicts.bilanganPeserta = kehadiranRes.conflict;
  if (fields.bilanganPeserta === DATA_REQUIRED && targetCountCandidates.length > 0) {
    notes.push(
      `Nota Integriti: Dokumen hanya menyatakan jumlah sasaran (${targetCountCandidates[0].value}), bukan kehadiran sebenar. Bilangan peserta ditandakan ${DATA_REQUIRED} mengikut prinsip ketepatan.`
    );
  } else if (targetCountCandidates.length > 0) {
    notes.push(
      `Pemisahan Tepat: Sistem membezakan kehadiran sebenar (${fields.bilanganPeserta}) daripada jumlah sasaran (${targetCountCandidates[0].value}).`
    );
  }

  // 8. Penyelaras (strict role separation)
  const penyelarasRes = resolveCandidates(
    findLabeledValues(
      docs,
      [/^(?:penyelaras\s+program|penyelaras|setiausaha\s+program)\s*[:\-]\s*(.+)$/i],
      /penceramah|fasilitator/i
    )
  );
  fields.penyelaras = penyelarasRes.value;
  if (penyelarasRes.source) sources.penyelaras = penyelarasRes.source;
  if (penyelarasRes.conflict) conflicts.penyelaras = penyelarasRes.conflict;

  // 9. Penceramah (strict role separation)
  const penceramahRes = resolveCandidates(
    findLabeledValues(
      docs,
      [/^(?:penceramah\s+jemputan|penceramah\s+utama|penceramah|penyampai)\s*[:\-]\s*(.+)$/i],
      /penyelaras|fasilitator/i
    )
  );
  fields.penceramah = penceramahRes.value;
  if (penceramahRes.source) sources.penceramah = penceramahRes.source;
  if (penceramahRes.conflict) conflicts.penceramah = penceramahRes.conflict;

  // 10. Fasilitator (strict role separation)
  const fasilitatorRes = resolveCandidates(
    findLabeledValues(
      docs,
      [/^(?:fasilitator\s+program|fasilitator|pembimbing|jurulatih)\s*[:\-]\s*(.+)$/i],
      /penyelaras|penceramah/i
    )
  );
  fields.fasilitator = fasilitatorRes.value;
  if (fasilitatorRes.source) sources.fasilitator = fasilitatorRes.source;
  if (fasilitatorRes.conflict) conflicts.fasilitator = fasilitatorRes.conflict;

  // 12. Objektif Program (2–4 ayat)
  const objBlock = extractSectionBlock(
    docs,
    /^(?:objektif\s+program|objektif|matlamat\s+program)\s*:?/i,
    /^(?:aktiviti|tentatif|atur\s*cara|data\s+utama|impak|rumusan|kumpulan\s+sasaran|penyelaras|jawatankuasa|disediakan)\b/i,
    4
  );
  if (objBlock.items.length > 0) {
    fields.objektif = objBlock.items
      .slice(0, 4)
      .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
      .join(' ');
    sources.objektif = { fileName: objBlock.sourceFile, snippet: objBlock.items[0] };
  }

  // 13. Aktiviti Utama (3–5 aktiviti sebenar)
  const actBlock = extractSectionBlock(
    docs,
    /^(?:aktiviti\s+utama|pengisian\s+program|pelaksanaan\s+aktiviti|tentatif\s+program|aktiviti)\s*:?/i,
    /^(?:data\s+utama|statistik|impak|rumusan|penutup|disediakan|lampiran|objektif)\b/i,
    5
  );
  if (actBlock.items.length > 0) {
    fields.aktivitiUtama = actBlock.items.slice(0, 5);
    sources.aktivitiUtama = { fileName: actBlock.sourceFile, snippet: `${actBlock.items.length} aktiviti diekstrak` };
  }

  // 14. Data Utama (3–5 angka tepat)
  fields.dataUtama = extractExactStats(docs, fields.bilanganPeserta);
  if (fields.dataUtama.length > 0) {
    sources.dataUtama = {
      fileName: [...new Set(fields.dataUtama.map((s) => s.sumber))].join(', '),
      snippet: `${fields.dataUtama.length} data angka tepat disahkan daripada dokumen`,
    };
  }

  // 15. Impak Program
  const impakCandidates = findLabeledValues(docs, [
    /^(?:impak\s+program|impak|keberhasilan\s+program|pencapaian\s+program)\s*[:\-]\s*(.+)$/i,
  ]);
  const impakRes = resolveCandidates(impakCandidates);
  if (impakRes.value !== DATA_REQUIRED) {
    fields.impak = impakRes.value;
    if (impakRes.source) sources.impak = impakRes.source;
    if (impakRes.conflict) conflicts.impak = impakRes.conflict;
  } else {
    const impBlock = extractSectionBlock(
      docs,
      /^(?:impak\s+program|impak|keberhasilan)\s*:?/i,
      /^(?:rumusan|cadangan|tindakan\s+susulan|penutup|disediakan)\b/i,
      3
    );
    if (impBlock.items.length > 0) {
      fields.impak = impBlock.items.join(' ');
      sources.impak = { fileName: impBlock.sourceFile, snippet: impBlock.items[0] };
    }
  }

  // 16. Rumusan dan Tindakan Susulan (maksimum 30 patah perkataan)
  const rumusanCandidates = findLabeledValues(docs, [
    /^(?:rumusan\s+dan\s+tindakan\s+susulan|rumusan\s+&\s+tindakan\s+susulan|rumusan|tindakan\s+susulan|penutup\s+dan\s+cadangan)\s*[:\-]\s*(.+)$/i,
  ]);
  const rumusanRes = resolveCandidates(rumusanCandidates);
  if (rumusanRes.value !== DATA_REQUIRED && rumusanRes.value !== NEEDS_CONFIRMATION) {
    fields.rumusan = enforceMaxWords(rumusanRes.value, 30);
    sources.rumusan = rumusanRes.source;
  } else if (rumusanRes.conflict) {
    fields.rumusan = NEEDS_CONFIRMATION;
    conflicts.rumusan = rumusanRes.conflict;
  } else {
    const rumBlock = extractSectionBlock(
      docs,
      /^(?:rumusan\s+dan\s+tindakan\s+susulan|rumusan|tindakan\s+susulan)\s*:?/i,
      /^(?:disediakan\s+oleh|disahkan\s+oleh|lampiran)\b/i,
      2
    );
    if (rumBlock.items.length > 0) {
      fields.rumusan = enforceMaxWords(rumBlock.items.join(' '), 30);
      sources.rumusan = { fileName: rumBlock.sourceFile, snippet: rumBlock.items[0] };
    }
  }

  // Kredit Penyedia
  const kreditRes = resolveCandidates(
    findLabeledValues(docs, [
      /^(?:disediakan\s+oleh|penyedia\s+laporan|unit\s+penyedia)\s*[:\-]\s*(.+)$/i,
    ])
  );
  if (kreditRes.value !== DATA_REQUIRED) {
    fields.kreditPenyedia = kreditRes.value;
    if (kreditRes.source) sources.kreditPenyedia = kreditRes.source;
  } else if (fields.penganjur && fields.penganjur !== DATA_REQUIRED && fields.penganjur !== NEEDS_CONFIRMATION) {
    fields.kreditPenyedia = fields.penganjur;
    sources.kreditPenyedia = { fileName: sources.penganjur?.fileName || 'Dokumen sumber', snippet: 'Diambil daripada maklumat penganjur' };
  }

  // 11. Ringkasan Program (40–60 patah perkataan) — dijana daripada fakta sahih yang diekstrak
  fields.ringkasan = generateGroundedSummary(fields);
  if (fields.ringkasan !== DATA_REQUIRED) {
    sources.ringkasan = {
      fileName: docs.map((d) => d.name).join(', '),
      snippet: 'Dirumus secara automatik daripada fakta dokumen yang dimuat naik',
    };
  }

  if (Object.keys(conflicts).length > 0) {
    notes.push(
      `Pengesanan Konflik: ${Object.keys(conflicts).length} medan mempunyai nilai berbeza antara dokumen sumber dan ditandakan ${NEEDS_CONFIRMATION} untuk pengesahan pengguna.`
    );
  }

  return {
    fields,
    sources,
    conflicts,
    notes,
    analyzedAt: new Date().toISOString(),
    engine: 'Enjin Tempatan (Analisis Fakta Tanpa Rekaan)',
    docCount: docs.length,
  };
}

/**
 * ============================================================================
 * ENJIN PILIHAN: GOOGLE GEMINI API (Untuk analisis lanjutan & PDF imbasan)
 * ============================================================================
 */
export async function analyzeDocumentsWithGemini(uploadedFiles, apiKey, model = 'gemini-2.5-flash') {
  const docs = uploadedFiles.filter((f) =>
    ['kertas_kerja', 'surat', 'laporan', 'kehadiran', 'sokongan'].includes(f.category)
  );
  if (docs.length === 0) {
    throw new Error('Sila muat naik sekurang-kurangnya satu dokumen sumber sebelum menganalisis.');
  }

  const systemInstruction = `Anda ialah pakar dokumentasi program pendidikan Malaysia (OPR PREMIUM AI).
PERATURAN INTEGRITI MUTLAK:
1. Ekstrak maklumat HANYA daripada dokumen yang dibekalkan. DILARANG membuat andaian atau mencipta fakta.
2. DILARANG tertukar antara penyelaras, penceramah dan fasilitator.
3. DILARANG menganggap jumlah sasaran sebagai bilangan kehadiran sebenar.
4. Gunakan Bahasa Melayu standard yang tepat dan formal.
5. Jika sesuatu maklumat tiada dalam dokumen, isi tepat dengan "${DATA_REQUIRED}".
6. Jika terdapat percanggahan antara dua dokumen, isi tepat dengan "${NEEDS_CONFIRMATION}" dan senaraikan sumber dalam medan conflicts.
7. Ringkasan program mestilah 40–60 patah perkataan. Objektif 2–4 ayat. Aktiviti utama 3–5 item sebenar. Data utama 3–5 angka tepat. Rumusan maksimum 30 patah perkataan.
8. Pulangkan JSON sah sahaja mengikut struktur yang ditetapkan.`;

  const parts = [];
  for (const doc of docs) {
    if (doc.extractedText && doc.extractedText.trim().length > 20) {
      parts.push({
        text: `=== DOKUMEN: ${doc.name} (Kategori: ${doc.category}) ===\n${doc.extractedText}\n`,
      });
    } else if (doc.dataUrl && doc.ext === 'pdf') {
      const base64 = doc.dataUrl.split(',')[1];
      parts.push({ text: `=== DOKUMEN PDF IMBASAN: ${doc.name} ===` });
      parts.push({ inlineData: { mimeType: 'application/pdf', data: base64 } });
    }
  }

  parts.push({
    text: `Pulangkan objek JSON dengan struktur tepat berikut:
{
  "fields": {
    "tajuk": "string",
    "tarikh": "string",
    "masa": "string",
    "tempat": "string",
    "penganjur": "string",
    "kumpulanSasaran": "string",
    "bilanganPeserta": "string",
    "penyelaras": "string",
    "penceramah": "string",
    "fasilitator": "string",
    "ringkasan": "string (40-60 perkataan)",
    "objektif": "string (2-4 ayat)",
    "aktivitiUtama": ["string"],
    "dataUtama": [{"nilai": "string", "label": "string", "sumber": "string"}],
    "impak": "string",
    "rumusan": "string (maks 30 perkataan)",
    "kreditPenyedia": "string"
  },
  "sources": { "fieldName": {"fileName": "string", "snippet": "string"} },
  "conflicts": { "fieldName": [{"value": "string", "fileName": "string", "snippet": "string"}] },
  "notes": ["string"]
}`,
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ralat Gemini API (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error('Respons Gemini API kosong atau tidak mengandungi JSON.');
  }

  const parsed = JSON.parse(rawJson);
  const mergedFields = { ...createEmptyFields(), ...(parsed.fields || {}) };
  mergedFields.rumusan = enforceMaxWords(mergedFields.rumusan, 30);

  return {
    fields: mergedFields,
    sources: parsed.sources || {},
    conflicts: parsed.conflicts || {},
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    analyzedAt: new Date().toISOString(),
    engine: `Google Gemini API (${model})`,
    docCount: docs.length,
  };
}
