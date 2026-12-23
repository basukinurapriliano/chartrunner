"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function Nav() {
  const path = usePathname();
  const [name, setName] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      const sb = getSupabase();
      const load = async (uid?: string) => {
        if (!uid) { setName(null); setAdmin(false); return; }
        const { data } = await sb.from("profiles").select("username, is_admin").eq("id", uid).maybeSingle();
        setName(data?.username ?? "pemain");
        setAdmin(!!data?.is_admin);
      };
      sb.auth.getSession().then(({ data }) => load(data.session?.user.id));
      const { data } = sb.auth.onAuthStateChange((_e, session) => load(session?.user.id));
      unsub = () => data.subscription.unsubscribe();
    } catch {
      /* env belum diisi */
    }
    return () => unsub?.();
  }, []);

  const [theme, setTheme] = useState("dark");
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  }, []);
  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch {}
  }

  async function logout() {
    try { await getSupabase().auth.signOut(); } catch {}
  }

  const link = (href: string, label: string) => (
    <Link className={"l" + (path === href ? " active" : "")} href={href}>{label}</Link>
  );

  return (
    <nav className="top">
      <Link className="brand" href="/" aria-label="Akademi Saham: Chart Runner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.png" alt="" />
        <span>Akademi<br />Saham</span>
      </Link>
      <div className="links">
        {link("/", "Beranda")}
        {link("/tentang", "Tentang")}
        {link("/play", "Main")}
        {link("/leaderboard", "Leaderboard")}
        {link("/glosarium", "Glosarium")}
        {name && link("/profile", "Profil")}
        {admin && link("/admin", "Admin")}
      </div>
      <span className="sp" />
      <button className="tg" onClick={toggleTheme} aria-label={theme === "light" ? "Ganti ke tema gelap" : "Ganti ke tema terang"} title="Ganti tema">
        {theme === "light" ? "🌙" : "☀️"}
      </button>
      {name ? (
        <div className="who">
          <span className="mute" style={{ fontSize: 15 }}>{name}</span>
          <button className="btn alt" onClick={logout}>Keluar</button>
        </div>
      ) : (
        <Link className="btn" href="/login">Masuk</Link>
      )}
    </nav>
  );
}
