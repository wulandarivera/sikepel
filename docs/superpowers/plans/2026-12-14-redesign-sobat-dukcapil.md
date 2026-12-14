# Redesain Tampilan Gaya Sobat Dukcapil: Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Semua layar SIKEPEL memakai bahasa visual Sobat Dukcapil Kota Tangerang (sidebar tetap ada), dengan isi, alur, dan logika yang tidak berubah.

**Architecture:** Token desain baru (warna, huruf, bentuk) di `:root` pada `src/app/globals.css`, Anek Latin lewat `next/font/google`, dan kerangka aplikasi di `workspace.tsx` yang ditata ulang. Halaman-halaman lalu di-restyle bertahap. Dua komponen kecil (`SidebarUser`, `ServiceStatCard`) dipisah ke file sendiri supaya bisa diuji dengan `renderToStaticMarkup`. Tampilan diverifikasi dengan satu skrip Playwright baru yang memotret setiap layar di 1440px dan 375px.

**Tech Stack:** Next.js 16 (App Router), React 19, CSS biasa di `globals.css` (Tailwind v4 di-import tetapi hampir tidak dipakai), lucide-react, Radix Dialog, `node:test` lewat `tsx`, Playwright dengan Edge.

**Spec:** `docs/superpowers/specs/2026-12-14-redesign-sobat-dukcapil-design.md`

## Global Constraints

- Branch kerja `feature/redesign-sobat-dukcapil`. Jangan merge ke `main`, dan jangan push tanpa izin pemilik.
- Token warna, persis seperti tertulis: `--navy-950:#081631`, `--navy-900:#0a1a3a`, `--navy-800:#0e2a5c`, `--blue:#2352a1`, `--green:#57b33e`, `--green-soft:#e6f4e1`, `--amber:#f5a524`, `--ink:#0e121d`, `--slate:#4d5765`, `--muted:#7b8594`, `--line:#e0e6ef`, `--soft:#ecf2fc`. Titik pola latar `#c7d4ec`, jarak 16px.
- Huruf Anek Latin dengan berat 400 sampai 800, disajikan sendiri lewat `next/font`. Tidak boleh ada permintaan ke `fonts.googleapis.com` atau `fonts.gstatic.com` saat aplikasi berjalan.
- Bentuk: kartu bersudut 18px dengan bayangan `0 10px 26px -18px #0e2a5c40`. Panel ringkasan bersudut 22px dan menumpang 60px. Tombol bersudut 12 sampai 14px. Input bersudut 12px dengan tinggi sekitar 44px.
- Teks `--amber` hanya boleh di atas latar gelap.
- Tidak boleh ada emoji di UI, komentar, atau pesan commit.
- Logo, maskot, dan ilustrasi Sobat Dukcapil tidak boleh dipakai. Merek memakai `public/assets/icon.webp` yang sudah ada.
- Tidak boleh mengubah API, query, validasi, isi formulir, template DOCX, atau alur.
- Nama aksesibel heading dan tombol yang dipakai skrip `scripts/browser-*.mjs` tidak boleh berubah. Titik penutup judul di-render dalam `<span aria-hidden="true">`.
- Perubahan `package.json` yang belum di-commit (hostname `0.0.0.0`) bukan milik pekerjaan ini. Jangan ikut di-stage. Selalu `git add` per path.
- Setiap commit harus lolos `npm test`, `npm run typecheck`, dan `npm run build`.

## Review Focus

1. **Layar 375px:** halaman tidak boleh bergeser ke samping. Tabel lebar harus bergulir di dalam kontainernya sendiri. Diuji di `scripts/browser-redesign-check.mjs` untuk setiap layar (Task 2, lalu diperluas di Task 4 sampai 8).
2. **Nama panjang:** "Keterangan Belum Memiliki Rumah", "Surat Pengantar Nikah (N1)", dan nama kelurahan panjang di pemilih Super Admin harus terbungkus rapi tanpa terpotong atau meluber. Diuji di skrip browser pada dashboard dan topbar (Task 3, Task 2).
3. **Fokus keyboard di latar gelap:** cincin fokus harus terlihat di sidebar dan pita biru. Diuji dengan test CSS (Task 1) dan skrip browser yang menekan Tab ke tautan menu pertama (Task 2).
4. **Nama heading tidak berubah:** `getByRole("heading", { name: "Dashboard", exact: true })` tetap cocok, dan "Pelayanan selesai." tidak mendapat titik ganda. Diuji di `tests/shell-ui.test.ts` (Task 2).
5. **Tanpa internet saat berjalan:** tidak ada permintaan jaringan ke Google Fonts. Diuji di skrip browser (Task 1 dan Task 2).

