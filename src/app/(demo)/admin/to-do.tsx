'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAct } from '@/components/shell';
import {
  COVERS,
  ORG_DECLINE_REASONS,
  ORG_KINDS,
  REPORT_RETURN_REASONS,
  REQUEST_DECLINE_REASONS,
  SPORTS,
  STATES,
} from '@/domain/catalog';
import type { Command, Problem } from '@/domain/commands';
import { formatMoney } from '@/domain/money';
import { ADMINS } from '@/domain/seed';
import type { Actor, FundingRequest, Organization, State } from '@/domain/types';
import { adminName, payerFor } from '@/lib/demo-store';
import { count, formatDay, programName } from '@/lib/format';

const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

export function ToDo({ state }: { state: State }) {
  const clubOf = (request: FundingRequest) =>
    state.organizations.find((o) => o.id === request.organizationId)!;
  const withStatus = (status: FundingRequest['status']) => state.requests.filter((r) => r.status === status);

  const clubs = state.organizations.filter((o) => o.status === 'pending');
  const requests = withStatus('submitted');
  const payments = withStatus('funded');
  const counts = withStatus('reported');

  if (clubs.length + requests.length + payments.length + counts.length === 0) {
    return <p>All done. New clubs, requests and counts show up here.</p>;
  }

  return (
    <>
      <Group title="Clubs to check" size={clubs.length}>
        {clubs.map((club) => (
          <ClubTask key={club.id} club={club} />
        ))}
      </Group>
      <Group title="Requests to review" size={requests.length}>
        {requests.map((request) => (
          <RequestTask key={request.id} request={request} club={clubOf(request)} />
        ))}
      </Group>
      <Group title="Payments to release" size={payments.length}>
        {payments.map((request) => (
          <PaymentTask key={request.id} request={request} club={clubOf(request)} />
        ))}
      </Group>
      <Group title="Counts to check" size={counts.length}>
        {counts.map((request) => (
          <CountTask key={request.id} request={request} club={clubOf(request)} state={state} />
        ))}
      </Group>
    </>
  );
}

function Group({ title, size, children }: { title: string; size: number; children: ReactNode }) {
  if (size === 0) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="rows">{children}</ul>
    </section>
  );
}

/** A decision: one button for yes, and a no that has to say why. */
function Decision({
  actor,
  yes,
  yesLabel,
  noLabel,
  noAsks,
  reasons,
  toNo,
}: {
  actor: Actor;
  yes: Command;
  yesLabel: string;
  noLabel?: string;
  noAsks?: string;
  reasons?: [reason: string, text: string][];
  toNo?: (reason: string) => Command;
}) {
  const act = useAct();
  const [isDeclining, setIsDeclining] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The button that was pressed is gone by now, so keyboard and screen reader users need a new spot.
  const question = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (isDeclining) question.current?.focus();
  }, [isDeclining]);
  const send = (command: Command) => {
    const result = act(command, actor);
    setProblem(result.ok ? null : result.problem);
  };

  return (
    <>
      {problem && (
        <p className="error" role="alert">
          {problem.message}
        </p>
      )}
      {isDeclining && toNo ? (
        <div className="reasons" role="group" aria-label={noAsks}>
          <p ref={question} tabIndex={-1}>
            {noAsks}
          </p>
          {reasons!.map(([reason, text]) => (
            <button key={reason} type="button" onClick={() => send(toNo(reason))}>
              {text}
            </button>
          ))}
          <button type="button" className="link" onClick={() => setIsDeclining(false)}>
            Go back
          </button>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="button is-quiet" onClick={() => send(yes)}>
            {yesLabel}
          </button>
          {toNo && (
            <button type="button" className="link" onClick={() => setIsDeclining(true)}>
              {noLabel}
            </button>
          )}
          <p className="small signed">Signed by {actor.name}</p>
        </div>
      )}
    </>
  );
}

