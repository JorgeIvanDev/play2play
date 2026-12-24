import type { WidgetSummary } from '../domain/impact.ts';
import { formatMoney } from '../domain/money.ts';
import { cellsKey, spotCells } from './cells.ts';
import { readableOn } from './color.ts';
import type { WidgetStyle } from './style.ts';

/**
 * The widget is one small HTML page with no outside files. It shows a sponsor's numbers to adults
 * on the sponsor's own site. It has no "bet", "play" or "donate" button, by design.
 */

/** Demo pages save the visitor's numbers here so a widget on this same site can show them. */
export const DEMO_WIDGETS_KEY = 'play2play.demo.widgets';

export interface WidgetText {
  headline: string;
  headlineText: string;
  /** See `Cells`. */
  cells: string;
  cellsText: string;
  cellsKey: string;
  paid: string;
  committed: string;
  percent: number;
}

/** Leads with the furthest a gift has really got. A new sponsor has something true to show too. */
function headline(summary: WidgetSummary): [figure: string, text: string] {
  if (summary.verifiedSpots > 0 || !summary.verifiedSpotsExact) {
    return [summary.verifiedSpotsLabel, 'kids’ spots filled and checked'];
  }
  if (summary.awaitingSpots > 0) {
    return [
      summary.awaitingSpots.toLocaleString('en-US'),
      'kids’ spots paid for. We check them after the season',
    ];
  }
  return [formatMoney(summary.committedCents), 'set aside for kids’ sports'];
}

