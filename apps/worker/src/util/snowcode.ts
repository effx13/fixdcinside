/**
 * Packs a small object into a numeric Mastodon status id.
 *
 * Discord only passes the id from the activity+json link back to us, as
 * `/api/v1/statuses/{id}`, and status ids are numeric. Each character of the
 * JSON becomes a two-digit index into ALPHABET. FxEmbed calls this a snowcode
 * and uses the same encoding.
 */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789{}[]":,.-_';

export function encodeSnowcode(value: Record<string, string>): string {
  // The braces are implied, which keeps the id a little shorter.
  const json = JSON.stringify(value).slice(1, -1);
  let encoded = '';
  for (const char of json) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) throw new Error(`snowcode cannot encode ${JSON.stringify(char)}`);
    encoded += index.toString().padStart(2, '0');
  }
  return encoded;
}

export function decodeSnowcode(encoded: string): Record<string, string> | null {
  const digits = encoded.match(/\d+/g)?.join('') ?? '';
  if (digits.length === 0 || digits.length % 2 !== 0) return null;

  let json = '';
  for (let i = 0; i < digits.length; i += 2) {
    const char = ALPHABET[Number.parseInt(digits.slice(i, i + 2), 10)];
    if (char === undefined) return null;
    json += char;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(`{${json}}`);
  } catch {
    return null;
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== 'string') return null;
    result[key] = value;
  }
  return result;
}
