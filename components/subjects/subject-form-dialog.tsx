"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { createSubject, updateSubject } from "@/app/subjects/actions";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_SUBJECT_COLOR,
  SUBJECT_COLORS,
  type Subject,
} from "@/lib/subjects";

type SubjectFormDialogProps = {
  subject?: Subject;
  onClose: () => void;
};

export function SubjectFormDialog({
  subject,
  onClose,
}: SubjectFormDialogProps) {
  const isEditing = Boolean(subject);
  const [name, setName] = useState(subject?.name ?? "");
  const [color, setColor] = useState<string>(
    subject?.color ?? DEFAULT_SUBJECT_COLOR,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData();
    formData.set("name", name);
    formData.set("color", color);

    startTransition(async () => {
      const result = isEditing && subject
        ? await updateSubject(subject.id, formData)
        : await createSubject(formData);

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
      aria-labelledby="subject-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !isPending) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
        <div className="mb-5 flex items-center justify-between">
          <h2
            id="subject-dialog-title"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            {isEditing ? "Edit subject" : "Add subject"}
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="subject-name"
              className="block text-sm font-medium text-foreground"
            >
              Subject name
            </label>
            <input
              id="subject-name"
              name="name"
              type="text"
              required
              maxLength={60}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Data Structures, Calculus II"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Color tag
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {SUBJECT_COLORS.map((swatch) => {
                const selected = color.toLowerCase() === swatch.value;
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    aria-label={swatch.name}
                    aria-pressed={selected}
                    onClick={() => setColor(swatch.value)}
                    className={`size-8 rounded-full transition-transform focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                      selected
                        ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  />
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
                  : "Create subject"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
