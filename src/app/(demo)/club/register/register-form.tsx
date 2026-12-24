'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Chips, FormError, SelectField, TextField, Tick, useProblemFocus } from '@/components/fields';
import { useAct } from '@/components/shell';
import { ORG_KINDS, SPORTS, STATES, type OrgKind, type SportId, type StateCode } from '@/domain/catalog';
import type { Problem } from '@/domain/commands';
import { NEW_CLUB } from '@/lib/demo-store';

const entries = <T extends object>(list: T) => Object.entries(list) as [keyof T & string, string][];

export function RegisterForm() {
  const act = useAct();
  const [problem, setProblem] = useState<Problem | null>(null);
  const form = useProblemFocus(problem);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<OrgKind[]>([]);
  const [sports, setSports] = useState<SportId[]>([]);
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [coachesChecked, setCoachesChecked] = useState(false);
  const [gambling, setGambling] = useState<('yes' | 'no')[]>([]);

  return (
    <form
      ref={form}
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // The rules check every answer, so an unanswered question is passed on as it is.
        const result = act(
          {
            type: 'org.register',
            name,
            kind: kind[0] as OrgKind,
            sports,
            city,
            state: state as StateCode,
            coachesChecked,
            acceptsGamblingMoney: (gambling[0] ? gambling[0] === 'yes' : undefined) as boolean,
          },
          NEW_CLUB,
          '/club',
        );
        setProblem(result.ok ? null : result.problem);
      }}
    >
      <div className="title">
        <h1>Register your club</h1>
        <p>About a minute. No paperwork, and nothing about any child.</p>
      </div>

      <TextField name="name" label="Club name" problem={problem} value={name} onChange={setName} />
      <Chips
        name="kind"
        label="What kind of club?"
        problem={problem}
        options={entries(ORG_KINDS)}
        chosen={kind}
        onChange={setKind}
      />
      <Chips
        name="sports"
        label="Which sports?"
        problem={problem}
        options={entries(SPORTS)}
        chosen={sports}
        onChange={setSports}
        many
      />
      <div className="pair">
        <TextField name="city" label="City" problem={problem} value={city} onChange={setCity} />
        <SelectField
          name="state"
          label="State"
          problem={problem}
          value={state}
          onChange={setState}
          options={[['', 'Choose'], ...entries(STATES)]}
        />
      </div>
      <Tick name="coachesChecked" problem={problem} checked={coachesChecked} onChange={setCoachesChecked}>
        Every coach has passed a background check
      </Tick>
      <Chips
        name="acceptsGamblingMoney"
        label="Can gambling companies fund you?"
        hint="Your call. If you say no, you’ll only be matched with other companies. Either way, no sponsor’s name goes on kids’ gear or at games."
        problem={problem}
        options={[
          ['yes', 'Yes'],
          ['no', 'No'],
        ]}
        chosen={gambling}
        onChange={setGambling}
      />
      <FormError problem={problem} />
      <div className="actions">
        <button type="submit" className="button">
          Register club
        </button>
        <Link href="/club">Cancel</Link>
      </div>
    </form>
  );
}
