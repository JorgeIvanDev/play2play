/** Money is whole US cents everywhere. It becomes a string only at the edge of the screen. */
export type Cents = number;

export function isWholeDollars(cents: unknown): cents is Cents {
  return typeof cents === 'number' && Number.isSafeInteger(cents) && cents >= 0 && cents % 100 === 0;
}

const formatter = (digits: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const dollars = formatter(0);
const dollarsAndCents = formatter(2);

export function formatMoney(cents: Cents): string {
  return (cents % 100 === 0 ? dollars : dollarsAndCents).format(cents / 100);
}

/** Reads what a person types ("5,000", "$160") as whole dollars. Returns null if it isn't that. */
export function parseDollars(input: string): Cents | null {
  const cleaned = input.replace(/[$,\s]/g, '');
  if (!/^\d{1,9}$/.test(cleaned)) return null;
  return Number(cleaned) * 100;
}
