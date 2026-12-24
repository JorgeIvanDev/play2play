'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Chips, FormError, SelectField, TextField, useProblemFocus } from '@/components/fields';
import { useAct } from '@/components/shell';
import { SPORTS, STATES, seasonLabel, type SportId, type StateCode } from '@/domain/catalog';
import { LIMITS, execute, type Command, type Problem } from '@/domain/commands';
import { openNeeds, type OpenNeed } from '@/domain/impact';
import { formatMoney, parseDollars } from '@/domain/money';
import { DEMO_OPENS_AT } from '@/domain/seed';
import type { State } from '@/domain/types';
import { asSponsor } from '@/lib/demo-store';
import { count, programName } from '@/lib/format';
import { useDemo } from '@/lib/use-demo';

const AMOUNTS = ['2500', '5000', '10000'];

interface Gift {
  amountCents: number;
  matches: Match[];
  leftCents: number;
}

export function FundForm() {
  const act = useAct();
  const { state: data, sponsor } = useDemo();
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useProblemFocus(problem);
  const [sport, setSport] = useState<SportId | 'any'>('any');
  const [place, setPlace] = useState<StateCode | 'any'>('any');
  const [amount, setAmount] = useState('5000');
  const [done, setDone] = useState<Gift | null>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!done) return;
    window.scrollTo({ top: 0 });
    doneHeading.current?.focus({ preventScroll: true });
  }, [done]);

  const amountCents = parseDollars(amount);
  const command: Command = {
    type: 'commitment.create',
    sponsorId: sponsor.id,
    sport,
    state: place,
    amountCents: amountCents ?? Number.NaN,
  };
  const actor = asSponsor(sponsor);

  // Runs the real rules on a copy, so the preview is exactly what will happen.
  const trial = execute(data, command, {
    now: DEMO_OPENS_AT,
    actor,
    newId: (prefix) => `${prefix}_preview`,
  });
  const preview = trial.ok ? describeGift(data, trial.state, command.amountCents) : null;

  const isGambling = sponsor.category === 'gambling';
  const needs = openNeeds(data);
  const open = needs.filter((need) => need.acceptsGamblingMoney || !isGambling);
  const closed = needs.length - open.length;

  if (done) {
    return (
      <div className="form">
        <div className="title">
          <h1 ref={doneHeading} tabIndex={-1}>
            {formatMoney(done.amountCents)} committed
          </h1>
          <p>Simulated. No money moved.</p>
        </div>
        <GiftResult gift={done} />
        {done.matches.some((match) => match.isComplete) ? (
          <>
            <p>
              Next, an admin releases the money. After the season the club counts, we check, and those spots
              show up in your impact.
            </p>
            <div className="actions">
              <Link className="button" href="/admin">
                Release it as an admin
              </Link>
              <Link href="/sponsor">See your impact</Link>
            </div>
          </>
        ) : (
          <>
            <p>
              {done.matches.length > 0
                ? 'The money is released once every spot in the request has a sponsor.'
                : 'We’ll match it as soon as a club that fits is approved.'}
            </p>
            <div className="actions">
              <Link className="button" href="/sponsor">
                See your impact
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <form
      ref={form}
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const outcome = act(command, actor);
        if (!outcome.ok) return setProblem(outcome.problem);
        setProblem(null);
        setDone(describeGift(data, outcome.state, command.amountCents));
      }}
    >
      <div className="title">
        <h1>Fund more spots</h1>
        <p>As {sponsor.name}. Choose a sport and a place. We match your gift to clubs we’ve checked.</p>
      </div>

      {open.length > 0 && (
        <fieldset className="field">
          <legend>Waiting for a sponsor now</legend>
          <div className="needs">
            {open.map((need) => (
              <NeedButton
                key={need.requestId}
                need={need}
                chosen={
                  need.sport === sport && need.state === place && amount === String(need.amountCents / 100)
                }
                onChoose={() => {
                  setSport(need.sport);
                  setPlace(need.state);
                  setAmount(String(need.amountCents / 100));
                  setProblem(null);
                }}
              />
            ))}
          </div>
        </fieldset>
      )}
      {isGambling && closed > 0 && (
        <p className="small">
          {count(closed, 'more request is', 'more requests are')} from clubs that don’t take gambling money,
          so we don’t offer them to you.
        </p>
      )}

      <div className="pair">
        <SelectField
          name="sport"
          label="Sport"
          problem={problem}
          value={sport}
          onChange={(value) => setSport(value as SportId | 'any')}
          options={[['any', 'Any sport'], ...Object.entries(SPORTS)]}
        />
        <SelectField
          name="state"
          label="Place"
          problem={problem}
          value={place}
          onChange={(value) => setPlace(value as StateCode | 'any')}
          options={[['any', 'Any state'], ...Object.entries(STATES)]}
        />
      </div>
      <Chips
        name="preset"
        label="How much?"
        problem={null}
        options={AMOUNTS.map((value) => [value, formatMoney(Number(value) * 100)])}
        chosen={[amount]}
        onChange={([value]) => setAmount(value!)}
      />
      <TextField
        name="amount"
        label="Or another amount"
        hint={`A fixed gift, from ${formatMoney(LIMITS.commitmentCents.min)}. It never changes with what your customers spend.`}
        problem={problem}
        value={amount}
        onChange={setAmount}
        prefix="$"
        numeric
      />

      {preview && (
        <div aria-live="polite">
          <h2>What this does today</h2>
          <GiftResult gift={preview} />
        </div>
      )}
      <FormError problem={problem} />
      <div className="actions">
        <button type="submit" className="button">
          {amountCents ? `Commit ${formatMoney(amountCents)}` : 'Commit'}
        </button>
        <Link href="/sponsor">Cancel</Link>
      </div>
    </form>
  );
}

