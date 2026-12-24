import { createHash } from 'node:crypto';
import { publishedSummary } from '@/lib/published';
import { WIDGET_SCRIPT, renderWidget } from '@/widget/render';
import { readStyle } from '@/widget/style';

const scriptHash = createHash('sha256').update(WIDGET_SCRIPT).digest('base64');

/**
 * The widget may run its one script and style itself. It can't load, send or submit anything.
 *
 * There is no frame-ancestors rule on purpose. "frame-ancestors *" sounds open but only covers web
 * addresses, so it would block native apps that show the widget from their own app:// pages.
 */
const policy = (script: boolean) =>
  [
    "default-src 'none'",
    `script-src ${script ? `'sha256-${scriptHash}'` : "'none'"}`,
    "style-src 'unsafe-inline'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const summary = await publishedSummary((await params).key);
  if (!summary) {
    return new Response('There is no widget with this key.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=60' },
    });
  }
  const { origin, searchParams } = new URL(request.url);
  const style = readStyle((name) => searchParams.get(name));
  const script = searchParams.get('script') !== 'off';
  return new Response(renderWidget(summary, style, { origin, script }), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': policy(script),
      'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400',
    },
  });
}
