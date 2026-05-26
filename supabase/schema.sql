-- Supabase schema for English Verb Memorizer
create extension if not exists pgcrypto;

create table if not exists public.verbs (
  id uuid primary key default gen_random_uuid(),
  v1 text not null,
  v2 text not null,
  v3 text not null,
  meaning_id text not null,
  level text default 'A1',
  category text default 'general',
  verb_type text default 'regular',
  batch_number int default 1,
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  unique(v1, meaning_id)
);

create table if not exists public.daily_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  study_date date not null,
  verb_id uuid not null references public.verbs(id) on delete cascade,
  created_at timestamp with time zone default now(),
  unique(user_id, study_date, verb_id)
);

create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_date date not null,
  score int not null,
  total int not null,
  created_at timestamp with time zone default now()
);

alter table public.verbs enable row level security;
alter table public.daily_words enable row level security;
alter table public.quiz_results enable row level security;

drop policy if exists "Anyone can read active verbs" on public.verbs;
create policy "Anyone can read active verbs"
on public.verbs for select
using (is_active = true);

drop policy if exists "Users can read own daily words" on public.daily_words;
create policy "Users can read own daily words"
on public.daily_words for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert own daily words" on public.daily_words;
create policy "Users can insert own daily words"
on public.daily_words for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can read own quiz results" on public.quiz_results;
create policy "Users can read own quiz results"
on public.quiz_results for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert own quiz results" on public.quiz_results;
create policy "Users can insert own quiz results"
on public.quiz_results for insert
with check (auth.uid() = user_id);

create or replace function public.generate_daily_words(p_limit int default 10)
returns table (
  id uuid,
  v1 text,
  v2 text,
  v3 text,
  meaning_id text,
  level text,
  category text,
  verb_type text,
  batch_number int,
  study_date date
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.daily_words (user_id, study_date, verb_id)
  select v_user_id, v_today, v.id
  from public.verbs v
  where v.is_active = true
    and not exists (
      select 1 from public.daily_words dw
      where dw.user_id = v_user_id
        and dw.verb_id = v.id
    )
  order by random()
  limit greatest(p_limit - (
    select count(*) from public.daily_words dw
    where dw.user_id = v_user_id and dw.study_date = v_today
  ), 0)
  on conflict do nothing;

  return query
  select v.id, v.v1, v.v2, v.v3, v.meaning_id, v.level, v.category, v.verb_type, v.batch_number, dw.study_date
  from public.daily_words dw
  join public.verbs v on v.id = dw.verb_id
  where dw.user_id = v_user_id
    and dw.study_date = v_today
  order by dw.created_at asc;
end;
$$;

grant execute on function public.generate_daily_words(int) to authenticated;