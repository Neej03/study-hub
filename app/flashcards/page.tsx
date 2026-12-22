import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  FlashcardsBoard,
  type FlashcardListItem,
} from "@/components/flashcards/flashcards-board";
import { formatDueStatus, type Flashcard } from "@/lib/flashcards";
import type { Subject } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

function FlashcardsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-36 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-44 animate-pulse rounded-lg bg-muted" />
        </div>
        <div className="h-9 w-full animate-pulse rounded-lg bg-muted sm:w-48" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-40 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

function attachDueStatus(rawCards: Flashcard[]): FlashcardListItem[] {
  const nowMs = Date.now();
  return rawCards.map((card) => {
    const due = formatDueStatus(card.next_review_at, nowMs);
    return {
      ...card,
      isDue: due.isDue,
      dueLabel: due.label,
    };
  });
}

async function FlashcardsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const [cardsRes, subjectsRes] = await Promise.all([
    supabase
      .from("flashcards")
      .select(
        "id, user_id, subject_id, front, back, interval_days, repetitions, ease_factor, next_review_at, last_reviewed_at, created_at, updated_at",
      )
      .order("next_review_at", { ascending: true }),
    supabase
      .from("subjects")
      .select("id, name, color")
      .order("name", { ascending: true }),
  ]);

  if (cardsRes.error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-medium text-destructive">
              Could not load your flashcards
            </h1>
            <p className="mt-1 text-sm text-destructive/90">
              {cardsRes.error.message ||
                "Make sure supabase/flashcards.sql has been run, then try again."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const cards = attachDueStatus((cardsRes.data ?? []) as Flashcard[]);

  const subjects = (subjectsRes.data ?? []) as Pick<
    Subject,
    "id" | "name" | "color"
  >[];

  return <FlashcardsBoard cards={cards} subjects={subjects} />;
}

export default function FlashcardsPage() {
  return (
    <AppShell>
      <Suspense fallback={<FlashcardsSkeleton />}>
        <FlashcardsContent />
      </Suspense>
    </AppShell>
  );
}
