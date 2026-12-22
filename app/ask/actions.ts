"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { splitTextIntoChunks, toPgVector } from "@/lib/ai/chunks";
import { embedText, generateText, isGeminiConfigured } from "@/lib/ai/gemini";
import {
  AI_DAILY_LIMIT,
  type AskResult,
  type Citation,
  type DraftFlashcard,
  type DraftQuizQuestion,
} from "@/lib/ai/types";
import { isValidUuid } from "@/lib/subjects";
import { createClient } from "@/lib/supabase/server";

type QuotaRow = {
  allowed: boolean;
  used: number;
  daily_limit: number;
};

type MatchedChunk = {
  id: string;
  note_id: string;
  note_title: string;
  subject_id: string | null;
  content: string;
  similarity: number;
};

async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    redirect("/login");
  }
  return { supabase, userId };
}

async function consumeQuota(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<{ error?: string; used: number; dailyLimit: number }> {
  const { data, error } = await supabase.rpc("consume_ai_quota");
  if (error) {
    return {
      error: "Could not check your daily AI limit. Did you run supabase/ask_notes.sql?",
      used: 0,
      dailyLimit: AI_DAILY_LIMIT,
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as QuotaRow | undefined;
  if (!row) {
    return {
      error: "Could not check your daily AI limit.",
      used: 0,
      dailyLimit: AI_DAILY_LIMIT,
    };
  }

  if (!row.allowed) {
    return {
      error: `Daily AI limit reached (${row.used}/${row.daily_limit}). Come back tomorrow for fresh credits.`,
      used: row.used,
      dailyLimit: row.daily_limit,
    };
  }

  return { used: row.used, dailyLimit: row.daily_limit };
}

async function indexSingleNote(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  note: { id: string; title: string; content: string; subject_id: string | null },
) {
  const textToChunk = `${note.title}\n\n${note.content}`.trim();
  const chunks = splitTextIntoChunks(textToChunk);

  // Clear old chunks first so re-indexing never leaves stale text behind.
  const { error: deleteError } = await supabase
    .from("note_chunks")
    .delete()
    .eq("note_id", note.id);

  if (deleteError) {
    throw new Error(`Could not clear old chunks: ${deleteError.message}`);
  }

  if (chunks.length === 0) return 0;

  const rows = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const embedding = await embedText(chunks[i], "RETRIEVAL_DOCUMENT");
    rows.push({
      user_id: userId,
      note_id: note.id,
      subject_id: note.subject_id,
      chunk_index: i,
      content: chunks[i],
      embedding: toPgVector(embedding),
    });
  }

  const { error: insertError } = await supabase.from("note_chunks").insert(rows);
  if (insertError) {
    throw new Error(`Could not save note embeddings: ${insertError.message}`);
  }

  return rows.length;
}

export async function quickCreateAndIndexNote(formData: FormData): Promise<{
  error?: string;
  indexed?: boolean;
  message?: string;
}> {
  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const rawSubjectId = String(formData.get("subjectId") ?? "").trim();
  const subjectId = rawSubjectId ? rawSubjectId : null;

  if (!title || !content) {
    return { error: "Please enter both a note title and content." };
  }
  if (title.length > 120) {
    return { error: "Title must be 120 characters or fewer." };
  }
  if (subjectId && !isValidUuid(subjectId)) {
    return { error: "Please pick a valid subject." };
  }

  const { supabase, userId } = await requireUser();

  const { data: note, error } = await supabase
    .from("notes")
    .insert({
      user_id: userId,
      subject_id: subjectId,
      title,
      content,
    })
    .select("id, title, content, subject_id")
    .single();

  if (error || !note) {
    return { error: "Could not save your note. Please try again." };
  }

  let indexed = false;
  let message = "Note saved! Add GEMINI_API_KEY to .env.local to index it for AI search.";

  if (isGeminiConfigured()) {
    try {
      const count = await indexSingleNote(supabase, userId, note);
      indexed = true;
      message = `Note saved and indexed into ${count} searchable ${count === 1 ? "chunk" : "chunks"}.`;
    } catch (err) {
      message =
        err instanceof Error
          ? `Note saved, but indexing failed: ${err.message}`
          : "Note saved, but indexing failed. Click Sync notes to retry.";
    }
  }

  revalidatePath("/ask");
  revalidatePath("/dashboard");
  return { indexed, message };
}

export async function indexNotes(reindexAll = false): Promise<{
  error?: string;
  message?: string;
}> {
  if (!isGeminiConfigured()) {
    return {
      error:
        "Missing GEMINI_API_KEY in .env.local. Add it (without NEXT_PUBLIC_) and restart the dev server.",
    };
  }

  const { supabase, userId } = await requireUser();

  const [{ data: allNotes, error: notesError }, { data: existingChunks }] =
    await Promise.all([
      supabase
        .from("notes")
        .select("id, title, content, subject_id")
        .order("updated_at", { ascending: false }),
      supabase.from("note_chunks").select("note_id"),
    ]);

  if (notesError) {
    return { error: "Could not load your notes." };
  }

  const notes = allNotes ?? [];
  if (notes.length === 0) {
    return { error: "You don't have any notes yet." };
  }

  const indexedIds = new Set((existingChunks ?? []).map((r) => r.note_id));
  const queue = (
    reindexAll ? notes : notes.filter((n) => !indexedIds.has(n.id))
  ).slice(0, 10);

  if (queue.length === 0) {
    return { message: "All your notes are already indexed and up to date." };
  }

  let totalChunks = 0;
  try {
    for (const note of queue) {
      totalChunks += await indexSingleNote(supabase, userId, note);
    }
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed while indexing your notes.",
    };
  }

  revalidatePath("/ask");
  const remaining =
    (reindexAll ? notes.length : notes.filter((n) => !indexedIds.has(n.id)).length) -
    queue.length;
  const extra =
    remaining > 0 ? ` ${remaining} more left — click Sync again.` : "";
  return {
    message: `Indexed ${queue.length} ${queue.length === 1 ? "note" : "notes"} (${totalChunks} chunks).${extra}`,
  };
}

export async function askMyNotes(
  question: string,
  subjectId: string,
): Promise<{ error?: string; result?: AskResult }> {
  const cleanQuestion = question.trim();
  if (!cleanQuestion) {
    return { error: "Please type a question first." };
  }
  if (cleanQuestion.length > 500) {
    return { error: "Please keep your question under 500 characters." };
  }
  if (!isGeminiConfigured()) {
    return {
      error:
        "Missing GEMINI_API_KEY in .env.local. Add it (without NEXT_PUBLIC_) and restart the dev server.",
    };
  }

  const filterSubjectId =
    subjectId && subjectId !== "all" && isValidUuid(subjectId)
      ? subjectId
      : null;

  const { supabase } = await requireUser();

  const quota = await consumeQuota(supabase);
  if (quota.error) {
    return { error: quota.error };
  }

  let matched: MatchedChunk[] = [];
  try {
    const queryEmbedding = await embedText(cleanQuestion, "RETRIEVAL_QUERY");
    const { data, error } = await supabase.rpc("match_note_chunks", {
      query_embedding: toPgVector(queryEmbedding),
      match_threshold: 0.35,
      match_count: 6,
      filter_subject_id: filterSubjectId,
    });

    if (error) {
      return { error: `Search failed: ${error.message}` };
    }
    matched = (data ?? []) as MatchedChunk[];
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Could not search your notes.",
    };
  }

  if (matched.length === 0) {
    revalidatePath("/ask");
    return {
      result: {
        answer:
          "I couldn't find anything relevant in your indexed notes for that question. Try syncing your notes or asking about a topic you wrote down.",
        citations: [],
        notFound: true,
        used: quota.used,
        dailyLimit: quota.dailyLimit,
      },
    };
  }

  const contextBlock = matched
    .map(
      (chunk, i) =>
        `[Source ${i + 1}: ${chunk.note_title}]\n${chunk.content}`,
    )
    .join("\n\n---\n\n");

  let answer = "";
  try {
    answer = await generateText({
      systemInstruction: [
        "You are Study Hub's strict study assistant.",
        "Answer ONLY using the provided note excerpts.",
        "Do NOT add outside facts, assumptions, or general knowledge.",
        "If the excerpts do not contain the answer, reply clearly: \"I couldn't find that in your notes.\"",
        "Cite the exact note source numbers you used, like [Source 1] or [Source 2].",
        "Keep answers concise and easy for a college student to study from.",
      ].join(" "),
      prompt: `Note excerpts:\n\n${contextBlock}\n\nQuestion: ${cleanQuestion}`,
      temperature: 0.1,
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "AI request failed.",
    };
  }

  const citations: Citation[] = matched.map((chunk) => ({
    chunkId: chunk.id,
    noteId: chunk.note_id,
    noteTitle: chunk.note_title,
    similarity: Math.round(chunk.similarity * 100),
    snippet:
      chunk.content.length > 260
        ? `${chunk.content.slice(0, 260)}…`
        : chunk.content,
  }));

  revalidatePath("/ask");
  return {
    result: {
      answer,
      citations,
      notFound: false,
      used: quota.used,
      dailyLimit: quota.dailyLimit,
    },
  };
}

async function loadSourceTextForGeneration(
  supabase: Awaited<ReturnType<typeof createClient>>,
  noteId: string,
  subjectId: string,
): Promise<{
  error?: string;
  context?: string;
  subject_id: string | null;
  note_id: string | null;
  note_title: string;
}> {
  let query = supabase
    .from("notes")
    .select("id, title, content, subject_id")
    .order("updated_at", { ascending: false })
    .limit(5);

  if (noteId && isValidUuid(noteId)) {
    query = query.eq("id", noteId);
  } else if (subjectId && subjectId !== "all" && isValidUuid(subjectId)) {
    query = query.eq("subject_id", subjectId);
  }

  const { data: notes, error } = await query;
  if (error || !notes || notes.length === 0) {
    return {
      error: "No matching notes found. Add a note first.",
      subject_id: null,
      note_id: null,
      note_title: "",
    };
  }

  const context = notes
    .map((n) => `Note: ${n.title}\n${n.content}`)
    .join("\n\n---\n\n")
    .slice(0, 7000);

  return {
    context,
    subject_id: notes.length === 1 ? notes[0].subject_id : (subjectId !== "all" && isValidUuid(subjectId) ? subjectId : null),
    note_id: notes.length === 1 ? notes[0].id : null,
    note_title: notes.length === 1 ? notes[0].title : `${notes.length} notes`,
  };
}

export async function generateFlashcardDrafts(
  noteId: string,
  subjectId: string,
  count: number,
): Promise<{
  error?: string;
  drafts?: DraftFlashcard[];
  used?: number;
  dailyLimit?: number;
}> {
  if (!isGeminiConfigured()) {
    return {
      error:
        "Missing GEMINI_API_KEY in .env.local. Add it (without NEXT_PUBLIC_) and restart the dev server.",
    };
  }

  const safeCount = Math.min(Math.max(Math.round(count) || 5, 1), 10);
  const { supabase } = await requireUser();

  const source = await loadSourceTextForGeneration(supabase, noteId, subjectId);
  if (source.error || !source.context) {
    return { error: source.error ?? "No note text found." };
  }

  const quota = await consumeQuota(supabase);
  if (quota.error) {
    return { error: quota.error };
  }

  const schema = {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        front: { type: "STRING" },
        back: { type: "STRING" },
      },
      required: ["front", "back"],
    },
  };

  try {
    const raw = await generateText({
      systemInstruction:
        "Create concise, accurate study flashcards ONLY from the provided notes. Do not invent facts outside the notes.",
      prompt: `Generate exactly ${safeCount} flashcards based ONLY on these notes:\n\n${source.context}`,
      jsonSchema: schema,
      temperature: 0.3,
    });

    const parsed = JSON.parse(raw) as Array<{ front?: string; back?: string }>;
    const drafts: DraftFlashcard[] = parsed
      .filter((item) => item?.front?.trim() && item?.back?.trim())
      .map((item, idx) => ({
        tempId: `fc-${idx}-${Date.now()}`,
        selected: true,
        front: String(item.front).trim(),
        back: String(item.back).trim(),
        subject_id: source.subject_id,
        note_title: source.note_title,
      }));

    if (drafts.length === 0) {
      return { error: "Could not generate flashcards from these notes." };
    }

    revalidatePath("/ask");
    return { drafts, used: quota.used, dailyLimit: quota.dailyLimit };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not generate flashcards.",
    };
  }
}

