import Link from "next/link";

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="art" aria-hidden="true" />
        <div className="in">
          <h1>Belajar membaca chart, sambil bermain.</h1>
          <p>
            Terbangkan koin asetmu mengikuti jalur harga yang naik-turun. Pilih IHSG, saham, kurs, emas, atau
            Bitcoin, kumpulkan dividen, dan hadapi berita pasar tanpa keluar jalur.
          </p>
          <div className="cta">
            <Link className="btn" href="/play">Main Sekarang</Link>
            <Link className="btn alt" href="/leaderboard">Lihat Leaderboard</Link>
          </div>
        </div>
      </section>

      <section className="sec">
        <h2>Mulai dari sini</h2>
        <div className="tiles">
          <Link className="tile" href="/play">
            <b>Main bebas</b>
            <span>Pilih aset dan tingkat kesulitan, lalu terbangkan koinmu mengikuti jalur chart yang selalu berbeda.</span>
          </Link>
          <Link className="tile" href="/play">
            <b>Tantangan harian</b>
            <span>Chart yang sama untuk semua pemain setiap hari. Skormu diverifikasi di server sebelum masuk leaderboard.</span>
          </Link>
          <Link className="tile" href="/leaderboard">
            <b>Leaderboard</b>
            <span>Lihat siapa yang paling lihai, per aset dan tingkat kesulitan, untuk tantangan harian maupun mode bebas.</span>
          </Link>
        </div>
        <p className="note">
          Game ini untuk edukasi dan hiburan. Harga di dalam game hanyalah simulasi, bukan harga pasar sebenarnya
          dan bukan saran investasi.
        </p>
      </section>
    </>
  );
}
