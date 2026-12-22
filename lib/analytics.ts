export type WeeklyStudyPoint = {
  weekStart: string;
  label: string;
  hours: number;
  minutes: number;
};

export type SubjectAccuracyPoint = {
  subjectId: string;
  name: string;
  color: string;
  accuracy: number;
  correct: number;
  total: number;
};

export type TopicStrengthStatus = "weak" | "moderate" | "strong" | "insufficient";

export type WeakTopicScore = {
  subjectId: string;
  name: string;
  color: string;
  score: number | null; // 0-100 (higher = weaker / needs more focus)
  status: TopicStrengthStatus;
  quizAccuracy: number | null;
  dueRatio: number | null;
  daysSinceStudy: number | null;
  signalsUsed: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the UTC Monday (00:00:00) for any given timestamp.
 */
function getWeekStartUtc(ms: number): Date {
  const d = new Date(ms);
  const utcDay = d.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday),
  );
}

function formatShortWeek(date: Date): string {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${months[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function buildWeeklyStudyHours(
  sessions: Array<{ duration_minutes: number; completed_at: string }>,
  weeksCount = 8,
  nowMs: number = Date.now(),
): WeeklyStudyPoint[] {
  const currentWeekStart = getWeekStartUtc(nowMs);
  const buckets = new Map<string, WeeklyStudyPoint>();

  for (let i = weeksCount - 1; i >= 0; i -= 1) {
    const weekDate = new Date(currentWeekStart.getTime() - i * 7 * DAY_MS);
    const key = weekDate.toISOString().slice(0, 10);
    buckets.set(key, {
      weekStart: key,
      label: formatShortWeek(weekDate),
      hours: 0,
      minutes: 0,
    });
  }

  for (const session of sessions) {
    const sessionMs = new Date(session.completed_at).getTime();
    if (Number.isNaN(sessionMs)) continue;
    const key = getWeekStartUtc(sessionMs).toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.minutes += Math.max(0, session.duration_minutes || 0);
  }

  return Array.from(buckets.values()).map((b) => ({
    ...b,
    hours: Number((b.minutes / 60).toFixed(1)),
  }));
}

export function buildSubjectAccuracy(
  subjects: Array<{ id: string; name: string; color: string }>,
  attempts: Array<{
    subject_id: string | null;
    correct_count: number;
    total_questions: number;
  }>,
): SubjectAccuracyPoint[] {
  const totals = new Map<string, { correct: number; total: number }>();

  for (const attempt of attempts) {
    if (!attempt.subject_id || attempt.total_questions <= 0) continue;
    const prev = totals.get(attempt.subject_id) ?? { correct: 0, total: 0 };
    totals.set(attempt.subject_id, {
      correct: prev.correct + Math.max(0, attempt.correct_count),
      total: prev.total + attempt.total_questions,
    });
  }

  return subjects
    .map((subject) => {
      const stats = totals.get(subject.id);
      if (!stats || stats.total === 0) return null;
      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        correct: stats.correct,
        total: stats.total,
        accuracy: Math.round((stats.correct / stats.total) * 100),
      };
    })
    .filter((item): item is SubjectAccuracyPoint => item !== null)
    .sort((a, b) => a.accuracy - b.accuracy);
}

/**
 * Transparent weak-topic scoring rule (0-100, HIGHER = WEAKER / needs more focus):
 *   - Quiz error         (weight 0.50): (1 - correct / total) * 100
 *   - Flashcard struggle (weight 0.30): (0.6 * dueRatio + 0.4 * lowEaseRatio) * 100
 *   - Study gap          (weight 0.20): min(1, daysSinceLastStudy / 14) * 100
 *
 * Only signals that actually exist for a subject are weighted together so brand-new
 * subjects aren't falsely penalized. Status thresholds:
 *   - 70-100 -> "weak"
 *   - 40-69  -> "moderate"
 *   - 0-39   -> "strong"
 */
export function buildWeakTopicScores(
  subjects: Array<{ id: string; name: string; color: string }>,
  attempts: Array<{
    subject_id: string | null;
    correct_count: number;
    total_questions: number;
  }>,
  flashcards: Array<{
    subject_id: string | null;
    next_review_at: string;
    ease_factor: number;
  }>,
  sessions: Array<{
    subject_id: string | null;
    completed_at: string;
  }>,
  nowMs: number = Date.now(),
): WeakTopicScore[] {
  const results = subjects.map((subject): WeakTopicScore => {
    const subjAttempts = attempts.filter((a) => a.subject_id === subject.id);
    const subjCards = flashcards.filter((c) => c.subject_id === subject.id);
    const subjSessions = sessions.filter((s) => s.subject_id === subject.id);

    let weightedSum = 0;
    let totalWeight = 0;
    const signalsUsed: string[] = [];

    // 1. Quiz error (50%)
    let quizAccuracy: number | null = null;
    const totalQuestions = subjAttempts.reduce((s, a) => s + a.total_questions, 0);
    if (totalQuestions > 0) {
      const totalCorrect = subjAttempts.reduce((s, a) => s + a.correct_count, 0);
      const accuracyRatio = totalCorrect / totalQuestions;
      quizAccuracy = Math.round(accuracyRatio * 100);
      weightedSum += (1 - accuracyRatio) * 100 * 0.5;
      totalWeight += 0.5;
      signalsUsed.push("Quiz error");
    }

    // 2. Flashcard struggle (30%)
    let dueRatio: number | null = null;
    if (subjCards.length > 0) {
      const dueCount = subjCards.filter(
        (c) => new Date(c.next_review_at).getTime() <= nowMs,
      ).length;
      const lowEaseCount = subjCards.filter((c) => c.ease_factor < 2.2).length;
      dueRatio = dueCount / subjCards.length;
      const lowEaseRatio = lowEaseCount / subjCards.length;
      const struggle = Math.min(1, dueRatio * 0.6 + lowEaseRatio * 0.4) * 100;
      weightedSum += struggle * 0.3;
      totalWeight += 0.3;
      signalsUsed.push("Flashcards");
    }

    // 3. Study gap (20%)
    let daysSinceStudy: number | null = null;
    if (subjSessions.length > 0) {
      const latestMs = Math.max(
        ...subjSessions.map((s) => new Date(s.completed_at).getTime()),
      );
      daysSinceStudy = Math.max(0, Math.floor((nowMs - latestMs) / DAY_MS));
      const gapScore = Math.min(1, daysSinceStudy / 14) * 100;
      weightedSum += gapScore * 0.2;
      totalWeight += 0.2;
      signalsUsed.push("Study gap");
    }

    if (totalWeight === 0) {
      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        score: null,
        status: "insufficient",
        quizAccuracy: null,
        dueRatio: null,
        daysSinceStudy: null,
        signalsUsed: [],
      };
    }

    const score = Math.round(weightedSum / totalWeight);
    const status: TopicStrengthStatus =
      score >= 70 ? "weak" : score >= 40 ? "moderate" : "strong";

    return {
      subjectId: subject.id,
      name: subject.name,
      color: subject.color,
      score,
      status,
      quizAccuracy,
      dueRatio: dueRatio !== null ? Math.round(dueRatio * 100) : null,
      daysSinceStudy,
      signalsUsed,
    };
  });

  // Sort weakest first; subjects with no data go to the bottom.
  return results.sort((a, b) => {
    if (a.score === null && b.score === null) return a.name.localeCompare(b.name);
    if (a.score === null) return 1;
    if (b.score === null) return -1;
    return b.score - a.score;
  });
}
