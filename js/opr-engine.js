/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 7 & 8: Enjin Penjanaan OPR Automatik A4 Potret (300 DPI)
 * Saiz Dokumen: A4 Potret (210mm x 297mm), Nisbah 210:297, Resolusi 2480 x 3508 px
 * 5 Templat Profesional:
 *   1. Premium Editorial (Lalai)
 *   2. Corporate Modern
 *   3. Minimalist Professional
 *   4. Academic Report
 *   5. Executive Infographic
 * ============================================================================
 */

import { DATA_REQUIRED, NEEDS_CONFIRMATION } from './ai-engine.js';
import {
  drawCroppedImage,
  drawOfficialLogo,
  getActivityImages,
  getLogoFile,
  loadImageElement,
} from './media-logo.js';

export const A4_WIDTH = 2480; // 210mm @ 300 DPI
export const A4_HEIGHT = 3508; // 297mm @ 300 DPI
export const A4_DPI = 300;
export const SAFE_MARGIN = 128; // ~10.8mm-13mm margin cetak selamat

export const OPR_TEMPLATES = [
  {
    id: 'premium-editorial',
    name: 'Premium Editorial',
    isDefault: true,
    desc: 'Gaya majalah rasmi berprestij dengan pengepala biru tua, garisan emas halus dan kad statistik menonjol.',
    swatches: ['#0F2747', '#E86A17', '#C99A2E', '#FFFFFF'],
    headerStyle: 'editorial-dark',
    titleFont: 'Georgia, Cambria, serif',
    bodyFont: '"Segoe UI", system-ui, sans-serif',
    cardRadius: 22,
    palette: {
      navy: '#0F2747',
      navyDeep: '#091A31',
      orange: '#E86A17',
      gold: '#C99A2E',
      surface: '#F6F8FC',
      cardBg: '#FFFFFF',
      border: '#D7E0EC',
      text: '#102036',
      muted: '#52637C',
    },
  },
  {
    id: 'corporate-modern',
    name: 'Corporate Modern',
    isDefault: false,
    desc: 'Susun atur korporat dinamik dengan jalur aksen menegak oren, kad info tersusun dan hierarki tegas.',
    swatches: ['#0E2A4D', '#E86A17', '#1E4B85', '#C99A2E'],
    headerStyle: 'corporate-split',
    titleFont: '"Segoe UI", system-ui, sans-serif',
    bodyFont: '"Segoe UI", system-ui, sans-serif',
    cardRadius: 16,
    palette: {
      navy: '#0E2A4D',
      navyDeep: '#0B1F3A',
      orange: '#E86A17',
      gold: '#C99A2E',
      surface: '#F2F5FA',
      cardBg: '#FFFFFF',
      border: '#CCD8E8',
      text: '#0F1E33',
      muted: '#4C5E77',
    },
  },
  {
    id: 'minimalist-professional',
    name: 'Minimalist Professional',
    isDefault: false,
    desc: 'Ruang putih luas, tipografi bersih, garisan pemisah emas minimalis dan estetika sangat kemas.',
    swatches: ['#FFFFFF', '#0F2747', '#C99A2E', '#E86A17'],
    headerStyle: 'minimal-light',
    titleFont: '"Segoe UI", system-ui, sans-serif',
    bodyFont: '"Segoe UI", system-ui, sans-serif',
    cardRadius: 14,
    palette: {
      navy: '#0F2747',
      navyDeep: '#102542',
      orange: '#E86A17',
      gold: '#C99A2E',
      surface: '#FAFBFD',
      cardBg: '#FFFFFF',
      border: '#E1E7F0',
      text: '#132238',
      muted: '#5B6C84',
    },
  },
  {
    id: 'academic-report',
    name: 'Academic Report',
    isDefault: false,
    desc: 'Format laporan rasmi institusi pendidikan dengan bingkai dwi-garis emas, tipografi serif dan susunan formal.',
    swatches: ['#102A4C', '#C99A2E', '#FBF8F0', '#E86A17'],
    headerStyle: 'academic-formal',
    titleFont: 'Georgia, Cambria, serif',
    bodyFont: '"Segoe UI", system-ui, sans-serif',
    cardRadius: 8,
    palette: {
      navy: '#102A4C',
      navyDeep: '#0B1D35',
      orange: '#D96012',
      gold: '#BA8B22',
      surface: '#FBF9F4',
      cardBg: '#FFFFFF',
      border: '#D9D2C0',
      text: '#162336',
      muted: '#556070',
    },
  },
  {
    id: 'executive-infographic',
    name: 'Executive Infographic',
    isDefault: false,
    desc: 'Fokus visual & data eksekutif dengan jalur KPI berimpak tinggi dan kad maklumat berikon kontras.',
    swatches: ['#0B1F3B', '#E86A17', '#C99A2E', '#EDF3FB'],
    headerStyle: 'infographic-bold',
    titleFont: '"Segoe UI", system-ui, sans-serif',
    bodyFont: '"Segoe UI", system-ui, sans-serif',
    cardRadius: 24,
    palette: {
      navy: '#0B1F3B',
      navyDeep: '#071529',
      orange: '#E86A17',
      gold: '#D4A534',
      surface: '#EEF3FA',
      cardBg: '#FFFFFF',
      border: '#CBD7E8',
      text: '#0E1D33',
      muted: '#4A5D78',
    },
  },
];