export function widgetText(summary: WidgetSummary): WidgetText {
  const picture = spotCells(summary.verifiedSpots, summary.awaitingSpots);
  const waiting = summary.awaitingSpots.toLocaleString('en-US');
  const [figure, headlineText] = headline(summary);
  return {
    headline: figure,
    headlineText,
    cells: picture.cells,
    cellsText: `${summary.verifiedSpotsLabel} spots checked. ${waiting} more paid for and still to be checked.`,
    cellsKey: cellsKey(picture),
    paid: formatMoney(summary.paidCents),
    committed: formatMoney(summary.committedCents),
    percent:
      summary.committedCents === 0 ? 0 : Math.floor((summary.paidCents / summary.committedCents) * 100),
  };
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const PALETTES = {
  light: { background: '#ffffff', text: '#1b1f1d', muted: '#59625d', line: '#d8dedb' },
  dark: { background: '#17191b', text: '#f3f5f4', muted: '#a9b2ad', line: '#3a4040' },
} as const;

function paletteCss(theme: 'light' | 'dark', accent: string): string {
  const { background, text, muted, line } = PALETTES[theme];
  return `--bg:${background};--text:${text};--muted:${muted};--line:${line};--accent:${readableOn(accent, background)}`;
}

function css(style: WidgetStyle): string {
  const base = style.theme === 'dark' ? 'dark' : 'light';
  const auto =
    style.theme === 'auto'
      ? `@media (prefers-color-scheme:dark){:root{${paletteCss('dark', style.accent)}}}`
      : '';
  return `:root{${paletteCss(base, style.accent)}}${auto}
*{box-sizing:border-box;margin:0}
body{background:transparent;color:var(--text);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{background:var(--bg);border:1px solid var(--line);border-radius:${style.corners === 'round' ? 14 : 0}px;padding:20px}
.who{font-weight:600}
.lead{margin-top:14px;font-size:16px}
.lead strong{display:block;font-size:46px;line-height:1.05;letter-spacing:-.02em}
.cells{display:flex;flex-wrap:wrap;gap:5px 4px;margin-top:12px}
.cells i{width:11px;height:12px;background:var(--accent);clip-path:polygon(0 0,100% 50%,0 100%)}
.cells i.p{clip-path:polygon(0 0,100% 50%,0 100%,0 0,1.6px 2.6px,1.6px 9.4px,8.2px 50%,1.6px 2.6px)}
.key,.fixed,.foot{color:var(--muted);font-size:13px}
.key{margin-top:8px}
.bar{height:8px;margin-top:16px;border-radius:4px;background:var(--line);overflow:hidden}
.bar b{display:block;height:100%;min-width:2px;border-radius:4px;background:var(--accent)}
.money{margin-top:8px}
.fixed{margin-top:14px}
.foot{display:flex;flex-wrap:wrap;gap:4px 16px;justify-content:space-between;margin-top:8px}
a{color:var(--text);text-underline-offset:3px}
a:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.strip{display:grid;gap:2px 20px;padding:14px 18px}
.strip .lead{margin:0}
.strip .lead strong{display:inline;font-size:20px;letter-spacing:0}
.strip .money{margin:0}
.strip .fixed{margin:0}
@media (min-width:640px){.strip{grid-template-columns:1fr auto;align-items:baseline}.strip .foot{margin:0;gap:4px 14px}.strip .money{text-align:right}}
@media (forced-colors:active){.cells i,.bar b{forced-color-adjust:none}}`;
}

/**
 * Tells the host page how tall the widget is. On PLAY2PLAY's own demo pages it also shows the
 * visitor's own numbers. On anyone else's site the browser keeps that storage separate, so it
 * finds nothing and leaves the published numbers alone.
 */
export const WIDGET_SCRIPT = `(function(){
var d=document,k=d.documentElement.dataset.key;
function size(){parent!==window&&parent.postMessage({type:"play2play:height",height:Math.ceil(d.querySelector("main").getBoundingClientRect().height)},"*")}
function each(name,fn){d.querySelectorAll('[data-p2p="'+name+'"]').forEach(fn)}
function demo(){
var t;try{t=(JSON.parse(localStorage.getItem("${DEMO_WIDGETS_KEY}"))||{})[k]}catch(e){}
if(!t)return;
["headline","headlineText","cellsKey","paid","committed"].forEach(function(n){each(n,function(el){el.textContent=t[n]})});
each("cells",function(el){el.textContent="";el.setAttribute("aria-label",t.cellsText);for(var i=0;i<t.cells.length;i++){var c=d.createElement("i");c.className=t.cells[i]==="v"?"v":"p";el.appendChild(c)}});
each("bar",function(el){el.style.width=Number(t.percent)+"%"});
size()}
demo();size();
addEventListener("storage",demo);
if(window.ResizeObserver)new ResizeObserver(size).observe(d.querySelector("main"));
})();`;

export interface RenderOptions {
  /** PLAY2PLAY's own address, for the proof link. */
  origin: string;
  /** False leaves the script out entirely, for sites that don't allow one. */
  script: boolean;
}

export function renderWidget(
  summary: WidgetSummary,
  style: WidgetStyle,
  { origin, script }: RenderOptions,
): string {
  const text = widgetText(summary);
  const sponsor = escapeHtml(summary.sponsor);
  const slot = (name: keyof WidgetText) =>
    `<span data-p2p="${name}">${escapeHtml(String(text[name]))}</span>`;
  const proof = `${origin}/proof/${encodeURIComponent(summary.key)}`;

  const lead = `<strong data-p2p="headline">${escapeHtml(text.headline)}</strong> ${slot('headlineText')}`;
  const money = `<p class="money">${slot('paid')} of ${slot('committed')} paid to clubs</p>`;
  const fixed = `<p class="fixed">This gift is fixed. Playing more doesn’t change it.</p>`;
  const foot = `<p class="foot"><a href="${escapeHtml(proof)}" target="_blank" rel="noopener">See the proof</a><span>Simulated, by PLAY2PLAY</span></p>`;
  const card = `<p class="who">${sponsor} gives kids a spot on the team</p>
<p class="lead">${lead}</p>
<div class="cells" data-p2p="cells" role="img" aria-label="${escapeHtml(text.cellsText)}">${[...text.cells].map((c) => `<i class="${c}"></i>`).join('')}</div>
<p class="key">${slot('cellsKey')}</p>
<div class="bar" aria-hidden="true"><b data-p2p="bar" style="width:${text.percent}%"></b></div>
${money}
${fixed}
${foot}`;
  const strip = `<p class="lead">${lead}, thanks to ${sponsor}</p>
${money}
${fixed}
${foot}`;

  return `<!doctype html>
<html lang="en" data-key="${escapeHtml(summary.key)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${sponsor} and PLAY2PLAY</title>
<style>${css(style)}</style>
</head>
<body>
<main class="${style.layout}">
${style.layout === 'strip' ? strip : card}
</main>${script ? `\n<script>${WIDGET_SCRIPT}</script>` : ''}
</body>
</html>`;
}
