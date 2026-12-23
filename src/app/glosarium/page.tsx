"use client";
import { useState } from "react";

const TERMS: [string, string][] = [
  ["IHSG", "Indeks Harga Saham Gabungan: ukuran pergerakan harga seluruh saham yang tercatat di Bursa Efek Indonesia."],
  ["Saham", "Bukti kepemilikan sebagian kecil sebuah perusahaan. Harganya naik-turun mengikuti permintaan dan penawaran."],
  ["Dividen", "Bagian laba perusahaan yang dibagikan kepada pemegang saham. Di game, dividen adalah koin yang bisa dikumpulkan."],
  ["Blue chip", "Saham perusahaan besar yang mapan dan relatif stabil, misalnya BBCA."],
  ["Saham gocap", "Saham berharga sangat rendah (sekitar Rp50) yang umumnya sangat fluktuatif dan berisiko tinggi."],
  ["Volatilitas", "Seberapa besar dan cepat harga bergerak. Makin volatil, makin lebar ayunan harganya."],
  ["Margin call", "Peringatan saat kerugian membuat dana jaminan tidak cukup. Di game, artinya koin keluar jalur dan permainan berakhir."],
  ["ARB (Auto Reject Bawah)", "Batas penurunan harga harian saham di Bursa Efek Indonesia. Harga tidak bisa turun melebihi batas itu dalam sehari."],
  ["ARA (Auto Reject Atas)", "Batas kenaikan harga harian saham di Bursa Efek Indonesia."],
  ["Kurs USD/IDR", "Nilai tukar satu dolar Amerika dalam rupiah."],
  ["Emas (XAU)", "Logam mulia yang sering dipakai sebagai aset lindung nilai saat pasar tidak pasti."],
  ["Bitcoin (BTC)", "Aset kripto terbesar. Harganya dikenal sangat volatil."],
  ["Support dan resistance", "Area harga tempat tren turun sering tertahan (support) atau tren naik sering tertahan (resistance)."],
  ["Diversifikasi", "Menyebar dana ke beberapa aset agar risiko tidak menumpuk di satu tempat."],
];

export default function Glosarium() {
  const [q, setQ] = useState("");
  const f = q.trim().toLowerCase();
  const list = TERMS.filter(([t, d]) => !f || t.toLowerCase().includes(f) || d.toLowerCase().includes(f));
  return (
    <div className="prose">
      <h1>Glosarium</h1>
      <p className="mute">Istilah yang muncul di game, dijelaskan singkat. Untuk edukasi umum, bukan saran investasi.</p>
      <input className="gl-search" placeholder="Cari istilah…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari istilah" />
      <dl className="gl">
        {list.map(([t, d]) => (
          <div key={t}><dt>{t}</dt><dd>{d}</dd></div>
        ))}
      </dl>
      {list.length === 0 && <p className="mute">Istilah tidak ditemukan.</p>}
    </div>
  );
}
