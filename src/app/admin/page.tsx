"use client";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type ScoreRow = {
  id: number;
  asset: string;
  difficulty: string;
  profit: number;
  distance: number;
  dividends: number;
  created_at: string;
  profiles: { username: string } | { username: string }[] | null;
};
type Flag = {
  score_id: number;
  username: string;
  asset: string;
  difficulty: string;
  profit: number;
  seed: string | null;
  created_at: string;
  flaps: number;
  fast_share: number;
  min_delta: number;
  cv: number;
  risk: "tinggi" | "sedang" | "rendah";
};
type Player = { id: string; username: string; banned: boolean; is_admin: boolean; created_at: string };

const uname = (r: ScoreRow) => {
  const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  return p?.username ?? "?";
};

export default function AdminPage() {
  const [state, setState] = useState<"loading" | "denied" | "ok">("loading");
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [totals, setTotals] = useState({ scores: 0, players: 0 });
  const [flags, setFlags] = useState<Flag[]>([]);
  const [flagsErr, setFlagsErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const [s, p, cs, cp] = await Promise.all([
      sb.from("scores").select("id, asset, difficulty, profit, distance, dividends, created_at, profiles(username)")
        .order("created_at", { ascending: false }).limit(100),
      sb.from("profiles").select("id, username, banned, is_admin, created_at")
        .order("created_at", { ascending: false }).limit(100),
      sb.from("scores").select("id", { count: "exact", head: true }),
      sb.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    if (s.error) throw s.error;
    if (p.error) throw p.error;
    setScores((s.data ?? []) as unknown as ScoreRow[]);
    setPlayers((p.data ?? []) as Player[]);
    setTotals({ scores: cs.count ?? 0, players: cp.count ?? 0 });
    const f = await sb.rpc("admin_score_flags", { max_rows: 50 });
    if (f.error) { setFlagsErr(f.error.message); setFlags([]); }
    else { setFlagsErr(null); setFlags((f.data ?? []) as Flag[]); }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const sb = getSupabase();
        const { data: sess } = await sb.auth.getSession();
        const uid = sess.session?.user.id;
        if (!uid) return setState("denied");
        const { data } = await sb.from("profiles").select("is_admin").eq("id", uid).maybeSingle();
        if (!data?.is_admin) return setState("denied");
        await load();
        setState("ok");
      } catch (e) {
        setMsg({ t: e instanceof Error ? e.message : "Gagal memuat", ok: false });
        setState("denied");
      }
    })();
  }, [load]);

  async function delScore(id: number) {
    if (!window.confirm("Hapus skor ini?")) return;
    const { data, error } = await getSupabase().from("scores").delete().eq("id", id).select("id");
    if (error || !data?.length) return setMsg({ t: error?.message ?? "Tidak ada yang terhapus (cek hak admin)", ok: false });
    setMsg({ t: "Skor dihapus", ok: true });
    await load();
  }

  async function toggleBan(p: Player) {
    if (!window.confirm((p.banned ? "Buka blokir " : "Blokir ") + p.username + "?")) return;
    const { data, error } = await getSupabase().from("profiles").update({ banned: !p.banned }).eq("id", p.id).select("id");
    if (error || !data?.length) return setMsg({ t: error?.message ?? "Gagal mengubah (cek hak admin)", ok: false });
    setMsg({ t: p.banned ? "Blokir dibuka" : "Pemain diblokir", ok: true });
    await load();
  }

  if (state === "loading") return <p className="mute">Memuat…</p>;
  if (state === "denied") {
    return (
      <div className="card">
        <h1>Admin</h1>
        <p className="mute">Halaman ini hanya untuk admin. Masuk dengan akun admin, atau lihat README untuk menjadikan akunmu admin.</p>
        {msg && <div className="msg err">{msg.t}</div>}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <h1>Admin</h1>
        <p className="mute">{totals.players} pemain • {totals.scores} skor</p>
        {msg && <div className={"msg " + (msg.ok ? "ok" : "err")}>{msg.t}</div>}
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Pemeriksaan pola bot</h2>
        <p className="mute" style={{ fontSize: 13 }}>
          Heuristik dari rekaman lompatan, bukan bukti. <b>Cepat</b> = porsi jeda ≤ 3 frame (lebih dari 20 ketukan per detik).
          <b> Variasi</b> sangat kecil berarti ketukan seperti metronom. Bot yang ditulis dengan hati-hati bisa lolos dari pemeriksaan ini,
          jadi anggap hasilnya sebagai petunjuk untuk dilihat manusia, bukan keputusan otomatis.
        </p>
        {flagsErr && <div className="msg err">{flagsErr} (sudah menjalankan challenge.sql terbaru?)</div>}
        <table>
          <thead><tr><th>Risiko</th><th>Pemain</th><th>Aset</th><th>Lompatan</th><th>Cepat</th><th>Jeda min</th><th>Variasi</th><th>Profit</th><th></th></tr></thead>
          <tbody>
            {flags.map((r) => (
              <tr key={r.score_id}>
                <td style={{ color: r.risk === "tinggi" ? "var(--down)" : r.risk === "sedang" ? "#facc15" : "var(--mute)", fontWeight: 700 }}>{r.risk}</td>
                <td>{r.username}</td>
                <td>{r.asset} • {r.difficulty}{r.seed ? " • " + r.seed : ""}</td>
                <td>{r.flaps}</td>
                <td>{(Number(r.fast_share) * 100).toFixed(0)}%</td>
                <td>{r.min_delta}</td>
                <td>{Number(r.cv).toFixed(2)}</td>
                <td>{(Number(r.profit) * 100).toFixed(1).replace(".", ",")}%</td>
                <td><button className="btn alt" onClick={() => delScore(r.score_id)}>Hapus</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Skor terbaru</h2>
        <table>
          <thead><tr><th>Pemain</th><th>Aset</th><th>Level</th><th>Profit</th><th>Waktu</th><th></th></tr></thead>
          <tbody>
            {scores.map((r) => (
              <tr key={r.id}>
                <td>{uname(r)}</td>
                <td>{r.asset}</td>
                <td>{r.difficulty}</td>
                <td>{(r.profit * 100).toFixed(1).replace(".", ",")}%</td>
                <td>{new Date(r.created_at).toLocaleString("id-ID")}</td>
                <td><button className="btn alt" onClick={() => delScore(r.id)}>Hapus</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Pemain</h2>
        <table>
          <thead><tr><th>Username</th><th>Daftar</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <td>{p.username}{p.is_admin ? " 🛠" : ""}</td>
                <td>{new Date(p.created_at).toLocaleDateString("id-ID")}</td>
                <td className={p.banned ? "err" : "mute"}>{p.banned ? "Diblokir" : "Aktif"}</td>
                <td>{!p.is_admin && <button className="btn alt" onClick={() => toggleBan(p)}>{p.banned ? "Buka blokir" : "Blokir"}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
