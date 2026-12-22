export type Flashcard = {
  id: string;
  user_id: string;
  subject_id: string | null;
  front: string;
  back: string;
  interval_days: number;
  repetitions: number;
  ease_factor: number;
  next_review_at: string;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ReviewRating = "again" | "hard" | "good" | "easy";

export type ScheduleResult = {
  interval_days: number;
  repetitions: number;
  ease_factor: number;
  next_review_at: string;
  label: string;
};

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function calculateNextReview(
  current: Pick<Flashcard, "interval_days" | "repetitions" | "ease_factor">,
  rating: ReviewRating,
  nowMs: number = Date.now(),
): ScheduleResult {
  let intervalDays = current.interval_days;
  let repetitions = current.repetitions;
  let easeFactor = current.ease_factor || 2.5;

  if (rating === "again") {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    return {
      interval_days: intervalDays,
      repetitions,
      ease_factor: easeFactor,
      next_review_at: new Date(nowMs + 10 * MINUTE_MS).toISOString(),
      label: "10m",
    };
  }

  if (rating === "hard") {
    intervalDays =
      repetitions === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    repetitions += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else if (rating === "good") {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 3;
    else intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    repetitions += 1;
  } else {
    // easy
    if (repetitions === 0) intervalDays = 4;
    else intervalDays = Math.max(2, Math.round(intervalDays * easeFactor * 1.3));
    repetitions += 1;
    easeFactor = Number((easeFactor + 0.15).toFixed(2));
  }

  return {
    interval_days: intervalDays,
    repetitions,
    ease_factor: easeFactor,
    next_review_at: new Date(nowMs + intervalDays * DAY_MS).toISOString(),
    label: formatIntervalDays(intervalDays),
  };
}

export function formatIntervalDays(days: number): string {
  if (days < 1) return "10m";
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return `${months}mo`;
}

export function formatDueStatus(nextReviewAt: string, nowMs: number = Date.now()): {
  isDue: boolean;
  label: string;
} {
  const dueMs = new Date(nextReviewAt).getTime();
  const diffMs = dueMs - nowMs;

  if (diffMs <= 0) {
    return { isDue: true, label: "Due now" };
  }

  const diffMinutes = Math.ceil(diffMs / MINUTE_MS);
  if (diffMinutes < 60) {
    return { isDue: false, label: `In ${diffMinutes}m` };
  }

  const diffHours = Math.ceil(diffMs / (60 * MINUTE_MS));
  if (diffHours < 24) {
    return { isDue: false, label: `In ${diffHours}h` };
  }

  const diffDays = Math.ceil(diffMs / DAY_MS);
  return { isDue: false, label: `In ${diffDays}d` };
}