---

### Task 1: Token desain, huruf, dan komponen dasar

**Files:**
- Modify: `src/app/layout.tsx`, `src/app/globals.css` (blok `:root`, `body`, `h1` sampai `h3`, `.button*`, `.card*`, input/select/textarea, `table`, `.pill*`, aturan `:focus-visible`)
- Test: `tests/design-system.test.ts` (baru)

**Interfaces:**
- Produces: variabel CSS di Global Constraints, ditambah `--font-sans: var(--font-anek), system-ui, sans-serif`, `--radius-card:18px`, `--radius-panel:22px`, `--radius-control:12px`, `--shadow-card:0 10px 26px -18px #0e2a5c40`, `--shadow-panel:0 18px 40px -20px #0e2a5c55`. Variabel huruf dari `next/font` bernama `--font-anek`. Kelas yang ada (`.button`, `.button-outline`, `.button-ghost`, `.button-danger`, `.card`, `.pill-*`) tetap dengan nama yang sama.

- [ ] **Step 1: Siapkan lingkungan pemeriksaan.** Jalankan `npm run setup` kalau `.data/` belum ada, lalu jalankan `npm run dev` di latar belakang. Ambil tangkapan layar "sebelum" lewat `node scripts/browser-check.mjs` (hasilnya di `reference/verification/`, yang di-ignore Git). Hasil yang diharapkan: semua baris PASS.
- [ ] **Step 2: Tulis test yang gagal** di `tests/design-system.test.ts`. Test ini membaca `src/app/globals.css` sebagai teks.
  - `test('root declares every Sobat Dukcapil token with exact values')`: untuk setiap pasangan di Global Constraints, `assert.match(rootBlock, new RegExp(name + '\\s*:\\s*' + value, 'i'))`.
  - `test('body uses the Anek font variable, not Arial')`: aturan `body` memuat `font-family: var(--font-sans)` dan tidak memuat `Arial`.
  - `test('focus ring stays visible on dark surfaces')`: ada aturan yang selektornya memuat `.sidebar` dan `:focus-visible`, dengan `outline` yang tidak `none`.
  - `test('layout loads Anek Latin through next/font')`: `src/app/layout.tsx` memuat `from "next/font/google"`, `Anek_Latin(` dan `variable: "--font-anek"`.
- [ ] **Step 3: Jalankan test, pastikan gagal.** Jalankan `npx tsx --test tests/design-system.test.ts`. Hasil yang diharapkan: 4 FAIL.
- [ ] **Step 4: Implementasikan.**
  - Di `layout.tsx`, tambahkan `const anek = Anek_Latin({ subsets: ["latin"], weight: ["400","500","600","700","800"], variable: "--font-anek", display: "swap" })`, lalu pasang `className={anek.variable}` pada `<html>`. Baca `node_modules/next/dist/docs/app/api-reference/components/font.md` terlebih dahulu.
  - Di `globals.css`, ganti blok `:root` lama (`--navy`, `--ink`, `--muted`, `--blue`, `--teal`, `--line`, `--bg`, `--radius`) dengan token baru. Nama lama yang masih dipakai di file dipetakan sementara ke token baru (misalnya `--bg: var(--soft)`) supaya layar yang belum di-restyle tidak rusak. Pemetaan ini dihapus di Task 9.
  - Restyle `.button*`, `.card*`, kontrol formulir, `table`, `.pill-*`, dan `:focus-visible` sesuai bentuk di Global Constraints. Tombol default memakai `--blue`. Kelas baru `.button-primary-action` memakai `--green`, untuk aksi utama halaman.
- [ ] **Step 5: Jalankan semua test.** Jalankan `npm test`. Hasil yang diharapkan: 51 PASS (47 lama ditambah 4 baru).
- [ ] **Step 6: Typecheck dan build.** Jalankan `npm run typecheck` dan `npm run build`. Keduanya harus berhasil. Kalau build gagal mengunduh huruf karena tidak ada internet, berhenti dan laporkan. Jangan beralih ke `<link>` Google Fonts.
- [ ] **Step 7: Commit.** Jalankan `git add -- src/app/layout.tsx src/app/globals.css tests/design-system.test.ts`, lalu `git commit -m "style: add Sobat Dukcapil design tokens and Anek Latin font"` dengan isi pesan yang menyebut verifikasinya.

