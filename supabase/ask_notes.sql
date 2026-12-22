-- Study Hub Feature: Ask My Notes (pgvector RAG) + Daily AI Quota + Quiz Bank
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- Prerequisite: supabase/schema.sql has already been run (uses public.notes and public.subjects).

-- 1. Enable pgvector extension for vector similarity search
create extension if not exists vector;

-- 2. Note chunks with 768-dimension embeddings (matches gemini-embedding-001 with outputDimensionality = 768)
create table if not exists public.note_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null check (char_length(trim(content)) > 0),
  embedding vector(768) not null,
  created_at timestamptz not null default now(),
  unique (note_id, chunk_index)
);

create index if not exists note_chunks_user_id_idx on public.note_chunks (user_id);
create index if not exists note_chunks_note_id_idx on public.note_chunks (note_id);
create index if not exists note_chunks_subject_id_idx on public.note_chunks (subject_id);
create index if not exists note_chunks_embedding_hnsw_idx
  on public.note_chunks
  using hnsw (embedding vector_cosine_ops);

alter table public.note_chunks enable row level security;

drop policy if exists "note_chunks_select_own" on public.note_chunks;
create policy "note_chunks_select_own" on public.note_chunks
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "note_chunks_insert_own" on public.note_chunks;
create policy "note_chunks_insert_own" on public.note_chunks
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = (select auth.uid())
    )
    and (
      subject_id is null
      or exists (
        select 1 from public.subjects s
        where s.id = subject_id and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "note_chunks_update_own" on public.note_chunks;
create policy "note_chunks_update_own" on public.note_chunks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = (select auth.uid())
    )
  );

drop policy if exists "note_chunks_delete_own" on public.note_chunks;
create policy "note_chunks_delete_own" on public.note_chunks
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Semantic search RPC (SECURITY INVOKER so RLS is always enforced!)
create or replace function public.match_note_chunks(
  query_embedding vector(768),
  match_threshold float default 0.35,
  match_count int default 6,
  filter_subject_id uuid default null
)
returns table (
  id uuid,
  note_id uuid,
  note_title text,
  subject_id uuid,
  content text,
  similarity float
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    nc.id,
    nc.note_id,
    n.title as note_title,
    nc.subject_id,
    nc.content,
    1 - (nc.embedding <=> query_embedding) as similarity
  from public.note_chunks nc
  join public.notes n on n.id = nc.note_id
  where nc.user_id = (select auth.uid())
    and (filter_subject_id is null or nc.subject_id = filter_subject_id)
    and 1 - (nc.embedding <=> query_embedding) > match_threshold
  order by nc.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 15);
$$;

revoke execute on function public.match_note_chunks(vector, float, int, uuid) from PUBLIC, anon;
grant execute on function public.match_note_chunks(vector, float, int, uuid) to authenticated;

-- 4. Per-user daily AI usage tracking (hardcoded 20 requests/day)
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default current_date,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table public.ai_usage enable row level security;

-- Users can READ their own usage count, but CANNOT insert/update/delete it directly.
drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own" on public.ai_usage
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Atomic quota check + increment (uses auth.uid(), never accepts a caller user_id or limit)
create or replace function public.consume_ai_quota()
returns table (
  allowed boolean,
  used integer,
  daily_limit integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit constant integer := 20;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.ai_usage (user_id, usage_date, request_count)
  values (v_user_id, current_date, 1)
  on conflict (user_id, usage_date) do update
    set request_count = public.ai_usage.request_count + 1
    where public.ai_usage.request_count < v_limit
  returning request_count into v_count;

  if v_count is not null then
    return query select true, v_count, v_limit;
  else
    select u.request_count into v_count
    from public.ai_usage u
    where u.user_id = v_user_id and u.usage_date = current_date;
    return query select false, coalesce(v_count, v_limit), v_limit;
  end if;
end;
$$;

revoke execute on function public.consume_ai_quota() from PUBLIC, anon;
grant execute on function public.consume_ai_quota() to authenticated;

-- 5. Saved quiz questions (stores reviewed AI-generated questions & ready for the Quizzes feature)
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  note_id uuid references public.notes(id) on delete set null,
  question text not null check (char_length(trim(question)) > 0),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index integer not null check (correct_index >= 0 and correct_index <= 3),
  explanation text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists quiz_questions_user_id_idx on public.quiz_questions (user_id);
create index if not exists quiz_questions_subject_id_idx on public.quiz_questions (subject_id);
create index if not exists quiz_questions_note_id_idx on public.quiz_questions (note_id);

alter table public.quiz_questions enable row level security;

drop policy if exists "quiz_questions_select_own" on public.quiz_questions;
create policy "quiz_questions_select_own" on public.quiz_questions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "quiz_questions_insert_own" on public.quiz_questions;
create policy "quiz_questions_insert_own" on public.quiz_questions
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
    and (
      note_id is null
      or exists (
        select 1 from public.notes n
        where n.id = note_id and n.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "quiz_questions_update_own" on public.quiz_questions;
create policy "quiz_questions_update_own" on public.quiz_questions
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
    and (
      note_id is null
      or exists (
        select 1 from public.notes n
        where n.id = note_id and n.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "quiz_questions_delete_own" on public.quiz_questions;
create policy "quiz_questions_delete_own" on public.quiz_questions
  for delete to authenticated
  using ((select auth.uid()) = user_id);
