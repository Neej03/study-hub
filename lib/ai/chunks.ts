/**
 * Splits a note into overlapping chunks so semantic search stays accurate
 * even when an answer spans two neighboring sentences.
 */
export function splitTextIntoChunks(
  rawText: string,
  chunkSize = 700,
  overlap = 120,
): string[] {
  const text = rawText.replace(/\r\n/g, "\n").trim();
  if (!text) return [];
  if (text.length <= chunkSize) return [text];

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);

    if (end < text.length) {
      // Try to end cleanly on a paragraph break, sentence end, or space.
      const windowStart = Math.max(start + Math.floor(chunkSize * 0.55), start);
      const slice = text.slice(windowStart, end);
      const paragraphBreak = slice.lastIndexOf("\n\n");
      const sentenceBreak = Math.max(
        slice.lastIndexOf(". "),
        slice.lastIndexOf("? "),
        slice.lastIndexOf("! "),
        slice.lastIndexOf("\n"),
      );
      const spaceBreak = slice.lastIndexOf(" ");

      if (paragraphBreak !== -1) {
        end = windowStart + paragraphBreak + 2;
      } else if (sentenceBreak !== -1) {
        end = windowStart + sentenceBreak + 1;
      } else if (spaceBreak !== -1) {
        end = windowStart + spaceBreak;
      }
    }

    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);

    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

/**
 * gemini-embedding-001 does not auto-normalize when outputDimensionality < 3072.
 * Normalizing to unit length ensures cosine similarity behaves accurately.
 */
export function normalizeVector(values: number[]): number[] {
  let sumSq = 0;
  for (const v of values) sumSq += v * v;
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return values;
  return values.map((v) => v / norm);
}

/** Formats a numeric array as a pgvector literal string like "[0.1,0.2,...]". */
export function toPgVector(values: number[]): string {
  return `[${values.join(",")}]`;
}