export function getTemplateById(templateId) {
  return OPR_TEMPLATES.find((t) => t.id === templateId) || OPR_TEMPLATES[0];
}

function hasValidValue(val) {
  if (!val) return false;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return false;
    if (trimmed.includes(DATA_REQUIRED) || trimmed.includes(NEEDS_CONFIRMATION)) return false;
    return true;
  }
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

/**
 * Balut teks secara tepat berdasarkan lebar piksel maksimum kanvas.
 */
function wrapLines(ctx, text, maxWidth, maxLines = 10) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return { lines: [], clipped: false };

  const words = clean.split(' ');
  const lines = [];
  let current = '';
  let clipped = false;

  for (let i = 0; i < words.length; i++) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) {
        clipped = true;
        break;
      }
    }
  }
  if (!clipped && current) {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    clipped = true;
  }
  if (clipped && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 4) {
      last = last.slice(0, -1).trim();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return { lines, clipped };
}

function drawVectorIcon(ctx, type, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(3, size * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = size * 0.42;

  if (type === 'calendar') {
    ctx.strokeRect(cx - r, cy - r * 0.78, r * 2, r * 1.72);
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r * 0.25);
    ctx.lineTo(cx + r, cy - r * 0.25);
    ctx.moveTo(cx - r * 0.45, cy - r * 1.05);
    ctx.lineTo(cx - r * 0.45, cy - r * 0.55);
    ctx.moveTo(cx + r * 0.45, cy - r * 1.05);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.55);
    ctx.stroke();
  } else if (type === 'clock') {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.55);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.25);
    ctx.stroke();
  } else if (type === 'pin') {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * 0.65, Math.PI, 0);
    ctx.lineTo(cx, cy + r);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'org') {
    ctx.strokeRect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.75);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy - r * 0.35);
    ctx.lineTo(cx - r * 0.35, cy - r * 0.15);
    ctx.moveTo(cx + r * 0.35, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.35, cy - r * 0.15);
    ctx.moveTo(cx - r * 0.35, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.35, cy + r * 0.35);
    ctx.moveTo(cx + r * 0.35, cy + r * 0.15);
    ctx.lineTo(cx + r * 0.35, cy + r * 0.35);
    ctx.stroke();
  } else if (type === 'target') {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'users') {
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy + r * 0.85, r * 0.72, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.45, cy - r * 0.2, r * 0.26, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSectionHeading(ctx, title, x, y, width, palette, titleFont, style = 'editorial') {
  ctx.save();
  // Bar aksen oren + label tajuk seksyen
  ctx.fillStyle = palette.orange;
  if (style === 'academic-formal') {
    ctx.fillRect(x, y + 4, 10, 34);
  } else {
    ctx.beginPath();
    ctx.roundRect(x, y + 4, 12, 34, 6);
    ctx.fill();
  }

  ctx.fillStyle = palette.navy;
  ctx.font = `800 34px ${titleFont}`;
  ctx.textBaseline = 'top';
  ctx.fillText(title.toUpperCase(), x + 26, y + 2);

  // Garisan halus emas di sebelah kanan tajuk
  const textW = ctx.measureText(title.toUpperCase()).width;
  const lineStart = x + 44 + textW;
  if (lineStart < x + width - 30) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(lineStart, y + 22);
    ctx.lineTo(x + width, y + 22);
    ctx.stroke();
  }
  ctx.restore();
  return 54;
}

/**
 * ============================================================================
 * PENJANA KANVAS MASTER OPR A4 POTRET (2480 x 3508 px @ 300 DPI)
 * ============================================================================
 */
