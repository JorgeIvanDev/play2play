'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Chips, FormError, Stepper, TextField, useProblemFocus } from '@/components/fields';
import { useAct } from '@/components/shell';
import {
  COVERS,
  SPORTS,
  openSeasons,
  seasonLabel,
  type CoverId,
  type SeasonId,
  type SportId,
} from '@/domain/catalog';
import { LIMITS, type Problem } from '@/domain/commands';
import { formatMoney, parseDollars } from '@/domain/money';
import { DEMO_OPENS_AT } from '@/domain/seed';
import { asClub } from '@/lib/demo-store';
import { useDemo, useIsLive } from '@/lib/use-demo';

export function AskForm() {
  const act = useAct();
  const { state, club } = useDemo();
  const isLive = useIsLive();
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useProblemFocus(problem);

  const seasons = openSeasons(isLive ? new Date().toISOString() : DEMO_OPENS_AT);
  const [sport, setSport] = useState<SportId | null>(null);
  const chosenSport = sport && club.sports.includes(sport) ? sport : club.sports[0]!;
  const taken = new Set(
    state.requests
      .filter((r) => r.organizationId === club.id && r.sport === chosenSport && r.status !== 'declined')
      .map((r) => r.season),
  );
  const [season, setSeason] = useState<SeasonId | null>(null);
  const chosenSeason = season ?? seasons.find((s) => !taken.has(s)) ?? seasons[0]!;
  const [spots, setSpots] = useState('20');
  const [cost, setCost] = useState('');
  const [covers, setCovers] = useState<CoverId[]>(['fees']);

  const spotCount = /^\d+$/.test(spots.trim()) ? Number(spots) : Number.NaN;
  const costPerSpotCents = parseDollars(cost);
  const total = spotCount > 0 && costPerSpotCents ? spotCount * costPerSpotCents : null;

  return (
    <form
      ref={form}
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = act(
          {
            type: 'request.submit',
            organizationId: club.id,
            sport: chosenSport,
            season: chosenSeason,
            spots: spotCount,
            costPerSpotCents: costPerSpotCents ?? Number.NaN,
            covers,
          },
          asClub(club),
          '/club',
        );
        setProblem(result.ok ? null : result.problem);
      }}
    >
      <div className="title">
        <h1>Ask for scholarships</h1>
        <p>For {club.name}. You choose the kids. We only need to know how many spots.</p>
      </div>

      {club.sports.length > 1 && (
        <Chips
          name="sport"
          label="Sport"
          problem={problem}
          options={club.sports.map((s) => [s, SPORTS[s]])}
          chosen={[chosenSport]}
          onChange={([next]) => setSport(next!)}
        />
      )}
      <Chips
        name="season"
        label="Season"
        problem={problem}
        options={seasons.map((s) => [s, seasonLabel(s)])}
        chosen={[chosenSeason]}
        onChange={([next]) => setSeason(next!)}
      />
      <Stepper
        name="spots"
        label="How many spots?"
        hint={`At least ${LIMITS.spots.min}, so a number can never point to one child.`}
        problem={problem}
        value={spots}
        onChange={setSpots}
        min={LIMITS.spots.min}
        max={LIMITS.spots.max}
      />
      <TextField
        name="cost"
        label="Cost of one spot for the season"
        problem={problem}
        value={cost}
        onChange={setCost}
        prefix="$"
        numeric
      />
      <Chips
        name="covers"
        label="What does it cover?"
        problem={problem}
        options={Object.entries(COVERS) as [CoverId, string][]}
        chosen={covers}
        onChange={setCovers}
        many
      />
      <FormError problem={problem} />
      <div className="actions">
        <button type="submit" className="button">
          {total ? `Ask for ${formatMoney(total)}` : 'Send request'}
        </button>
        <Link href="/club">Cancel</Link>
      </div>
    </form>
  );
}