function ClubTask({ club }: { club: Organization }) {
  return (
    <li>
      <h3>{club.name}</h3>
      <p>
        {ORG_KINDS[club.kind]} in {club.city}, {STATES[club.state]}.{' '}
        {listed(club.sports.map((s) => SPORTS[s]))}. They say every coach has passed a background check.
        {!club.acceptsGamblingMoney && ' No money from gambling companies.'}
      </p>
      <Decision
        actor={ADMINS.dana}
        yes={{ type: 'org.verify', organizationId: club.id }}
        yesLabel="Verify club"
        noLabel="Decline"
        noAsks={`Why decline ${club.name}?`}
        reasons={Object.entries(ORG_DECLINE_REASONS)}
        toNo={(reason) => ({
          type: 'org.decline',
          organizationId: club.id,
          reason: reason as keyof typeof ORG_DECLINE_REASONS,
        })}
      />
    </li>
  );
}

function RequestTask({ request, club }: { request: FundingRequest; club: Organization }) {
  return (
    <li>
      <div className="row-head">
        <h3>{club.name}</h3>
        <p className="amount">{formatMoney(request.spots * request.costPerSpotCents)}</p>
      </div>
      <p>
        {request.spots} spots for {programName(request.season, request.sport)} in {STATES[club.state]}, at{' '}
        {formatMoney(request.costPerSpotCents)} each. Covers{' '}
        {listed(request.covers.map((c) => COVERS[c].toLowerCase()))}.
      </p>
      {club.status === 'pending' ? (
        <p className="small">Check the club first, then you can approve this.</p>
      ) : (
        <Decision
          actor={ADMINS.dana}
          yes={{ type: 'request.approve', requestId: request.id }}
          yesLabel="Approve"
          noLabel="Decline"
          noAsks={`Why decline ${club.name}’s request?`}
          reasons={[
            ['cost', REQUEST_DECLINE_REASONS.cost],
            ['season', REQUEST_DECLINE_REASONS.season],
          ]}
          toNo={(reason) => ({
            type: 'request.decline',
            requestId: request.id,
            reason: reason as 'cost' | 'season',
          })}
        />
      )}
    </li>
  );
}

function PaymentTask({ request, club }: { request: FundingRequest; club: Organization }) {
  const payer = payerFor(request);
  const amount = formatMoney(request.spots * request.costPerSpotCents);
  return (
    <li>
      <div className="row-head">
        <h3>{club.name}</h3>
        <p className="amount">{amount}</p>
      </div>
      <p>
        {request.spots} spots for {programName(request.season, request.sport)}.{' '}
        {adminName(request.approvedBy)} approved it on {formatDay(request.approvedAt!)}, so {payer.name} has
        to release the money.
      </p>
      <Decision
        actor={payer}
        yes={{ type: 'request.pay', requestId: request.id }}
        yesLabel={`Release ${amount} (simulated)`}
      />
    </li>
  );
}

function CountTask({ request, club, state }: { request: FundingRequest; club: Organization; state: State }) {
  const { spotsFilled } = state.reports.findLast((r) => r.requestId === request.id)!;
  const empty = request.spots - spotsFilled;
  return (
    <li>
      <h3>{club.name}</h3>
      <p>
        Counted {spotsFilled} of {request.spots} spots filled for {programName(request.season, request.sport)}
        .
        {empty > 0 &&
          ` ${formatMoney(empty * request.costPerSpotCents)} for ${count(empty, 'empty spot')} goes back to the fund.`}
      </p>
      <Decision
        actor={ADMINS.dana}
        yes={{ type: 'report.verify', requestId: request.id }}
        yesLabel="Confirm the count"
        noLabel="Send back"
        noAsks={`What should ${club.name} fix?`}
        reasons={Object.entries(REPORT_RETURN_REASONS)}
        toNo={(reason) => ({
          type: 'report.return',
          requestId: request.id,
          reason: reason as keyof typeof REPORT_RETURN_REASONS,
        })}
      />
    </li>
  );
}
