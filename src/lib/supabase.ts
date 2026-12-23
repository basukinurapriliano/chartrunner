import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

// Dibuat saat dipakai (di browser), bukan saat build.
export function getSupabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi di .env.local");
    }
    client = createClient(url, key);
  }
  return client;
}

export const ASSETS = [
  { id: "IHSG", name: "IHSG" },
  { id: "BBCA", name: "Saham BBCA" },
  { id: "TLKM", name: "Saham TLKM" },
  { id: "GOTO", name: "Saham GOTO" },
  { id: "USDIDR", name: "USD/IDR" },
  { id: "XAU", name: "Emas" },
  { id: "BTC", name: "Bitcoin" },
] as const;

export const DIFFS = [
  { id: "mudah", name: "Mudah" },
  { id: "normal", name: "Normal" },
  { id: "sulit", name: "Sulit" },
] as const;
