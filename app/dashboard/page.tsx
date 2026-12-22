import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Layers,
  Sparkles,
  Target,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  QuizAccuracyChart,
  WeeklyStudyChart,
} from "@/components/dashboard/dashboard-charts";
import { HoverCard } from "@/components/motion/hover-card";
import { ProgressRing } from "@/components/motion/progress-ring";
import {
  buildSubjectAccuracy,
  buildWeakTopicScores,
  buildWeeklyStudyHours,
  type TopicStrengthStatus,
} from "@/lib/analytics";
import { createClient } from "@/lib/supabase/server";

const STATUS_STYLES: Record<
  TopicStrengthStatus,
  { label: string; className: string }
> = {
  weak: {
    label: "Weak",
    className: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  },
  moderate: {
    label: "Moderate",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  strong: {
    label: "Strong",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  insufficient: {
    label: "No data",
    className: "bg-muted text-muted-foreground",
  },
};

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-56 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

async function computeDashboardMetrics(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const nowMs = Date.now();
  const eightWeeksAgoIso = new Date(
    nowMs - 56 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [profileRes, subjectsRes, sessionsRes, flashcardsRes, attemptsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("subjects")
        .select("id, name, color")
        .order("name", { ascending: true }),
      supabase
        .from("study_sessions")
        .select("subject_id, duration_minutes, completed_at")
        .eq("session_type", "focus")
        .gte("completed_at", eightWeeksAgoIso),
      supabase
        .from("flashcards")
        .select("subject_id, next_review_at, ease_factor"),
      supabase
        .from("quiz_attempts")
        .select("subject_id, correct_count, total_questions"),
    ]);

  const subjects = subjectsRes.data ?? [];
  const sessions = sessionsRes.data ?? [];
  // Gracefully handle tables not yet migrated (flashcards / quiz_attempts)
  const flashcards = flashcardsRes.error ? [] : (flashcardsRes.data ?? []);
  const attempts = attemptsRes.error ? [] : (attemptsRes.data ?? []);

  const weeklyHours = buildWeeklyStudyHours(sessions, 8, nowMs);
  const currentWeekHours = weeklyHours[weeklyHours.length - 1]?.hours ?? 0;

  const subjectAccuracy = buildSubjectAccuracy(subjects, attempts);
  const totalCorrect = attempts.reduce((s, a) => s + a.correct_count, 0);
  const totalQuestions = attempts.reduce((s, a) => s + a.total_questions, 0);
  const overallAccuracy =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;

  const dueFlashcards = flashcards.filter(
    (c) => new Date(c.next_review_at).getTime() <= nowMs,
  ).length;

  const weakTopics = buildWeakTopicScores(
    subjects,
    attempts,
    flashcards,
    sessions,
    nowMs,
  );

  return {
    fullName: profileRes.data?.full_name ?? null,
    subjectsCount: subjects.length,
    currentWeekHours,
    overallAccuracy,
    totalQuestions,
    dueFlashcards,
    weeklyHours,
    subjectAccuracy,
    weakTopics,
    quizTableMissing: Boolean(attemptsRes.error),
  };
}

async function DashboardContent() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    redirect("/login");
  }

  const email = typeof claims.email === "string" ? claims.email : "Student";
  const metrics = await computeDashboardMetrics(supabase, claims.sub);
  const displayName = metrics.fullName || email;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Dashboard</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Welcome, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {email}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/flashcards/review"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Layers className="size-3.5" />
            Review ({metrics.dueFlashcards})
          </Link>
          <Link
            href="/ask"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Sparkles className="size-3.5" />
            Ask Notes
          </Link>
        </div>
      </header>

      {/* Summary KPI cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Clock className="size-4" />
            Study hours (this week)
          </div>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {metrics.currentWeekHours}h
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Target className="size-4" />
              Quiz accuracy
            </div>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {metrics.overallAccuracy !== null
                ? `${metrics.overallAccuracy}%`
                : "—"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {metrics.totalQuestions > 0
                ? `${metrics.totalQuestions} questions answered`
                : "No quiz attempts yet"}
            </p>
          </div>
          {metrics.overallAccuracy !== null && (
            <ProgressRing
              value={metrics.overallAccuracy}
              size={52}
              strokeWidth={5}
              colorClassName={
                metrics.overallAccuracy >= 70
                  ? "stroke-emerald-500"
                  : metrics.overallAccuracy >= 45
                    ? "stroke-amber-500"
                    : "stroke-rose-500"
              }
              label={`${metrics.overallAccuracy}%`}
            />
          )}
        </div>

        <HoverCard className="h-full">
          <Link
            href="/flashcards"
            className="block h-full rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/20"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Layers className="size-4" />
              Flashcards due
            </div>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {metrics.dueFlashcards}
            </p>
          </Link>
        </HoverCard>

        <HoverCard className="h-full">
          <Link
            href="/subjects"
            className="block h-full rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/20"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <BookOpen className="size-4" />
              Subjects
            </div>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {metrics.subjectsCount}
            </p>
          </Link>
        </HoverCard>
      </section>

      {metrics.quizTableMissing && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Run <code className="font-mono text-xs">supabase/quiz_attempts.sql</code>{" "}
          in Supabase SQL Editor to start recording quiz accuracy per subject.
        </p>
      )}

      {/* Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4">
            <h2 className="font-medium text-foreground">
              Study hours per week
            </h2>
            <p className="text-xs text-muted-foreground">
              Last 8 weeks of completed focus sessions
            </p>
          </div>
          <WeeklyStudyChart data={metrics.weeklyHours} />
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4">
            <h2 className="font-medium text-foreground">
              Quiz accuracy per subject
            </h2>
            <p className="text-xs text-muted-foreground">
              Sorted lowest to highest so gaps stand out first
            </p>
          </div>
          <QuizAccuracyChart data={metrics.subjectAccuracy} />
        </div>
      </section>

      {/* Weak Topics */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-muted-foreground" />
            <h2 className="font-medium text-foreground">Weak topics</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Score 0–100 (higher = needs more focus)
          </p>
        </div>

        {metrics.weakTopics.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
            Add your first{" "}
            <Link href="/subjects" className="underline hover:text-foreground">
              subject
            </Link>{" "}
            to start tracking weak topics.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {metrics.weakTopics.map((topic) => {
              const badge = STATUS_STYLES[topic.status];
              return (
                <li
                  key={topic.subjectId}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: topic.color }}
                        aria-hidden="true"
                      />
                      <Link
                        href={`/subjects/${topic.subjectId}`}
                        className="truncate font-medium text-foreground hover:underline"
                      >
                        {topic.name}
                      </Link>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {topic.signalsUsed.length > 0
                        ? [
                            topic.quizAccuracy !== null
                              ? `Quiz ${topic.quizAccuracy}%`
                              : null,
                            topic.dueRatio !== null
                              ? `${topic.dueRatio}% flashcards due`
                              : null,
                            topic.daysSinceStudy !== null
                              ? `Studied ${topic.daysSinceStudy}d ago`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Add flashcards, quiz attempts, or a focus session to score this subject."}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center">
                    {topic.score !== null ? (
                      <ProgressRing
                        value={topic.score}
                        size={44}
                        strokeWidth={4}
                        colorClassName={
                          topic.status === "weak"
                            ? "stroke-rose-500"
                            : topic.status === "moderate"
                              ? "stroke-amber-500"
                              : "stroke-emerald-500"
                        }
                        label={`${topic.score}`}
                      />
                    ) : (
                      <span className="w-10 text-right text-sm font-semibold tabular-nums text-muted-foreground">
                        —
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Transparent scoring rule */}
        <details className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            How the weak-topic score is calculated
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              <strong>Quiz error (50%):</strong> <code>(1 − accuracy) × 100</code>
            </li>
            <li>
              <strong>Flashcard struggle (30%):</strong>{" "}
              <code>(0.6 × due ratio + 0.4 × low-ease ratio) × 100</code> (low ease ={" "}
              <code>ease_factor &lt; 2.2</code>)
            </li>
            <li>
              <strong>Study gap (20%):</strong>{" "}
              <code>min(1, days since last session / 14) × 100</code>
            </li>
            <li>
              Only signals with real data are averaged together. Thresholds:{" "}
              <strong>70–100 Weak</strong>, <strong>40–69 Moderate</strong>,{" "}
              <strong>0–39 Strong</strong>.
            </li>
          </ul>
        </details>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </AppShell>
  );
}
