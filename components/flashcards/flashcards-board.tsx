"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Layers, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { DeleteFlashcardDialog } from "@/components/flashcards/delete-flashcard-dialog";
import { FlashcardFormDialog } from "@/components/flashcards/flashcard-form-dialog";
import { Button } from "@/components/ui/button";
import type { Flashcard } from "@/lib/flashcards";
import type { Subject } from "@/lib/subjects";

export type FlashcardListItem = Flashcard & {
  isDue: boolean;
  dueLabel: string;
};

type FlashcardsBoardProps = {
  cards: FlashcardListItem[];
  subjects: Pick<Subject, "id" | "name" | "color">[];
};

export function FlashcardsBoard({ cards, subjects }: FlashcardsBoardProps) {
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [deleting, setDeleting] = useState<Flashcard | null>(null);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Pick<Subject, "id" | "name" | "color">>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const filteredCards = useMemo(() => {
    if (filterSubject === "all") return cards;
    if (filterSubject === "none") return cards.filter((c) => !c.subject_id);
    return cards.filter((c) => c.subject_id === filterSubject);
  }, [cards, filterSubject]);

  const dueCount = useMemo(
    () => filteredCards.filter((c) => c.isDue).length,
    [filteredCards],
  );

  const reviewHref =
    filterSubject !== "all" && filterSubject !== "none"
      ? `/flashcards/review?subject=${filterSubject}`
      : "/flashcards/review";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Flashcards
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dueCount} due now · {filteredCards.length} total
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {dueCount > 0 && (
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href={reviewHref}>
                <Play className="size-4" />
                Start review ({dueCount})
              </Link>
            </Button>
          )}
          <Button
            type="button"
            onClick={() => setShowCreate(true)}
            className="w-full sm:w-auto"
          >
            <Plus className="size-4" />
            Add card
          </Button>
        </div>
      </div>

      {cards.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="flashcard-filter"
            className="text-xs font-medium text-muted-foreground"
          >
            Filter:
          </label>
          <select
            id="flashcard-filter"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All subjects</option>
            <option value="none">No subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Layers className="size-6" />
          </div>
          <h2 className="text-base font-medium text-foreground">
            No flashcards yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Create question-and-answer cards and review them with a simple
            spaced repetition schedule.
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="size-4" />
            Add your first card
          </Button>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            No flashcards match this subject filter.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => setFilterSubject("all")}
          >
            Show all cards
          </Button>
        </div>
      ) : (
        <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filteredCards.map((card) => {
              const subject = card.subject_id
                ? subjectMap.get(card.subject_id)
                : undefined;

              return (
                <motion.div
                  layout
                  key={card.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/20"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {subject ? (
                        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: subject.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{subject.name}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          No subject
                        </span>
                      )}

                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                          card.isDue
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {card.dueLabel}
                      </span>
                    </div>

                    <div>
                      <p className="line-clamp-3 text-sm font-medium text-foreground">
                        {card.front}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                        {card.back}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-1 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(card)}
                      aria-label="Edit flashcard"
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleting(card)}
                      aria-label="Delete flashcard"
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {showCreate && (
        <FlashcardFormDialog
          subjects={subjects}
          defaultSubjectId={
            filterSubject !== "all" && filterSubject !== "none"
              ? filterSubject
              : ""
          }
          onClose={() => setShowCreate(false)}
        />
      )}

      {editing && (
        <FlashcardFormDialog
          key={editing.id}
          card={editing}
          subjects={subjects}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <DeleteFlashcardDialog
          key={deleting.id}
          card={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
