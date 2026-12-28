# OPR PREMIUM AI
### Intelligent One Page Report Generator for Educational Programmes

Aplikasi web penuh berbahasa Melayu untuk membantu guru, penyelaras program dan pentadbir sekolah menghasilkan **One Page Report (OPR)** format **A4 potret (210 × 297 mm, 300 DPI)** secara tepat, seragam dan sedia cetak — berjalan terus di Windows tanpa memerlukan pemasangan Node.js atau Python.

## Cara Menjalankan Aplikasi

1. **Cara Pantas:** Klik dua kali pada fail `start-opr.bat` — pelayan tempatan akan bermula dan pelayar web akan membuka `http://127.0.0.1:8790/`.
2. **Melalui PowerShell:**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\start-server.ps1 -Port 8790
   ```
   Kemudian layari `http://127.0.0.1:8790/`.

## Ringkasan 11 Modul Lengkap

1. **Dashboard** — Statistik jumlah OPR, status projek terkini, butang *MULA CIPTA OPR*, *SEJARAH OPR* dan *PANDUAN PENGGUNA*.
2. **Muat Naik Dokumen** — Sokongan berbilang fail (`PDF`, `DOCX`, `DOC`, `JPG`, `JPEG`, `PNG`) merentas 8 kategori dokumen, fungsi buang/ganti, lihat teks diekstrak, serta penjana contoh dokumen binari sebenar untuk ujian.
3. **Analisis Dokumen AI** — Pengekstrakan 16 medan fakta tepat tanpa andaian, pemisahan peranan (Penyelaras/Penceramah/Fasilitator), pemisahan sasaran vs kehadiran sebenar, penandaan `[DATA DIPERLUKAN]` dan pengesanan konflik antara dokumen `[PERLU PENGESAHAN]`. Menyokong Enjin Tempatan (100% luar talian) dan pilihan Google Gemini API.
4. **Semakan & Pengesahan Pengguna** — Borang boleh sunting 7 seksyen (A–G), penyelesai konflik satu klik, fungsi *Jana Semula Ringkasan*, dan gerbang wajib *SAHKAN MAKLUMAT*.
5. **Pengurusan Gambar** — Galeri thumbnail, pilih 1 gambar utama & 2–3 gambar sokongan, susun semula kedudukan, ganti/buang dan pemangkasan bingkai tanpa mengubah identiti peserta.
6. **Pengurusan Logo** — Mengekalkan fail logo rasmi 100% asal tanpa herotan atau perubahan warna, atau menyediakan ruang segi empat kosong di kiri atas jika tiada logo.
7. **Pemilihan Reka Bentuk** — 5 templat profesional (*Premium Editorial* sebagai lalai, *Corporate Modern*, *Minimalist Professional*, *Academic Report*, *Executive Infographic*) serta sokongan rujukan gaya visual contoh OPR tanpa menyalin kandungan.
8. **Penjanaan OPR Automatik** — Susun atur A4 potret (210:297, 2480 × 3508 px @ 300 DPI) satu halaman tunggal dengan semua 9 bahagian wajib dan penapisan automatik medan `[DATA DIPERLUKAN]`.
9. **Semakan Kualiti Automatik** — Audit 12 kriteria (ejaan BM, nama, peranan, tarikh/masa, tempat, statistik, keselarasan sumber, logo, gambar, pertindihan teks, margin A4, resolusi imej).
10. **Eksport & Muat Turun** — Eksport PNG 300 DPI dan PDF A4 satu halaman sedia cetak, bersama butang *KEMBALI KE EDITOR* dan *CIPTA OPR BAHARU*.
11. **Sejarah & Pengurusan Projek** — Storan IndexedDB berasingan bagi setiap projek dengan fungsi buka semula, namakan semula, kemas kini, padam dengan pengesahan dan muat turun semula PNG/PDF.
