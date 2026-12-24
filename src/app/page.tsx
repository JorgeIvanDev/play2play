import Link from 'next/link';
import { Kickoff } from '@/components/kickoff';

const SIDES = [
  { href: '/club', title: 'Run a club', text: 'Register, ask for spots, and follow the money.' },
  { href: '/sponsor', title: 'Be the sponsor', text: 'Pick a sport and a state, and set a fixed gift.' },
  { href: '/admin', title: 'Be the admin', text: 'Check clubs, approve grants and release payments.' },
  { href: '/widget', title: 'Put it on your site', text: 'Match your brand and copy two lines.' },
];

const RULES = [
  {
    title: 'The gift is fixed',
    text: 'A sponsor picks an amount once. It never goes up with bets, spending or losses, so nobody plays more “for the kids”.',
  },
  {
    title: 'Two sets of books',
    text: 'Scholarship money and our own income are kept apart by the database itself. Our fee is invoiced separately.',
  },
  {
    title: 'No sponsors near kids',
    text: 'Adults see the sponsor’s name on the sponsor’s own site. It never goes on a uniform, at a game or in a message to families.',
  },
  {
    title: 'Numbers, never names',
    text: 'Clubs tell us how many spots, not who. There is nowhere to type anything about a child.',
  },
  {
    title: 'Clubs can say no',
    text: 'A club that doesn’t want gambling money is never matched with it.',
  },
  {
    title: 'Checked means checked',
    text: 'A promise isn’t impact, and neither is a payment. We count a spot after the season, once an admin has confirmed it.',
  },
];

export default function Home() {
  return (
    <>
      <Kickoff />
      <main className="home">
        <section className="home-why">
          <h2>Kids’ sports became pay to play</h2>
          <div>
            <p>
              The average US sports family spent $1,016 on one child’s main sport in 2024, up 46% since 2019,
              according to the{' '}
              <a href="https://projectplay.org/news/2025/2/24/project-play-survey-family-spending-on-youth-sports-rises-46-over-five-years">
                Aspen Institute
              </a>
              . Kids whose families can’t pay sit out.
            </p>
            <p>
              PLAY2PLAY gives gaming and entertainment companies a simple way to pay for those kids’ spots,
              and to show the adults who play with them exactly what it did.
            </p>
          </div>
        </section>

        <section id="demo">
          <h2>Try it from any side</h2>
          <p>No login. Everything in it is made up.</p>
          <ul className="sides">
            {SIDES.map((side) => (
              <li key={side.href}>
                <Link href={side.href}>
                  <strong>{side.title}</strong>
                  <span>{side.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Rules it won’t bend</h2>
          <dl className="rules">
            {RULES.map((rule) => (
              <div key={rule.title}>
                <dt>{rule.title}</dt>
                <dd>{rule.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="foot">
        <p>
          PLAY2PLAY is open source, under the MIT license.{' '}
          <a href="https://github.com/JorgeIvanDev/play2play">Read the code and our decisions</a>
        </p>
        <p>V0.1 is a demo. It takes no real payments, and it isn’t a betting site or a place to donate.</p>
      </footer>
    </>
  );
}
