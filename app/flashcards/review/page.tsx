import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FlashcardReviewer } from "@/components/flashcards/flashcard-reviewer";
import type { Flashcard } from "@/lib/flashcards";
import { isValidUuid } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

type ReviewPageProps = {
  searchParams: Promise<{ subject?: string }>;
};

async function ReviewContent({ searchParams }: ReviewPageProps) {
  const params = await searchParams;
  const subjectId =
    params.subject && isValidUuid(params.subject) ? params.subject : null;

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  let query = supabase
    .from("flashcards")
    .select(
      "id, user_id, subject_id, front, back, interval_days, repetitions, ease_factor, next_review_at, last_reviewed_at, created_at, updated_at",
    )
    .lte("next_review_at", new Date().toISOString())
    .order("next_review_at", { ascending: true });

  if (subjectId) {
    query = query.eq("subject_id", subjectId);
  }

  const [{ data: cards, error }, subjectRes] = await Promise.all([
    query,
    subjectId
      ? supabase
          .from("subjects")
          .select("name")
          .eq("id", subjectId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-medium text-destructive">
              Could not start review session
            </h1>
            <p className="mt-1 text-sm text-destructive/90">{error.message}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <FlashcardReviewer
      cards={(cards ?? []) as Flashcard[]}
      subjectName={subjectRes.data?.name}
    />
  );
}

export default function FlashcardReviewPage(props: ReviewPageProps) {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-2xl space-y-6">
            <div className="h-5 w-40 animate-pulse rounded bg-muted" />
            <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
            <div className="h-[280px] animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <ReviewContent searchParams={props.searchParams} />
      </Suspense>
    </AppShell>
  );
}
