-- Jalankan SETELAH schema.sql: SQL Editor > New query > Run

alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists banned boolean not null default false;

-- Cek apakah pengguna saat ini admin
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Admin boleh menghapus skor mana pun
create policy "admin menghapus skor" on public.scores
  for delete to authenticated using (public.is_admin());

-- Admin boleh mengubah profil (misalnya memblokir pemain)
create policy "admin mengubah profil" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Pemain yang diblokir tidak bisa menambah skor
drop policy if exists "pengguna hanya menambah skor miliknya" on public.scores;
create policy "pengguna hanya menambah skor miliknya" on public.scores
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.banned)
  );

-- Jadikan dirimu admin (ganti USERNAME_KAMU dengan username yang kamu daftarkan):
-- update public.profiles set is_admin = true where username = 'USERNAME_KAMU';
