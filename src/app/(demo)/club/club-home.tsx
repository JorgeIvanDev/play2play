'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FormError, Stepper, useProblemFocus } from '@/components/fields';
import { Track } from '@/components/parts';
import { LookingAs, useAct } from '@/components/shell';
import {
  ORG_DECLINE_REASONS,
  ORG_KINDS,
  REPORT_RETURN_REASONS,
  REQUEST_DECLINE_REASONS,
  STATES,
} from '@/domain/catalog';
import type { Problem } from '@/domain/commands';
import { fundedSpots } from '@/domain/matching';
import { formatMoney } from '@/domain/money';
import type { FundingRequest, State } from '@/domain/types';
import { asClub } from '@/lib/demo-store';
import { programName } from '@/lib/format';
import { useDemo } from '@/lib/use-demo';

export function ClubHome() {
  const { state, club, view } = useDemo();
  const requests = state.requests
    .filter((r) => r.organizationId === club.id)
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));

  return (
    <>
      <LookingAs value={club.id} options={state.organizations} onChange={(clubId) => view({ clubId })}>
        <Link href="/club/register">Register a new club</Link>
      </LookingAs>

      <div className="title">
        <h1>Your scholarships</h1>
        <p>
          {club.status === 'verified'
            ? `Verified ${ORG_KINDS[club.kind].toLowerCase()}`
            : ORG_KINDS[club.kind]}{' '}
          in {club.city}, {STATES[club.state]}
        </p>
      </div>

      {club.status === 'pending' && (
        <p className="aside">
          An admin is checking your club. You can ask for scholarships now, and we’ll look at both together.
        </p>
      )}
      {club.status === 'declined' && (
        <p className="aside is-bad">Your club wasn’t approved. {ORG_DECLINE_REASONS[club.declineReason!]}</p>
      )}

      {club.status !== 'declined' && (
        <Link className="button" href="/club/ask">
          Ask for scholarships
        </Link>
      )}

      <section aria-labelledby="requests">
        <h2 id="requests">Your requests</h2>
        {requests.length === 0 ? (
          <p>Nothing here yet. Asking takes about a minute, and you’ll see every step from there.</p>
        ) : (
          <ul className="rows">
            {requests.map((request) => (
              <li key={request.id}>
                <RequestRow request={request} state={state} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function RequestRow({ request, state }: { request: FundingRequest; state: State }) {
  return (
    <article>
      <div className="row-head">
        <h3>{programName(request.season, request.sport)}</h3>
        <p className="amount">{formatMoney(request.spots * request.costPerSpotCents)}</p>
      </div>
      <p className="small">
        {request.spots} spots at {formatMoney(request.costPerSpotCents)} each
      </p>
      {request.status !== 'declined' && <Track status={request.status} />}
      <p>{whatNow(request, state)}</p>
      {request.status === 'paid' && <CountForm key={request.id} request={request} state={state} />}
    </article>
  );
}

function whatNow(request: FundingRequest, state: State): string {
  const funded = fundedSpots(state, request.id);
  const report = state.reports.findLast((r) => r.requestId === request.id);
  switch (request.status) {
    case 'submitted':
      return 'An admin is reviewing this.';
    case 'declined':
      return `Declined. ${REQUEST_DECLINE_REASONS[request.declineReason!]} You can ask again.`;
    case 'approved':
      return funded > 0
        ? `Approved. ${funded} of ${request.spots} spots are funded, and we’re finding a sponsor for the rest.`
        : 'Approved. We’re finding a sponsor.';
    case 'funded':
      return 'Fully funded. An admin releases the money next.';
    case 'paid':
      return report?.status === 'returned'
        ? REPORT_RETURN_REASONS[report.returnReason!]
        : 'Paid (simulated). When the season ends, tell us how many spots were filled.';
    case 'reported':
      return `You counted ${report!.spotsFilled} of ${request.spots}. An admin is checking it.`;
    case 'verified': {
      const back = state.allocations
        .filter((a) => a.requestId === request.id)
        .reduce((sum, a) => sum + a.returnedCents, 0);
      return (
        `${report!.spotsFilled} of ${request.spots} spots filled and checked.` +
        (back > 0 ? ` ${formatMoney(back)} went back to the fund for another club.` : '')
      );
    }
  }
}

function CountForm({ request, state }: { request: FundingRequest; state: State }) {
  const act = useAct();
  const [spots, setSpots] = useState(String(request.spots));
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useProblemFocus(problem);
  const club = state.organizations.find((o) => o.id === request.organizationId)!;

  return (
    <form
      ref={form}
      className="count-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const spotsFilled = /^\d+$/.test(spots.trim()) ? Number(spots) : Number.NaN;
        const result = act({ type: 'report.submit', requestId: request.id, spotsFilled }, asClub(club));
        setProblem(result.ok ? null : result.problem);
      }}
    >
      <Stepper
        name="spotsFilled"
        label="Spots filled"
        hint="Just the number. We never ask who."
        problem={problem}
        value={spots}
        onChange={setSpots}
        min={0}
        max={request.spots}
      />
      <FormError problem={problem} />
      <button type="submit" className="button is-quiet">
        Send the count
      </button>
    </form>
  );
}
