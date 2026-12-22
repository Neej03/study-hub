-- Study Hub Feature: Flashcards with simple spaced repetition
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- Prerequisite: supabase/schema.sql has already been run (uses public.subjects and public.set_updated_at()).

-- 1. Table
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  front text not null check (char_length(trim(front)) > 0),
  back text not null check (char_length(trim(back)) > 0),
  -- Spaced repetition scheduling fields
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  ease_factor real not null default 2.5 check (ease_factor >= 1.3),
  next_review_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Indexes (fast RLS checks and "Due now" queries)
create index if not exists flashcards_user_id_idx on public.flashcards (user_id);
create index if not exists flashcards_subject_id_idx on public.flashcards (subject_id);
create index if not exists flashcards_user_due_idx on public.flashcards (user_id, next_review_at);

-- 3. Keep updated_at current
drop trigger if exists flashcards_set_updated_at on public.flashcards;
create trigger flashcards_set_updated_at
  before update on public.flashcards
  for each row execute function public.set_updated_at();

-- 4. Turn on Row Level Security (RLS)
alter table public.flashcards enable row level security;

-- 5. RLS policies (each user can only read and change their own flashcards,
--    and can only link a flashcard to their own subject)

drop policy if exists "flashcards_select_own" on public.flashcards;
create policy "flashcards_select_own" on public.flashcards
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "flashcards_insert_own" on public.flashcards;
create policy "flashcards_insert_own" on public.flashcards
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      subject_id is null
      or exists (
        select 1 from public.subjects s
        where s.id = subject_id and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "flashcards_update_own" on public.flashcards;
create policy "flashcards_update_own" on public.flashcards
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      subject_id is null
      or exists (
        select 1 from public.subjects s
        where s.id = subject_id and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "flashcards_delete_own" on public.flashcards;
create policy "flashcards_delete_own" on public.flashcards
  for delete to authenticated
  using ((select auth.uid()) = user_id);
