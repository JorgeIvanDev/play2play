import { publishedSummary } from '@/lib/published';

const headers = {
  'access-control-allow-origin': '*',
  'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400',
};

/** The widget's numbers for native apps. Public, read-only, no key. See docs/WIDGET.md. */
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const summary = await publishedSummary((await params).key);
  if (!summary)
    return Response.json({ error: 'There is no widget with this key.' }, { status: 404, headers });
  const proofUrl = new URL(`/proof/${summary.key}`, request.url).href;
  return Response.json({ ...summary, proofUrl }, { headers });
}
