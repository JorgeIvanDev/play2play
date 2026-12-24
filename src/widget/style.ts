import { isHexColor } from './color.ts';

export const LAYOUTS = ['card', 'strip'] as const;
export const THEMES = ['light', 'dark', 'auto'] as const;
export const CORNERS = ['round', 'square'] as const;

export interface WidgetStyle {
  layout: (typeof LAYOUTS)[number];
  theme: (typeof THEMES)[number];
  corners: (typeof CORNERS)[number];
  /** The sponsor's color, as #rrggbb. */
  accent: string;
}

export const DEFAULT_STYLE: WidgetStyle = {
  layout: 'card',
  theme: 'light',
  corners: 'round',
  accent: '#e66f08',
};

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
  list.includes(value as T) ? (value as T) : fallback;

/**
 * Reads the options in a widget's address. Anything unexpected becomes the default, so nothing a
 * visitor types into the address can end up inside the page. There is no option for text or
 * numbers: those only ever come from our records.
 */
export function readStyle(get: (name: string) => string | null | undefined): WidgetStyle {
  const accent = get('accent');
  return {
    layout: oneOf(LAYOUTS, get('layout'), DEFAULT_STYLE.layout),
    theme: oneOf(THEMES, get('theme'), DEFAULT_STYLE.theme),
    corners: oneOf(CORNERS, get('corners'), DEFAULT_STYLE.corners),
    accent: isHexColor(accent) ? accent.toLowerCase() : DEFAULT_STYLE.accent,
  };
}

/** Only the options that differ from the defaults, which keeps the copied snippet short. */
export function changedOptions(style: WidgetStyle): [name: keyof WidgetStyle, value: string][] {
  return (['layout', 'theme', 'corners', 'accent'] as const)
    .filter((name) => style[name] !== DEFAULT_STYLE[name])
    .map((name) => [name, style[name]]);
}

export function embedPath(key: string, style: WidgetStyle, script = true): string {
  const query = new URLSearchParams(changedOptions(style));
  if (!script) query.set('script', 'off');
  return `/embed/${key}${query.size > 0 ? `?${query}` : ''}`;
}

export function scriptSnippet(origin: string, key: string, style: WidgetStyle): string {
  const options = changedOptions(style)
    .map(([name, value]) => ` data-${name}="${value}"`)
    .join('');
  return `<div data-play2play="${key}"${options}></div>\n<script async src="${origin}/embed.js"></script>`;
}

export const FRAME_TITLE = 'Kids’ sports funding, checked by PLAY2PLAY';
/** Tall enough for the narrowest phone. Any spare height is transparent. */
export const FRAME_HEIGHT = { card: 480, strip: 220 } as const;

export function iframeSnippet(origin: string, key: string, style: WidgetStyle): string {
  const address = `${origin}${embedPath(key, style, false)}`.replaceAll('&', '&amp;');
  return `<iframe src="${address}" title="${FRAME_TITLE}" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-popups allow-popups-to-escape-sandbox" style="width:100%;height:${FRAME_HEIGHT[style.layout]}px;border:0"></iframe>`;
}
