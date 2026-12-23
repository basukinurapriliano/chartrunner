-- Jalankan SETELAH schema.sql (dan admin.sql).
-- Tantangan harian + verifikasi skor lewat Edge Function. Aman dijalankan ulang.

alter table public.scores
  add column if not exists seed text,
  add column if not exists rng_seed text,
  add column if not exists replay jsonb,
  add column if not exists game_version smallint,
  add column if not exists verified boolean not null default false;

alter table public.scores drop constraint if exists scores_seed_format;
alter table public.scores drop constraint if exists scores_rng_seed_format;
alter table public.scores drop constraint if exists scores_replay_size;
alter table public.scores
  add constraint scores_seed_format check (seed is null or seed ~ '^\d{4}-\d{2}-\d{2}$'),
  add constraint scores_rng_seed_format check (rng_seed is null or rng_seed ~ '^[a-z0-9]{6,24}$'),
  add constraint scores_replay_size check (
    replay is null or (jsonb_typeof(replay) = 'array' and jsonb_array_length(replay) <= 4000)
  );

create index if not exists scores_daily_idx
  on public.scores (seed, asset, difficulty, profit desc) where seed is not null;

-- Rekaman yang sama tidak boleh dikirim dua kali (mencegah menyalin skor orang lain)
create unique index if not exists scores_replay_unique
  on public.scores (md5(replay::text)) where replay is not null;

-- Skor tantangan harian hanya untuk tanggal hari ini atau kemarin (zona WIB)
create or replace function public.check_score_seed()
returns trigger language plpgsql as $$
declare
  today text := to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
  yesterday text := to_char((now() - interval '1 day') at time zone 'Asia/Jakarta', 'YYYY-MM-DD');
begin
  if new.seed is not null and new.seed not in (today, yesterday) then
    raise exception 'Tantangan harian itu sudah ditutup';
  end if;
  return new;
end;
$$;

drop trigger if exists scores_seed_check on public.scores;
create trigger scores_seed_check
  before insert on public.scores
  for each row execute function public.check_score_seed();

-- Skor hanya boleh masuk lewat Edge Function (service role), bukan langsung dari browser
drop policy if exists "pengguna hanya menambah skor miliknya" on public.scores;
revoke insert on public.scores from anon, authenticated;

-- Sembunyikan rekaman dan seed acak dari API publik (agar tidak bisa disalin)
revoke select on public.scores from anon, authenticated;
grant select (id, user_id, asset, difficulty, profit, distance, dividends, created_at, seed, verified, game_version)
  on public.scores to anon, authenticated;

-- Pemeriksaan pola bot (khusus admin): ringkasan pola lompatan dari rekaman tiap skor.
-- Ini heuristik, bukan bukti: dipakai untuk memilih skor yang perlu dilihat manusia.
--   fast_share : porsi jeda antar lompatan <= 3 frame (>20 ketukan/detik, sulit untuk manusia)
--   cv         : variasi jeda (simpangan baku / rata-rata); sangat kecil = ketukan seperti metronom
create or replace function public.admin_score_flags(max_rows int default 100)
returns table (
  score_id bigint, username text, asset text, difficulty text, profit numeric, seed text,
  created_at timestamptz, flaps int, fast_share numeric, min_delta int, cv numeric, risk text
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Hanya admin';
  end if;
  return query
  with d as (
    select s.id as sid, e.v::int as v
    from public.scores s,
         lateral jsonb_array_elements_text(s.replay) with ordinality as e(v, ord)
    where s.replay is not null and e.ord > 1
  ), agg as (
    select sid, count(*)::int as n,
           avg((v <= 3)::int)::numeric as fast_share,
           min(v) as min_delta,
           case when avg(v) > 0 then stddev_pop(v) / avg(v) else 0 end::numeric as cv
    from d group by sid
  ), r as (
    select s.id as sid, p.username as uname, s.asset as a, s.difficulty as df, s.profit as pr, s.seed as sd,
           s.created_at as ca, g.n + 1 as flaps, round(g.fast_share, 3) as fast_share,
           g.min_delta, round(g.cv, 3) as cv,
           case
             when g.n >= 40 and g.fast_share > 0.25 then 'tinggi'
             when g.n >= 40 and (g.fast_share > 0.1 or g.cv < 0.25) then 'sedang'
             else 'rendah'
           end as risk
    from agg g
    join public.scores s on s.id = g.sid
    join public.profiles p on p.id = s.user_id
  )
  select r.sid, r.uname, r.a, r.df, r.pr, r.sd, r.ca, r.flaps, r.fast_share, r.min_delta, r.cv, r.risk
  from r
  order by case r.risk when 'tinggi' then 0 when 'sedang' then 1 else 2 end, r.ca desc
  limit max_rows;
end;
$$;

revoke all on function public.admin_score_flags(int) from public, anon;
grant execute on function public.admin_score_flags(int) to authenticated;
