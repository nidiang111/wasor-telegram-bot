# Integrasi Tracker Wasor TBC + Telegram + Vercel + Supabase

Paket ini mengubah Tracker Wasor TBC v5 menjadi aplikasi web di Vercel. Desain dan tab utama dipertahankan. Penyimpanan tugas, topik, kegiatan harian, dan referensi berpindah ke Supabase. Data akun/kredensial yang ada di tab **Akun** tetap tersimpan di browser lokal dan tidak dikirim ke Supabase.

**Migrasi data: fresh.** Database mulai kosong, dengan 10 topik awal yang sudah diminta. Data lama dari `localStorage` tidak diimpor.

## Isi paket

- `index.html`: tracker v5 yang sudah dihubungkan ke API.
- `api/state.js`: membaca dan menyimpan data tracker.
- `api/login.js`, `api/logout.js`: proteksi password dashboard.
- `api/webhook.js`: menerima pesan grup Telegram.
- `api/set-webhook.js`: mendaftarkan webhook ke Telegram.
- `api/_lib.js`: fungsi server dan integrasi Supabase/Telegram.
- `api/health.js`: pemeriksaan layanan.
- `supabase/schema.sql`: pembuatan tabel database.
- `vercel.json`, `package.json`: konfigurasi deployment.

## A. Siapkan Supabase

1. Buat project baru di Supabase.
2. Buka **SQL Editor**.
3. Salin seluruh isi `supabase/schema.sql`, lalu klik **Run**.
4. Buka **Project Settings > API**.
5. Siapkan:
   - Project URL.
   - `service_role` key / secret key server-side.

Jangan pernah memasukkan `service_role` key ke HTML, JavaScript browser, GitHub, atau pesan Telegram. Paket ini hanya menggunakannya di Vercel Functions.

Tabel menggunakan Row Level Security tanpa policy untuk akses publik. Hanya backend Vercel dengan service role yang dapat membaca/menulis data.

## B. Unggah paket ke GitHub

Unggah isi folder paket ini ke **root** repository `nidiang111/wasor-telegram-bot`:

- Ganti `index.html` lama dengan `index.html` dari paket ini.
- Ganti `vercel.json` lama dengan file dari paket ini. Ini menghapus referensi Secret lama seperti `@BOT_TOKEN`.
- Ganti `package.json` lama dengan file dari paket ini.
- Tambahkan folder `api` beserta semua file di dalamnya.
- Tambahkan folder `supabase` beserta `schema.sql`.
- File `bot.js` lama boleh dibiarkan dahulu karena tidak lagi menjadi entry point. Vercel memakai fungsi di folder `api`.

Pastikan struktur akhirnya seperti ini:

```text
/
├── index.html
├── package.json
├── vercel.json
├── api/
│   ├── _lib.js
│   ├── health.js
│   ├── login.js
│   ├── logout.js
│   ├── set-webhook.js
│   ├── state.js
│   └── webhook.js
└── supabase/
    └── schema.sql
```

## C. Isi Environment Variables di Vercel

Buka project Vercel > **Settings > Environment Variables**. Tambahkan variabel berikut untuk **Production** (tambahkan Preview juga jika akan menguji Preview):

| Key | Value |
|---|---|
| `BOT_TOKEN` | Token bot dari BotFather |
| `APP_PASSWORD` | Password untuk membuka dashboard |
| `SESSION_SECRET` | Secret acak minimal 32 karakter |
| `SUPABASE_URL` | Project URL Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role/secret key Supabase |
| `TELEGRAM_WEBHOOK_SECRET` | Secret acak khusus webhook, huruf/angka/`_`/`-` |
| `TELEGRAM_BIND_CODE` | Kode rahasia sekali pakai untuk menghubungkan grup |
| `WEBHOOK_URL` | Opsional. Kosongkan agar domain Vercel dideteksi otomatis |

Buat nilai rahasia acak di komputer dengan perintah:

```bash
openssl rand -hex 32
```

Jalankan terpisah untuk `SESSION_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, dan `TELEGRAM_BIND_CODE`. Simpan nilainya di password manager. Jangan masukkan token atau secret ke file `.env.example` atau GitHub.

Setelah semua variabel tersimpan, lakukan **Redeploy**. Perubahan Environment Variables baru berlaku pada deployment berikutnya.

## D. Atur Telegram

1. Buka `@BotFather`.
2. Kirim `/setprivacy`, pilih bot Anda, lalu pilih **Disable**.
3. Keluarkan bot dari grup pribadi Anda, lalu tambahkan kembali.
4. Pastikan grup berisi akun Telegram Anda dan bot tersebut.
5. Buka alamat website Vercel, lalu masuk menggunakan `APP_PASSWORD`.
6. Buka tab **Telegram** pada tracker.
7. Klik **Aktifkan / perbarui webhook**.
8. Di grup pribadi, kirim:

```text
/hubungkan KODE_RAHASIA_ANDA
```

Ganti `KODE_RAHASIA_ANDA` dengan nilai `TELEGRAM_BIND_CODE` yang Anda masukkan di Vercel. Bot akan mengikat grup dan akun pengirim pertama yang berhasil melakukan proses ini. Setelah terikat, pesan dari grup atau akun lain akan diabaikan.

## E. Format pesan tugas

Kirim pesan biasa atau jadwalkan pesan di grup yang sama:

```text
Tanggal: 20/12/2026
Uraian: Rekap capaian penemuan kasus TBC
Topik: SITB
```

Keterangan:
- Tanggal menerima format `DD/MM/YYYY` atau `YYYY-MM-DD`.
- Uraian dapat terdiri dari beberapa baris.
- Topik dicocokkan tanpa membedakan huruf besar/kecil.
- Jika nama topik belum ada, bot otomatis membuat topik baru.
- Tanggal masuk sebagai tenggat tugas.
- Prioritas awal `sedang`, status awal belum selesai.
- Pesan terjadwal baru masuk ke tracker setelah Telegram benar-benar mengirimkannya pada waktu jadwal.

Perintah yang tersedia:

```text
/topik
/topik_tambah SURVEILANS TBC
```

## F. Cara memeriksa

- Buka `https://DOMAIN-VERCEL-ANDA/api/health`. Hasil yang diharapkan: `{"ok":true,...}`.
- Masuk ke dashboard dan pastikan 10 topik awal muncul di tab **Topik**.
- Buka tab **Telegram**, klik aktivasi webhook.
- Kirim `/hubungkan KODE` di grup.
- Kirim satu tugas uji dengan format di atas.
- Bot membalas konfirmasi. Tugas akan muncul di tab **Tugas** dan dashboard memeriksa perubahan dari Telegram secara berkala.

## Catatan penting

1. Password dashboard melindungi akses website. Gunakan password yang kuat.
2. Token bot, Supabase service role key, dan secret hanya disimpan di Environment Variables Vercel.
3. Data tugas, topik, kegiatan harian, dan referensi tersimpan online. Tab **Akun** menyimpan data kredensial secara lokal di browser dan tidak disinkronkan.
4. Jika Anda menghapus data browser, data akun lokal dapat hilang. Data tugas online tidak ikut terhapus.
5. Ini adalah implementasi awal untuk satu pengguna dan satu grup Telegram yang sudah diikat. Jangan bagikan kode penghubung atau password dashboard.
6. File lama `bot.js` bukan lagi proses polling. Telegram menggunakan webhook serverless di `api/webhook.js`.
