import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createDemoState } from '@/domain/seed';
import { publishedSummary } from '@/lib/published';
import { Proof } from './proof';

type Props = { params: Promise<{ key: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return createDemoState().sponsors.map(({ key }) => ({ key }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const summary = await publishedSummary((await params).key);
  return summary ? { title: `${summary.sponsor}: the proof` } : {};
}

export default async function Page({ params }: Props) {
  const { key } = await params;
  if (!(await publishedSummary(key))) notFound();
  return <Proof sponsorKey={key} />;
}
