# Panduan Backup Otomatis (gratis)

Tiap **Minggu malam** GitHub otomatis mengambil seluruh data kas lalu menyimpannya ke **repositori privat** `kas-masjid-backup`.
Repositori aplikasi ini publik, jadi backup **tidak boleh** disimpan di sini (berisi nama asli donatur anonim).

## Persiapan satu kali (sekitar 10 menit)

### 1. Buat repositori privat
1. Buka https://github.com/new
2. Repository name: `kas-masjid-backup`
3. Pilih **Private** (wajib)
4. Centang **Add a README file**, lalu **Create repository**

### 2. Buat akun khusus backup di Supabase (disarankan)
Agar kata sandi bendahara utama tidak disimpan di GitHub.
1. Supabase, Authentication, Users, **Add user**, **Create new user**
2. Isi email dan kata sandi baru, centang **Auto Confirm User**
3. Tambahkan email ini ke daftar bendahara di fungsi `is_bendahara()` (sama seperti saat menambah bendahara cadangan di `setup.sql`)

> Jika belum sempat, boleh memakai akun bendahara yang ada. Hasilnya sama, hanya kurang rapi dari sisi keamanan.

### 3. Buat token akses GitHub
1. GitHub, foto profil, **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**
2. Token name: `backup-kas-masjid`, Expiration: **1 year** (catat tanggalnya)
3. Repository access: **Only select repositories**, pilih `kas-masjid-backup`
4. Permissions, Repository permissions: **Contents: Read and write** (dan **Metadata: Read-only**, otomatis)
5. **Generate token**, lalu salin tokennya (hanya tampil sekali)

### 4. Isi Secret di repositori aplikasi
Buka `Dodiye/kas-masjid`, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Tambahkan lima secret (nama harus **persis**):

| Nama | Isi |
|---|---|
| `SUPABASE_URL` | `https://ylfgeflhyvonvxwseama.supabase.co` (sudah ada bila keepalive jalan) |
| `SUPABASE_KEY` | kunci publishable `sb_publishable_...` (sudah ada bila keepalive jalan) |
| `BACKUP_EMAIL` | email akun backup |
| `BACKUP_PASSWORD` | kata sandi akun backup |
| `BACKUP_REPO_TOKEN` | token dari langkah 3 |

### 5. Uji sekarang
1. Tab **Actions**, pilih **Backup Otomatis**, **Run workflow**, **Run workflow**
2. Tunggu 1 sampai 2 menit sampai ada centang hijau
3. Buka repositori `kas-masjid-backup`: harus ada folder `data` berisi `Backup-Kas-Masjid-TANGGAL.json` dan berkas `latest.json`

Jika merah, buka lognya. Pesannya menyebut secret mana yang salah.

## Cara memulihkan
- **Sebagian data hilang atau terhapus:** unduh berkas `.json` terbaru dari repositori backup. Di aplikasi, menu **Atur**, **Pulihkan Backup**, pilih berkas itu. Hanya transaksi yang belum ada yang ditambahkan.
- **Proyek Supabase hilang total:** buat proyek baru, jalankan semua berkas SQL (mulai `setup.sql`), ganti `SUPABASE_URL` dan `SUPABASE_KEY` di aplikasi dan di Secret, lalu pulihkan dari berkas backup terakhir.

## Perlu diketahui
- Foto bukti **tidak** ikut dicadangkan (ukurannya besar). Datanya tetap utuh.
- Token berlaku 1 tahun. Saat hampir habis, buat token baru dan ganti isi secret `BACKUP_REPO_TOKEN`.
- Bila backup gagal, GitHub mengirim email ke pemilik repositori. Backup tidak akan menimpa data lama dengan data kosong.
- Workflow ini ikut diperpanjang otomatis oleh Keepalive, jadi tidak dinonaktifkan GitHub setelah 60 hari sepi.
