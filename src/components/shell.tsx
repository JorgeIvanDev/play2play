'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Command, Result } from '@/domain/commands';
import type { Actor } from '@/domain/types';
import { outcomeOf, type Outcome } from '@/lib/outcome';
import { useDemo } from '@/lib/use-demo';
import { Logo } from './logo';

const TABS = [
  { href: '/club', label: 'Club' },
  { href: '/sponsor', label: 'Sponsor' },
  { href: '/admin', label: 'Admin' },
  { href: '/widget', label: 'Widget' },
];

interface Notice extends Outcome {
  /** The page this message belongs to. It goes away when the visitor moves on. */
  page: string;
}

type Act = (command: Command, actor: Actor, then?: string) => Result;

const ActContext = createContext<Act | null>(null);

/** Runs a command, says what happened, and optionally moves to another page. */
export function useAct(): Act {
  const act = useContext(ActContext);
  if (!act) throw new Error('useAct needs AppShell around it');
  return act;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, run, view, reset } = useDemo();
  const [notice, setNotice] = useState<Notice | null>(null);
  const waiting =
    state.requests.filter((r) => ['submitted', 'funded', 'reported'].includes(r.status)).length +
    state.organizations.filter((o) => o.status === 'pending').length;

  useEffect(() => {
    setNotice((current) => (current?.page === pathname ? current : null));
  }, [pathname]);

  const act = useCallback<Act>(
    (command, actor, then) => {
      const result = run(command, actor);
      if (result.ok) {
        const outcome = outcomeOf(command, result.state);
        setNotice(outcome && { ...outcome, page: then ?? window.location.pathname });
        if (then) router.push(then);
      }
      return result;
    },
    [run, router],
  );

  return (
    <ActContext.Provider value={act}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="bar">
        <Link href="/" className="bar-home" aria-label="PLAY2PLAY home">
          <Logo />
        </Link>
        <nav className="tabs" aria-label="Demo">
          {TABS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined}
            >
              {label}
              {label === 'Admin' && waiting > 0 && (
                <span className="badge">
                  {waiting}
                  <span className="visually-hidden"> waiting</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
      </header>
      <div className="demo-note">
        <p>Demo. Everything here is made up, and what you type stays in this browser.</p>
        <button
          type="button"
          onClick={() => {
            reset();
            setNotice({ text: 'The demo is back to where it started.', page: pathname });
          }}
        >
          Start over
        </button>
      </div>
      <main id="main" className="page">
        {children}
      </main>
      <div className="notice" role="status">
        {notice && (
          <div>
            <p>{notice.text}</p>
            <div className="notice-actions">
              {notice.next && (
                <Link href={notice.next.href} onClick={() => notice.next!.view && view(notice.next!.view)}>
                  {notice.next.label}
                </Link>
              )}
              <button type="button" onClick={() => setNotice(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </ActContext.Provider>
  );
}

/** Lets a visitor look through any made-up club or sponsor. */
export function LookingAs({
  value,
  options,
  onChange,
  children,
}: {
  value: string;
  options: { id: string; name: string }[];
  onChange: (id: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="looking-as">
      <label>
        <span>You are</span>
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {children}
    </div>
  );
}
