import type { Metadata } from 'next';
import { FundForm } from './fund-form';

export const metadata: Metadata = { title: 'Fund more spots' };

export default function Page() {
  return <FundForm />;
}