export async function saveFlashcardDrafts(
  drafts: Array<{ front: string; back: string; subject_id: string | null }>,
): Promise<{ error?: string; savedCount?: number }> {
  const valid = drafts
    .map((d) => ({
      front: String(d.front ?? "").trim().slice(0, 500),
      back: String(d.back ?? "").trim().slice(0, 2000),
      subject_id:
        d.subject_id && isValidUuid(d.subject_id) ? d.subject_id : null,
    }))
    .filter((d) => d.front && d.back);

  if (valid.length === 0) {
    return { error: "Select at least one valid flashcard to save." };
  }

  const { supabase, userId } = await requireUser();
  const rows = valid.map((d) => ({
    user_id: userId,
    subject_id: d.subject_id,
    front: d.front,
    back: d.back,
  }));

  const { error } = await supabase.from("flashcards").insert(rows);
  if (error) {
    return { error: "Could not save flashcards. Please try again." };
  }

  revalidatePath("/flashcards");
  revalidatePath("/flashcards/review");
  return { savedCount: rows.length };
}

export async function generateQuizDrafts(
  noteId: string,
  subjectId: string,
  count: number,
): Promise<{
  error?: string;
  drafts?: DraftQuizQuestion[];
  used?: number;
  dailyLimit?: number;
}> {
  if (!isGeminiConfigured()) {
    return {
      error:
        "Missing GEMINI_API_KEY in .env.local. Add it (without NEXT_PUBLIC_) and restart the dev server.",
    };
  }

  const safeCount = Math.min(Math.max(Math.round(count) || 4, 1), 8);
  const { supabase } = await requireUser();

  const source = await loadSourceTextForGeneration(supabase, noteId, subjectId);
  if (source.error || !source.context) {
    return { error: source.error ?? "No note text found." };
  }

  const quota = await consumeQuota(supabase);
  if (quota.error) {
    return { error: quota.error };
  }

  const schema = {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        question: { type: "STRING" },
        options: {
          type: "ARRAY",
          items: { type: "STRING" },
        },
        correct_index: { type: "INTEGER" },
        explanation: { type: "STRING" },
      },
      required: ["question", "options", "correct_index", "explanation"],
    },
  };

  try {
    const raw = await generateText({
      systemInstruction:
        "Create multiple-choice quiz questions with EXACTLY 4 answer options (correct_index from 0 to 3) ONLY from the provided notes. Do not invent facts outside the notes.",
      prompt: `Generate exactly ${safeCount} multiple-choice quiz questions based ONLY on these notes:\n\n${source.context}`,
      jsonSchema: schema,
      temperature: 0.3,
    });

    const parsed = JSON.parse(raw) as Array<{
      question?: string;
      options?: string[];
      correct_index?: number;
      explanation?: string;
    }>;

    const drafts: DraftQuizQuestion[] = parsed
      .filter(
        (item) =>
          item?.question?.trim() &&
          Array.isArray(item.options) &&
          item.options.length === 4,
      )
      .map((item, idx) => {
        const idxNum = Number(item.correct_index);
        const safeCorrect =
          Number.isInteger(idxNum) && idxNum >= 0 && idxNum <= 3 ? idxNum : 0;
        return {
          tempId: `qz-${idx}-${Date.now()}`,
          selected: true,
          question: String(item.question).trim(),
          options: [
            String(item.options![0] ?? "").trim(),
            String(item.options![1] ?? "").trim(),
            String(item.options![2] ?? "").trim(),
            String(item.options![3] ?? "").trim(),
          ],
          correct_index: safeCorrect,
          explanation: String(item.explanation ?? "").trim(),
          subject_id: source.subject_id,
          note_id: source.note_id,
          note_title: source.note_title,
        };
      });

    if (drafts.length === 0) {
      return { error: "Could not generate valid quiz questions from these notes." };
    }

    revalidatePath("/ask");
    return { drafts, used: quota.used, dailyLimit: quota.dailyLimit };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not generate quiz questions.",
    };
  }
}

