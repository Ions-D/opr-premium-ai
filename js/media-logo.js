/**
 * ============================================================================
 * OPR PREMIUM AI — Modul 5 & 6: Pengurusan Gambar & Logo Rasmi
 * Peraturan Integriti:
 * - Gambar aktiviti tidak dimanipulasi identiti/wajah/pakaian; hanya pangkas bingkai (crop)
 * - Logo rasmi 100% asli (tiada lukis semula, tiada ubah warna, tiada herot nisbah)
 * - Jika logo tiada/gagal dimuat, sistem sediakan ruang segi empat kosong di kiri atas
 * - Contoh OPR digunakan sebagai rujukan gaya visual sahaja (tidak salin kandungan)
 * ============================================================================
 */

export function getActivityImages(project) {
  return (project.files || []).filter((f) => f.category === 'gambar' && f.dataUrl);
}

export function getLogoFile(project) {
  if (project.logoFileId) {
    const exact = (project.files || []).find((f) => f.id === project.logoFileId && f.dataUrl);
    if (exact) return exact;
  }
  return (project.files || []).find((f) => f.category === 'logo' && f.dataUrl) || null;
}

export function getReferenceFile(project) {
  if (project.referenceFileId) {
    const exact = (project.files || []).find((f) => f.id === project.referenceFileId);
    if (exact) return exact;
  }
  return (project.files || []).find((f) => f.category === 'contoh_opr') || null;
}

/**
 * Selaraskan pilihan gambar utama (1) & sokongan (2–3) secara pintar selepas muat naik/buang.
 * Keutamaan gambar utama: resolusi tertinggi & nisbah landskap sesuai untuk banner OPR.
 */
export function syncMediaSelections(project) {
  const photos = getActivityImages(project);
  const validIds = new Set(photos.map((p) => p.id));

  if (!project.media) {
    project.media = { heroImageId: null, supportImageIds: [], crops: {} };
  }

  // Buang ID yang sudah tiada
  if (project.media.heroImageId && !validIds.has(project.media.heroImageId)) {
    project.media.heroImageId = null;
  }
  project.media.supportImageIds = (project.media.supportImageIds || []).filter(
    (id) => validIds.has(id) && id !== project.media.heroImageId
  );

  // Pilih gambar utama secara automatik jika belum dipilih
  if (!project.media.heroImageId && photos.length > 0) {
    const scored = [...photos].sort((a, b) => scoreHeroCandidate(b) - scoreHeroCandidate(a));
    project.media.heroImageId = scored[0].id;
  }

  // Pastikan 2–3 gambar sokongan dipilih jika mencukupi
  if (project.media.supportImageIds.length === 0 && photos.length > 1) {
    const others = photos.filter((p) => p.id !== project.media.heroImageId);
    project.media.supportImageIds = others.slice(0, 3).map((p) => p.id);
  }

  // Selaraskan logo rasmi
  const logo = (project.files || []).find((f) => f.category === 'logo' && f.dataUrl);
  project.logoFileId = logo ? logo.id : null;

  // Selaraskan rujukan contoh OPR
  const ref = (project.files || []).find((f) => f.category === 'contoh_opr');
  project.referenceFileId = ref ? ref.id : null;

  return project;
}

function scoreHeroCandidate(photo) {
  const w = photo.width || 800;
  const h = photo.height || 600;
  const aspect = w / Math.max(h, 1);
  // Gambar landskap (nisbah 1.3–1.9) dan resolusi tinggi lebih sesuai sebagai gambar utama A4
  const aspectBonus = aspect >= 1.25 && aspect <= 2.0 ? 200000 : 0;
  const nameBonus = /utama|hero|bengkel|aktiviti|1/i.test(photo.name) ? 150000 : 0;
  return w * h + aspectBonus + nameBonus;
}

export function setHeroImage(project, imageId) {
  project.media.heroImageId = imageId;
  project.media.supportImageIds = (project.media.supportImageIds || []).filter((id) => id !== imageId);
  return project;
}

export function toggleSupportImage(project, imageId) {
  if (project.media.heroImageId === imageId) return { ok: false, reason: 'Gambar ini sedang ditetapkan sebagai Gambar Utama.' };
  const list = [...(project.media.supportImageIds || [])];
  const idx = list.indexOf(imageId);
  if (idx >= 0) {
    list.splice(idx, 1);
    project.media.supportImageIds = list;
    return { ok: true, added: false };
  }
  if (list.length >= 3) {
    return { ok: false, reason: 'Maksimum 3 gambar sokongan dibenarkan untuk susun atur OPR yang kemas.' };
  }
  list.push(imageId);
  project.media.supportImageIds = list;
  return { ok: true, added: true };
}

export function moveSupportImage(project, imageId, direction) {
  const list = [...(project.media.supportImageIds || [])];
  const idx = list.indexOf(imageId);
  if (idx < 0) return false;
  const target = idx + direction;
  if (target < 0 || target >= list.length) return false;
  [list[idx], list[target]] = [list[target], list[idx]];
  project.media.supportImageIds = list;
  return true;
}

