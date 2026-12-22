"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, CheckCircle2, RotateCw } from "lucide-react";
import { reviewFlashcard } from "@/app/flashcards/actions";
import { ProgressRing } from "@/components/motion/progress-ring";
import { StreakCelebration } from "@/components/motion/streak-celebration";
import { Button } from "@/components/ui/button";
import {
  calculateNextReview,
  type Flashcard,
  type ReviewRating,
} from "@/lib/flashcards";

const RATINGS: {
  key: ReviewRating;
  label: string;
  shortcut: string;
  className: string;
}[] = [
  {
    key: "again",
    label: "Again",
    shortcut: "1",
    className:
      "border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300",
  },
  {
    key: "hard",
    label: "Hard",
    shortcut: "2",
    className:
      "border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300",
  },
  {
    key: "good",
    label: "Good",
    shortcut: "3",
    className:
      "border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300",
  },
  {
    key: "easy",
    label: "Easy",
    shortcut: "4",
    className:
      "border-blue-500/40 text-blue-700 hover:bg-blue-500/10 dark:text-blue-300",
  },
];

type FlashcardReviewerProps = {
  cards: Flashcard[];
  subjectName?: string;
};

export function FlashcardReviewer({
  cards,
  subjectName,
}: FlashcardReviewerProps) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastNotice, setLastNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const total = cards.length;
  const currentCard = cards[index];

  function handleRate(rating: ReviewRating) {
    if (!currentCard || isPending) return;
    setError(null);

    startTransition(async () => {
      const result = await reviewFlashcard(currentCard.id, rating);
      if (result.error) {
        setError(result.error);
        return;
      }

      setLastNotice(
        result.label
          ? `Scheduled next review in ${result.label}.`
          : "Review saved.",
      );
      setRevealed(false);
      setIndex((prev) => prev + 1);
    });
  }

  if (total === 0 || !currentCard) {
    return (
      <div className="space-y-6">
        <Link
          href="/flashcards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Flashcards
        </Link>

        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <div className="mb-4">
            <StreakCelebration>
              <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-7" />
              </div>
            </StreakCelebration>
          </div>
          <h1 className="text-xl font-semibold text-foreground">
            {total === 0 ? "No cards due right now" : "You’re all caught up!"}
          </h1>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {total === 0
              ? subjectName
                ? `All flashcards in ${subjectName} are scheduled for later.`
                : "Create new flashcards or come back when your next review is due."
              : `You reviewed ${total} ${total === 1 ? "card" : "cards"}. ${lastNotice ?? ""}`}
          </p>
          <Button asChild className="mt-6">
            <Link href="/flashcards">Return to Flashcards</Link>
          </Button>
        </div>
      </div>
    );
  }

  const progressPct = Math.round((index / total) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/flashcards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Flashcards
        </Link>

        <div className="flex items-center gap-2.5">
          <p className="text-sm text-muted-foreground">
            Card {index + 1} of {total}
          </p>
          <ProgressRing
            value={progressPct}
            size={34}
            strokeWidth={3.5}
            colorClassName="stroke-emerald-500"
          />
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {lastNotice && (
        <p className="text-center text-xs text-muted-foreground">{lastNotice}</p>
      )}

      <div
        role="button"
        tabIndex={0}
        onClick={() => setRevealed((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            setRevealed((prev) => !prev);
          }
        }}
        className="flex min-h-[280px] cursor-pointer flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-8"
      >
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <span>{revealed ? "Answer" : "Question"}</span>
          <span className="inline-flex items-center gap-1">
            <RotateCw className="size-3.5" />
            Tap to flip
          </span>
        </div>

        <motion.p
          key={`${currentCard.id}-${revealed ? "back" : "front"}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="my-8 whitespace-pre-wrap text-center text-lg font-medium leading-relaxed text-foreground sm:text-xl"
        >
          {revealed ? currentCard.back : currentCard.front}
        </motion.p>

        <p className="text-center text-xs text-muted-foreground">
          {revealed
            ? "How well did you remember this?"
            : "Try recalling the answer before revealing it."}
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {!revealed ? (
        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={() => setRevealed(true)}
        >
          Show answer
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RATINGS.map((rating) => {
            const preview = calculateNextReview(currentCard, rating.key);
            return (
              <Button
                key={rating.key}
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleRate(rating.key)}
                className={`flex h-auto flex-col gap-0.5 py-3 ${rating.className}`}
              >
                <span className="text-sm font-semibold">{rating.label}</span>
                <span className="text-xs opacity-80">{preview.label}</span>
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
