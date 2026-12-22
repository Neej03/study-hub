"use client";

import { AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export default function FlashcardsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-medium text-destructive">
              Something went wrong loading Flashcards
            </h1>
            <p className="mt-1 text-sm text-destructive/90">
              Please try again in a moment.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={reset}
            >
              Try again
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
