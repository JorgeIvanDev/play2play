/** Two play buttons standing on the same ground: a big one and a small one. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 35 24" aria-hidden="true">
      <path className="mark-big" d="M2 2 19 12 2 22Z" />
      <path className="mark-small" d="M23 13.5 32 18 23 22.5Z" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <Mark />
      <span className="logo-word">PLAY2PLAY</span>
    </span>
  );
}
