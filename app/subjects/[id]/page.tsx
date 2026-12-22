import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft, CheckSquare, FileText, Timer } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SubjectDetailActions } from "@/components/subjects/subject-detail-actions";
import { formatMinutes, isValidUuid, type Subject } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

type SubjectDetailPageProps = {
  params: Promise<{ id: string }>;
};

function SubjectDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-5 w-32 animate-pulse rounded bg-muted" />
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

async function SubjectDetailContent({ params }: SubjectDetailPageProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("id, user_id, name, color, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (subjectError) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <h1 className="font-medium text-destructive">
              Could not load this subject
            </h1>
            <p className="mt-1 text-sm text-destructive/90">
              {subjectError.message || "Please try again."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!subject) {
    notFound();
  }

  const [notesRes, tasksRes, sessionsRes] = await Promise.all([
    supabase
      .from("notes")
      .select("id, title, updated_at", { count: "exact" })
      .eq("subject_id", id)
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("tasks")
      .select("id, title, due_date, is_completed", { count: "exact" })
      .eq("subject_id", id)
      .order("is_completed", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("study_sessions")
      .select("duration_minutes")
      .eq("subject_id", id)
      .eq("session_type", "focus"),
  ]);

  const notes = notesRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const totalNotes = notesRes.count ?? notes.length;
  const totalTasks = tasksRes.count ?? tasks.length;
  const totalFocusMinutes = (sessionsRes.data ?? []).reduce(
    (sum, row) => sum + (row.duration_minutes ?? 0),
    0,
  );

  return (
    <div className="space-y-8">
      <Link
        href="/subjects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to Subjects
      </Link>

      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="size-4 shrink-0 rounded-full"
            style={{ backgroundColor: subject.color }}
            aria-hidden="true"
          />
          <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground">
            {subject.name}
          </h1>
        </div>

        <SubjectDetailActions subject={subject as Subject} />
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="size-4" />
            <span>Notes</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {totalNotes}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckSquare className="size-4" />
            <span>Tasks</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {totalTasks}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Timer className="size-4" />
            <span>Focus time</span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {formatMinutes(totalFocusMinutes)}
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-medium text-foreground">Recent notes</h2>
          {notes.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No notes linked to this subject yet. Notes are coming in the next
              step.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {notes.map((note) => (
                <li key={note.id} className="py-2.5 text-sm text-foreground">
                  {note.title}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-medium text-foreground">Tasks</h2>
          {tasks.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No tasks linked to this subject yet. Tasks are coming in the next
              step.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span
                    className={
                      task.is_completed
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }
                  >
                    {task.title}
                  </span>
                  {task.due_date && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      Due {task.due_date}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export default function SubjectDetailPage(props: SubjectDetailPageProps) {
  return (
    <AppShell>
      <Suspense fallback={<SubjectDetailSkeleton />}>
        <SubjectDetailContent params={props.params} />
      </Suspense>
    </AppShell>
  );
}
