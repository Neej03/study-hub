"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  createFlashcard,
  updateFlashcard,
} from "@/app/flashcards/actions";
import { Button } from "@/components/ui/button";
import type { Flashcard } from "@/lib/flashcards";
import type { Subject } from "@/lib/subjects";

type FlashcardFormDialogProps = {
  card?: Flashcard;
  subjects: Pick<Subject, "id" | "name" | "color">[];
  defaultSubjectId?: string;
  onClose: () => void;
};

export function FlashcardFormDialog({
  card,
  subjects,
  defaultSubjectId = "",
  onClose,
}: FlashcardFormDialogProps) {
  const isEditing = Boolean(card);
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [subjectId, setSubjectId] = useState(
    card?.subject_id ?? defaultSubjectId,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData();
    formData.set("front", front);
    formData.set("back", back);
    formData.set("subjectId", subjectId);

    startTransition(async () => {
      const result = isEditing && card
        ? await updateFlashcard(card.id, formData)
        : await createFlashcard(formData);

      if (result.error) {
        setError(result.error);
        return;
      }

      onClose();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flashcard-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !isPending) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-lg">
        <div className="mb-5 flex items-center justify-between">
          <h2
            id="flashcard-dialog-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            {isEditing ? "Edit flashcard" : "Add flashcard"}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close dialog"
            onClick={onClose}
            disabled={isPending}
          >
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="flashcard-subject"
              className="block text-sm font-medium text-foreground"
            >
              Subject (optional)
            </label>
            <select
              id="flashcard-subject"
              name="subjectId"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">No subject</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="flashcard-front"
              className="block text-sm font-medium text-foreground"
            >
              Front (question)
            </label>
            <textarea
              id="flashcard-front"
              name="front"
              required
              rows={3}
              maxLength={500}
              autoFocus
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="e.g. What is the time complexity of binary search?"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="flashcard-back"
              className="block text-sm font-medium text-foreground"
            >
              Back (answer)
            </label>
            <textarea
              id="flashcard-back"
              name="back"
              required
              rows={4}
              maxLength={2000}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="e.g. O(log n) because it cuts the search space in half each step."
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? isEditing
                  ? "Saving..."
                  : "Creating..."
                : isEditing
                  ? "Save changes"
                  : "Create flashcard"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
