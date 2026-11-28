# ANSEVA di Netlify

Landing publik dan workspace berizin per proyek. Netlify Identity memverifikasi login, Netlify Functions memeriksa izin, dan PostgreSQL menyimpan proyek. Mentor bisa membuka proyek yang dibagikan, termasuk kanvas dan referensinya, dengan izin baca saja.

## Terbitkan di akun Netlify tim

1. Ekstrak ZIP kode ke repositori Git baru. Masukkan file termasuk `netlify.toml` ke root repositori. Simpan file data migrasi di luar repositori.
2. Di Netlify pilih **Add new project → Import a Git repository** dan pilih repositori tersebut. Netlify membaca perintah build, direktori publikasi, dan direktori Functions dari `netlify.toml`. Gunakan deploy dari Git agar backend ikut terbit.
3. Di **Data & Storage → Database**, buat Netlify Database untuk proyek. Layanan ini tersedia pada paket berbasis kredit. Alternatifnya, sediakan PostgreSQL sendiri dan masukkan connection string sebagai secret `DATABASE_URL` dengan cakupan Functions di konteks Production. Netlify Database menyediakan `NETLIFY_DB_URL` secara otomatis. Build dapat selesai tanpa URL database. Saat akun yang sudah login membuka workspace, server menyiapkan tabel dalam transaksi bila tabel belum tersedia. Untuk database eksternal, akun koneksi perlu izin membuat tabel dan indeks saat inisialisasi. Migrasi manual juga tersedia lewat `npm ci` dan `npm run migrate` dengan URL database di environment.
4. Aktifkan **Identity** dan atur registrasi menjadi **Invite only**. Di **Identity → Users**, undang alamat email admin dan anggota yang akan memakai workspace. Email Identity menautkan ke formulir pengaturan kata sandi ANSEVA.
5. Atur `ANSEVA_SETUP_CODE` sebagai secret untuk **Functions** dalam konteks **Production**. Buat kode baru yang acak, misalnya melalui pengelola kata sandi. Deploy ulang Production setelah database, Identity, dan secret dikonfigurasi. Jika landing harus dapat diakses pengunjung, atur akses situs menjadi publik. Akses API proyek tetap mengikuti akun dan izin server.

## Perbarui ansevahub yang sudah terbit

Salin isi ZIP ke root repositori yang sudah terhubung ke ansevahub, dengan menimpa file yang namanya sama. Gunakan database dan Identity di proyek Netlify yang sama. Pastikan bagian `[build]` di `netlify.toml` memakai `command = "npm run build"`. Versi sebelumnya memakai `scripts/netlify-build.mjs`; file itu dapat dihapus setelah konfigurasi baru dipakai. Commit ke branch Production, tunggu status **Published**, lalu buka `/#app` dengan akun Identity yang sudah dibuat. Jika akun itu sudah ditetapkan sebagai admin, workspace langsung memakai data yang ada.

### Jika workspace menampilkan pesan kesalahan

- **Database belum terhubung** berarti Functions belum menerima URL database. Periksa database yang terhubung ke ansevahub atau cakupan Production dan Functions untuk `DATABASE_URL`, lalu deploy ulang.
- **Akun database tidak memiliki izin** berarti akun koneksi perlu izin membuat tabel dan indeks saat inisialisasi, atau skema perlu disiapkan akun pemilik dengan `npm run migrate`.
- **Kode aktivasi belum diatur** berarti `ANSEVA_SETUP_CODE` belum tersedia di Functions Production.
- Untuk kendala lain, cari baris `ANSEVA DATABASE:`, `ANSEVA API:`, atau `ANSEVA IDENTITY:` di log fungsi `workspace`. Kode error cukup untuk diagnosis. Jaga kerahasiaan URL database dan kode aktivasi.

## Pindahkan proyek dan beri akses tim

1. Terima email Identity menggunakan akun admin. Buka `/#app`, masuk dan gunakan kode aktivasi baru pada **Aktifkan sebagai admin**.
2. Buka **Proyek → Impor proyek**, lalu pilih file `anseva-data-migrasi.json`. ID proyek dipertahankan dan impor ulang melewati proyek dengan ID yang sudah ada. Ekspor menyimpan snapshot dari ANSEVA lama pada saat dibuat. Jika ada perubahan setelah itu, sinkronkan sebelum mengalihkan tim.
3. Buka proyek → **Bagikan proyek**. Pilih **Anggota · edit proyek** atau **Mentor · lihat saja**, buat tautan untuk alamat penerima dan kirim secara pribadi. Penerima harus lebih dulu mengaktifkan akun melalui email Identity dan masuk dengan alamat yang sama. Tautan proyek berlaku tujuh hari.
4. Uji dua akun. Anggota memperbarui satu tugas dan mentor membukanya kembali. Uji juga tautan langsung ke proyek yang tidak dibagikan dan pastikan akses ditolak. Uji kedua mode kanvas dan satu tautan Google Drive. Akses dokumen dikelola di Google Drive.
5. Beri tim alamat baru setelah uji berhasil. Versi lama dapat digunakan sebagai rujukan selama transisi. Akun, token dan izin dari hosting lama tidak dimigrasikan karena Netlify Identity memakai identitas baru.

## Validasi lokal

Jalankan `npm ci`, `npm run build`, lalu `npm test`. Pengujian memakai PostgreSQL lokal dalam proses untuk memeriksa pembuatan tabel saat login pertama, percobaan ulang setelah koneksi gagal, aktivasi admin, impor, undangan, izin mentor, dan penyimpanan bersama. Login dan email undangan Netlify Identity diuji di deployment Netlify. Simpan file ekspor secara privat karena berisi data proyek serta tautan referensi.

Dokumentasi resmi: [Deploy dari repositori](https://docs.netlify.com/start/quickstarts/deploy-from-repository/) · [Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/) · [Registrasi dan login Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/).
