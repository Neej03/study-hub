"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { deleteSubject } from "@/app/subjects/actions";
import { Button } from "@/components/ui/button";
import type { Subject } from "@/lib/subjects";

type DeleteSubjectDialogProps = {
  subject: Subject;
  redirectAfter?: string;
  onClose: () => void;
};

export function DeleteSubjectDialog({
  subject,
  redirectAfter,
  onClose,
}: DeleteSubjectDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const result = await deleteSubject(subject.id, redirectAfter);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (!redirectAfter) {
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-subject-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !isPending) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="delete-subject-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Delete subject?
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

        <p className="text-sm text-muted-foreground">
          Are you sure you want to delete{" "}
          <span className="font-medium text-foreground">{subject.name}</span>?
          Any notes, tasks, or study sessions linked to it will be kept, just
          without a subject tag.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete subject"}
          </Button>
        </div>
      </div>
    </div>
  );
}
