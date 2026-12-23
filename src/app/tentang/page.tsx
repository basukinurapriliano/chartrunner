import Link from "next/link";

export const metadata = { title: "Tentang • Chart Runner" };

export default function Tentang() {
  return (
    <div className="prose">
      <h1>Tentang Chart Runner</h1>
      <p>
        Chart Runner adalah game edukasi dari Akademi Saham. Kamu menerbangkan koin aset mengikuti jalur grafik
        harga yang naik-turun, mengumpulkan dividen, dan menghadapi berita pasar. Tujuannya sederhana: membuat
        pergerakan harga terasa lebih familiar sebelum kamu belajar membaca chart sungguhan.
      </p>
      <h2>Cara bermain</h2>
      <ul>
        <li>Tap, klik, atau tekan spasi untuk menaikkan koin. Lepas, dan koin turun.</li>
        <li>Tetap di dalam jalur. Keluar jalur berarti margin call dan permainan selesai.</li>
        <li>Ambil dividen dan power-up di sepanjang jalur untuk menambah skor.</li>
        <li>Mode Tantangan Harian memakai chart yang sama untuk semua pemain, jadi skor bisa dibandingkan adil.</li>
      </ul>
      <h2>Skor dan leaderboard</h2>
      <p>
        Skor dikirim bersama rekaman input, lalu diputar ulang di server untuk memastikan hasilnya sesuai sebelum
        masuk leaderboard.
      </p>
      <h2>Catatan penting</h2>
      <p>
        Harga di dalam game hanyalah simulasi, bukan harga pasar sebenarnya dan bukan saran investasi. Kartu
        &quot;Tahukah kamu?&quot; berisi edukasi umum.
      </p>
      <p><Link className="btn" href="/play">Main Sekarang</Link></p>
    </div>
  );
}
