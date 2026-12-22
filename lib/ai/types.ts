export type NoteOption = {
  id: string;
  title: string;
  subject_id: string | null;
};

export type Citation = {
  chunkId: string;
  noteId: string;
  noteTitle: string;
  similarity: number;
  snippet: string;
};

export type AskResult = {
  answer: string;
  citations: Citation[];
  notFound: boolean;
  used: number;
  dailyLimit: number;
};

export type DraftFlashcard = {
  tempId: string;
  selected: boolean;
  front: string;
  back: string;
  subject_id: string | null;
  note_title: string;
};

export type DraftQuizQuestion = {
  tempId: string;
  selected: boolean;
  question: string;
  options: [string, string, string, string];
  correct_index: number;
  explanation: string;
  subject_id: string | null;
  note_id: string | null;
  note_title: string;
};

export type QuotaStatus = {
  used: number;
  dailyLimit: number;
};

export const AI_DAILY_LIMIT = 20;
export const EMBEDDING_DIMENSIONS = 768;
