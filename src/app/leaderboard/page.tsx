"use client";
import { useEffect, useState } from "react";
import { ASSETS, DIFFS, getSupabase } from "@/lib/supabase";

type Row = {
  user_id: string;
  profit: number;
  distance: number;
  dividends: number;
  created_at: string;
  profiles: { username: string; banned: boolean } | { username: string; banned: boolean }[] | null;
};

function todayWIB() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function nameOf(r: Row) {
  const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  return p?.username ?? "pemain";
}

function bannedOf(r: Row) {
  const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  return !!p?.banned;
}

export default function LeaderboardPage() {
  const [asset, setAsset] = useState<string>("IHSG");
  const [diff, setDiff] = useState<string>("normal");
  const [period, setPeriod] = useState<"all" | "week">("all");
  const [mode, setMode] = useState<"free" | "daily">("daily");
  const [date, setDate] = useState<string>(todayWIB());
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        let q = getSupabase()
          .from("scores")
          .select("user_id, profit, distance, dividends, created_at, profiles(username, banned)")
          .eq("asset", asset)
          .eq("difficulty", diff)
          .eq("verified", true)
          .order("profit", { ascending: false })
          .limit(300);
        q = mode === "daily" ? q.eq("seed", date) : q.is("seed", null);
        if (mode === "free" && period === "week") q = q.gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
        const { data, error } = await q;
        if (error) throw error;
        // Ambil skor terbaik per pemain
        const seen = new Set<string>();
        const best: Row[] = [];
        for (const r of (data ?? []) as unknown as Row[]) {
          if (seen.has(r.user_id) || bannedOf(r)) continue;
          seen.add(r.user_id);
          best.push(r);
          if (best.length === 50) break;
        }
        if (!cancelled) setRows(best);
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat leaderboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [asset, diff, period, mode, date]);

  return (
    <div className="card">
      <h1>Leaderboard</h1>
      <div className="row">
        <select aria-label="Aset" value={asset} onChange={(e) => setAsset(e.target.value)}>
          {ASSETS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select aria-label="Tingkat kesulitan" value={diff} onChange={(e) => setDiff(e.target.value)}>
          {DIFFS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select aria-label="Mode" value={mode} onChange={(e) => setMode(e.target.value as "free" | "daily")}>
          <option value="daily">Tantangan harian</option>
          <option value="free">Mode bebas</option>
        </select>
        {mode === "daily" ? (
          <input aria-label="Tanggal tantangan" type="date" value={date} max={todayWIB()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        ) : (
          <select aria-label="Periode" value={period} onChange={(e) => setPeriod(e.target.value as "all" | "week")}>
            <option value="all">Sepanjang waktu</option>
            <option value="week">7 hari terakhir</option>
          </select>
        )}
      </div>
      {err && <div className="msg err">{err}</div>}
      {loading ? <p className="mute">Memuat…</p> : rows.length === 0 && !err ? (
        <p className="mute">Belum ada skor untuk kombinasi ini.</p>
      ) : (
        <table>
          <thead><tr><th>#</th><th>Pemain</th><th>Profit</th><th>Jarak</th><th>Dividen</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.user_id}>
                <td>{i + 1}</td>
                <td>{nameOf(r)}</td>
                <td style={{ color: r.profit >= 0 ? "var(--up)" : "var(--down)" }}>
                  {(r.profit >= 0 ? "+" : "") + (r.profit * 100).toFixed(1).replace(".", ",")}%
                </td>
                <td>{Math.round(r.distance)} m</td>
                <td>{r.dividends}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
