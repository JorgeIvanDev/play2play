import type { Metadata } from 'next';
import { SponsorHome } from './sponsor-home';

export const metadata: Metadata = { title: 'Your impact' };

export default function Page() {
  return <SponsorHome />;
}
