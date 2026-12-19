/**
 * Removes an optional Markdown code fence from text and trims the result.
 *
 * @param text - The text that may be wrapped in a JSON or generic Markdown code fence
 * @returns The trimmed inner text or the trimmed original text
 */
export function stripMarkdownFences(text: string): string {
  const trimmed = text.trim();
  const fence = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/;
  const m = trimmed.match(fence);
  return m ? m[1].trim() : trimmed;
}