export async function saveQuizDrafts(
  drafts: Array<{
    question: string;
    options: [string, string, string, string];
    correct_index: number;
    explanation: string;
    subject_id: string | null;
    note_id: string | null;
  }>,
): Promise<{ error?: string; savedCount?: number }> {
  const valid = drafts
    .map((d) => ({
      question: String(d.question ?? "").trim().slice(0, 500),
      options: d.options.map((o) => String(o ?? "").trim().slice(0, 300)),
      correct_index:
        Number.isInteger(d.correct_index) &&
        d.correct_index >= 0 &&
        d.correct_index <= 3
          ? d.correct_index
          : 0,
      explanation: String(d.explanation ?? "").trim().slice(0, 1000),
      subject_id:
        d.subject_id && isValidUuid(d.subject_id) ? d.subject_id : null,
      note_id: d.note_id && isValidUuid(d.note_id) ? d.note_id : null,
    }))
    .filter((d) => d.question && d.options.length === 4 && d.options.every(Boolean));

  if (valid.length === 0) {
    return { error: "Select at least one complete quiz question to save." };
  }

  const { supabase, userId } = await requireUser();
  const rows = valid.map((d) => ({
    user_id: userId,
    subject_id: d.subject_id,
    note_id: d.note_id,
    question: d.question,
    options: d.options,
    correct_index: d.correct_index,
    explanation: d.explanation,
  }));

  const { error } = await supabase.from("quiz_questions").insert(rows);
  if (error) {
    return { error: "Could not save quiz questions. Please try again." };
  }

  revalidatePath("/ask");
  return { savedCount: rows.length };
}