### Task 2: Kerangka aplikasi (sidebar, pita biru, PageHeader) dan skrip pemeriksaan visual

**Files:**
- Create: `src/components/shell-parts.tsx`, `scripts/browser-redesign-check.mjs`
- Modify: `src/components/workspace.tsx`, `src/components/common.tsx` (`PageHeader`), `src/app/globals.css` (bagian `.app-shell`, `.sidebar*`, `.nav-*`, `.topbar*`, `.tenant-chip`, `.content`, `.page-header`, `.eyebrow`, `.mobile-*`), `package.json` (hanya script `test:redesign`, di-stage dengan `git add -p` supaya perubahan hostname tidak ikut)
- Test: `tests/shell-ui.test.ts` (baru)

**Interfaces:**
- Produces: `export function SidebarUser({ name, roleLabel, onLogout }: { name: string; roleLabel: string; onLogout: () => void }): JSX.Element`, yang me-render `<Link href="/app/profil" className="sidebar-user">` berisi avatar inisial, nama, dan peran, ditambah `<button aria-label="Keluar" className="sidebar-logout">`. Juga `export function initials(name: string): string` (dua huruf awal kata pertama, kapital). Keduanya di `shell-parts.tsx`.
- Produces: `PageHeader` me-render `<h1>{title}{needsStop && <span aria-hidden="true" className="title-stop">.</span>}</h1>`, dengan `needsStop = !/[.?!]$/.test(title)`. Props tidak berubah.
- Produces: `scripts/browser-redesign-check.mjs`, dijalankan dengan `npm run test:redesign`. Skrip ini menerima daftar layar `[{ name, path, heading }]` dan, untuk setiap layar di viewport 1440x1050 dan 375x812:
  - menunggu heading muncul;
  - memotret ke `reference/verification/redesign/<name>-<width>.png`;
  - memastikan `document.documentElement.scrollWidth <= innerWidth`;
  - memastikan font yang dihitung untuk `body` memuat `Anek`;
  - memastikan tidak ada `pageerror`;
  - memastikan tidak ada permintaan ke `fonts.googleapis.com` atau `fonts.gstatic.com`.

  Daftar awalnya hanya `dashboard` (`/app/dashboard`, heading "Dashboard"). Task 4 sampai 8 menambah entri.

- [ ] **Step 1: Tulis test yang gagal** di `tests/shell-ui.test.ts`, mengikuti pola `tests/setup-ui.test.ts` (render dengan `renderToStaticMarkup`).
  - `PageHeader({title:"Dashboard"})` menghasilkan `<h1>Dashboard<span aria-hidden="true" class="title-stop">.</span></h1>`.
  - `PageHeader({title:"Pelayanan selesai."})` tidak mengandung `title-stop`.
  - `SidebarUser({name:"Budi Santoso", roleLabel:"Operator", onLogout(){}})` mengandung `href="/app/profil"`, `Budi Santoso`, `Operator`, `aria-label="Keluar"`, dan inisial `BS`.
  - `initials("siti")` sama dengan `"S"`, dan `initials("Ahmad Maulana Yusuf")` sama dengan `"AM"`.
- [ ] **Step 2: Jalankan test, pastikan gagal.** Jalankan `npx tsx --test tests/shell-ui.test.ts`. Hasil yang diharapkan: FAIL karena modul `shell-parts` belum ada dan `title-stop` tidak ditemukan.
- [ ] **Step 3: Implementasikan `shell-parts.tsx` dan ubah `PageHeader`** sesuai Interfaces.
- [ ] **Step 4: Tata ulang `workspace.tsx`.**
  - Label kelompok menu menjadi "Menu utama" dan "Administrasi".
  - `sidebar-footer` (slogan) diganti `<SidebarUser ... onLogout={logout} />` dengan handler keluar yang sekarang dipakai `topbar-logout`.
  - `top-user` dan `topbar-logout` dihapus dari topbar.
  - `<small>` subjudul di `topbar-title` dihapus.
  - Logika pemilih kelurahan dan teks `Pemerintah {city}` tetap seperti sekarang.
