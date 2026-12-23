# Chart Runner Web (Next.js + Supabase)

Game Chart Runner dengan login, simpan skor, dan leaderboard publik.

## Isi proyek
- `public/game.html` : game (HTML/Canvas). Saat margin call, game mengirim skor ke halaman induk lewat `postMessage`.
- `src/app/play` : memuat game dalam iframe, menerima skor, menyimpannya ke Supabase bila pemain sudah masuk.
- `src/app/login` : daftar dan masuk (email + password, username untuk leaderboard).
- `src/app/profile` : profil pemain (rekor per aset dan level, statistik, riwayat tantangan harian).
- `src/app/leaderboard` : skor terbaik per pemain, filter aset, tingkat kesulitan, dan periode.
- `src/app/admin` : halaman admin (hapus skor, blokir/buka blokir pemain).
- `supabase/schema.sql` : tabel, aturan keamanan (RLS), dan pembatas spam.
- `supabase/admin.sql` : tambahan untuk fitur admin (jalankan setelah `schema.sql`).
- `supabase/challenge.sql` : tantangan harian, rekaman input, dan penguncian tabel skor (jalankan terakhir, aman diulang).
- `supabase/functions/submit-score` : Edge Function yang memutar ulang game untuk memverifikasi skor sebelum disimpan.
- `game-src/` : sumber game. `sim.js` adalah inti simulasi yang dipakai game DAN server; `game.template.html` adalah tampilan.

## Langkah pasang
1. Buat proyek gratis di https://supabase.com.
2. Buka **SQL Editor**, tempel isi `supabase/schema.sql`, lalu **Run**.
3. Salin `.env.example` menjadi `.env.local`, isi URL dan anon key dari **Project Settings > API**.
4. Jalankan juga `supabase/admin.sql` lalu `supabase/challenge.sql`, daftar akun di website, lalu jadikan dirimu admin dengan SQL di bagian bawah `admin.sql`.
5. Pasang Edge Function (butuh Supabase CLI, https://supabase.com/docs/guides/cli):
   `npx supabase init` (jika diminta, jawab tidak untuk pengaturan VS Code/IntelliJ), `npx supabase login`,
   `npx supabase link --project-ref PROJECT_REF`, lalu `npx supabase functions deploy submit-score`.
   Variabel SUPABASE_URL, SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY sudah disediakan otomatis oleh Supabase.
6. `npm install` lalu `npm run dev`, buka http://localhost:3000.
7. Hosting gratis: dorong ke GitHub, impor di Vercel, dan isi dua variabel environment yang sama.

## Catatan penting
- Konfirmasi email: secara bawaan Supabase meminta konfirmasi email. Untuk uji coba, matikan di **Authentication > Providers > Email**.
- Keamanan: aturan RLS hanya mengizinkan pemain menambah skor atas namanya sendiri dan tidak bisa mengubah/menghapus skor. Batas nilai dan pembatas 1 skor per 8 detik ada di SQL.
- Keterbatasan: skor dihitung di browser, jadi pemain yang paham teknis masih bisa memalsukan skor yang masih dalam batas wajar. Untuk leaderboard yang lebih adil, langkah berikutnya adalah memvalidasi di server (Edge Function) memakai seed chart yang sama dan rekaman input.
- Logo aset di `game.html` dikirim oleh pemilik proyek. Pastikan kamu punya hak memakainya sebelum dipublikasikan.
- Harga dalam game hanya simulasi, bukan harga pasar sebenarnya.

## Pengembangan lanjutan
Sinkronisasi level belum ada; bisa ditambahkan di atas tabel yang sama.

## Tantangan harian dan verifikasi skor
- Mode **Tantangan Harian** memakai seed dari tanggal (zona WIB) + aset, jadi chart, dividen, power-up, dan berita identik untuk semua pemain dan semua ukuran layar. Fisika game memakai langkah waktu tetap (60 langkah/detik).
- Mode **Bebas** memakai seed acak yang dibuat game dan ikut dikirim, sehingga tetap bisa diverifikasi.
- Saat margin call, game mengirim skor + rekaman lompatan (selisih nomor frame). Halaman `/play` meneruskannya ke Edge Function `submit-score`, yang memutar ulang game dengan `sim.js` yang sama dan hanya menyimpan skor bila frame, jarak, dividen, dan profit cocok persis.
- Pemain tidak bisa lagi menulis ke tabel `scores` langsung dari browser, dan kolom rekaman disembunyikan dari API publik. Rekaman yang sama tidak bisa dikirim dua kali. Hanya skor untuk tanggal hari ini atau kemarin yang diterima untuk tantangan harian.
- Setelah mengubah `game-src/sim.js` atau `game.template.html`: jalankan `npm run build:game` lalu deploy ulang fungsi. Kalau aturan game berubah, naikkan `VERSION` di `sim.js` dan pertimbangkan menutup skor versi lama.

### Sinkronisasi rekor
Saat game dimuat di `/play`, halaman induk mengirim rekor terbaikmu dari server ke game. Game menyimpan nilai yang tertinggi antara rekor lokal dan rekor akun, jadi rekormu ikut ke perangkat lain. Hanya skor terverifikasi yang dihitung, dan rekor harian hanya untuk tanggal hari ini.

### Pemeriksaan pola bot
Halaman `/admin` punya daftar skor berurut menurut risiko, dihitung oleh fungsi SQL `admin_score_flags` (ada di `challenge.sql`, hanya bisa dipanggil admin). Yang diukur: porsi jeda lompatan yang sangat cepat (manusia sulit mengetuk lebih dari 20 kali per detik) dan seberapa seragam jeda lompatannya (ketukan seperti metronom). Ini hanya petunjuk; bot yang sengaja meniru ritme manusia tidak akan terdeteksi.

### Batasan yang perlu kamu tahu
- Verifikasi membuktikan skor itu **mungkin dicapai dengan input tersebut**. Ini menghentikan skor yang diedit atau dikarang, tetapi **tidak menghentikan bot**: `sim.js` bersifat publik, jadi orang bisa menulis program yang mencari rekaman terbaik untuk chart harian. Untuk itu pantau lewat halaman admin, dan pertimbangkan memeriksa pola rekaman (misalnya jeda antar lompatan yang terlalu rapi).
- Mode bebas memungkinkan pemain memilih seed acak sendiri sampai menemukan chart yang mudah. Leaderboard utama sebaiknya mengutamakan tantangan harian.
- Rekaman maksimal 4000 lompatan; permainan yang lebih panjang tidak disimpan.
- Edge Function sudah diuji logikanya dengan simulasi lokal, tetapi belum dijalankan di Supabase sungguhan.
