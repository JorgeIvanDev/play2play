import type { Metadata } from 'next';
import { AskForm } from './ask-form';

export const metadata: Metadata = { title: 'Ask for scholarships' };

export default function Page() {
  return <AskForm />;
}
