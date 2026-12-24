import type { Metadata } from 'next';
import { WidgetBuilder } from './widget-builder';

export const metadata: Metadata = { title: 'Widget' };

export default function Page() {
  return <WidgetBuilder />;
}