- [ ] **Step 5: Restyle CSS kerangka** sesuai spec bagian 6.
  - Sidebar selebar 264px dengan gradien `--navy-950` ke `--navy-900` dan tekstur gradien bersudut. Menu aktif berupa pil putih dengan teks `--navy-800` dan ikon `--green`.
  - `.topbar` dan bagian atas `.content` membentuk pita biru `--navy-800` bertekstur. Topbar menjadi bilah pil transparan (`#ffffff12`, garis `#ffffff22`).
  - `.page-header` tampil di atas pita: judul 46px dengan berat 800 (30px di bawah 980px) dan deskripsi `--amber`.
  - Konten setelah `.page-header` berada di latar `--soft` bertitik.
  - Di bawah 980px, sidebar menjadi laci dengan `.mobile-shade`.
- [ ] **Step 6: Jalankan test unit.** Jalankan `npm test`. Hasil yang diharapkan: semua PASS.
- [ ] **Step 7: Tulis `scripts/browser-redesign-check.mjs`** dan tambahkan `"test:redesign": "node scripts/browser-redesign-check.mjs"`. Tambahkan juga dua pemeriksaan kerangka:
  - setelah login, tekan Tab sampai tautan "Dashboard" di sidebar terfokus, lalu pastikan `outline-style` yang dihitung bukan `none`;
  - di 375px, klik "Buka navigasi", lalu pastikan `.sidebar.open` terlihat dan `SidebarUser` ada di dalamnya.
  
  Login sebagai `admin` (Super Admin) dan pilih kelurahan dengan nama terpanjang, lalu pastikan `.tenant-chip` tidak meluber (`scrollWidth <= clientWidth + 1`).
- [ ] **Step 8: Jalankan pemeriksaan browser.** Dengan `npm run dev` berjalan, jalankan `npm run test:redesign` dan `node scripts/browser-check.mjs`. Hasil yang diharapkan: semua PASS. Buka foto `dashboard-1440.png` dan `dashboard-375.png`, lalu bandingkan dengan mockup acuan.
- [ ] **Step 9: Typecheck, build, dan commit.** Jalankan `git add -- src/components/shell-parts.tsx src/components/workspace.tsx src/components/common.tsx src/app/globals.css tests/shell-ui.test.ts scripts/browser-redesign-check.mjs`, ditambah `git add -p package.json` (hanya baris `test:redesign`). Lalu commit dengan pesan `style: rebuild app shell in Sobat Dukcapil style`.

### Task 3: Dashboard dan kartu per jenis layanan

**Files:**
- Create: `src/components/service-stat-card.tsx`
- Modify: `src/components/dashboard.tsx`, `src/app/globals.css` (bagian `.stat-card`, `.services-stats-grid`, `.service-stat-*`, `.dashboard-*`, `.filter-*`, grafik)
- Test: `tests/service-stat-card.test.ts` (baru)

**Interfaces:**
- Produces: `export function ServiceStatCard({ service }: { service: { id: string; slug: string; name: string; code?: string | null; category?: string | null; count: number | string } }): JSX.Element`. Objek `serviceIcons` dan `serviceColors` pindah dari `dashboard.tsx` ke file ini, dan isinya tidak berubah.

- [ ] **Step 1: Tulis test yang gagal** di `tests/service-stat-card.test.ts`.
  - Kartu dengan `count: 0` mengandung `Belum ada surat`, kelas `zero-count`, kode `470`, dan kategori `Kependudukan`.
  - Kartu dengan `count: 12` mengandung `12 surat terbit` dan kelas `has-count`, tanpa karakter `●`.
  - Nama "Surat Keterangan Domisili" ditampilkan sebagai "Keterangan Domisili", dan atribut `title` memuat nama lengkap.
  - Tanpa `code`, kartu menampilkan `SURAT`. Tanpa `category`, kartu menampilkan `Pelayanan`.
- [ ] **Step 2: Jalankan test, pastikan gagal.** Jalankan `npx tsx --test tests/service-stat-card.test.ts`. Hasil yang diharapkan: FAIL karena modul belum ada.
- [ ] **Step 3: Pindahkan markup kartu** dari `dashboard.tsx` (blok `services-stats-grid`) ke `ServiceStatCard`.
  - Hapus `style={{...}}` di dalamnya. Ganti `● {count} surat terbit` menjadi `{count} surat terbit` dengan kelas `service-stat-ok`, dan ganti padding pil dengan kelas CSS.
  - Ikon tampil dalam lingkaran 46px.
  - Angka 32px dengan berat 800 berwarna `--navy-800`. Kartu `.zero-count` membuat angkanya berwarna `#c3ccdb`.
  - Pil kategori memakai palet: kependudukan biru, sosial hijau, usaha kuning (`#fff3dd` / `#a86400`), lainnya abu-abu.