function NeedButton({ need, chosen, onChoose }: { need: OpenNeed; chosen: boolean; onChoose: () => void }) {
  return (
    <button type="button" className="need" aria-pressed={chosen} onClick={onChoose}>
      <span>
        <strong>
          {SPORTS[need.sport]} in {STATES[need.state]}
        </strong>
        {count(need.spots, 'spot')}, {seasonLabel(need.season)}
      </span>
      <span className="amount">{formatMoney(need.amountCents)}</span>
    </button>
  );
}

interface Match {
  id: string;
  spots: number;
  amountCents: number;
  what: string;
  /** True when this gift filled the last open spot in the request. */
  isComplete: boolean;
}

function describeGift(before: State, after: State, amountCents: number): Gift {
  const matches = after.allocations.slice(before.allocations.length).map((allocation) => {
    const request = after.requests.find((r) => r.id === allocation.requestId)!;
    const club = after.organizations.find((o) => o.id === request.organizationId)!;
    return {
      id: request.id,
      spots: allocation.spots,
      amountCents: allocation.amountCents,
      what: `${programName(request.season, request.sport)}, ${STATES[club.state]}`,
      isComplete: request.status === 'funded',
    };
  });
  return {
    amountCents,
    matches,
    leftCents: amountCents - matches.reduce((sum, match) => sum + match.amountCents, 0),
  };
}

function GiftResult({ gift: { matches, leftCents } }: { gift: Gift }) {
  return (
    <ul className="rows is-tight">
      {matches.map((match) => (
        <li key={match.id} className="line">
          <span>
            <strong>{count(match.spots, 'spot')}</strong>
            {match.what}
          </span>
          <span className="amount">{formatMoney(match.amountCents)}</span>
        </li>
      ))}
      {leftCents > 0 && (
        <li className="line">
          <span>
            <strong>Waiting</strong>
            for the next club that fits
          </span>
          <span className="amount">{formatMoney(leftCents)}</span>
        </li>
      )}
    </ul>
  );
}
