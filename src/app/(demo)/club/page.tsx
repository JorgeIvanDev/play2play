import type { Metadata } from 'next';
import { ClubHome } from './club-home';

export const metadata: Metadata = { title: 'Your scholarships' };

export default function Page() {
  return <ClubHome />;
}