- [ ] **Step 4: Restyle bagian lain dashboard.**
  - Kartu ringkasan menjadi satu panel putih (`--radius-panel`, `--shadow-panel`, `margin-top:-60px`) yang dibagi garis vertikal. Angkanya bergantian `--blue` dan `--green`.
  - Filter periode menjadi pil, dengan pil aktif berlatar `--navy-800`.
  - Batang grafik berwarna `--blue`, dan bulan berjalan `--green`.
  - Penanda bagian (garis dan titik `--amber`, teks `--green`) hanya untuk judul bagian "Surat per jenis layanan" dan bagian surat terbaru.
  - Ganti sisa `style={{...}}` berwarna hex di `dashboard.tsx` dengan kelas.
- [ ] **Step 5: Jalankan test unit.** Jalankan `npm test`. Hasil yang diharapkan: semua PASS.
- [ ] **Step 6: Tambah pemeriksaan browser.** Di `browser-redesign-check.mjs`, pastikan setiap `.service-stat-card` di dashboard 375px dan 1440px memenuhi `scrollWidth <= clientWidth + 1`, dan judul kartu tidak terpotong (`.service-stat-title` tidak memakai `text-overflow: ellipsis` yang menyembunyikan teks). Jalankan `npm run test:redesign`. Hasil yang diharapkan: PASS.
- [ ] **Step 7: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle dashboard and per-service cards`, dengan `git add` per path.

### Task 4: Login dan setup

**Files:**
- Modify: `src/components/login.tsx`, `src/app/login/page.tsx` bila perlu, `src/components/setup-wizard.tsx` (hanya kelas), `src/components/setup-wizard.module.css`, `src/app/globals.css` (bagian `.login-*`), `scripts/browser-redesign-check.mjs`
- Test: `tests/setup-ui.test.ts` dan `tests/setup-wizard-ui.test.ts` yang sudah ada harus tetap lolos tanpa diubah

- [ ] **Step 1: Tambah layar ke skrip browser.** Tambahkan pemeriksaan login (sebelum masuk, tunggu label "Username", lalu foto) dan setup (`/setup`, tunggu label "Token penyiapan", lalu foto) ke `browser-redesign-check.mjs`. Setup hanya bisa dibuka sebelum aktivasi. Kalau `/setup` mengalihkan ke login, skrip mencatat SKIP untuk setup dan tidak gagal. Jalankan skripnya. Hasil yang diharapkan: PASS untuk struktur, dengan foto yang masih bergaya lama sebagai pembanding.
- [ ] **Step 2: Restyle login.**
  - Panel merek (`h1` "SIKEPEL", tagline, dan `h2` yang ada) berada di pita `--navy-800` bertekstur, dengan tagline `--amber`. Ilustrasi `login-bg` tetap ada di panel ini pada lebar 980px ke atas.
  - Formulir berada di kartu putih, diberi judul baru `<h2>Masuk<span aria-hidden="true" className="title-stop">.</span></h2>` sesuai spec bagian 7. Input setinggi 44px, dan tombol `--blue` selebar penuh.
  - Ganti 8 `style={{...}}` di `login.tsx` dengan kelas.
  - Label "Username" dan "Kata sandi" serta nama tombol "Masuk" tidak berubah.
- [ ] **Step 3: Restyle setup.** Ubah `setup-wizard.module.css` ke token baru, tanpa mengubah markup atau teks.
- [ ] **Step 4: Verifikasi.** Jalankan `npm test`, `npm run test:redesign`, dan `node scripts/browser-check.mjs`. Hasil yang diharapkan: semua PASS. Periksa foto login dan setup di 375px dan 1440px.
- [ ] **Step 5: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle login and setup`.

### Task 5: Pelayanan surat dan persyaratan

**Files:**
- Modify: `src/components/service.tsx` (bagian alur pelayanan baru), `src/components/requirements.tsx`, `src/components/requirement-detail.tsx`, `src/components/pindah-members.tsx`, `src/app/globals.css` (bagian `.stepper*`, `.service-*`, `.letter-type-*`, `.requirements*`, `.preview-*`, `.form-*`), `scripts/browser-redesign-check.mjs`