export async function renderOprToCanvas(project, targetCanvas = null) {
  const canvas = targetCanvas || document.createElement('canvas');
  canvas.width = A4_WIDTH;
  canvas.height = A4_HEIGHT;
  const ctx = canvas.getContext('2d');

  const tpl = getTemplateById(project.design?.templateId);
  const palette = { ...tpl.palette };

  // Jika pengguna pilih rujukan warna aksen daripada contoh OPR (gaya visual sahaja)
  if (project.design?.useReferenceAccent && project.referenceStyleHint?.accent) {
    palette.orange = project.referenceStyleHint.accent;
  }

  const fields = project.analysis?.fields || {};
  const margin = SAFE_MARGIN;
  const contentW = A4_WIDTH - margin * 2;
  const footerReservedH = 126;
  const maxContentBottom = A4_HEIGHT - footerReservedH;

  const telemetry = {
    widthPx: A4_WIDTH,
    heightPx: A4_HEIGHT,
    dpi: A4_DPI,
    aspectRatio: +(A4_WIDTH / A4_HEIGHT).toFixed(4),
    marginPx: margin,
    marginMm: +((margin / A4_DPI) * 25.4).toFixed(1),
    templateId: tpl.id,
    templateName: tpl.name,
    blocks: [],
    overlappingBlocks: [],
    clippedBlocks: [],
    logoStatus: 'placeholder',
    imageSlots: [],
    sectionsRendered: [],
    hiddenMissingFields: [],
  };

  const registerBlock = (name, x, y, w, h) => {
    const rect = { name, x, y, w, h, bottom: y + h };
    for (const prev of telemetry.blocks) {
      const overlapX = rect.x < prev.x + prev.w - 4 && rect.x + rect.w > prev.x + 4;
      const overlapY = rect.y < prev.y + prev.h - 4 && rect.y + rect.h > prev.y + 4;
      if (overlapX && overlapY) {
        telemetry.overlappingBlocks.push(`${prev.name} ↔ ${rect.name}`);
      }
    }
    telemetry.blocks.push(rect);
    if (rect.bottom > A4_HEIGHT - 16) {
      telemetry.clippedBlocks.push(`${name} (melebihi batas bawah halaman A4)`);
    }
  };

  // Muatkan imej rasmi (logo, gambar utama, gambar sokongan)
  const logoFile = getLogoFile(project);
  let logoImg = null;
  if (logoFile?.dataUrl) {
    try {
      logoImg = await loadImageElement(logoFile.dataUrl);
    } catch {
      logoImg = null;
    }
  }

  const allPhotos = getActivityImages(project);
  const heroFile = allPhotos.find((p) => p.id === project.media?.heroImageId) || null;
  const supportFiles = (project.media?.supportImageIds || [])
    .map((id) => allPhotos.find((p) => p.id === id))
    .filter(Boolean)
    .slice(0, 3);

  let heroImg = null;
  if (heroFile?.dataUrl) {
    try {
      heroImg = await loadImageElement(heroFile.dataUrl);
    } catch {
      heroImg = null;
    }
  }

  const supportImgs = [];
  for (const sf of supportFiles) {
    try {
      const el = await loadImageElement(sf.dataUrl);
      supportImgs.push({ file: sf, img: el });
    } catch {
      // Abaikan imej rosak
    }
  }

  // Semak medan yang disembunyikan kerana masih [DATA DIPERLUKAN]
  for (const [k, v] of Object.entries(fields)) {
    if (typeof v === 'string' && v.includes(DATA_REQUIRED)) {
      telemetry.hiddenMissingFields.push(k);
    }
  }

  // Latar belakang kertas putih bersih
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);

  // Bingkai halus untuk Academic Report
  if (tpl.headerStyle === 'academic-formal') {
    ctx.strokeStyle = palette.navy;
    ctx.lineWidth = 6;
    ctx.strokeRect(54, 54, A4_WIDTH - 108, A4_HEIGHT - 108);
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(68, 68, A4_WIDTH - 136, A4_HEIGHT - 136);
  }

  // ==========================================================================
  // 1. PENGEPALA (Logo di kiri + label ONE PAGE REPORT + Tajuk Program)
  // ==========================================================================
  const headerH = 390;
  let y = 0;

  if (tpl.headerStyle === 'minimal-light') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, A4_WIDTH, headerH);
    ctx.fillStyle = palette.navy;
    ctx.fillRect(0, 0, A4_WIDTH, 22);
    ctx.fillStyle = palette.orange;
    ctx.fillRect(0, 22, A4_WIDTH * 0.34, 8);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(A4_WIDTH * 0.34, 22, A4_WIDTH * 0.66, 8);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(margin, headerH - 4);
    ctx.lineTo(A4_WIDTH - margin, headerH - 4);
    ctx.stroke();
  } else if (tpl.headerStyle === 'academic-formal') {
    ctx.fillStyle = palette.surface;
    ctx.fillRect(72, 72, A4_WIDTH - 144, headerH - 72);
    ctx.fillStyle = palette.navy;
    ctx.fillRect(72, headerH - 12, A4_WIDTH - 144, 12);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(72, headerH - 20, A4_WIDTH - 144, 5);
  } else if (tpl.headerStyle === 'corporate-split') {
    ctx.fillStyle = palette.navy;
    ctx.fillRect(0, 0, A4_WIDTH, headerH);
    ctx.fillStyle = palette.orange;
    ctx.fillRect(0, 0, 32, headerH);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(0, headerH - 12, A4_WIDTH, 12);
    // Hiasan geometri halus di sudut kanan
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(A4_WIDTH - 520, 0);
    ctx.lineTo(A4_WIDTH, 0);
    ctx.lineTo(A4_WIDTH, headerH - 12);
    ctx.lineTo(A4_WIDTH - 320, headerH - 12);
    ctx.closePath();
    ctx.fill();
  } else if (tpl.headerStyle === 'infographic-bold') {
    const hg = ctx.createLinearGradient(0, 0, A4_WIDTH, headerH);
    hg.addColorStop(0, palette.navyDeep);
    hg.addColorStop(0.7, palette.navy);
    hg.addColorStop(1, '#1A437A');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, A4_WIDTH, headerH);
    ctx.fillStyle = palette.orange;
    ctx.fillRect(0, headerH - 16, A4_WIDTH * 0.45, 16);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(A4_WIDTH * 0.45, headerH - 16, A4_WIDTH * 0.55, 16);
  } else {
    // Premium Editorial (Lalai)
    const hg = ctx.createLinearGradient(0, 0, A4_WIDTH, headerH);
    hg.addColorStop(0, palette.navyDeep);
    hg.addColorStop(1, '#183C6C');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, A4_WIDTH, headerH);
    // Garisan emas atas & jalur dwi-warna bawah
    ctx.fillStyle = palette.gold;
    ctx.fillRect(0, 0, A4_WIDTH, 12);
    ctx.fillStyle = palette.orange;
    ctx.fillRect(margin, headerH - 14, 420, 14);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(margin + 420, headerH - 14, contentW - 420, 14);
  }

  const headerIsDark = !['minimal-light', 'academic-formal'].includes(tpl.headerStyle);

  // Ruang logo kiri (100% asal atau segi empat kosong)
  const logoBoxX = margin;
  const logoBoxY = tpl.headerStyle === 'academic-formal' ? 104 : 74;
  const logoBoxW = 240;
  const logoBoxH = 240;

  if (headerIsDark && logoImg) {
    // Kad putih bersih di belakang logo rasmi agar warna logo kekal jelas & tidak berubah
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(logoBoxX - 10, logoBoxY - 10, logoBoxW + 20, logoBoxH + 20, 20);
    ctx.fill();
  }
  const logoDraw = drawOfficialLogo(ctx, logoImg, logoBoxX, logoBoxY, logoBoxW, logoBoxH, headerIsDark);
  telemetry.logoStatus = logoDraw.status;

  // Label ONE PAGE REPORT + Tajuk Program
  const titleX = logoBoxX + logoBoxW + 54;
  const titleMaxW = A4_WIDTH - margin - titleX;
  const badgeY = logoBoxY + 6;

  // Pil label ONE PAGE REPORT
  ctx.save();
  ctx.fillStyle = palette.orange;
  ctx.beginPath();
  ctx.roundRect(titleX, badgeY, 370, 50, 25);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 24px ${tpl.bodyFont}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('ONE PAGE REPORT', titleX + 34, badgeY + 26);

  // Lencana tahun / kategori kanan
  ctx.fillStyle = headerIsDark ? 'rgba(201,154,46,0.22)' : 'rgba(201,154,46,0.16)';
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(titleX + 390, badgeY, 340, 50, 25);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = headerIsDark ? '#F5D680' : '#8A6311';
  ctx.font = `700 21px ${tpl.bodyFont}`;
  ctx.fillText('LAPORAN PROGRAM PENDIDIKAN', titleX + 412, badgeY + 26);
  ctx.restore();

  // Tajuk Program (auto-skala fon supaya sentiasa kemas 1–2 baris)
  const programTitle = hasValidValue(fields.tajuk) ? fields.tajuk : 'LAPORAN PROGRAM PENDIDIKAN';
  let titleFontSize = 58;
  ctx.font = `800 ${titleFontSize}px ${tpl.titleFont}`;
  let titleWrap = wrapLines(ctx, programTitle, titleMaxW, 2);
  if (titleWrap.clipped || titleWrap.lines.length > 2) {
    titleFontSize = 48;
    ctx.font = `800 ${titleFontSize}px ${tpl.titleFont}`;
    titleWrap = wrapLines(ctx, programTitle, titleMaxW, 3);
  }
  ctx.fillStyle = headerIsDark ? '#FFFFFF' : palette.navy;
  ctx.textBaseline = 'top';
  titleWrap.lines.forEach((line, idx) => {
    ctx.fillText(line, titleX, badgeY + 68 + idx * (titleFontSize + 10));
  });
  if (titleWrap.clipped) telemetry.clippedBlocks.push('Tajuk Program');

  // Sub-maklumat penganjur ringkas di bawah tajuk jika ada
  if (hasValidValue(fields.penganjur)) {
    const subY = badgeY + 68 + titleWrap.lines.length * (titleFontSize + 10) + 8;
    if (subY < headerH - 42) {
      ctx.fillStyle = headerIsDark ? 'rgba(255,255,255,0.82)' : palette.muted;
      ctx.font = `600 25px ${tpl.bodyFont}`;
      const subWrap = wrapLines(ctx, `Anjuran: ${fields.penganjur}`, titleMaxW, 1);
      ctx.fillText(subWrap.lines[0] || '', titleX, subY);
    }
  }

  registerBlock('Pengepala', 0, 0, A4_WIDTH, headerH);
  telemetry.sectionsRendered.push('Pengepala');
  y = headerH + 34;

  // ==========================================================================
  // 2. GAMBAR UTAMA (Bersaiz besar, nisbah asal & pangkas tanpa herotan)
  // ==========================================================================
  const hasGallery = supportImgs.length > 0;
  const heroH = hasGallery ? 620 : 740;

  if (heroImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(15,39,71,0.14)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(margin, y, contentW, heroH, tpl.cardRadius);
    ctx.fill();
    ctx.restore();

    const crop = project.media?.crops?.[heroFile.id] || null;
    drawCroppedImage(ctx, heroImg, margin, y, contentW, heroH, crop, tpl.cardRadius);

    // Bingkai halus emas/putih di sekeliling gambar utama
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(margin, y, contentW, heroH, tpl.cardRadius);
    ctx.stroke();

    telemetry.imageSlots.push({
      role: 'Gambar Utama',
      fileName: heroFile.name,
      naturalWidth: heroImg.naturalWidth,
      naturalHeight: heroImg.naturalHeight,
      slotWidth: contentW,
      slotHeight: heroH,
    });
    registerBlock('Gambar Utama', margin, y, contentW, heroH);
    telemetry.sectionsRendered.push('Gambar Utama');
    y += heroH + 30;
  } else {
    // Jika tiada gambar utama, tunjuk kotak minimalis yang bersih (bukan imej palsu!)
    const emptyHeroH = 190;
    ctx.fillStyle = palette.surface;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(margin, y, contentW, emptyHeroH, tpl.cardRadius);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.font = `600 28px ${tpl.bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tiada gambar utama aktiviti dimuat naik', margin + contentW / 2, y + emptyHeroH / 2);
    ctx.textAlign = 'left';
    registerBlock('Gambar Utama (Kosong)', margin, y, contentW, emptyHeroH);
    y += emptyHeroH + 30;
  }

  // ==========================================================================
  // 3. KAD MAKLUMAT (Tarikh, Masa, Tempat, Penganjur, Sasaran, Bil. Peserta)
  // ==========================================================================
  const infoItems = [
    { key: 'tarikh', label: 'TARIKH', icon: 'calendar', value: fields.tarikh },
    { key: 'masa', label: 'MASA', icon: 'clock', value: fields.masa },
    { key: 'tempat', label: 'TEMPAT', icon: 'pin', value: fields.tempat },
    { key: 'penganjur', label: 'PENGANJUR', icon: 'org', value: fields.penganjur },
    { key: 'kumpulanSasaran', label: 'KUMPULAN SASARAN', icon: 'target', value: fields.kumpulanSasaran },
    { key: 'bilanganPeserta', label: 'BILANGAN PESERTA', icon: 'users', value: fields.bilanganPeserta },
  ].filter((item) => hasValidValue(item.value));

  if (infoItems.length > 0) {
    const cols = 3;
    const rows = Math.ceil(infoItems.length / cols);
    const gapX = 22;
    const gapY = 18;
    const cardW = (contentW - gapX * (cols - 1)) / cols;
    const cardH = 134;
    const totalInfoH = rows * cardH + (rows - 1) * gapY;

    infoItems.forEach((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = margin + c * (cardW + gapX);
      const cy = y + r * (cardH + gapY);

      ctx.fillStyle = palette.surface;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 16);
      ctx.fill();
      ctx.stroke();

      // Bar aksen kiri kecil
      ctx.fillStyle = idx % 2 === 0 ? palette.navy : palette.orange;
      ctx.beginPath();
      ctx.roundRect(cx, cy + 20, 8, cardH - 40, 4);
      ctx.fill();

      // Lencana ikon
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx + 50, cy + 48, 28, 0, Math.PI * 2);
      ctx.fill();
      drawVectorIcon(ctx, item.icon, cx + 50, cy + 48, 34, idx % 2 === 0 ? palette.navy : palette.orange);

      // Label
      ctx.fillStyle = palette.muted;
      ctx.font = `800 20px ${tpl.bodyFont}`;
      ctx.textBaseline = 'top';
      ctx.fillText(item.label, cx + 92, cy + 22);

      // Nilai
      ctx.fillStyle = palette.text;
      ctx.font = `700 25px ${tpl.bodyFont}`;
      const valWrap = wrapLines(ctx, item.value, cardW - 110, 2);
      valWrap.lines.forEach((ln, li) => {
        ctx.fillText(ln, cx + 92, cy + 52 + li * 31);
      });
      if (valWrap.clipped) telemetry.clippedBlocks.push(`Kad Maklumat: ${item.label}`);
    });

    registerBlock('Kad Maklumat', margin, y, contentW, totalInfoH);
    telemetry.sectionsRendered.push('Kad Maklumat');
    y += totalInfoH + 34;
  }

  // ==========================================================================
  // 4. KANDUNGAN PROGRAM (Ringkasan & Objektif + Aktiviti Utama — 2 Lajur)
  // ==========================================================================
  const hasSummary = hasValidValue(fields.ringkasan);
  const hasObj = hasValidValue(fields.objektif);
  const validActivities = (fields.aktivitiUtama || []).filter((a) => hasValidValue(a)).slice(0, 5);
  const validRoles = [
    hasValidValue(fields.penyelaras) ? `Penyelaras: ${fields.penyelaras}` : null,
    hasValidValue(fields.penceramah) ? `Penceramah: ${fields.penceramah}` : null,
    hasValidValue(fields.fasilitator) ? `Fasilitator: ${fields.fasilitator}` : null,
  ].filter(Boolean);

  if (hasSummary || hasObj || validActivities.length > 0) {
    const colGap = 36;
    const leftW = Math.round(contentW * 0.49);
    const rightW = contentW - leftW - colGap;
    const leftX = margin;
    const rightX = margin + leftW + colGap;

    // Kira ketinggian sebenar kedua-dua lajur supaya kad simetri & tiada bertindih
    ctx.font = `400 25px ${tpl.bodyFont}`;
    const summaryLines = hasSummary ? wrapLines(ctx, fields.ringkasan, leftW - 56, 6) : { lines: [], clipped: false };
    const objRawSentences = hasObj
      ? fields.objektif.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : [];
    const objWrapped = objRawSentences.map((s) => wrapLines(ctx, s, leftW - 86, 3));

    let leftContentH = 74;
    if (summaryLines.lines.length > 0) leftContentH += summaryLines.lines.length * 34 + 28;
    if (objWrapped.length > 0) {
      leftContentH += 42; // sublabel objektif
      objWrapped.forEach((o) => {
        leftContentH += o.lines.length * 33 + 12;
      });
    }

    const actWrapped = validActivities.map((act) => wrapLines(ctx, act, rightW - 102, 3));
    let rightContentH = 74;
    actWrapped.forEach((a) => {
      rightContentH += Math.max(46, a.lines.length * 33 + 16);
    });
    if (validRoles.length > 0) {
      rightContentH += 34 + validRoles.length * 30;
    }

    const sectionH = Math.min(730, Math.max(360, leftContentH + 34, rightContentH + 34));

    // Lajur Kiri: Ringkasan & Objektif
    ctx.fillStyle = palette.cardBg;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(leftX, y, leftW, sectionH, tpl.cardRadius);
    ctx.fill();
    ctx.stroke();

    let ly = y + 26;
    ly += drawSectionHeading(ctx, 'Ringkasan & Objektif', leftX + 28, ly, leftW - 56, palette, tpl.titleFont, tpl.headerStyle);

    if (summaryLines.lines.length > 0) {
      ctx.fillStyle = palette.text;
      ctx.font = `400 25px ${tpl.bodyFont}`;
      ctx.textBaseline = 'top';
      summaryLines.lines.forEach((ln) => {
        if (ly + 34 < y + sectionH - 18) {
          ctx.fillText(ln, leftX + 28, ly);
          ly += 34;
        }
      });
      ly += 18;
    }

    if (objWrapped.length > 0 && ly < y + sectionH - 55) {
      ctx.fillStyle = palette.orange;
      ctx.font = `800 22px ${tpl.bodyFont}`;
      ctx.fillText('OBJEKTIF PROGRAM', leftX + 28, ly);
      ly += 36;

      objWrapped.forEach((obj) => {
        if (ly + 32 >= y + sectionH - 14) return;
        ctx.fillStyle = palette.gold;
        ctx.beginPath();
        ctx.arc(leftX + 38, ly + 15, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.text;
        ctx.font = `400 24px ${tpl.bodyFont}`;
        obj.lines.forEach((ln) => {
          if (ly + 32 < y + sectionH - 14) {
            ctx.fillText(ln, leftX + 58, ly);
            ly += 32;
          }
        });
        ly += 10;
      });
    }

    // Lajur Kanan: Aktiviti Utama & Jawatankuasa
    ctx.fillStyle = palette.cardBg;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(rightX, y, rightW, sectionH, tpl.cardRadius);
    ctx.fill();
    ctx.stroke();

    let ry = y + 26;
    ry += drawSectionHeading(ctx, 'Aktiviti Utama', rightX + 28, ry, rightW - 56, palette, tpl.titleFont, tpl.headerStyle);

    actWrapped.forEach((act, idx) => {
      if (ry + 36 >= y + sectionH - (validRoles.length ? 110 : 18)) return;
      // Lencana nombor aktiviti
      ctx.fillStyle = palette.navy;
      ctx.beginPath();
      ctx.roundRect(rightX + 28, ry + 2, 36, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 21px ${tpl.bodyFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), rightX + 46, ry + 21);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      ctx.fillStyle = palette.text;
      ctx.font = `400 24px ${tpl.bodyFont}`;
      act.lines.forEach((ln) => {
        ctx.fillText(ln, rightX + 78, ry + 2);
        ry += 32;
      });
      ry += 14;
    });

    // Jalur peranan (Penyelaras / Penceramah / Fasilitator) di bahagian bawah kad kanan
    if (validRoles.length > 0) {
      const rolesBoxH = validRoles.length * 30 + 24;
      const rolesY = y + sectionH - rolesBoxH - 18;
      if (rolesY > ry + 6) {
        ctx.fillStyle = palette.surface;
        ctx.beginPath();
        ctx.roundRect(rightX + 24, rolesY, rightW - 48, rolesBoxH, 12);
        ctx.fill();
        ctx.fillStyle = palette.navy;
        ctx.font = `600 21px ${tpl.bodyFont}`;
        validRoles.forEach((roleLine, idx) => {
          const rw = wrapLines(ctx, roleLine, rightW - 76, 1);
          ctx.fillText(rw.lines[0] || '', rightX + 38, rolesY + 14 + idx * 30);
        });
      }
    }

    registerBlock('Kandungan Program', margin, y, contentW, sectionH);
    telemetry.sectionsRendered.push('Kandungan Program');
    y += sectionH + 30;
  }

  // ==========================================================================
  // 5. KAD STATISTIK (3–5 angka penting dengan label jelas)
  // ==========================================================================
  const validStats = (fields.dataUtama || [])
    .filter((s) => hasValidValue(s?.nilai) && hasValidValue(s?.label))
    .slice(0, 5);

  if (validStats.length > 0) {
    const statCount = validStats.length;
    const statGap = 20;
    const statW = (contentW - statGap * (statCount - 1)) / statCount;
    const statH = 186;

    validStats.forEach((stat, idx) => {
      const sx = margin + idx * (statW + statGap);
      const isHighlight = tpl.headerStyle === 'infographic-bold' || idx === 0;

      ctx.save();
      ctx.fillStyle = isHighlight ? palette.navy : palette.cardBg;
      ctx.strokeStyle = isHighlight ? palette.gold : palette.border;
      ctx.lineWidth = isHighlight ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(sx, y, statW, statH, 18);
      ctx.fill();
      ctx.stroke();

      // Garisan aksen atas
      ctx.fillStyle = idx % 2 === 0 ? palette.orange : palette.gold;
      ctx.beginPath();
      ctx.roundRect(sx + 24, y + 18, 64, 8, 4);
      ctx.fill();

      // Nilai angka besar
      const valStr = String(stat.nilai).trim();
      let numFont = valStr.length > 10 ? 40 : 54;
      ctx.font = `900 ${numFont}px ${tpl.bodyFont}`;
      while (ctx.measureText(valStr).width > statW - 44 && numFont > 28) {
        numFont -= 4;
        ctx.font = `900 ${numFont}px ${tpl.bodyFont}`;
      }
      ctx.fillStyle = isHighlight ? '#FFFFFF' : palette.navy;
      ctx.textBaseline = 'top';
      ctx.fillText(valStr, sx + 24, y + 40);

      // Label statistik
      ctx.fillStyle = isHighlight ? 'rgba(255,255,255,0.85)' : palette.muted;
      ctx.font = `700 22px ${tpl.bodyFont}`;
      const lblWrap = wrapLines(ctx, stat.label, statW - 44, 2);
      lblWrap.lines.forEach((ln, li) => {
        ctx.fillText(ln, sx + 24, y + 114 + li * 27);
      });
      ctx.restore();
    });

    registerBlock('Kad Statistik', margin, y, contentW, statH);
    telemetry.sectionsRendered.push('Kad Statistik');
    y += statH + 30;
  }

  // ==========================================================================
  // 6. IMPAK PROGRAM
  // ==========================================================================
  if (hasValidValue(fields.impak)) {
    ctx.font = `400 25px ${tpl.bodyFont}`;
    const impWrap = wrapLines(ctx, fields.impak, contentW - 84, 3);
    const impH = 88 + impWrap.lines.length * 34;

    ctx.fillStyle = palette.surface;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(margin, y, contentW, impH, tpl.cardRadius);
    ctx.fill();
    ctx.stroke();

    // Bar emas sebelah kiri
    ctx.fillStyle = palette.gold;
    ctx.beginPath();
    ctx.roundRect(margin, y, 16, impH, [tpl.cardRadius, 0, 0, tpl.cardRadius]);
    ctx.fill();

    drawSectionHeading(ctx, 'Impak Program', margin + 40, y + 20, contentW - 80, palette, tpl.titleFont, tpl.headerStyle);

    ctx.fillStyle = palette.text;
    ctx.font = `400 25px ${tpl.bodyFont}`;
    ctx.textBaseline = 'top';
    impWrap.lines.forEach((ln, li) => {
      ctx.fillText(ln, margin + 40, y + 76 + li * 34);
    });
    if (impWrap.clipped) telemetry.clippedBlocks.push('Impak Program');

    registerBlock('Impak Program', margin, y, contentW, impH);
    telemetry.sectionsRendered.push('Impak Program');
    y += impH + 28;
  }

  // ==========================================================================
  // 7. GALERI GAMBAR (2–3 gambar sokongan) + 8. RUMUSAN & TINDAKAN SUSULAN
  // Kira ruang baki secara dinamik supaya semua muat dengan sempurna pada 1 halaman A4
  // ==========================================================================
  const hasRumusan = hasValidValue(fields.rumusan);
  const rumusanH = hasRumusan ? 168 : 0;
  const gapBeforeRumusan = hasRumusan ? 26 : 0;
  const availableForGallery = maxContentBottom - y - rumusanH - gapBeforeRumusan - 18;

  if (supportImgs.length > 0 && availableForGallery >= 200) {
    const galHeaderH = 54;
    const photoH = Math.min(350, Math.max(180, availableForGallery - galHeaderH - 12));
    const galGap = 24;
    const count = supportImgs.length;
    const photoW = (contentW - galGap * (count - 1)) / count;

    drawSectionHeading(ctx, 'Galeri Aktiviti', margin, y, contentW, palette, tpl.titleFont, tpl.headerStyle);
    const py = y + galHeaderH;

    supportImgs.forEach((item, idx) => {
      const px = margin + idx * (photoW + galGap);
      const crop = project.media?.crops?.[item.file.id] || null;

      ctx.save();
      ctx.shadowColor = 'rgba(15,39,71,0.1)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(px, py, photoW, photoH, 16);
      ctx.fill();
      ctx.restore();

      drawCroppedImage(ctx, item.img, px, py, photoW, photoH, crop, 16);

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px, py, photoW, photoH, 16);
      ctx.stroke();

      telemetry.imageSlots.push({
        role: `Gambar Sokongan #${idx + 1}`,
        fileName: item.file.name,
        naturalWidth: item.img.naturalWidth,
        naturalHeight: item.img.naturalHeight,
        slotWidth: Math.round(photoW),
        slotHeight: Math.round(photoH),
      });
    });

    const totalGalH = galHeaderH + photoH;
    registerBlock('Galeri Gambar', margin, y, contentW, totalGalH);
    telemetry.sectionsRendered.push('Galeri Gambar');
    y += totalGalH + 28;
  }

  // ==========================================================================
  // 8. RUMUSAN DAN TINDAKAN SUSULAN (Maksimum 30 patah perkataan)
  // ==========================================================================
  if (hasRumusan) {
    const boxY = Math.min(y, maxContentBottom - rumusanH - 10);
    ctx.fillStyle = palette.navy;
    ctx.beginPath();
    ctx.roundRect(margin, boxY, contentW, rumusanH, tpl.cardRadius);
    ctx.fill();

    // Aksen emas atas
    ctx.fillStyle = palette.gold;
    ctx.beginPath();
    ctx.roundRect(margin + 36, boxY + 22, 10, rumusanH - 44, 5);
    ctx.fill();

    ctx.fillStyle = '#F5D680';
    ctx.font = `800 22px ${tpl.bodyFont}`;
    ctx.textBaseline = 'top';
    ctx.fillText('RUMUSAN & TINDAKAN SUSULAN', margin + 66, boxY + 24);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `500 26px ${tpl.bodyFont}`;
    const rumWrap = wrapLines(ctx, fields.rumusan, contentW - 104, 3);
    rumWrap.lines.forEach((ln, li) => {
      ctx.fillText(ln, margin + 66, boxY + 60 + li * 34);
    });
    if (rumWrap.clipped) telemetry.clippedBlocks.push('Rumusan & Tindakan Susulan');

    registerBlock('Rumusan & Tindakan Susulan', margin, boxY, contentW, rumusanH);
    telemetry.sectionsRendered.push('Rumusan & Tindakan Susulan');
  }

  // ==========================================================================
  // 9. KREDIT PENYEDIA (Disediakan oleh: [NAMA / UNIT / SEKOLAH])
  // ==========================================================================
  const footerY = A4_HEIGHT - footerReservedH + 14;
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(margin, footerY);
  ctx.lineTo(A4_WIDTH - margin, footerY);
  ctx.stroke();

  const creditText = hasValidValue(fields.kreditPenyedia)
    ? `Disediakan oleh: ${fields.kreditPenyedia}`
    : hasValidValue(fields.penganjur)
    ? `Disediakan oleh: ${fields.penganjur}`
    : 'Disediakan oleh: Unit Dokumentasi Program Pendidikan';

  ctx.fillStyle = palette.navy;
  ctx.font = `700 25px ${tpl.bodyFont}`;
  ctx.textBaseline = 'top';
  const creditWrap = wrapLines(ctx, creditText, contentW - 360, 1);
  ctx.fillText(creditWrap.lines[0] || '', margin, footerY + 26);

  ctx.fillStyle = palette.muted;
  ctx.font = `600 21px ${tpl.bodyFont}`;
  ctx.textAlign = 'right';
  ctx.fillText('OPR PREMIUM AI • A4 Potret (300 DPI)', A4_WIDTH - margin, footerY + 28);
  ctx.textAlign = 'left';

  registerBlock('Kredit Penyedia', margin, footerY, contentW, 86);
  telemetry.sectionsRendered.push('Kredit Penyedia');

  return { canvas, telemetry };
}
