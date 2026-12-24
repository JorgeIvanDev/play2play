import type { Metadata } from 'next';
import { AdminHome } from './admin-home';

export const metadata: Metadata = { title: 'Admin' };

export default function Page() {
  return <AdminHome />;
}
