import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <main className="page is-plain">
      <Logo />
      <div className="title">
        <h1>There’s no page here</h1>
        <p>The address may have a typo, or the page has moved.</p>
      </div>
      <Link className="button" href="/">
        Go to the start
      </Link>
    </main>
  );
}
