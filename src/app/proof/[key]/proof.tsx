'use client';

import Link from 'next/link';
import { Logo } from '@/components/logo';
import { SPORTS, STATES, seasonLabel } from '@/domain/catalog';
import { widgetSummary } from '@/domain/impact';
import { formatMoney } from '@/domain/money';
import { formatDate } from '@/lib/format';
import { useDemo } from '@/lib/use-demo';

const STAGES = {
  reserved: 'Approved, not paid yet',
  paid: 'Paid. Count comes after the season',
  verified: 'Season over, count checked',
};

/** Where "See the proof" on a widget leads. Public, so it shows programs and never names clubs. */
export function Proof({ sponsorKey }: { sponsorKey: string }) {
  const { state } = useDemo();
  const summary = widgetSummary(state, sponsorKey)!;

  return (
    <main className="page is-plain">
      <Link href="/" aria-label="PLAY2PLAY home">
        <Logo />
      </Link>
      <div className="title">
        <h1>What’s behind {summary.sponsor}’s number</h1>
        <p>
          {summary.verifiedSpotsLabel} spots checked. {formatMoney(summary.paidCents)} of{' '}
          {formatMoney(summary.committedCents)} paid to clubs. Simulated for this demo
          {summary.updatedAt && `, as of ${formatDate(summary.updatedAt)}`}.
        </p>
      </div>

      <ul className="rows is-tight">
        {summary.programs.map((program, i) => (
          <li key={i} className="line">
            <span>
              <strong>
                {SPORTS[program.sport]}, {STATES[program.state]}
              </strong>
              {seasonLabel(program.season)}. {STAGES[program.stage]}
            </span>
            <span className="amount">
              {program.stage === 'verified'
                ? `${program.verifiedSpotsLabel} of ${program.spots} spots`
                : `${program.spots} spots`}
            </span>
          </li>
        ))}
      </ul>

      <section>
        <h2>How a spot gets checked</h2>
        <ol className="steps">
          <li>We verify the club and its promise that every coach has a background check.</li>
          <li>One admin approves the request. A different admin releases the money.</li>
          <li>After the season, the club counts the spots it filled. A number, never names.</li>
          <li>An admin confirms the count. Money for empty spots goes back to the fund.</li>
        </ol>
      </section>
      <section>
        <h2>What we leave out</h2>
        <p>
          We don’t name clubs here, and we hide counts between 1 and 4, because a small number in a small town
          can point to one child.
        </p>
        <p>
          The same numbers are open to any program as <a href={`/api/v1/widgets/${summary.key}`}>JSON</a>.
        </p>
      </section>
    </main>
  );
}
