import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { AskWorkspace } from "@/components/ask/ask-workspace";
import { isGeminiConfigured } from "@/lib/ai/gemini";
import { AI_DAILY_LIMIT, type NoteOption } from "@/lib/ai/types";
import type { Subject } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

function AskSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="h-14 animate-pulse rounded-xl bg-muted" />
      <div className="h-11 animate-pulse rounded-lg bg-muted" />
      <div className="h-44 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

async function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

async function AskContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const today = await getTodayDateString();

  const [notesRes, subjectsRes, chunksRes, usageRes, quizRes] =
    await Promise.all([
      supabase
        .from("notes")
        .select("id, title, subject_id")
        .order("updated_at", { ascending: false }),
      supabase
        .from("subjects")
        .select("id, name, color")
        .order("name", { ascending: true }),
      supabase.from("note_chunks").select("note_id"),
      supabase
        .from("ai_usage")
        .select("request_count")
        .eq("usage_date", today)
        .maybeSingle(),
      supabase
        .from("quiz_questions")
        .select("id", { count: "exact", head: true }),
    ]);

  const notes = (notesRes.data ?? []) as NoteOption[];
  const subjects = (subjectsRes.data ?? []) as Pick<
    Subject,
    "id" | "name" | "color"
  >[];
  const indexedNoteCount = new Set(
    (chunksRes.data ?? []).map((row) => row.note_id),
  ).size;

  return (
    <AskWorkspace
      aiConfigured={isGeminiConfigured()}
      notes={notes}
      subjects={subjects}
      indexedNoteCount={indexedNoteCount}
      savedQuizCount={quizRes.count ?? 0}
      initialQuota={{
        used: usageRes.data?.request_count ?? 0,
        dailyLimit: AI_DAILY_LIMIT,
      }}
    />
  );
}

export default function AskPage() {
  return (
    <AppShell>
      <Suspense fallback={<AskSkeleton />}>
        <AskContent />
      </Suspense>
    </AppShell>
  );
}
