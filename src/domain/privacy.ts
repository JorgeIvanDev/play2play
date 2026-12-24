/**
 * Children's privacy is handled by never collecting anything about a child. These two checks
 * cover the edges: the few text boxes that exist, and the numbers we publish.
 */

/** A smaller public number could point to one child in a small town. */
export const SMALLEST_PUBLIC_COUNT = 5;

export interface PublicCount {
  /** Null when the exact number is withheld. */
  count: number | null;
  label: string;
}

export function publicCount(count: number): PublicCount {
  if (count > 0 && count < SMALLEST_PUBLIC_COUNT) {
    return { count: null, label: `Fewer than ${SMALLEST_PUBLIC_COUNT}` };
  }
  return { count, label: count.toLocaleString('en-US') };
}

/** Club names and cities are the only free text in the product. Returns what to fix, or null. */
export function problemWithName(text: string, what: 'club name' | 'city'): string | null {
  const value = text.trim();
  if (value.length < 2) return `Enter your ${what}.`;
  if (value.length > 60) return `Keep the ${what} under 60 characters.`;
  if (/@|https?:|www\.|\.(com|org|net|io)\b/i.test(value)) {
    return `Enter just the ${what}, without an email or web address.`;
  }
  if (/\d(?:[\s()./-]*\d){4,}/.test(value)) {
    return `Enter just the ${what}, without phone numbers or dates.`;
  }
  if (!/^[\p{L}\p{M}\d '’.,&()/-]+$/u.test(value)) {
    return `Use only letters, numbers and simple punctuation in the ${what}.`;
  }
  return null;
}
