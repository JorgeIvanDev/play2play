import { SPORTS, seasonLabel, type SeasonId, type SportId } from '../domain/catalog.ts';

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dayAndYear = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

/** Dates are shown in UTC so the page built ahead of time matches the one in the browser. */
export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatDate = (iso: string) => dayAndYear.format(new Date(iso));

/** "Spring 2027 soccer" */
export const programName = (season: SeasonId, sport: SportId) =>
  `${seasonLabel(season)} ${SPORTS[sport].toLowerCase()}`;

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
