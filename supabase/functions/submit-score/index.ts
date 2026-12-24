// Supabase Edge Function: submit-score
// Memutar ulang permainan dengan inti simulasi yang SAMA dengan game (sim.js).
// Skor hanya disimpan bila hasil putar ulang cocok dengan skor yang diklaim.
import { createClient } from "jsr:@supabase/supabase-js@2";
import "./sim.js";

// deno-lint-ignore no-explicit-any
const Sim = (globalThis as any).ChartSim;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

function wibDate(offsetDays = 0) {
  return new Date(Date.now() + 7 * 3600 * 1000 - offsetDays * 86400000).toISOString().slice(0, 10);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1) siapa pengirimnya?
  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: u, error: uerr } = await userClient.auth.getUser();
  if (uerr || !u?.user) return json({ error: "Kamu belum masuk" }, 401);
  const userId = u.user.id;

  // 2) validasi isi kiriman
  // deno-lint-ignore no-explicit-any
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Kiriman tidak valid" }, 400); }

  const asset = String(b?.asset ?? "");
  const diff = String(b?.diff ?? "");
  if (!Sim.ASSET_PARAMS[asset] || !Sim.DIFF_PARAMS[diff]) return json({ error: "Aset atau level tidak dikenal" }, 400);

  const seed: string | null = b?.seed ?? null;
  const rseed: string | null = b?.rseed ?? null;
  if (seed !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(seed)) return json({ error: "Seed tidak valid" }, 400);
    if (seed !== wibDate(0) && seed !== wibDate(1)) return json({ error: "Tantangan harian itu sudah ditutup" }, 400);
  } else if (typeof rseed !== "string" || !/^[a-z0-9]{6,24}$/.test(rseed)) {
    return json({ error: "Seed acak tidak valid" }, 400);
  }

  const replay = b?.replay;
  if (!Array.isArray(replay) || replay.length > 4000 || !replay.every((n: unknown) => Number.isInteger(n) && (n as number) >= 0)) {
    return json({ error: "Rekaman tidak ada atau terlalu panjang untuk diverifikasi" }, 422);
  }
  const frames = b?.frames, profit = b?.profit, dist = b?.dist, divs = b?.divs;
  if (!Number.isInteger(frames) || !Number.isFinite(profit) || !Number.isInteger(dist) || !Number.isInteger(divs)) {
    return json({ error: "Skor tidak valid" }, 400);
  }

  // 3) putar ulang dan bandingkan
  const v = Sim.verify({
    assetId: asset, diffId: diff,
    seedKey: seed !== null ? `${seed}:${asset}` : `free:${rseed}`,
    deltas: replay, frames, profit, dist, divs,
  });
  if (!v.ok) return json({ error: "Skor tidak lolos verifikasi: " + v.reason }, 422);

  // 4) simpan (service role melewati RLS; pemain tidak bisa menulis langsung)
  const admin = createClient(url, service);
  const { data: prof, error: perr } = await admin.from("profiles").select("banned").eq("id", userId).maybeSingle();
  if (perr) {
    console.error("profil gagal dibaca:", perr.code, perr.message);
    return json({ error: "Gagal membaca profil (" + (perr.code ?? "?") + "): " + perr.message }, 500);
  }
  if (!prof) return json({ error: "Profil tidak ditemukan untuk akun " + userId }, 403);
  if (prof.banned) return json({ error: "Akunmu diblokir" }, 403);

  const { error: ierr } = await admin.from("scores").insert({
    user_id: userId,
    asset,
    difficulty: diff,
    profit: v.profit,
    distance: v.dist,
    dividends: v.divs,
    seed,
    rng_seed: seed === null ? rseed : null,
    replay,
    game_version: Sim.VERSION,
    verified: true,
  });
  if (ierr) {
    const msg = ierr.message ?? "Gagal menyimpan";
    if (msg.includes("Terlalu cepat")) return json({ error: msg }, 429);
    if (ierr.code === "23505") return json({ error: "Rekaman ini sudah pernah dikirim" }, 409);
    return json({ error: msg }, 400);
  }
  return json({ ok: true, verified: true, profit: v.profit, dist: v.dist, dividends: v.divs });
});
