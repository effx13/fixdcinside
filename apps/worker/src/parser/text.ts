/**
 * Zero-width padding dcinside sprinkles through post bodies. Deliberately
 * excludes U+200D ZERO WIDTH JOINER, which holds emoji sequences together.
 */
const ZERO_WIDTH = /[\u200B\u200C\uFEFF]/g;
/** Non-breaking and ideographic spaces, which should collapse like a space. */
const WIDE_SPACE = /[ \t\u00A0\u3000]+/g;

export function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(ZERO_WIDTH, '')
    .replace(WIDE_SPACE, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Truncate on a word boundary, appending an ellipsis when we cut. */
export function truncate(input: string, limit: number): string {
  if (input.length <= limit) return input;
  const cut = input.slice(0, limit - 1);
  const boundary = cut.lastIndexOf(' ');
  return `${(boundary > limit * 0.6 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

/** `조회 175` / `추천 9` / `댓글 7` -> the number. */
export function parseCount(input: string | undefined | null): number {
  if (!input) return 0;
  const match = input.replace(/,/g, '').match(/-?\d+/);
  return match ? Number(match[0]) : 0;
}
