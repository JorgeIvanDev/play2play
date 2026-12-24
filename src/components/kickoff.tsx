'use client';

import { useEffect, useState } from 'react';
import { Logo } from './logo';

const STORY = [
  'A game studio sets aside $5,000. The amount is fixed.',
  'We match it with a club that asked for 25 spots.',
  'One person approves it. A different person pays.',
  'After the season, the club counts 25 kids on the team, and we check.',
];
const SECONDS_PER_STEP = 3;
const LAST_STEP = STORY.length + 1;
const SPOTS = Array.from({ length: 25 }, (_, i) => i);

/**
 * The field: a halfway line and a center circle, the mark every kickoff, tip-off and face-off
 * starts from. Here the circle is a play button. Press it and the play triangle rides the line
 * through the four steps of a gift, until the tagline comes back with 25 kids' spots under it.
 */
export function Kickoff() {
  const [step, setStep] = useState(0);
  const isPlaying = step > 0 && step < LAST_STEP;
  const line = STORY[step - 1];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => setStep((current) => current + 1), SECONDS_PER_STEP * 1000);
    return () => clearTimeout(timer);
  }, [isPlaying, step]);

  return (
    <header className="pitch" data-step={step}>
      <div className="pitch-bar">
        <Logo />
        <a href="#demo">Try the demo</a>
      </div>
      <h1>
        <span className="pitch-ours">We play</span>{' '}
        <span className={`pitch-theirs${line ? ' is-away' : ''}`}>
          so they can play.
          {step === LAST_STEP && <Spots />}
        </span>
      </h1>
      <div className="pitch-line">
        <button
          type="button"
          onClick={() => setStep(1)}
          aria-label={step === 0 ? 'Play: how a gift becomes spots, in four steps' : 'Play it again'}
        >
          <span aria-hidden="true">Again</span>
        </button>
        <svg className="pitch-ball" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 3 21 12 4 21Z" />
        </svg>
      </div>
      <div className="pitch-story" aria-live="polite">
        {line && <p key={step}>{line}</p>}
        {step === STORY.length && <Spots />}
      </div>
    </header>
  );
}

function Spots() {
  return (
    <span className="pitch-spots" aria-hidden="true">
      {SPOTS.map((i) => (
        <i key={i} style={{ animationDelay: `${i * 40}ms` }} />
      ))}
    </span>
  );
}
