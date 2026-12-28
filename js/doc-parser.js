/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 2: Pemprosesan & Pembacaan Dokumen Sebenar
 * Menyokong: PDF, DOCX, DOC (OLE2 & RTF), JPG, JPEG, PNG
 * Tanpa kebergantungan luaran (100% asli dalam pelayar menggunakan Web Streams)
 * ============================================================================
 */

export const DOC_CATEGORIES = [
  { id: 'kertas_kerja', label: 'Kertas Kerja Program', accept: '.pdf,.docx,.doc', type: 'document', desc: 'Cadangan, objektif, tentatif & jawatankuasa' },
  { id: 'surat', label: 'Surat Jemputan / Arahan', accept: '.pdf,.docx,.doc', type: 'document', desc: 'Surat rasmi, tarikh, masa & penceramah' },
  { id: 'laporan', label: 'Laporan Program', accept: '.pdf,.docx,.doc', type: 'document', desc: 'Laporan pelaksanaan, impak & rumusan' },
  { id: 'kehadiran', label: 'Senarai Kehadiran', accept: '.pdf,.docx,.doc', type: 'document', desc: 'Rekod kehadiran sebenar peserta' },
  { id: 'sokongan', label: 'Dokumen Sokongan', accept: '.pdf,.docx,.doc', type: 'document', desc: 'Analisis maklum balas, bajet atau lampiran' },
  { id: 'gambar', label: 'Gambar Aktiviti', accept: '.jpg,.jpeg,.png', type: 'image', desc: 'Foto sebenar peserta & aktiviti (JPG/PNG)' },
  { id: 'logo', label: 'Logo Rasmi Sekolah / Organisasi', accept: '.png,.jpg,.jpeg', type: 'logo', desc: 'Fail asal dikekalkan 100% tanpa perubahan' },
  { id: 'contoh_opr', label: 'Contoh Reka Bentuk OPR (Pilihan)', accept: '.png,.jpg,.jpeg,.pdf', type: 'reference', desc: 'Rujukan gaya visual sahaja (tidak salin teks)' },
];

export const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'doc', 'jpg', 'jpeg', 'png'];

