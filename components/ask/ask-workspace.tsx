"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Check,
  FilePlus2,
  HelpCircle,
  Layers,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import {
  askMyNotes,
  generateFlashcardDrafts,
  generateQuizDrafts,
  indexNotes,
  quickCreateAndIndexNote,
  saveFlashcardDrafts,
  saveQuizDrafts,
} from "@/app/ask/actions";
import { Button } from "@/components/ui/button";
import type {
  AskResult,
  DraftFlashcard,
  DraftQuizQuestion,
  NoteOption,
  QuotaStatus,
} from "@/lib/ai/types";
import type { Subject } from "@/lib/subjects";

type Tab = "ask" | "flashcards" | "quiz";

type AskWorkspaceProps = {
  aiConfigured: boolean;
  notes: NoteOption[];
  subjects: Pick<Subject, "id" | "name" | "color">[];
  indexedNoteCount: number;
  savedQuizCount: number;
  initialQuota: QuotaStatus;
};

export function AskWorkspace({
  aiConfigured,
  notes,
  subjects,
  indexedNoteCount,
  savedQuizCount,
  initialQuota,
}: AskWorkspaceProps) {
  const [tab, setTab] = useState<Tab>("ask");
  const [quota, setQuota] = useState<QuotaStatus>(initialQuota);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Quick-add note state
  const [showAddNote, setShowAddNote] = useState(notes.length === 0);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteSubjectId, setNoteSubjectId] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Ask state
  const [question, setQuestion] = useState("");
  const [askSubjectId, setAskSubjectId] = useState("all");
  const [askResult, setAskResult] = useState<AskResult | null>(null);

  // Generator filters
  const [genNoteId, setGenNoteId] = useState("");
  const [genSubjectId, setGenSubjectId] = useState("all");
  const [genCount, setGenCount] = useState(4);

  // Drafts to review before saving
  const [flashcardDrafts, setFlashcardDrafts] = useState<DraftFlashcard[]>([]);
  const [quizDrafts, setQuizDrafts] = useState<DraftQuizQuestion[]>([]);

  const unindexedCount = Math.max(0, notes.length - indexedNoteCount);

  function clearMessages() {
    setError(null);
    setNotice(null);
  }

  function handleQuickAddNote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearMessages();
    const formData = new FormData();
    formData.set("title", noteTitle);
    formData.set("subjectId", noteSubjectId);
    formData.set("content", noteContent);

    startTransition(async () => {
      const res = await quickCreateAndIndexNote(formData);
      if (res.error) {
        setError(res.error);
        return;
      }
      setNotice(res.message ?? "Note saved.");
      setNoteTitle("");
      setNoteContent("");
      setShowAddNote(false);
    });
  }

  function handleSync(reindexAll = false) {
    clearMessages();
    startTransition(async () => {
      const res = await indexNotes(reindexAll);
      if (res.error) {
        setError(res.error);
        return;
      }
      setNotice(res.message ?? "Notes synced.");
    });
  }

  function handleAsk(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearMessages();
    startTransition(async () => {
      const res = await askMyNotes(question, askSubjectId);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.result) {
        setAskResult(res.result);
        setQuota({ used: res.result.used, dailyLimit: res.result.dailyLimit });
      }
    });
  }

  function handleGenerateFlashcards() {
    clearMessages();
    startTransition(async () => {
      const res = await generateFlashcardDrafts(genNoteId, genSubjectId, genCount);
      if (res.error) {
        setError(res.error);
        return;
      }
      setFlashcardDrafts(res.drafts ?? []);
      if (typeof res.used === "number" && typeof res.dailyLimit === "number") {
        setQuota({ used: res.used, dailyLimit: res.dailyLimit });
      }
      setNotice("Review and edit the flashcards below, then click Save selected.");
    });
  }

  function handleSaveFlashcards() {
    clearMessages();
    const chosen = flashcardDrafts.filter((d) => d.selected);
    startTransition(async () => {
      const res = await saveFlashcardDrafts(chosen);
      if (res.error) {
        setError(res.error);
        return;
      }
      setFlashcardDrafts([]);
      setNotice(
        `Saved ${res.savedCount} flashcards to your Flashcards deck!`,
      );
    });
  }

  function handleGenerateQuiz() {
    clearMessages();
    startTransition(async () => {
      const res = await generateQuizDrafts(genNoteId, genSubjectId, genCount);
      if (res.error) {
        setError(res.error);
        return;
      }
      setQuizDrafts(res.drafts ?? []);
      if (typeof res.used === "number" && typeof res.dailyLimit === "number") {
        setQuota({ used: res.used, dailyLimit: res.dailyLimit });
      }
      setNotice("Review and edit the quiz questions below, then click Save selected.");
    });
  }

  function handleSaveQuiz() {
    clearMessages();
    const chosen = quizDrafts.filter((d) => d.selected);
    startTransition(async () => {
      const res = await saveQuizDrafts(chosen);
      if (res.error) {
        setError(res.error);
        return;
      }
      setQuizDrafts([]);
      setNotice(
        `Saved ${res.savedCount} quiz questions to your quiz bank!`,
      );
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Ask My Notes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Get answers strictly from your notes, or generate flashcards and
            quiz questions to review before saving.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-medium text-foreground">
            AI today: {quota.used}/{quota.dailyLimit}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddNote((prev) => !prev)}
          >
            <FilePlus2 className="size-3.5" />
            {showAddNote ? "Hide note form" : "Quick add note"}
          </Button>
        </div>
      </header>

      {!aiConfigured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            Add <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-xs">GEMINI_API_KEY</code> to{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-xs">.env.local</code>{" "}
            (without <code className="font-mono text-xs">NEXT_PUBLIC_</code>) and
            restart <code className="font-mono text-xs">npm run dev</code> to
            enable embeddings and AI answers.
          </p>
        </div>
      )}

      {/* Index sync status bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-sm">
          <BookOpen className="size-4 shrink-0 text-muted-foreground" />
          <span className="text-foreground">
            <strong>{indexedNoteCount}</strong> of{" "}
            <strong>{notes.length}</strong>{" "}
            {notes.length === 1 ? "note" : "notes"} indexed for search
            {savedQuizCount > 0 ? ` · ${savedQuizCount} saved quiz questions` : ""}
          </span>
        </div>

        {notes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending || !aiConfigured}
              onClick={() => handleSync(false)}
            >
              <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
              {unindexedCount > 0
                ? `Sync ${unindexedCount} unindexed`
                : "Sync new notes"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending || !aiConfigured}
              onClick={() => handleSync(true)}
            >
              Re-index all
            </Button>
          </div>
        )}
      </div>

      {/* Quick add note form (especially handy before the full /notes UI is built) */}
      {showAddNote && (
        <form
          onSubmit={handleQuickAddNote}
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div>
            <h2 className="font-medium text-foreground">Quick add a note</h2>
            <p className="text-xs text-muted-foreground">
              Saves to your `notes` table and splits/embeds it right away.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              maxLength={120}
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g. Lecture 3: Binary Trees)"
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <select
              value={noteSubjectId}
              onChange={(e) => setNoteSubjectId(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">No subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            required
            rows={5}
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Paste lecture notes or summary text here..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />

          <div className="flex justify-end gap-2">
            {notes.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAddNote(false)}
              >
                Cancel
              </Button>
            )}
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Saving..." : "Save & index note"}
            </Button>
          </div>
        </form>
      )}

      {/* Messages */}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {notice}
        </p>
      )}

      {/* Mode tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {(
          [
            { id: "ask", label: "Ask notes", icon: Sparkles },
            { id: "flashcards", label: "Flashcards", icon: Layers },
            { id: "quiz", label: "Quiz", icon: HelpCircle },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              clearMessages();
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition-colors sm:text-sm ${
              tab === id
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: ASK */}
      {tab === "ask" && (
        <div className="space-y-5">
          <form
            onSubmit={handleAsk}
            className="space-y-3 rounded-xl border border-border bg-card p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                required
                maxLength={500}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question about your notes..."
                className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <select
                value={askSubjectId}
                onChange={(e) => setAskSubjectId(e.target.value)}
                aria-label="Filter by subject"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <Button
                type="submit"
                disabled={isPending || !aiConfigured || indexedNoteCount === 0}
                className="w-full sm:w-auto"
              >
                <Send className="size-4" />
                {isPending ? "Thinking..." : "Ask"}
              </Button>
            </div>
            {indexedNoteCount === 0 && (
              <p className="text-xs text-muted-foreground">
                Add and index at least one note above before asking questions.
              </p>
            )}
          </form>

          {askResult && (
            <div className="space-y-4 rounded-xl border border-border bg-card p-5">
              <div>
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Answer from your notes
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {askResult.answer}
                </p>
              </div>

              {askResult.citations.length > 0 && (
                <div className="border-t border-border pt-4">
                  <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Sources used
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {askResult.citations.map((c, idx) => (
                      <div
                        key={c.chunkId}
                        className="rounded-lg border border-border bg-muted/30 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-medium">
                          <span className="truncate text-foreground">
                            [Source {idx + 1}] {c.noteTitle}
                          </span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {c.similarity}% match
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-3 text-xs text-muted-foreground">
                          {c.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SHARED SOURCE PICKER FOR GENERATORS */}
      {(tab === "flashcards" || tab === "quiz") && (
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={genNoteId}
                onChange={(e) => setGenNoteId(e.target.value)}
                aria-label="Choose a specific note"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none sm:col-span-2"
              >
                <option value="">Use latest notes (up to 5)</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>

              <select
                value={genSubjectId}
                onChange={(e) => setGenSubjectId(e.target.value)}
                disabled={Boolean(genNoteId)}
                aria-label="Filter by subject"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none disabled:opacity-50"
              >
                <option value="all">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={genCount}
                onChange={(e) => setGenCount(Number(e.target.value))}
                aria-label="How many to generate"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none"
              >
                {[3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {tab === "flashcards" ? "cards" : "questions"}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                disabled={isPending || !aiConfigured || notes.length === 0}
                onClick={
                  tab === "flashcards"
                    ? handleGenerateFlashcards
                    : handleGenerateQuiz
                }
              >
                <Sparkles className="size-4" />
                {isPending
                  ? "Generating..."
                  : tab === "flashcards"
                    ? "Generate flashcard drafts"
                    : "Generate quiz drafts"}
              </Button>
            </div>
          </div>

          {/* FLASHCARD DRAFTS REVIEW */}
          {tab === "flashcards" && flashcardDrafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-medium text-foreground">
                  Review before saving ({flashcardDrafts.filter((d) => d.selected).length} selected)
                </h2>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFlashcardDrafts([])}
                  >
                    Discard
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={handleSaveFlashcards}
                  >
                    <Check className="size-4" />
                    Save selected to Flashcards
                  </Button>
                </div>
              </div>

              {flashcardDrafts.map((draft, idx) => (
                <div
                  key={draft.tempId}
                  className="space-y-3 rounded-xl border border-border bg-card p-4"
                >
                  <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={(e) =>
                        setFlashcardDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, selected: e.target.checked } : d,
                          ),
                        )
                      }
                      className="size-4 rounded"
                    />
                    Keep card #{idx + 1} · from {draft.note_title}
                  </label>
                  <input
                    type="text"
                    value={draft.front}
                    onChange={(e) =>
                      setFlashcardDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, front: e.target.value } : d,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none"
                  />
                  <textarea
                    rows={2}
                    value={draft.back}
                    onChange={(e) =>
                      setFlashcardDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, back: e.target.value } : d,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === "flashcards" && flashcardDrafts.length === 0 && (
            <p className="text-center text-xs text-muted-foreground">
              Saved flashcards appear in{" "}
              <Link href="/flashcards" className="underline hover:text-foreground">
                Flashcards
              </Link>{" "}
              ready for spaced repetition review.
            </p>
          )}

          {/* QUIZ DRAFTS REVIEW */}
          {tab === "quiz" && quizDrafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-medium text-foreground">
                  Review before saving ({quizDrafts.filter((d) => d.selected).length} selected)
                </h2>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQuizDrafts([])}
                  >
                    Discard
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={handleSaveQuiz}
                  >
                    <Check className="size-4" />
                    Save selected to Quiz bank
                  </Button>
                </div>
              </div>

              {quizDrafts.map((draft, idx) => (
                <div
                  key={draft.tempId}
                  className="space-y-3 rounded-xl border border-border bg-card p-4"
                >
                  <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={(e) =>
                        setQuizDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, selected: e.target.checked } : d,
                          ),
                        )
                      }
                      className="size-4 rounded"
                    />
                    Keep question #{idx + 1} · from {draft.note_title}
                  </label>
                  <input
                    type="text"
                    value={draft.question}
                    onChange={(e) =>
                      setQuizDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, question: e.target.value } : d,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {draft.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${draft.tempId}`}
                          checked={draft.correct_index === optIdx}
                          onChange={() =>
                            setQuizDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, correct_index: optIdx } : d,
                              ),
                            )
                          }
                          aria-label={`Mark option ${optIdx + 1} correct`}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setQuizDrafts((prev) =>
                              prev.map((d, i) => {
                                if (i !== idx) return d;
                                const nextOptions = [...d.options] as [
                                  string,
                                  string,
                                  string,
                                  string,
                                ];
                                nextOptions[optIdx] = e.target.value;
                                return { ...d, options: nextOptions };
                              }),
                            )
                          }
                          className="h-9 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs outline-none"
                        />
                      </div>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={draft.explanation}
                    onChange={(e) =>
                      setQuizDrafts((prev) =>
                        prev.map((d, i) =>
                          i === idx ? { ...d, explanation: e.target.value } : d,
                        ),
                      )
                    }
                    placeholder="Short explanation"
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-muted-foreground outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