/**
 * Muatkan imej daripada Data URL ke objek HTMLImageElement.
 */
export function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuatkan fail imej.'));
    img.src = dataUrl;
  });
}

/**
 * Lukis imej dengan nisbah pangkas bukan-pemusnah (crop) pada konteks kanvas
 * sambil mengekalkan wajah, pakaian dan perkadaran tanpa herotan.
 */
export function drawCroppedImage(ctx, img, dx, dy, dw, dh, crop = null, radius = 0) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (crop && crop.w > 0.05 && crop.h > 0.05) {
    sx = Math.max(0, Math.min(iw - 1, crop.x * iw));
    sy = Math.max(0, Math.min(ih - 1, crop.y * ih));
    sw = Math.max(10, Math.min(iw - sx, crop.w * iw));
    sh = Math.max(10, Math.min(ih - sy, crop.h * ih));
  }

  // Sesuaikan nisbah aspek (center-cover) tanpa mengherotkan wajah atau bentuk asal
  const srcAspect = sw / sh;
  const dstAspect = dw / dh;
  let drawSx = sx;
  let drawSy = sy;
  let drawSw = sw;
  let drawSh = sh;

  if (srcAspect > dstAspect) {
    drawSw = sh * dstAspect;
    drawSx = sx + (sw - drawSw) / 2;
  } else {
    drawSh = sw / dstAspect;
    drawSy = sy + (sh - drawSh) / 2;
  }

  ctx.save();
  if (radius > 0) {
    ctx.beginPath();
    ctx.roundRect(dx, dy, dw, dh, radius);
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, drawSx, drawSy, drawSw, drawSh, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Lukis logo rasmi 100% asli (contain) tanpa herotan, tanpa ubah warna, tanpa lukis semula.
 * Jika logo tiada atau gagal dimuat, lukis ruang segi empat kosong di bahagian kiri atas.
 */
export function drawOfficialLogo(ctx, logoImg, boxX, boxY, boxW, boxH, onDarkBg = false) {
  if (!logoImg || !logoImg.naturalWidth || !logoImg.naturalHeight) {
    // Ruang segi empat kosong rasmi jika logo tiada
    ctx.save();
    ctx.strokeStyle = onDarkBg ? 'rgba(255,255,255,0.45)' : 'rgba(15,39,71,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(boxX + 4, boxY + 4, boxW - 8, boxH - 8);
    ctx.restore();
    return { status: 'placeholder', distorted: false };
  }

  const nw = logoImg.naturalWidth;
  const nh = logoImg.naturalHeight;
  const scale = Math.min(boxW / nw, boxH / nh);
  const rw = nw * scale;
  const rh = nh * scale;
  const rx = boxX + (boxW - rw) / 2;
  const ry = boxY + (boxH - rh) / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Lukis fail logo asal tanpa sebarang penapis, tanpa tint, tanpa herotan perkadaran
  ctx.drawImage(logoImg, rx, ry, rw, rh);
  ctx.restore();

  return {
    status: 'original',
    distorted: false,
    naturalWidth: nw,
    naturalHeight: nh,
    renderedWidth: Math.round(rw),
    renderedHeight: Math.round(rh),
  };
}

/**
 * Analisis rujukan gaya visual sahaja daripada contoh OPR (warna dominan/aksen)
 * tanpa menyalin teks atau kandungan program daripadanya.
 */
export async function extractVisualStyleHint(referenceFile) {
  if (!referenceFile || !referenceFile.dataUrl || referenceFile.ext === 'pdf') {
    return null;
  }
  try {
    const img = await loadImageElement(referenceFile.dataUrl);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 64, 64);
    const data = ctx.getImageData(0, 0, 64, 64).data;

    let darkR = 15, darkG = 39, darkB = 71, darkCount = 0;
    let vividR = 232, vividG = 106, vividB = 23, vividScoreMax = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 180) continue;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = max === 0 ? 0 : (max - min) / max;

      if (lum > 20 && lum < 115 && sat > 0.2) {
        darkR = (darkR * darkCount + r) / (darkCount + 1);
        darkG = (darkG * darkCount + g) / (darkCount + 1);
        darkB = (darkB * darkCount + b) / (darkCount + 1);
        darkCount++;
      }
      const vividScore = sat * (1 - Math.abs(lum - 135) / 150);
      if (vividScore > vividScoreMax && sat > 0.45 && lum > 70 && lum < 215) {
        vividScoreMax = vividScore;
        vividR = r;
        vividG = g;
        vividB = b;
      }
    }

    const toHex = (r, g, b) =>
      '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

    return {
      primary: darkCount > 5 ? toHex(darkR, darkG, darkB) : '#0F2747',
      accent: vividScoreMax > 0.35 ? toHex(vividR, vividG, vividB) : '#E86A17',
      sourceName: referenceFile.name,
    };
  } catch {
    return null;
  }
}
