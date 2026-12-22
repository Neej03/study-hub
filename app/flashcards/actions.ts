"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { calculateNextReview, type ReviewRating } from "@/lib/flashcards";
import { isValidUuid } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

export type FlashcardActionResult = {
  error?: string;
};

const VALID_RATINGS: ReviewRating[] = ["again", "hard", "good", "easy"];

function parseFlashcardInput(formData: FormData) {
  const front = String(formData.get("front") ?? "").trim();
  const back = String(formData.get("back") ?? "").trim();
  const rawSubjectId = String(formData.get("subjectId") ?? "").trim();
  const subjectId = rawSubjectId ? rawSubjectId : null;

  if (!front) {
    return { error: "Please enter the front (question) of the card." as const };
  }

  if (!back) {
    return { error: "Please enter the back (answer) of the card." as const };
  }

  if (front.length > 500 || back.length > 2000) {
    return { error: "Keep the front under 500 characters and back under 2000." as const };
  }

  if (subjectId && !isValidUuid(subjectId)) {
    return { error: "Please choose a valid subject." as const };
  }

  return { front, back, subjectId };
}

export async function createFlashcard(
  formData: FormData,
): Promise<FlashcardActionResult> {
  const parsed = parseFlashcardInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/login");
  }

  const { error } = await supabase.from("flashcards").insert({
    user_id: userId,
    subject_id: parsed.subjectId,
    front: parsed.front,
    back: parsed.back,
  });

  if (error) {
    return { error: "Could not save this flashcard. Please try again." };
  }

  revalidatePath("/flashcards");
  revalidatePath("/flashcards/review");
  return {};
}

export async function updateFlashcard(
  id: string,
  formData: FormData,
): Promise<FlashcardActionResult> {
  if (!isValidUuid(id)) {
    return { error: "Invalid flashcard ID." };
  }

  const parsed = parseFlashcardInput(formData);
  if ("error" in parsed) {
    return { error: parsed.error };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("flashcards")
    .update({
      subject_id: parsed.subjectId,
      front: parsed.front,
      back: parsed.back,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Could not update this flashcard. Please try again." };
  }

  if (!data) {
    return { error: "Flashcard not found or you do not have access to it." };
  }

  revalidatePath("/flashcards");
  revalidatePath("/flashcards/review");
  return {};
}

export async function deleteFlashcard(
  id: string,
): Promise<FlashcardActionResult> {
  if (!isValidUuid(id)) {
    return { error: "Invalid flashcard ID." };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("flashcards")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Could not delete this flashcard. Please try again." };
  }

  if (!data) {
    return { error: "Flashcard not found or already deleted." };
  }

  revalidatePath("/flashcards");
  revalidatePath("/flashcards/review");
  return {};
}

export async function reviewFlashcard(
  id: string,
  rating: ReviewRating,
): Promise<{ error?: string; label?: string }> {
  if (!isValidUuid(id)) {
    return { error: "Invalid flashcard ID." };
  }

  if (!VALID_RATINGS.includes(rating)) {
    return { error: "Invalid review rating." };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();

  if (!claimsData?.claims) {
    redirect("/login");
  }

  const { data: card, error: fetchError } = await supabase
    .from("flashcards")
    .select("id, interval_days, repetitions, ease_factor")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !card) {
    return { error: "Flashcard not found." };
  }

  const now = new Date();
  const next = calculateNextReview(card, rating, now.getTime());

  const { error: updateError } = await supabase
    .from("flashcards")
    .update({
      interval_days: next.interval_days,
      repetitions: next.repetitions,
      ease_factor: next.ease_factor,
      next_review_at: next.next_review_at,
      last_reviewed_at: now.toISOString(),
    })
    .eq("id", id);

  if (updateError) {
    return { error: "Could not save your review. Please try again." };
  }

  revalidatePath("/flashcards");
  revalidatePath("/flashcards/review");
  return { label: next.label };
}
