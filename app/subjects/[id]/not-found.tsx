import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";

export default function SubjectNotFound() {
  return (
    <AppShell>
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <BookOpen className="size-6" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">
          Subject not found
        </h1>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          This subject may have been deleted or you don’t have access to it.
        </p>
        <Button asChild className="mt-5">
          <Link href="/subjects">Back to Subjects</Link>
        </Button>
      </div>
    </AppShell>
  );
}
