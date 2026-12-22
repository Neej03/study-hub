-- Study Hub Feature: Quiz Attempts (feeds Dashboard accuracy & weak-topic analytics)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- Prerequisite: supabase/schema.sql has already been run (uses public.subjects).

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic text not null default '',
  correct_count integer not null check (correct_count >= 0),
  total_questions integer not null check (total_questions > 0),
  constraint quiz_attempts_valid_score check (correct_count <= total_questions),
  attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists quiz_attempts_user_id_idx on public.quiz_attempts (user_id);
create index if not exists quiz_attempts_subject_id_idx on public.quiz_attempts (subject_id);
create index if not exists quiz_attempts_user_attempted_idx on public.quiz_attempts (user_id, attempted_at desc);

alter table public.quiz_attempts enable row level security;

drop policy if exists "quiz_attempts_select_own" on public.quiz_attempts;
create policy "quiz_attempts_select_own" on public.quiz_attempts
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "quiz_attempts_insert_own" on public.quiz_attempts;
create policy "quiz_attempts_insert_own" on public.quiz_attempts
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

drop policy if exists "quiz_attempts_update_own" on public.quiz_attempts;
create policy "quiz_attempts_update_own" on public.quiz_attempts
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

drop policy if exists "quiz_attempts_delete_own" on public.quiz_attempts;
create policy "quiz_attempts_delete_own" on public.quiz_attempts
  for delete to authenticated
  using ((select auth.uid()) = user_id);
