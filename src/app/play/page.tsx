"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

type ScoreMsg = {
  type: "chartrunner-score";
  asset: string;
  diff: string;
  profit: number;
  dist: number;
  divs: number;
  frames: number;
  seed?: string | null;
  rseed?: string | null;
  replay?: number[] | null;
};

const ASSET_IDS = ["IHSG", "BBCA", "TLKM", "GOTO", "USDIDR", "XAU", "BTC"];
const DIFF_IDS = ["mudah", "normal", "sulit"];

function todayWIB() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

// Rekor terbaik pemain dari server, dalam format kunci yang dipakai game
async function loadBests(): Promise<Record<string, number>> {
  const sb = getSupabase();
  const { data: sess } = await sb.auth.getSession();
  const uid = sess.session?.user.id;
  if (!uid) return {};
  const { data, error } = await sb
    .from("scores")
    .select("asset, difficulty, profit, seed")
    .eq("user_id", uid)
    .eq("verified", true)
    .limit(2000);
  if (error || !data) return {};
  const today = todayWIB();
  const bests: Record<string, number> = {};
  for (const r of data as { asset: string; difficulty: string; profit: number; seed: string | null }[]) {
    if (r.seed && r.seed !== today) continue; // game hanya menyimpan rekor harian untuk hari ini
    const key = `${r.asset}:${r.difficulty}` + (r.seed ? `:${r.seed}` : "");
    bests[key] = Math.max(bests[key] ?? 0, Number(r.profit));
  }
  return bests;
}

function isScore(d: unknown): d is ScoreMsg {
  const m = d as ScoreMsg;
  return !!m && m.type === "chartrunner-score" && ASSET_IDS.includes(m.asset) && DIFF_IDS.includes(m.diff) &&
    Number.isFinite(m.profit) && Number.isFinite(m.dist) && Number.isFinite(m.divs) && Number.isFinite(m.frames) &&
    (m.seed == null || /^\d{4}-\d{2}-\d{2}$/.test(m.seed)) &&
    (m.replay == null || (Array.isArray(m.replay) && m.replay.length <= 4000 && m.replay.every((n) => Number.isInteger(n) && n >= 0)));
}

export default function PlayPage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [status, setStatus] = useState<{ t: string; ok: boolean } | null>(null);

  useEffect(() => {
    try {
      const sb = getSupabase();
      sb.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
      const { data } = sb.auth.onAuthStateChange((_e, s) => setLoggedIn(!!s));
      return () => data.subscription.unsubscribe();
    } catch {
      setLoggedIn(false);
    }
  }, []);

  useEffect(() => {
    async function onMessage(ev: MessageEvent) {
      if (ev.origin !== window.location.origin) return;
      if (ev.source !== frame.current?.contentWindow) return;
      if ((ev.data as { type?: string } | null)?.type === "chartrunner-ready") {
        try {
          const bests = await loadBests();
          if (Object.keys(bests).length) {
            frame.current?.contentWindow?.postMessage({ type: "chartrunner-bests", bests }, window.location.origin);
          }
        } catch { /* abaikan */ }
        return;
      }
      if (!isScore(ev.data)) return;
      const m = ev.data;
      try {
        const sb = getSupabase();
        const { data } = await sb.auth.getSession();
        if (!data.session) return setStatus({ t: "Skor tidak disimpan. Masuk dulu agar masuk leaderboard.", ok: false });
        if (!m.replay) return setStatus({ t: "Permainan terlalu panjang untuk diverifikasi, skor tidak disimpan.", ok: false });
        setStatus({ t: "Memverifikasi skor…", ok: true });
        const { error } = await sb.functions.invoke("submit-score", {
          body: {
            asset: m.asset,
            diff: m.diff,
            profit: m.profit,
            dist: Math.round(m.dist),
            divs: Math.round(m.divs),
            frames: Math.round(m.frames),
            seed: m.seed ?? null,
            rseed: m.rseed ?? null,
            replay: m.replay,
          },
        });
        if (error) {
          let msg = error.message;
          if (error instanceof FunctionsHttpError) {
            try { msg = (await error.context.json()).error ?? msg; } catch { /* abaikan */ }
          }
          throw new Error(msg);
        }
        setStatus({ t: m.seed ? "Skor tantangan harian terverifikasi dan tersimpan ✔" : "Skor terverifikasi dan tersimpan ✔", ok: true });
      } catch (err) {
        setStatus({ t: err instanceof Error ? err.message : "Gagal menyimpan skor", ok: false });
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div>
      <iframe ref={frame} src="/game.html" title="Chart Runner" />
      <div className="msg">
        {loggedIn === false && (
          <span className="mute">Kamu bermain sebagai tamu. <Link href="/login"><u>Masuk</u></Link> agar skormu masuk leaderboard.</span>
        )}
        {status && <div className={status.ok ? "ok" : "err"}>{status.t}</div>}
      </div>
    </div>
  );
}
