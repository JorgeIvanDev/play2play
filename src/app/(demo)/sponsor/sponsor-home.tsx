'use client';

import Link from 'next/link';
import { MoneyBar, Spots } from '@/components/parts';
import { LookingAs } from '@/components/shell';
import { STATES } from '@/domain/catalog';
import { sponsorImpact, type FundedProgram } from '@/domain/impact';
import { formatMoney } from '@/domain/money';
import { count, programName } from '@/lib/format';
import { useDemo } from '@/lib/use-demo';

export function SponsorHome() {
  const { state, sponsor, view } = useDemo();
  const impact = sponsorImpact(state, sponsor.id);

  return (
    <>
      <LookingAs value={sponsor.id} options={state.sponsors} onChange={(sponsorId) => view({ sponsorId })} />

      <div className="title">
        <h1>Your impact</h1>
        <p>
          {sponsor.category === 'gambling'
            ? 'Fixed gifts to clubs we’ve checked. Some clubs don’t take gambling money, so you’re only matched with those that do.'
            : 'Fixed gifts to clubs we’ve checked.'}
        </p>
      </div>

      <div className="columns">
        <section aria-labelledby="impact">
          <h2 id="impact" className="figure">
            {impact.spots.verified > 0 || impact.spots.paid === 0 ? (
              <>
                <strong>{impact.spots.verified}</strong> kids’ spots filled and checked
              </>
            ) : (
              <>
                <strong>{impact.spots.paid}</strong> kids’ spots paid for. We check them after the season
              </>
            )}
          </h2>
          <Spots verified={impact.spots.verified} awaiting={impact.spots.paid} />
          <div className="actions">
            <Link className="button" href="/sponsor/fund">
              Fund more spots
            </Link>
            <Link href="/widget">Show this on your site</Link>
          </div>
        </section>

        <section aria-labelledby="money">
          <h2 id="money">{formatMoney(impact.committedCents)} committed</h2>
          <MoneyBar money={impact.money} committedCents={impact.committedCents} />
          <p className="small">
            All of it goes to clubs. PLAY2PLAY’s fee is invoiced separately and never comes out of a gift.
          </p>
        </section>
      </div>

      <section aria-labelledby="programs">
        <h2 id="programs">Clubs you fund</h2>
        {impact.programs.length === 0 ? (
          <p>No clubs yet. Your gift is matched as soon as a club that fits is approved.</p>
        ) : (
          <ul className="rows is-tight">
            {impact.programs.map((program) => (
              <li key={program.request.id}>
                <Program {...program} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

const STAGE_TEXT = {
  reserved: 'Set aside',
  paid: 'Paid, count to come',
  verified: 'Checked',
};

function Program({ request, organization, stage, spots, verifiedSpots, amountCents }: FundedProgram) {
  return (
    <article className="program">
      <h3>{organization.name}</h3>
      <p className="amount">{formatMoney(amountCents)}</p>
      <p className="small">
        {programName(request.season, request.sport)}, {STATES[organization.state]}
      </p>
      <p className="small program-stage">
        <i className={stage} aria-hidden="true" />
        {STAGE_TEXT[stage]}:{' '}
        {stage === 'verified' ? `${verifiedSpots} of ${spots} spots` : count(spots, 'spot')}
      </p>
    </article>
  );
}
