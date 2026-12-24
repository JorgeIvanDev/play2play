import type { RequestStatus } from '@/domain/types';
import { formatMoney } from '@/domain/money';
import type { SponsorImpact } from '@/domain/impact';
import { cellsKey, spotCells } from '@/widget/cells';

const STOPS = ['Asked', 'Approved', 'Funded', 'Paid', 'Checked'];
const POSITION: Record<Exclude<RequestStatus, 'declined'>, number> = {
  submitted: 0,
  approved: 1,
  funded: 2,
  paid: 3,
  reported: 3.5,
  verified: 4,
};

/** Where a request is, drawn like the progress line under a video. */
export function Track({ status }: { status: Exclude<RequestStatus, 'declined'> }) {
  const at = POSITION[status];
  return (
    <div className="track" style={{ '--at': at / (STOPS.length - 1) } as React.CSSProperties}>
      <span className="visually-hidden">
        Step {Math.floor(at) + 1} of {STOPS.length}: {STOPS[Math.floor(at)]}
      </span>
      <div className="track-line" aria-hidden="true">
        <i className="track-head" />
      </div>
      <ol aria-hidden="true">
        {STOPS.map((stop, i) => (
          <li key={stop} className={i === Math.floor(at) ? 'is-now' : undefined}>
            {stop}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One small triangle per spot (or per few). Solid means an admin has checked it. */
export function Spots({ verified, awaiting }: { verified: number; awaiting: number }) {
  const picture = spotCells(verified, awaiting);
  return (
    <div className="spots">
      <div
        className="spots-cells"
        role="img"
        aria-label={`${verified} spots checked. ${awaiting} more paid for and still to be checked.`}
      >
        {[...picture.cells].map((cell, i) => (
          <i key={i} className={cell} />
        ))}
      </div>
      <p className="small">{cellsKey(picture)}</p>
    </div>
  );
}

const MONEY_PARTS = [
  { stage: 'verified', name: 'Checked', about: 'Season over, spots confirmed' },
  { stage: 'paid', name: 'Paid to clubs', about: 'Season running, or count to be checked' },
  { stage: 'reserved', name: 'Set aside', about: 'For clubs already approved' },
  { stage: 'unmatched', name: 'Waiting', about: 'For the next club that fits' },
] as const;

/** Where every committed dollar is. The list doubles as the table behind the bar. */
export function MoneyBar({ money, committedCents }: Pick<SponsorImpact, 'money' | 'committedCents'>) {
  return (
    <div className="money">
      <div className="money-bar" aria-hidden="true">
        {MONEY_PARTS.filter(({ stage }) => money[stage] > 0).map(({ stage, name }) => (
          <i
            key={stage}
            className={stage}
            style={{ flexGrow: money[stage] }}
            title={`${name}: ${formatMoney(money[stage])} (${Math.round((money[stage] / committedCents) * 100)}%)`}
          />
        ))}
      </div>
      <dl>
        {MONEY_PARTS.map(({ stage, name, about }) => (
          <div key={stage}>
            <dt>
              <i className={stage} aria-hidden="true" />
              <span>
                {name}
                <small>{about}</small>
              </span>
            </dt>
            <dd>{formatMoney(money[stage])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
