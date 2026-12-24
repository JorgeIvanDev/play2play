/** Sponsors pick their own color. These keep whatever they pick readable. */

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** Moves a color toward black or white, only as far as it takes to stand out on `background`. */
export function readableOn(color: string, background: string, ratio = 3): string {
  const target = luminance(background) > 0.18 ? 0 : 255;
  for (let step = 0; step <= 20; step++) {
    const mixed = channels(color)
      .map((value) => Math.round(value + (target - value) * (step / 20)))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
    if (contrast(`#${mixed}`, background) >= ratio) return `#${mixed}`;
  }
  return target === 0 ? '#000000' : '#ffffff';
}