export function getExtension(filename = '') {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

export function isSupportedFile(filename) {
  return SUPPORTED_EXTENSIONS.includes(getExtension(filename));
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Baca fail sebagai Data URL tanpa memampatkan atau mengubah bait asal.
 */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Gagal membaca fail ${file.name}`));
    reader.readAsDataURL(file);
  });
}

/**
 * Baca dimensi sebenar imej daripada Data URL.
 */
export function getImageDimensions(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Gagal memuatkan dimensi imej.'));
    img.src = dataUrl;
  });
}

/**
 * Nyahmampat strim deflate menggunakan Web DecompressionStream.
 */
async function inflateBytes(uint8Array, format = 'deflate-raw') {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Pelayar tidak menyokong DecompressionStream.');
  }
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  writer.write(uint8Array);
  writer.close();
  const response = new Response(ds.readable);
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * ============================================================================
 * PENGEKSTRAK DOCX SEBENAR (ZIP Parser + XML Text Extractor)
 * ============================================================================
 */
async function extractTextFromDocx(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  const decoder = new TextDecoder('utf-8');

  // Cari End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Fail DOCX tidak sah (struktur arkib ZIP tidak ditemui).');
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  const xmlTargets = [];

  for (let idx = 0; idx < cdEntries; idx++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const compression = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (
      fileName === 'word/document.xml' ||
      /^word\/header\d*\.xml$/i.test(fileName) ||
      /^word\/footer\d*\.xml$/i.test(fileName)
    ) {
      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compBytes = bytes.subarray(dataStart, dataStart + compSize);

      let xmlBytes;
      if (compression === 0) {
        xmlBytes = compBytes;
      } else if (compression === 8) {
        xmlBytes = await inflateBytes(compBytes, 'deflate-raw');
      } else {
        continue;
      }
      xmlTargets.push({ fileName, xml: decoder.decode(xmlBytes) });
    }
  }

  if (xmlTargets.length === 0) {
    throw new Error('Kandungan word/document.xml tidak ditemui di dalam fail DOCX.');
  }

  // Susun supaya document.xml dibaca dahulu
  xmlTargets.sort((a, b) => (a.fileName === 'word/document.xml' ? -1 : b.fileName === 'word/document.xml' ? 1 : 0));

  const domParser = new DOMParser();
  const blocks = [];

  for (const target of xmlTargets) {
    const doc = domParser.parseFromString(target.xml, 'application/xml');
    const paragraphs = doc.getElementsByTagNameNS('*', 'p');
    for (const p of paragraphs) {
      let line = '';
      const walker = doc.createTreeWalker(p, NodeFilter.SHOW_ELEMENT);
      let node;
      while ((node = walker.nextNode())) {
        const ln = node.localName;
        if (ln === 't') {
          line += node.textContent || '';
        } else if (ln === 'tab') {
          line += '\t';
        } else if (ln === 'br' || ln === 'cr') {
          line += '\n';
        }
      }
      const cleaned = line.replace(/\s+/g, ' ').trim();
      if (cleaned) blocks.push(cleaned);
    }
  }

  return blocks.join('\n');
}

/**
 * ============================================================================
 * PENGEKSTRAK PDF SEBENAR (Stream Decoder + FlateDecode + BT/ET Text Parser)
 * ============================================================================
 */
function decodePdfLiteralString(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\' && i + 1 < str.length) {
      const next = str[++i];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else if (next === 'f') out += '\f';
      else if (next === '(' || next === ')' || next === '\\') out += next;
      else if (/[0-7]/.test(next)) {
        let oct = next;
        if (i + 1 < str.length && /[0-7]/.test(str[i + 1])) oct += str[++i];
        if (i + 1 < str.length && /[0-7]/.test(str[i + 1])) oct += str[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHexString(hex) {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const padded = clean.length % 2 === 1 ? clean + '0' : clean;
  const bytes = [];
  for (let i = 0; i < padded.length; i += 2) {
    bytes.push(parseInt(padded.slice(i, i + 2), 16));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.map((b) => String.fromCharCode(b)).join('');
}

function parsePdfContentStream(contentStr) {
  const lines = [];
  const btRegex = /BT([\s\S]*?)ET/g;
  let blockMatch;

  while ((blockMatch = btRegex.exec(contentStr)) !== null) {
    const block = blockMatch[1];
    let currentLine = '';

    // Tokenkan operator teks: (...) Tj, <...> Tj, [...] TJ, Td/TD/T* baris baharu
    const tokenRegex = /(\((?:\\.|[^\\()])*\)|<[0-9a-fA-F\s]+>|\[(?:[\s\S]*?)\]\s*TJ|\bT\*|\bTd\b|\bTD\b|\bTj\b)/g;
    let tok;
    let lastLiteral = '';

    while ((tok = tokenRegex.exec(block)) !== null) {
      const val = tok[1];
      if (val.startsWith('(')) {
        lastLiteral = decodePdfLiteralString(val.slice(1, -1));
      } else if (val.startsWith('<')) {
        lastLiteral = decodePdfHexString(val.slice(1, -1));
      } else if (val === 'Tj') {
        currentLine += lastLiteral;
        lastLiteral = '';
      } else if (val.startsWith('[')) {
        const inner = val.slice(1, val.lastIndexOf(']'));
        const itemRegex = /(\((?:\\.|[^\\()])*\)|<[0-9a-fA-F\s]+>|-?\d+(?:\.\d+)?)/g;
        let item;
        while ((item = itemRegex.exec(inner)) !== null) {
          const piece = item[1];
          if (piece.startsWith('(')) {
            currentLine += decodePdfLiteralString(piece.slice(1, -1));
          } else if (piece.startsWith('<')) {
            currentLine += decodePdfHexString(piece.slice(1, -1));
          } else {
            const kerning = parseFloat(piece);
            if (kerning < -160) currentLine += ' ';
          }
        }
      } else if (val === 'T*' || val === 'Td' || val === 'TD') {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
  }

  return lines.join('\n');
}

async function extractTextFromPdf(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  // Tukar kepada string Latin-1 untuk carian penanda strim PDF
  let raw = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    raw += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }

  const extractedSegments = [];
  let cursor = 0;

  while (cursor < raw.length) {
    const streamIdx = raw.indexOf('stream', cursor);
    if (streamIdx === -1) break;

    const dictStart = Math.max(0, raw.lastIndexOf('<<', streamIdx));
    const dictText = raw.slice(dictStart, streamIdx);
    const isFlate = /\/FlateDecode\b/.test(dictText);
    const isImage = /\/Subtype\s*\/Image\b/.test(dictText);

    let dataStart = streamIdx + 6;
    if (raw[dataStart] === '\r' && raw[dataStart + 1] === '\n') dataStart += 2;
    else if (raw[dataStart] === '\n' || raw[dataStart] === '\r') dataStart += 1;

    const endIdx = raw.indexOf('endstream', dataStart);
    if (endIdx === -1) break;
    cursor = endIdx + 9;

    if (isImage) continue;

    let streamEnd = endIdx;
    while (streamEnd > dataStart && (bytes[streamEnd - 1] === 0x0a || bytes[streamEnd - 1] === 0x0d)) {
      streamEnd--;
    }

    const slice = bytes.subarray(dataStart, streamEnd);
    let contentText = '';

    if (isFlate) {
      try {
        const inflated = await inflateBytes(slice, 'deflate');
        contentText = new TextDecoder('latin1').decode(inflated);
      } catch {
        try {
          const inflatedRaw = await inflateBytes(slice, 'deflate-raw');
          contentText = new TextDecoder('latin1').decode(inflatedRaw);
        } catch {
          continue;
        }
      }
    } else {
      contentText = raw.slice(dataStart, streamEnd);
    }

    if (contentText.includes('BT') && contentText.includes('ET')) {
      const parsed = parsePdfContentStream(contentText);
      if (parsed.trim()) extractedSegments.push(parsed.trim());
    }
  }

  // Cuba tukar bait UTF-8 yang tersimpan dalam literal PDF
  const combined = extractedSegments.join('\n');
  if (combined.trim()) {
    try {
      const latinBytes = new Uint8Array([...combined].map((c) => c.charCodeAt(0) & 0xff));
      const utf8Attempt = new TextDecoder('utf-8', { fatal: true }).decode(latinBytes);
      return utf8Attempt.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    } catch {
      return combined.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
  }

  return '';
}

/**
 * ============================================================================
 * PENGEKSTRAK DOC LEGASI (RTF & OLE2 Binary Word)
 * ============================================================================
 */
function stripRtf(rtfText) {
  return rtfText
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, num) => {
      const code = parseInt(num, 10);
      return String.fromCharCode(code < 0 ? code + 65536 : code);
    })
    .replace(/\{\\\*[^{}]*\}/g, '')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTextFromLegacyDoc(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 32)));

  // Ramai guru menyimpan fail .doc dalam format RTF atau teks
  if (head.trim().startsWith('{\\rtf')) {
    return stripRtf(new TextDecoder('latin1').decode(bytes));
  }

  // Ekstrak teks UTF-16LE & ASCII yang boleh dibaca daripada binari OLE2 .doc
  const utf16Text = new TextDecoder('utf-16le').decode(bytes);
  const utf16Runs = utf16Text.match(/[A-Za-z0-9\u00C0-\u024F\s.,:;()\-/%&'"?!\n]{16,}/g) || [];
  const filteredUtf16 = utf16Runs
    .map((r) => r.replace(/[\r\x07\x0b\x0c]+/g, '\n').trim())
    .filter((r) => r.length >= 16 && /[a-zA-Z]{3,}/.test(r) && !/^(Root Entry|WordDocument|1Table|SummaryInformation|Microsoft)/i.test(r));

  if (filteredUtf16.join('\n').length > 80) {
    return filteredUtf16.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const asciiText = new TextDecoder('latin1').decode(bytes);
  const asciiRuns = asciiText.match(/[A-Za-z0-9 .,;:()\-/%&'"?!\r\n]{20,}/g) || [];
  return asciiRuns
    .map((r) => r.replace(/\r/g, '\n').trim())
    .filter((r) => /[a-zA-Z]{4,}/.test(r) && !/Microsoft Word|Normal\.dot|Times New Roman|Calibri/i.test(r))
    .join('\n')
    .trim();
}

/**
 * ============================================================================
 * PENYELARAS UTAMA PEMPROSESAN FAIL
 * ============================================================================
 */
export async function processUploadedFile(file, categoryId) {
  const ext = getExtension(file.name);
  if (!isSupportedFile(file.name)) {
    throw new Error(`Format fail .${ext || '?'} tidak disokong. Sila gunakan PDF, DOCX, DOC, JPG, JPEG atau PNG.`);
  }

  const baseRecord = {
    id: generateId('file'),
    name: file.name,
    ext,
    size: file.size,
    mimeType: file.type || '',
    category: categoryId,
    uploadedAt: new Date().toISOString(),
    extractedText: '',
    extractionNote: '',
    dataUrl: null,
    width: 0,
    height: 0,
  };

  if (['jpg', 'jpeg', 'png'].includes(ext)) {
    const dataUrl = await readFileAsDataURL(file);
    const dims = await getImageDimensions(dataUrl);
    baseRecord.dataUrl = dataUrl;
    baseRecord.width = dims.width;
    baseRecord.height = dims.height;
    baseRecord.extractionNote = `Imej asli ${dims.width} × ${dims.height} px berjaya dimuat naik tanpa perubahan.`;
    return baseRecord;
  }

  const buffer = await file.arrayBuffer();

  if (ext === 'docx') {
    const text = await extractTextFromDocx(buffer);
    baseRecord.extractedText = text;
    baseRecord.extractionNote = text
      ? `${text.split(/\s+/).filter(Boolean).length} patah perkataan diekstrak daripada DOCX.`
      : 'Tiada teks ditemui dalam fail DOCX.';
    return baseRecord;
  }

  if (ext === 'pdf') {
    const text = await extractTextFromPdf(buffer);
    baseRecord.extractedText = text;
    if (text && text.length > 20) {
      baseRecord.extractionNote = `${text.split(/\s+/).filter(Boolean).length} patah perkataan diekstrak daripada PDF.`;
    } else {
      baseRecord.extractionNote = 'PDF imbasan/berasaskan imej dikesan. Aktifkan Mod Gemini API untuk bacaan OCR atau muat naik versi DOCX/teks.';
      // Simpan DataURL untuk mod Gemini multimodal jika diperlukan
      baseRecord.dataUrl = await readFileAsDataURL(file);
    }
    return baseRecord;
  }

  if (ext === 'doc') {
    const text = extractTextFromLegacyDoc(buffer);
    baseRecord.extractedText = text;
    baseRecord.extractionNote = text
      ? `${text.split(/\s+/).filter(Boolean).length} patah perkataan diekstrak daripada DOC.`
      : 'Format DOC binari terhad — disyorkan simpan sebagai DOCX atau PDF jika teks tidak lengkap.';
    return baseRecord;
  }

  return baseRecord;
}

/**
 * ============================================================================
 * PENJANA PAKEJ CONTOH FAIL SEBENAR (PDF, DOCX, PNG) UNTUK UJIAN PENUH
 * Menghasilkan fail binari sebenar supaya aliran muat naik & pengekstrakan
 * dapat diuji secara 100% autentik tanpa data olok-olok!
 * ============================================================================
 */
function buildRealPdfFile(filename, lines) {
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const textCmds = [
    'BT',
    '/F1 11 Tf',
    '50 780 Td',
    '15 TL',
    ...lines.map((line, i) => `${i === 0 ? '' : 'T* '}(${esc(line)}) Tj`),
    'ET',
  ].join('\n');

  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${textCmds.length} >>\nstream\n${textCmds}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new File([pdf], filename, { type: 'application/pdf' });
}

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildRealDocxFile(filename, paragraphs) {
  const escXml = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const docXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
    paragraphs.map((p) => `<w:p><w:r><w:t>${escXml(p)}</w:t></w:r></w:p>`).join('') +
    `</w:body></w:document>`;

  const encoder = new TextEncoder();
  const entries = [
    { name: 'word/document.xml', data: encoder.encode(docXml) },
    {
      name: '[Content_Types].xml',
      data: encoder.encode(
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'
      ),
    },
  ];

  const localParts = [];
  const cdParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lhv = new DataView(lh);
    lhv.setUint32(0, 0x04034b50, true);
    lhv.setUint16(4, 20, true);
    lhv.setUint16(8, 0, true); // STORED
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, data.length, true);
    lhv.setUint32(22, data.length, true);
    lhv.setUint16(26, nameBytes.length, true);
    new Uint8Array(lh).set(nameBytes, 30);

    localParts.push(new Uint8Array(lh), data);

    const cd = new ArrayBuffer(46 + nameBytes.length);
    const cdv = new DataView(cd);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, data.length, true);
    cdv.setUint32(24, data.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint32(42, offset, true);
    new Uint8Array(cd).set(nameBytes, 46);
    cdParts.push(new Uint8Array(cd));

    offset += 30 + nameBytes.length + data.length;
  }

  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
  const eocd = new ArrayBuffer(22);
  const eocdv = new DataView(eocd);
  eocdv.setUint32(0, 0x06054b50, true);
  eocdv.setUint16(8, entries.length, true);
  eocdv.setUint16(10, entries.length, true);
  eocdv.setUint32(12, cdSize, true);
  eocdv.setUint32(16, offset, true);

  const blob = new Blob([...localParts, ...cdParts, new Uint8Array(eocd)], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  return new File([blob], filename, { type: blob.type });
}

function canvasToPngFile(canvas, filename) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

async function buildSampleLogoPng() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 480;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 480, 480);

  // Perisai rasmi sekolah
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(240, 26);
  ctx.lineTo(420, 86);
  ctx.lineTo(420, 248);
  ctx.quadraticCurveTo(420, 382, 240, 454);
  ctx.quadraticCurveTo(60, 382, 60, 248);
  ctx.lineTo(60, 86);
  ctx.closePath();
  ctx.fillStyle = '#0F2747';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#C99A2E';
  ctx.stroke();

  // Jalur oren diagonal dalam perisai
  ctx.clip();
  ctx.fillStyle = '#E86A17';
  ctx.fillRect(60, 198, 360, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(60, 186, 360, 12);
  ctx.fillRect(60, 254, 360, 12);
  ctx.restore();

  // Buku terbuka & obor ilmu
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(240, 124);
  ctx.quadraticCurveTo(190, 108, 145, 124);
  ctx.lineTo(145, 174);
  ctx.quadraticCurveTo(190, 158, 240, 174);
  ctx.quadraticCurveTo(290, 158, 335, 174);
  ctx.lineTo(335, 124);
  ctx.quadraticCurveTo(290, 108, 240, 124);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SMK CEMERLANG', 240, 238);

  ctx.fillStyle = '#FBF4E1';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('ILMU • INOVASI • BAKTI', 240, 326);

  // Bintang emas
  ctx.fillStyle = '#E0B852';
  ctx.beginPath();
  ctx.arc(240, 378, 18, 0, Math.PI * 2);
  ctx.fill();

  return canvasToPngFile(c, 'Logo_Rasmi_SMK_Cemerlang.png');
}

async function buildSamplePhotoPng(filename, theme) {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1000;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 1600, 1000);
  g.addColorStop(0, theme.bg1);
  g.addColorStop(1, theme.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1600, 1000);

  // Latar dewan / bilik bengkel bergaya editorial
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(90 + i * 250, 90, 180, 320);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(0, 620, 1600, 380);

  // Skrin pentas / papan projek
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(140, 110, 1320, 420, 24);
  ctx.fill();

  ctx.fillStyle = '#0F2747';
  ctx.fillRect(140, 110, 1320, 74);
  ctx.fillStyle = '#E86A17';
  ctx.fillRect(140, 184, 1320, 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "Segoe UI", sans-serif';
  ctx.fillText('BENGKEL INOVASI STEM & ROBOTIK PENDIDIKAN 2026', 180, 158);

  // Ilustrasi visual suasana bengkel
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.roundRect(190, 235, 360, 245, 16);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px "Segoe UI", sans-serif';
  ctx.fillText(theme.badge, 224, 330);
  ctx.font = '24px "Segoe UI", sans-serif';
  ctx.fillText(theme.subBadge, 224, 380);

  // Elemen meja & peserta bergaya siluet kemas
  ctx.fillStyle = '#1E3A5F';
  ctx.font = 'bold 46px "Segoe UI", sans-serif';
  ctx.fillText(theme.title, 600, 315);
  ctx.fillStyle = '#475569';
  ctx.font = '28px "Segoe UI", sans-serif';
  ctx.fillText(theme.subtitle, 600, 370);
  ctx.fillText('Dewan Seri Bestari, SMK Cemerlang Jaya', 600, 418);

  // Meja peserta di bahagian hadapan
  const colors = ['#0F2747', '#E86A17', '#1E4B85', '#C99A2E', '#16875B'];
  for (let i = 0; i < 5; i++) {
    const px = 220 + i * 280;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(px, 690, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(px - 65, 748, 130, 175, 40);
    ctx.fill();
  }

  // Bar kapsyen bawah
  ctx.fillStyle = 'rgba(8,22,41,0.82)';
  ctx.fillRect(0, 910, 1600, 90);
  ctx.fillStyle = '#E0B852';
  ctx.font = 'bold 26px "Segoe UI", sans-serif';
  ctx.fillText(theme.caption, 60, 964);

  return canvasToPngFile(c, filename);
}

export async function buildSampleEducationFiles() {
  const kertasKerja = buildRealDocxFile('Kertas_Kerja_Bengkel_STEM_2026.docx', [
    'KERTAS KERJA PROGRAM PENDIDIKAN',
    'Tajuk Program: Bengkel Inovasi STEM dan Robotik Pintar Peringkat Sekolah 2026',
    'Tarikh: 18 April 2026',
    'Masa: 8.00 pagi hingga 4.30 petang',
    'Tempat: Dewan Seri Bestari, SMK Cemerlang Jaya',
    'Penganjur: Bidang Sains dan Matematik SMK Cemerlang Jaya dengan kerjasama PIBG',
    'Kumpulan Sasaran: Murid Tingkatan 2 dan Tingkatan 3',
    'Jumlah Sasaran Peserta: 120 orang murid',
    'Penyelaras Program: Puan Nurul Huda binti Ahmad',
    'Penceramah Jemputan: Dr. Mohd Faizal bin Rahman (Universiti Teknologi Malaysia)',
    'Fasilitator: Encik Amirul Hakim bin Zulkifli, Cik Siti Aisyah binti Razak dan Encik Danial Lim',
    'Objektif Program:',
    '1. Meningkatkan kemahiran pemikiran komputasional dan penyelesaian masalah murid dalam bidang sains, teknologi, kejuruteraan dan matematik.',
    '2. Memupuk minat murid terhadap reka bentuk robotik autonomi serta pengaturcaraan mikropengawal berasaskan projek sebenar.',
    '3. Melahirkan murid yang berdaya saing dan bersedia menyertai pertandingan inovasi STEM peringkat daerah dan negeri.',
    'Aktiviti Utama:',
    '- Pendaftaran peserta dan taklimat keselamatan makmal serta pengenalan asas STEM.',
    '- Ceramah interaktif bertajuk Aplikasi Robotik Pintar dalam Kehidupan Harian oleh Dr. Mohd Faizal bin Rahman.',
    '- Bengkel praktikal pemasangan litar penderia dan pengaturcaraan robot pengikut garisan secara berkumpulan.',
    '- Sesi pembentangan prototaip inovasi dan penilaian oleh barisan juri serta fasilitator.',
    '- Majlis penutupan rasmi dan penyampaian sijil penyertaan kepada para peserta.',
  ]);

  const suratJemputan = buildRealPdfFile('Surat_Jemputan_Penceramah_STEM.pdf', [
    'SURAT JEMPUTAN RASMI PENCERAMAH',
    'Rujukan: SMKCJ/600-3/4/12',
    'Tajuk Program: Bengkel Inovasi STEM dan Robotik Pintar Peringkat Sekolah 2026',
    'Tarikh: 18 April 2026',
    'Masa: 8.30 pagi hingga 4.30 petang',
    'Tempat: Dewan Seri Bestari, SMK Cemerlang Jaya',
    'Penganjur: Bidang Sains dan Matematik SMK Cemerlang Jaya dengan kerjasama PIBG',
    'Penceramah: Dr. Mohd Faizal bin Rahman (Universiti Teknologi Malaysia)',
    'Penyelaras: Puan Nurul Huda binti Ahmad',
  ]);

  const laporanProgram = buildRealPdfFile('Laporan_Dan_Kehadiran_STEM_2026.pdf', [
    'LAPORAN PELAKSANAAN PROGRAM DAN REKOD KEHADIRAN SEBENAR',
    'Tajuk Program: Bengkel Inovasi STEM dan Robotik Pintar Peringkat Sekolah 2026',
    'Tarikh: 18 April 2026',
    'Tempat: Dewan Seri Bestari, SMK Cemerlang Jaya',
    'Bilangan Peserta Hadir: 108 orang murid (daripada 120 murid sasaran)',
    'Data Utama:',
    '- Jumlah Kehadiran Sebenar: 108 orang murid',
    '- Peratus Kehadiran: 90%',
    '- Bilangan Prototaip Robotik Siap: 18 unit',
    '- Tahap Kepuasan Peserta: 96% sangat berpuas hati',
    'Impak Program: Seramai 108 orang murid berjaya menguasai asas pengaturcaraan mikropengawal dan menghasilkan 18 prototaip robotik berfungsi. Sebanyak 96% peserta menyatakan peningkatan keyakinan dalam aktiviti STEM.',
    'Rumusan dan Tindakan Susulan: Program berjaya mencapai objektif. Unit STEM akan menubuhkan kelab bimbingan mingguan bagi menyediakan 18 pasukan inovasi sekolah ke pertandingan peringkat daerah.',
    'Disediakan oleh: Unit Kurikulum & Bidang Sains Matematik, SMK Cemerlang Jaya',
  ]);

  const logoFile = await buildSampleLogoPng();

  const foto1 = await buildSamplePhotoPng('Foto_1_Utama_Bengkel_Robotik.png', {
    bg1: '#0F2747',
    bg2: '#1E4B85',
    accent: '#E86A17',
    badge: 'SESI UTAMA',
    subBadge: '108 Peserta Aktif',
    title: 'Bengkel Praktikal Robotik & Penderia',
    subtitle: 'Murid memasang dan memprogram prototaip autonomi secara berkumpulan',
    caption: 'FOTO UTAMA — Murid Tingkatan 2 & 3 semasa bengkel praktikal STEM di Dewan Seri Bestari',
  });

  const foto2 = await buildSamplePhotoPng('Foto_2_Ceramah_Interaktif.png', {
    bg1: '#163763',
    bg2: '#0B1D36',
    accent: '#C99A2E',
    badge: 'CERAMAH',
    subBadge: 'Dr. Mohd Faizal',
    title: 'Perkongsian Pakar Robotik Pintar',
    subtitle: 'Sesi soal jawab interaktif bersama penceramah jemputan UTM',
    caption: 'FOTO SOKONGAN 1 — Sesi ceramah interaktif Aplikasi Robotik Pintar',
  });

  const foto3 = await buildSamplePhotoPng('Foto_3_Pembentangan_Prototaip.png', {
    bg1: '#13315C',
    bg2: '#1F4E79',
    accent: '#16875B',
    badge: '18 PROTOTIP',
    subBadge: 'Penilaian Juri',
    title: 'Ujian Litar & Pembentangan Inovasi',
    subtitle: 'Pasukan murid mendemonstrasikan robot pengikut garisan berfungsi',
    caption: 'FOTO SOKONGAN 2 — Pembentangan 18 prototaip robotik kepada barisan fasilitator',
  });

  const foto4 = await buildSamplePhotoPng('Foto_4_Penyampaian_Sijil.png', {
    bg1: '#1D3557',
    bg2: '#0F2747',
    accent: '#E86A17',
    badge: 'PENUTUPAN',
    subBadge: 'Penyampaian Sijil',
    title: 'Majlis Penutupan & Penghargaan',
    subtitle: 'Penyampaian sijil penyertaan dan cenderamata penceramah',
    caption: 'FOTO SOKONGAN 3 — Majlis penutupan rasmi Bengkel Inovasi STEM 2026',
  });

  return [
    { file: kertasKerja, category: 'kertas_kerja' },
    { file: suratJemputan, category: 'surat' },
    { file: laporanProgram, category: 'laporan' },
    { file: logoFile, category: 'logo' },
    { file: foto1, category: 'gambar' },
    { file: foto2, category: 'gambar' },
    { file: foto3, category: 'gambar' },
    { file: foto4, category: 'gambar' },
  ];
}
