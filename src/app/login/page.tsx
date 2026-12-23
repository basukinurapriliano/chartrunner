"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mode === "up" && !/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      return setMsg({ t: "Username 3-20 karakter: huruf, angka, atau _", ok: false });
    }
    setBusy(true);
    try {
      const sb = getSupabase();
      if (mode === "up") {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { username } } });
        if (error) throw error;
        if (data.session) router.push("/play");
        else setMsg({ t: "Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk.", ok: true });
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/play");
      }
    } catch (err) {
      setMsg({ t: err instanceof Error ? err.message : "Terjadi kesalahan", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: "0 auto" }}>
      <h1>{mode === "in" ? "Masuk" : "Daftar"}</h1>
      <form onSubmit={submit}>
        {mode === "up" && (
          <>
            <label htmlFor="u">Username (tampil di leaderboard)</label>
            <input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </>
        )}
        <label htmlFor="e">Email</label>
        <input id="e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        <label htmlFor="p">Password</label>
        <input id="p" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "in" ? "current-password" : "new-password"} required />
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button className="btn" disabled={busy}>{mode === "in" ? "Masuk" : "Daftar"}</button>
          <button type="button" className="btn alt" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
            {mode === "in" ? "Belum punya akun?" : "Sudah punya akun?"}
          </button>
        </div>
      </form>
      {msg && <div className={"msg " + (msg.ok ? "ok" : "err")}>{msg.t}</div>}
    </div>
  );
}