- [ ] **Step 1: Tambah layar ke skrip browser:**
  - pilih jenis surat (`/app/pelayanan/baru/jenis-surat`);
  - formulir surat Keterangan Domisili setelah memilih penduduk contoh pertama;
  - pratinjau ("Preview Surat");
  - halaman selesai ("Pelayanan selesai.").

  Ikuti urutan klik di `scripts/browser-check.mjs`. Jalankan skripnya. Hasil yang diharapkan: PASS.
- [ ] **Step 2: Restyle.**
  - Penunjuk langkah memakai lingkaran bernomor (langkah aktif `--blue`, selesai `--green`) dengan garis penghubung `--line`.
  - Kartu jenis surat memakai pola kartu (ikon dalam lingkaran, kode, dan pil kategori yang sama dengan `ServiceStatCard`).
  - Formulir memakai kontrol dari Task 1.
  - Daftar persyaratan memakai pil status.
  - Tombol Terbitkan menjadi `.button-primary-action`.
  - Ganti 11 `style={{...}}` berwarna di `service.tsx` dan satu di setiap file persyaratan dengan kelas.
- [ ] **Step 3: Verifikasi.** Jalankan `npm test`, `npm run test:redesign`, `node scripts/browser-check.mjs`, `node scripts/requirements-browser-check.mjs`, dan `node scripts/browser-n1-check.mjs`. Hasil yang diharapkan: semua PASS.
- [ ] **Step 4: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle letter service flow and requirements`.

### Task 6: Data penduduk dan arsip

**Files:**
- Modify: `src/components/residents.tsx`, `src/components/service.tsx` (bagian `Archive`), `src/components/common.tsx` (`SearchBox`, `Pagination`, `Badge`), `src/app/globals.css` (bagian `.table-*`, `.search-*`, `.pagination*`, `.resident-*`, `.archive-*`), `scripts/browser-redesign-check.mjs`

- [ ] **Step 1: Tambah layar ke skrip browser:** daftar penduduk ("Data Penduduk"), detail satu penduduk, daftar arsip, dan detail satu surat arsip. Di 375px, pastikan setiap `.table-wrap` (atau kontainer tabel yang sekarang dipakai) memiliki `overflow-x` `auto` dan halaman tidak bergeser ke samping. Jalankan skripnya. Hasil yang diharapkan: PASS.
- [ ] **Step 2: Restyle.**
  - Tabel memakai kepala tabel `#f7f9fd` dengan teks `--muted` dan baris bergaris `#eef1f6`.
  - Nomor surat berwarna `--blue` dengan berat 700, `white-space: nowrap`, dan angka tabular.
  - `Badge` menjadi pil dengan warna status (draft `#fff3dd`/`#a86400`, proses `#e5edfb`/`--blue`, terbit `--green-soft`/`#2f7d1c`, batal `#fde8e8`/`#b42318`).
  - `SearchBox` dan `Pagination` memakai kontrol Task 1.
- [ ] **Step 3: Verifikasi.** Jalankan `npm test`, `npm run test:redesign`, `node scripts/browser-check.mjs`, dan `node scripts/missing-document-detail-browser-check.mjs`. Hasil yang diharapkan: semua PASS.
- [ ] **Step 4: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle residents and archive`.

### Task 7: Administrasi, template, editor template, laporan, dan audit

**Files:**
- Modify: `src/components/administration.tsx`, `src/components/template-editor-modal.tsx`, `src/components/dashboard.tsx` (bagian `Reports`), `src/app/globals.css` (bagian `.admin-*`, `.template-*`, `.editor-*`, `.report-*`, `.audit-*`), `scripts/browser-redesign-check.mjs`

- [ ] **Step 1: Tambah layar ke skrip browser.** Login sebagai `admin` dan tambahkan layar Template Global, Jenis Surat, Kelurahan, Pejabat, Pengguna, Laporan, Audit Log, dan Pengaturan, masing-masing dengan heading yang dipakai sekarang. Buka juga editor template untuk satu jenis surat, lalu pastikan dialognya terlihat dan bisa ditutup dengan Escape. Jalankan skripnya. Hasil yang diharapkan: PASS.
- [ ] **Step 2: Restyle.**
  - Ganti 14 `style={{...}}` di `administration.tsx` dan 2 di `template-editor-modal.tsx` dengan kelas.
  - Area pratinjau dokumen di editor template tetap memakai huruf "Times New Roman" dan latar putih, karena itu meniru surat.
  - Bilah alat dan panel editor memakai token baru.
- [ ] **Step 3: Verifikasi.** Jalankan `npm test`, `npm run test:redesign`, `node scripts/browser-template-delete-check.mjs`, dan `node scripts/requirements-editor-browser-check.mjs`. Hasil yang diharapkan: semua PASS.
- [ ] **Step 4: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle administration, templates, reports and audit`.

