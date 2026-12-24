import { checkBooks } from '@/domain/invariants';
import { balances } from '@/domain/ledger';
import { formatMoney } from '@/domain/money';
import type { State } from '@/domain/types';

export function Books({ state }: { state: State }) {
  const fund = balances(state.ledger, 'scholarship');
  const business = balances(state.ledger, 'operating');
  const checks = checkBooks(state);

  return (
    <>
      <div className="columns">
        <section>
          <h2>Scholarship fund</h2>
          <p className="small">Belongs to kids’ spots. Nothing else can be paid from it.</p>
          <dl className="ledger">
            <Line name="Received from sponsors" amount={-fund.sponsor_deposits} />
            <Line name="Waiting for a club that fits" amount={fund.unmatched} />
            <Line name="Set aside for approved clubs" amount={fund.reserved} />
            <Line name="Paid to clubs" amount={fund.paid_to_clubs} />
          </dl>
        </section>
        <section>
          <h2>PLAY2PLAY’s own money</h2>
          <p className="small">Platform fees, invoiced to sponsors on their own. Never taken from a gift.</p>
          <dl className="ledger">
            <Line name="Fees invoiced" amount={-business.fees_invoiced} />
            <Line name="In the business account" amount={business.operating_cash} />
          </dl>
        </section>
      </div>
      <section>
        <h2>Checked against every entry, just now</h2>
        <ul className="checks">
          {checks.map((check) => (
            <li key={check.id} className={check.ok ? undefined : 'is-bad'}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d={check.ok ? 'M4 10.5 8.5 15 16 6' : 'M5 5 15 15M15 5 5 15'} />
              </svg>
              <span className="visually-hidden">{check.ok ? 'Pass: ' : 'Problem: '}</span>
              {check.label}
            </li>
          ))}
        </ul>
        <p className="small">All amounts are simulated.</p>
      </section>
    </>
  );
}

function Line({ name, amount }: { name: string; amount: number }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{formatMoney(amount)}</dd>
    </div>
  );
}
