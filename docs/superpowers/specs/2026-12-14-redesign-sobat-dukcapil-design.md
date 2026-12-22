# Rancangan: Redesain tampilan SIKEPEL bergaya Sobat Dukcapil

Tanggal: 14 Desember 2026
Branch: `feature/redesign-sobat-dukcapil` (dibuat dari `feature/missing-document-detail`, atas izin pemilik)
Mockup acuan: `.superpowers/brainstorm/431-1797219414/content/gaya-sobat-dukcapil-sidebar-v3.html` (lokal, tidak ikut Git)

## 1. Maksud dan alasan

Pemilik menilai tampilan SIKEPEL sekarang "terlalu flat dan kurang profesional untuk aplikasi pemerintahan". Tiga arah desain buatan sendiri (formal, modern berlapis, identitas daerah) dan tiga arah lanjutan (meja layanan, lembar surat, konsol pencarian) ditolak. Arah gaya Dribbble (papan kanban gelap) juga dicoba lalu ditinggalkan. Pemilik memilih meniru bahasa visual situs resmi **Sobat Dukcapil Kota Tangerang** (https://sobatdukcapil.tangerangkota.go.id/), dengan **tetap memakai sidebar**, dan meminta **kartu jumlah surat per jenis layanan di dashboard dipertahankan**.

Tujuannya: SIKEPEL terasa satu keluarga dengan layanan digital Pemkot Tangerang. Kesan yang dicari: berdimensi, resmi, dan modern.

## 2. Sasaran, bukan sasaran, dan anti-sasaran

**Sasaran**
- Semua layar aplikasi (login, setup, kerangka aplikasi, dashboard, pelayanan surat, penduduk, arsip, laporan, administrasi, template, editor template, penampil PDF, profil, audit, halaman galat) memakai gaya baru secara konsisten.
- Kerangka aplikasi baru: sidebar biru gelap bertekstur, header konten biru dengan bilah pil, judul halaman tebal bertitik, dan latar konten biru muda bertitik.
- Kartu per jenis layanan di dashboard tetap ada, dengan isi, urutan, ikon, filter periode, dan total yang sama.
- Tampilan seluler tetap bisa dipakai: sidebar menjadi laci yang bisa dibuka-tutup.

**Bukan sasaran**
- Tidak mengubah logika, alur, API, database, validasi, atau isi formulir.
- Tidak menambah halaman atau fitur baru (papan kanban tidak dibuat).
- Tidak mengubah template surat DOCX atau PDF yang diterbitkan.
- Tidak mengerjakan Portal Mandiri warga (kodenya ada di branch lain).

**Anti-sasaran** (gagal walaupun secara teknis berjalan)
- Ada alur pelayanan yang rusak, atau satu dari 47 test gagal.
- Logo, maskot, atau ilustrasi Sobat Dukcapil disalin. Yang ditiru hanya gaya: warna, huruf, dan bentuk.
- Kontras teks di bawah WCAG AA, atau fokus keyboard tidak terlihat.
- Ada emoji di UI, komentar, atau laporan (aturan AGENTS.md).
- Tampilan setengah jadi: sebagian layar gaya baru, sebagian gaya lama, saat diserahkan.

## 3. Batasan

- Next.js 16 di repo ini punya perubahan besar dibanding versi lama. Baca `node_modules/next/dist/docs/` sebelum menyentuh hal yang khusus Next (misalnya `next/font`).
- Aplikasi berjalan lokal dan bisa diakses tanpa internet. Huruf **tidak boleh** dimuat dari Google Fonts saat runtime. Pakai `next/font/google`, yang mengunduh huruf saat build dan menyajikannya sendiri, atau file huruf lokal di `public/`.
- Gaya ada di `src/app/globals.css` (sekitar 3.000 baris, dengan Tailwind v4 di-import tetapi utamanya kelas CSS biasa) dan `src/components/setup-wizard.module.css`. Komponen bersama ada di `src/components/common.tsx` (`PageHeader`, `Card`, `Alert`, `Empty`, dan lainnya), `src/components/ui/button.tsx`, dan `src/components/ui/dialog.tsx`. Kerangka aplikasi ada di `src/components/workspace.tsx`.
- Ada sekitar 45 atribut `style={{...}}` di komponen dan 23 warna hex yang ditulis langsung. Semuanya perlu disesuaikan ke token baru.
- Test UI (`tests/setup-ui.test.ts`, `tests/setup-wizard-ui.test.ts`) me-render komponen dan memalsukan modul CSS. Nama kelas dan teks yang diperiksa test tidak boleh hilang tanpa test ikut diperbarui.
- Aturan AGENTS.md: kerjakan dengan TDD, jalankan test, typecheck, dan build, commit per bagian yang bisa dibatalkan sendiri, dan jangan merge ke `main` tanpa persetujuan.
- Ada perubahan `package.json` yang belum di-commit dan bukan bagian pekerjaan ini (hostname `0.0.0.0`). Jangan ikut di-commit.

## 4. Pendekatan yang dipertimbangkan

| Pendekatan | Isi | Untung | Rugi |
|---|---|---|---|
| **1. Ganti gaya dan kerangka, isi tetap (dipilih)** | Token warna, huruf, dan bentuk diganti di CSS pusat. Kerangka aplikasi dibuat ulang sekali. Markup layar hanya disentuh seperlunya. | Risiko kecil, logika tidak tersentuh, bisa bertahap per layar, test tetap berlaku. | Tata letak setiap layar pada dasarnya tetap seperti sekarang. |
| 2. Tulis ulang tampilan semua layar | Setiap layar ditata ulang dari nol. | Hasil bisa lebih segar. | Jauh lebih lama, peluang merusak alur besar, bertentangan dengan permintaan mempertahankan kartu. |
| 3. Ganti ke pustaka UI baru | Pindah ke komponen siap pakai. | Komponen lengkap. | Dependensi baru, migrasi besar, gaya jadi generik. |

Pemilik memilih pendekatan 1 secara tersirat dengan meminta kartu dipertahankan. Pendekatan ini dikonfirmasi bersama izin branch.

## 5. Bahasa visual yang diputuskan

Diambil dari situs Sobat Dukcapil (huruf dan warna diukur dari halaman beranda dan login):

**Huruf**: Anek Latin (400, 500, 600, 700, 800) untuk semua teks. Angka memakai `font-variant-numeric: tabular-nums` pada tabel, nomor surat, dan statistik.

**Warna (token)**

| Token | Nilai | Pemakaian |
|---|---|---|
| `--navy-950` | `#081631` | Dasar sidebar |
| `--navy-900` | `#0a1a3a` | Sidebar bagian bawah, teks judul gelap |
| `--navy-800` | `#0e2a5c` | Header konten, tombol sekunder gelap |
| `--blue` | `#2352a1` | Warna utama: tautan, tombol utama, angka biru |
| `--green` | `#57b33e` | Warna pendamping: tombol aksi utama halaman, status berhasil, ikon menu aktif |
| `--green-soft` | `#e6f4e1` | Latar label hijau |
| `--amber` | `#f5a524` | Subjudul di atas latar gelap, penanda bagian, lencana jumlah |
| `--ink` | `#0e121d` | Teks utama |
| `--slate` | `#4d5765` | Teks sekunder |
| `--muted` | `#7b8594` | Teks keterangan |
| `--line` | `#e0e6ef` | Garis dan batas |
| `--soft` | `#ecf2fc` | Latar konten (dengan pola titik `#c7d4ec`, jarak 16px) |

Warna status (draft kuning, proses biru, terbit hijau, batal merah) tetap memakai makna yang sekarang dan diturunkan dari palet di atas. Teks kuning (`--amber`) hanya dipakai di atas latar gelap, karena kontrasnya di atas putih tidak memenuhi AA.

**Bentuk**
- Kartu: sudut 18px, garis `--line`, bayangan biru lembut (`0 10px 26px -18px #0e2a5c40`).
- Panel statistik di bawah header: sudut 22px, bayangan lebih dalam, menumpang 60px ke atas header.
- Tombol: sudut 12 sampai 14px. Tombol aksi utama halaman hijau solid, tombol biasa biru solid, tombol sekunder bergaris tepi.
- Input: sudut 12px, tinggi sekitar 44px, latar putih, garis `--line`, fokus bercincin biru.
- Label status dan kategori: berbentuk pil.

## 6. Kerangka aplikasi

```
+------------+---------------------------------------------------+
| SIKEPEL    | [ Pemkot Tangerang, Kec. ...   (Kelurahan v) (o) ] |  <- bilah pil transparan
| Pelayanan  |                                                   |
|            |  Judul Halaman.                  [ + Aksi utama ] |  <- header biru bertekstur
| Menu utama |  subjudul kuning                                  |
| [Dashboard]|  +---------------------------------------------+  |
|  Pelayanan |  | panel ringkasan (opsional per halaman)      |  |
|  Penduduk  |  +---------------------------------------------+  |
|  Arsip     |  . . . . . . . . . . . . . . . . . . . . . . . .  |
| Administr. |  . konten di latar biru muda bertitik          .  |
|  ...       |  . kartu putih, tabel, formulir                .  |
| [Operator] |  . . . . . . . . . . . . . . . . . . . . . . . .  |
+------------+---------------------------------------------------+
```

- **Sidebar** (`workspace.tsx`, lebar sekitar 264px): merek SIKEPEL dengan logo aplikasi yang sudah ada (`public/assets/logo.webp`). Kelompok menu ditulis dengan huruf biasa ("Menu utama", "Administrasi"), bukan kapital semua. Menu aktif tampil sebagai pil putih dengan teks navy dan ikon hijau. Bagian bawah sidebar menggantikan slogan "Melayani Masyarakat" dengan kartu pengguna (avatar, nama, peran) yang menautkan ke Profil Saya, dan tombol keluar. Elemen ini dipindah dari topbar, bukan dibuat baru, dan hanya muncul di satu tempat. *Tidak ada lencana jumlah draft di menu*: datanya tidak tersedia di respons `bootstrap`, dan menambahkannya berarti mengubah API (keputusan perancang).
- **Header konten**: bilah pil berisi identitas pemerintah dan kecamatan, yang tetap diambil dari data (`village.city` / `settings.city`) seperti sekarang, bukan teks tetap. Bilah itu juga berisi pemilih kelurahan (`tenant-chip`, untuk Super Admin) dan tombol menu seluler. Tidak ada menu dropdown pengguna baru. Subjudul "SIKEPEL · Sistem Informasi ..." di topbar dihapus karena merek sudah ada di sidebar. Header memakai tekstur bidang bersudut dari gradien CSS saja, tanpa gambar.
- **`PageHeader` tidak dipindah secara struktur** (keputusan perancang). Komponen ini tetap di-render oleh setiap halaman di dalam `<main className="content">`. Pita biru dibuat dengan CSS: topbar dan bagian atas `.content` diberi latar biru bertekstur selebar area konten, sehingga `PageHeader` (judul 40 sampai 46px tebal diakhiri titik, deskripsi kuning, aksi di kanan) tampil di atas pita itu. Konten setelah `PageHeader` berada di latar biru muda bertitik. Panel ringkasan dashboard menumpang ke pita dengan margin negatif, juga lewat CSS. Halaman dalam keadaan memuat atau galat tetap menampilkan apa pun yang di-render halaman itu sekarang. `eyebrow` yang ada tetap didukung.
- **Penanda bagian** (garis dan titik kuning dengan teks hijau) dipakai untuk judul bagian besar di dalam konten, misalnya di dashboard. Tidak dipakai di setiap kartu.
- **Seluler** (lebar di bawah 980px): sidebar menjadi laci dari kiri dengan bayangan gelap, seperti perilaku `mobile-shade` sekarang. Header menyempit, judul 30px, dan panel statistik menjadi dua kolom lalu satu kolom.

## 7. Layar per layar

Semua layar mempertahankan isi dan alurnya. Yang berubah hanya gaya.

- **Login** (`login.tsx`): latar biru gelap bertekstur di bagian atas dengan judul "Masuk." dan subjudul kuning, lalu formulir di kartu putih seperti halaman login Sobat Dukcapil. Ilustrasi `login-bg` yang sekarang boleh dipertahankan di sisi formulir pada layar lebar.
- **Setup** (`setup-wizard.tsx` dan modul CSS-nya): langkah-langkah memakai token dan bentuk baru. Struktur dan teks yang diperiksa test tidak berubah.
- **Dashboard** (`dashboard.tsx`): urutan bagian tetap. Kartu ringkasan jadi panel putih yang menumpang di header, dengan angka bergantian biru dan hijau. **Kartu per jenis layanan** tetap dengan isi yang sama (ikon per jenis, kode klasifikasi, pil kategori, nama, jumlah, keterangan), digambar ulang: ikon dalam lingkaran, angka navy tebal, angka 0 dibuat pudar. Filter periode menjadi pil, dan pil aktif berwarna navy. Grafik memakai batang biru dengan bulan berjalan hijau. Tabel surat terbaru memakai gaya tabel baru.
- **Pelayanan surat** (`service.tsx`, `requirements.tsx`, `requirement-detail.tsx`, `pindah-members.tsx`): penunjuk langkah, kartu pilihan jenis surat, formulir, daftar persyaratan, pratinjau, dan dialog konfirmasi terbit memakai komponen bergaya baru.
- **Data penduduk dan arsip** (`residents.tsx`, `service.tsx`): pencarian, tabel, pagination, dan detail memakai gaya tabel baru. Nomor surat ditulis biru tebal dengan angka tabular.
- **Administrasi, template, dan audit** (`administration.tsx`, `template-editor-modal.tsx`): tabel, formulir, dialog Radix, dan editor template memakai token baru. Fungsi editor tidak berubah.
- **Penampil PDF** (`pdf-viewer.tsx`): bilah alat bergaya baru. Area halaman PDF tetap netral.
- **Galat dan kosong** (`error.tsx`, `Empty`, `Alert`): ikon dalam lingkaran, teks yang jelas, dan tombol aksi bergaya baru.

## 8. Urutan pengerjaan yang disarankan

Setiap langkah adalah satu commit yang bisa dibatalkan sendiri. Setiap commit dijalankan dengan test, typecheck, dan build.

1. Token dan huruf: variabel CSS baru, Anek Latin lewat `next/font`, dasar tombol, input, kartu, tabel, dan pil.
2. Kerangka aplikasi: sidebar, header biru, dan `PageHeader`, termasuk perilaku seluler.
3. Dashboard, termasuk kartu per jenis layanan.
4. Login dan setup.
5. Pelayanan surat dan persyaratan.
6. Penduduk dan arsip.
7. Administrasi, template, editor template, dan audit.
8. Penampil PDF, galat, kosong, dan dialog.
9. Pembersihan: hapus aturan CSS lama yang tidak terpakai dan warna hex yang tersisa. Ganti tangkapan layar acuan di `reference/` bila diperlukan.

## 9. Cara memeriksa hasil

- `npm test` (47 test), `npm run typecheck`, dan `npm run build` lolos di setiap commit.
- Skrip pemeriksaan browser yang ada (`scripts/browser-*.mjs`, `npm run test:browser`) dijalankan setelah langkah kerangka dan setelah langkah terakhir. Skrip yang bergantung pada nama kelas atau teks yang berubah diperbarui bersama perubahannya.
- Tangkapan layar desktop (1440px) dan seluler (375px) untuk setiap layar utama dibandingkan dengan mockup acuan.
- Pemeriksaan kontras untuk pasangan teks dan latar utama, dan navigasi keyboard di sidebar, formulir, dan dialog.

## 10. Diserahkan ke pelaksana

- Nilai tepat jarak, ukuran ikon, dan bayangan di luar yang tertulis di sini.
- Cara mengatur ulang `globals.css`: menulis ulang per bagian atau membuat berkas baru, selama gaya lama tidak tertinggal.
- Detail tampilan seluler di luar perilaku laci dan pengecilan judul.
- Warna ikon per jenis layanan, selama tetap dari palet dan tetap membedakan kategori.
