-- Jalankan seluruh file ini di Supabase: SQL Editor > New query > Run

-- 1) Profil pemain (username publik untuk leaderboard)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null
    check (char_length(username) between 3 and 20 and username ~ '^[A-Za-z0-9_]+$'),
  created_at timestamptz not null default now()
);

-- Buat profil otomatis saat pengguna mendaftar
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'player_' || substr(new.id::text, 1, 8))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) Skor
create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  asset text not null check (asset in ('IHSG','BBCA','TLKM','GOTO','USDIDR','XAU','BTC')),
  difficulty text not null check (difficulty in ('mudah','normal','sulit')),
  profit numeric(8,4) not null check (profit between -1 and 20),
  distance int not null check (distance between 0 and 100000),
  dividends int not null check (dividends between 0 and 5000),
  created_at timestamptz not null default now()
);

create index scores_board_idx on public.scores (asset, difficulty, profit desc);
create index scores_user_idx on public.scores (user_id, created_at desc);

-- Batasi spam: maksimal 1 skor per 8 detik per pengguna
create or replace function public.limit_score_rate()
returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from public.scores
    where user_id = new.user_id and created_at > now() - interval '8 seconds'
  ) then
    raise exception 'Terlalu cepat, coba lagi sebentar';
  end if;
  return new;
end;
$$;

create trigger scores_rate_limit
  before insert on public.scores
  for each row execute function public.limit_score_rate();

-- 3) Row Level Security
alter table public.profiles enable row level security;
alter table public.scores enable row level security;

create policy "profil dapat dibaca semua orang" on public.profiles
  for select using (true);

create policy "skor dapat dibaca semua orang" on public.scores
  for select using (true);

create policy "pengguna hanya menambah skor miliknya" on public.scores
  for insert to authenticated with check (auth.uid() = user_id);

-- Tidak ada policy update/delete: skor tidak bisa diubah dari klien.
