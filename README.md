# ANSEVA# ANSEVA di Netlify

Landing publik dan workspace berizin per proyek. Netlify Identity memverifikasi login, Netlify Functions memeriksa izin, dan PostgreSQL menyimpan proyek. Mentor bisa membuka proyek yang dibagikan, termasuk kanvas dan referensinya, dengan izin baca saja.

## Terbitkan di akun Netlify tim

1. Ekstrak ZIP kode ke repositori Git baru. Masukkan file termasuk `netlify.toml` ke root repositori. Simpan file data migrasi di luar repositori.
2. Di Netlify pilih **Add new project → Import a Git repository** dan pilih repositori tersebut. Netlify membaca perintah build, direktori publikasi, dan direktori Functions dari `netlify.toml`. Gunakan deploy dari Git agar backend ikut terbit.
3. Di **Data & Storage → Database**, buat Netlify Database untuk proyek. Layanan ini tersedia pada paket berbasis kredit. Alternatifnya, sediakan PostgreSQL sendiri dan masukkan connection string sebagai secret `DATABASE_URL` dengan cakupan Builds dan Functions di konteks Production. Netlify Database menyediakan `NETLIFY_DB_URL` secara otomatis. Deploy Production menyiapkan tiga tabel secara idempoten ketika koneksi tersedia. Jika menjalankan migrasi dari terminal sendiri, gunakan `npm ci` lalu `npm run migrate` dengan `DATABASE_URL` atau `NETLIFY_DB_URL` di environment.
4. Aktifkan **Identity** dan atur registrasi menjadi **Invite only**. Di **Identity → Users**, undang alamat email admin dan anggota yang akan memakai workspace. Email Identity menautkan ke formulir pengaturan kata sandi ANSEVA.
5. Atur `ANSEVA_SETUP_CODE` sebagai secret untuk **Functions** dalam konteks **Production**. Buat kode baru yang acak, misalnya melalui pengelola kata sandi. Deploy ulang Production setelah database, Identity, dan secret dikonfigurasi. Jika landing harus dapat diakses pengunjung, atur akses situs menjadi publik. Akses API proyek tetap mengikuti akun dan izin server.

## Pindahkan proyek dan beri akses tim

1. Terima email Identity menggunakan akun admin. Buka `/#app`, masuk dan gunakan kode aktivasi baru pada **Aktifkan sebagai admin**.
2. Buka **Proyek → Impor proyek**, lalu pilih file `anseva-data-migrasi.json`. ID proyek dipertahankan dan impor ulang melewati proyek dengan ID yang sudah ada. Ekspor menyimpan snapshot dari ANSEVA lama pada saat dibuat. Jika ada perubahan setelah itu, sinkronkan sebelum mengalihkan tim.
3. Buka proyek → **Bagikan proyek**. Pilih **Anggota · edit proyek** atau **Mentor · lihat saja**, buat tautan untuk alamat penerima dan kirim secara pribadi. Penerima harus lebih dulu mengaktifkan akun melalui email Identity dan masuk dengan alamat yang sama. Tautan proyek berlaku tujuh hari.
4. Uji dua akun. Anggota memperbarui satu tugas dan mentor membukanya kembali. Uji juga tautan langsung ke proyek yang tidak dibagikan dan pastikan akses ditolak. Uji kedua mode kanvas dan satu tautan Google Drive. Akses dokumen dikelola di Google Drive.
5. Beri tim alamat baru setelah uji berhasil. Versi lama dapat digunakan sebagai rujukan selama transisi. Akun, token dan izin dari hosting lama tidak dimigrasikan karena Netlify Identity memakai identitas baru.

## Validasi lokal

Jalankan `npm ci`, `npm run build`, lalu `npm test`. Pengujian memakai PostgreSQL lokal dalam proses untuk memeriksa impor, undangan berbasis email, izin baca mentor, dan penyimpanan bersama. Login dan email undangan Netlify Identity diuji di deployment Netlify. Simpan file ekspor secara privat karena berisi data proyek serta tautan referensi.

Dokumentasi resmi: [Deploy dari repositori](https://docs.netlify.com/start/quickstarts/deploy-from-repository/) · [Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/) · [Registrasi dan login Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/).
