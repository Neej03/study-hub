import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SubjectsGrid } from "@/components/subjects/subjects-grid";
import type { Subject } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

function SubjectsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-32 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded-lg bg-muted" />
        </div>
        <div className="h-9 w-full animate-pulse rounded-lg bg-muted sm:w-32" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-32 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

async function SubjectsContent() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("subjects")
    .select("id, user_id, name, color, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-medium text-destructive">
              Could not load your subjects
            </h1>
            <p className="mt-1 text-sm text-destructive/90">
              {error.message || "Please refresh the page and try again."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <SubjectsGrid subjects={(data ?? []) as Subject[]} />;
}

export default function SubjectsPage() {
  return (
    <AppShell>
      <Suspense fallback={<SubjectsSkeleton />}>
        <SubjectsContent />
      </Suspense>
    </AppShell>
  );
}