### Task 8: Penampil PDF, dialog, galat, kosong, dan notifikasi

**Files:**
- Modify: `src/components/pdf-viewer.tsx`, `src/components/ui/dialog.tsx` (hanya kelas), `src/components/common.tsx` (`Alert`, `Empty`, `Loading`), `src/app/error.tsx`, `src/app/globals.css` (bagian `.pdf-*`, `.dialog-*`, `.alert*`, `.empty*`, `.notification`, `.error-page`), `scripts/browser-redesign-check.mjs`

Tugas ini murni CSS dan kelas. Markup `Empty`, `Alert`, dan `Loading` tidak diubah, sehingga tidak ada test unit baru. Perilakunya dijaga oleh skrip browser di bawah dan test warna di Task 9.

- [ ] **Step 1: Restyle.**
  - Bilah alat penampil PDF berlatar putih dengan tombol bergaris tepi. Latar halaman PDF tetap abu-abu netral `#e9edf3`.
  - Dialog Radix memakai `--radius-panel`, overlay `#0a1a3a99`, dan judul berat 800.
  - `Alert` memakai warna status dari Task 6.
  - `Empty` memakai ikon dalam lingkaran 64px berlatar `--soft`.
  - Halaman galat memakai pita biru dengan judul bertitik.
- [ ] **Step 2: Verifikasi.** Jalankan `npm test`, lalu `npm run test:redesign` dengan tambahan layar pratinjau PDF dari alur Task 5 dan halaman kosong (arsip dengan filter tanpa hasil). Hasil yang diharapkan: semua PASS.
- [ ] **Step 3: Typecheck, build, dan commit.** Commit dengan pesan `style: restyle PDF viewer, dialogs and empty states`.

### Task 9: Pembersihan dan pemeriksaan akhir

**Files:**
- Modify: `src/app/globals.css`, file komponen yang masih memuat warna hex
- Test: `tests/design-system.test.ts` (tambahan)

- [ ] **Step 1: Tulis test yang gagal** di `tests/design-system.test.ts`.
  - `test('colors live only in tokens')`: di luar blok `:root`, `globals.css` tidak memuat warna hex, kecuali `#fff` dan `#ffffff`, nilai yang memuat alpha (8 digit) untuk overlay dan bayangan, serta isi blok yang selektornya memuat `template-preview` atau `doc-` (pratinjau dokumen).
  - `test('components carry no hardcoded hex colors')`: tidak ada `#[0-9a-fA-F]{3,8}\b` di `src/components/**/*.tsx`, kecuali `template-editor-modal.tsx` di dalam string HTML dokumen.
  - `test('legacy token aliases removed')`: `--teal` dan `--radius:` tidak lagi didefinisikan.
- [ ] **Step 2: Jalankan test, pastikan gagal.** Hasil yang diharapkan: FAIL, dengan daftar lokasi hex yang tersisa.
- [ ] **Step 3: Bersihkan.** Ganti setiap hex yang tersisa dengan token. Hapus alias token lama dari Task 1 dan aturan CSS yang tidak lagi dipakai (cek setiap kelas dengan `grep -r "<kelas>" src` sebelum menghapusnya).
- [ ] **Step 4: Pemeriksaan akhir.** Jalankan `npm test`, `npm run typecheck`, `npm run build`, `npm run test:redesign`, dan semua `node scripts/browser-*.mjs` yang dijalankan di Task 2 sampai 8. Hasil yang diharapkan: semua PASS. Periksa semua foto di `reference/verification/redesign/`.
- [ ] **Step 5: Commit.** Commit dengan pesan `style: remove legacy styles and hardcoded colors`. Laporkan kepada pemilik hash commit dan daftar foto. Jangan push tanpa izin.
