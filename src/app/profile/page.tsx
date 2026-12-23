"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ASSETS, DIFFS, getSupabase } from "@/lib/supabase";

type S = { asset: string; difficulty: string; profit: number; distance: number; dividends: number; seed: string | null; created_at: string };

const pct = (p: number) => (p >= 0 ? "+" : "") + (p * 100).toFixed(1).replace(".", ",") + "%";

export default function ProfilePage() {
  const [state, setState] = useState<"loading" | "guest" | "ok">("loading");
  const [name, setName] = useState("");
  const [rows, setRows] = useState<S[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const sb = getSupabase();
        const { data: sess } = await sb.auth.getSession();
        const uid = sess.session?.user.id;
        if (!uid) return setState("guest");
        const [p, s] = await Promise.all([
          sb.from("profiles").select("username").eq("id", uid).maybeSingle(),
          sb.from("scores").select("asset, difficulty, profit, distance, dividends, seed, created_at")
            .eq("user_id", uid).eq("verified", true).order("created_at", { ascending: false }).limit(2000),
        ]);
        if (s.error) throw s.error;
        setName(p.data?.username ?? "pemain");
        setRows((s.data ?? []) as S[]);
        setState("ok");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Gagal memuat profil");
        setState("guest");
      }
    })();
  }, []);

  if (state === "loading") return <p className="mute">Memuat…</p>;
  if (state === "guest") {
    return (
      <div className="card">
        <h1>Profil</h1>
        <p className="mute">Masuk untuk melihat rekor dan statistikmu.</p>
        {err && <div className="msg err">{err}</div>}
        <Link className="btn" href="/login">Masuk</Link>
      </div>
    );
  }

  const free = rows.filter((r) => !r.seed);
  const daily = rows.filter((r) => r.seed);
  const best = (asset: string, diff: string, list: S[]) =>
    list.filter((r) => r.asset === asset && r.difficulty === diff).reduce<number | null>((m, r) => (m === null || r.profit > m ? r.profit : m), null);
  const totalDiv = rows.reduce((a, r) => a + r.dividends, 0);
  const totalDist = rows.reduce((a, r) => a + r.distance, 0);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <h1>{name}</h1>
        <p className="mute">
          {rows.length} permainan terverifikasi • {daily.length} tantangan harian • {totalDiv} dividen • {Math.round(totalDist)} m
        </p>
        <Link className="btn" href="/play">Main</Link>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Rekor mode bebas</h2>
        <table>
          <thead><tr><th>Aset</th>{DIFFS.map((d) => <th key={d.id}>{d.name}</th>)}</tr></thead>
          <tbody>
            {ASSETS.map((a) => (
              <tr key={a.id}>
                <td>{a.name}</td>
                {DIFFS.map((d) => {
                  const b = best(a.id, d.id, free);
                  return <td key={d.id} style={{ color: b === null ? "var(--mute)" : b >= 0 ? "var(--up)" : "var(--down)" }}>{b === null ? "–" : pct(b)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Tantangan harian terbaru</h2>
        {daily.length === 0 ? <p className="mute">Belum ada. Coba tantangan hari ini!</p> : (
          <table>
            <thead><tr><th>Tanggal</th><th>Aset</th><th>Level</th><th>Profit</th></tr></thead>
            <tbody>
              {daily.slice(0, 15).map((r, i) => (
                <tr key={i}><td>{r.seed}</td><td>{r.asset}</td><td>{r.difficulty}</td><td>{pct(r.profit)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
