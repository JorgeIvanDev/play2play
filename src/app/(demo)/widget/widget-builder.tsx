'use client';

import { useMemo, useRef, useState } from 'react';
import { Chips } from '@/components/fields';
import { LookingAs } from '@/components/shell';
import { widgetSummary } from '@/domain/impact';
import { useDemo, useIsLive } from '@/lib/use-demo';
import { renderWidget } from '@/widget/render';
import {
  DEFAULT_STYLE,
  FRAME_HEIGHT,
  FRAME_TITLE,
  iframeSnippet,
  scriptSnippet,
  type WidgetStyle,
} from '@/widget/style';

const COLORS = [
  ['#e66f08', 'Orange'],
  ['#0d5c3a', 'Green'],
  ['#2456c7', 'Blue'],
  ['#8a2be2', 'Violet'],
  ['#c2185b', 'Pink'],
] as const;

const WAYS = [
  ['script', 'Script'],
  ['iframe', 'No script'],
  ['api', 'Mobile app'],
] as const;

export function WidgetBuilder() {
  const { state, sponsor, view } = useDemo();
  const isLive = useIsLive();
  const [style, setStyle] = useState<WidgetStyle>(DEFAULT_STYLE);
  const [way, setWay] = useState<(typeof WAYS)[number][0]>('script');
  const change = (next: Partial<WidgetStyle>) => setStyle((current) => ({ ...current, ...next }));

  // The pre-built page doesn't know its own address yet.
  const origin = isLive ? window.location.origin : 'https://play2play.example';
  const summary = widgetSummary(state, sponsor.key)!;
  const html = useMemo(
    () => renderWidget(summary, style, { origin, script: false }),
    [summary, style, origin],
  );
  const snippet = {
    script: scriptSnippet(origin, sponsor.key, style),
    iframe: iframeSnippet(origin, sponsor.key, style),
    api: `GET ${origin}/api/v1/widgets/${sponsor.key}`,
  }[way];

  return (
    <>
      <LookingAs value={sponsor.id} options={state.sponsors} onChange={(sponsorId) => view({ sponsorId })} />
      <div className="title">
        <h1>Put it on your site</h1>
        <p>Match your brand, copy two lines, paste. It shows adults what your gift has done.</p>
      </div>

      <div className="builder">
        <Preview html={html} style={style} />
        <div className="builder-options">
          <Chips
            name="accent"
            label="Color"
            problem={null}
            options={COLORS.map(([value, name]) => [
              value,
              <>
                <i className="swatch" style={{ background: value }} />
                {name}
              </>,
            ])}
            chosen={[style.accent]}
            onChange={([accent]) => change({ accent: accent! })}
          />
          <label className="color">
            <input
              type="color"
              value={style.accent}
              onChange={(event) => change({ accent: event.target.value })}
            />
            <span>Use your own color</span>
          </label>
          <Chips
            name="layout"
            label="Shape"
            problem={null}
            options={[
              ['card', 'Card'],
              ['strip', 'Strip'],
            ]}
            chosen={[style.layout]}
            onChange={([layout]) => change({ layout: layout! })}
          />
          <Chips
            name="theme"
            label="Background"
            problem={null}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark'],
              ['auto', 'Follow the visitor'],
            ]}
            chosen={[style.theme]}
            onChange={([theme]) => change({ theme: theme! })}
          />
          <Chips
            name="corners"
            label="Corners"
            problem={null}
            options={[
              ['round', 'Round'],
              ['square', 'Square'],
            ]}
            chosen={[style.corners]}
            onChange={([corners]) => change({ corners: corners! })}
          />
        </div>
      </div>

      <section aria-labelledby="add">
        <h2 id="add">Add it</h2>
        <div className="switch" role="group" aria-label="Ways to add it">
          {WAYS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={way === id} onClick={() => setWay(id)}>
              {label}
            </button>
          ))}
        </div>
        <Snippet text={snippet} />
        <p>
          {way === 'script' && 'Paste it where the widget should go. It sizes itself.'}
          {way === 'iframe' &&
            'For sites that don’t allow outside scripts. This version has no JavaScript in it at all.'}
          {way === 'api' &&
            'For native apps. Returns the same numbers as JSON, so you can draw them your way. No key needed.'}
        </p>
        <div className="actions">
          <a className="button is-quiet" href="/partner-demo.html" target="_blank" rel="noopener">
            See it on a made-up game site
          </a>
          <a href={`/proof/${sponsor.key}`}>See the proof page</a>
        </div>
      </section>

      <section aria-labelledby="promises">
        <h2 id="promises">What your security team will ask</h2>
        <ul className="plain">
          <li>
            <strong>It learns nothing about your customers.</strong> No cookies, no tracking, and its security
            policy blocks every network request.
          </li>
          <li>
            <strong>It never asks anyone to play.</strong> No bet, deposit or donate button, and it always
            says the gift is fixed.
          </li>
          <li>
            <strong>Nobody can fake the numbers.</strong> They come from our records. The web address can
            change the color, never the count.
          </li>
        </ul>
      </section>
    </>
  );
}

function Preview({ html, style }: { html: string; style: WidgetStyle }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>(FRAME_HEIGHT[style.layout]);
  return (
    <div className="builder-preview" data-theme={style.theme}>
      <iframe
        ref={frame}
        title={`Preview: ${FRAME_TITLE}`}
        srcDoc={html}
        sandbox="allow-same-origin allow-popups"
        style={{ height }}
        onLoad={() => {
          const main = frame.current?.contentDocument?.querySelector('main');
          if (main) setHeight(Math.ceil(main.getBoundingClientRect().height));
        }}
      />
    </div>
  );
}

function Snippet({ text }: { text: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const code = useRef<HTMLElement>(null);
  return (
    <div className="snippet">
      <pre>
        <code ref={code}>{text}</code>
      </pre>
      <button
        type="button"
        className="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(text);
          } catch {
            // Copying is blocked here, so select the text and let the visitor copy it.
            window.getSelection()?.selectAllChildren(code.current!);
          }
        }}
      >
        {copied === text ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
