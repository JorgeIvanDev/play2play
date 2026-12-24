/**
 * Fixed lists the product offers. Wherever a list works, we use one instead of a text box:
 * it is faster on a phone, and nobody can type a child's name into it.
 */

export const SPORTS = {
  soccer: 'Soccer',
  basketball: 'Basketball',
  baseball: 'Baseball',
  softball: 'Softball',
  volleyball: 'Volleyball',
  swimming: 'Swimming',
  track: 'Track',
  'flag-football': 'Flag football',
  hockey: 'Hockey',
  tennis: 'Tennis',
} as const;
export type SportId = keyof typeof SPORTS;
export const SPORT_IDS = Object.keys(SPORTS) as SportId[];

export const STATES = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
} as const;
export type StateCode = keyof typeof STATES;
export const STATE_CODES = Object.keys(STATES) as StateCode[];

export const ORG_KINDS = {
  nonprofit: 'Nonprofit club or league',
  school: 'School',
  public: 'City or county program',
} as const;
export type OrgKind = keyof typeof ORG_KINDS;

export const COVERS = {
  fees: 'Fees',
  uniform: 'Uniform',
  equipment: 'Equipment',
  travel: 'Travel',
} as const;
export type CoverId = keyof typeof COVERS;

export const SPONSOR_CATEGORIES = {
  gambling: 'Sportsbook or casino',
  games: 'Video games',
  entertainment: 'Entertainment',
} as const;
export type SponsorCategory = keyof typeof SPONSOR_CATEGORIES;

export const ORG_DECLINE_REASONS = {
  'not-eligible': "We couldn't confirm this is a nonprofit, school or public program.",
  'no-checks': "We couldn't confirm that every coach has a background check.",
  duplicate: 'This club is already registered.',
} as const;
export type OrgDeclineReason = keyof typeof ORG_DECLINE_REASONS;

export const REQUEST_DECLINE_REASONS = {
  cost: 'The cost per spot is higher than we can support.',
  season: 'The season starts too soon for the money to arrive.',
  club: "We couldn't verify the club.",
} as const;
export type RequestDeclineReason = keyof typeof REQUEST_DECLINE_REASONS;

export const REPORT_RETURN_REASONS = {
  count: "The count doesn't match what we heard from the club. Please count again.",
  early: "The season hasn't finished yet. Please send the count when it has.",
} as const;
export type ReportReturnReason = keyof typeof REPORT_RETURN_REASONS;

/** Seasons are named by the year they start in, so winter 2026 runs into early 2027. */
export type SeasonId = `${'spring' | 'summer' | 'fall' | 'winter'}-${number}`;

const SEASON_STARTS = [
  ['spring', 2],
  ['summer', 5],
  ['fall', 8],
  ['winter', 11],
] as const;

/** The next seasons a club can ask for. A season that has already started is not one of them. */
export function openSeasons(now: string, count = 4): SeasonId[] {
  const time = new Date(now).getTime();
  const seasons: SeasonId[] = [];
  for (let year = new Date(now).getUTCFullYear(); seasons.length < count; year++) {
    for (const [name, month] of SEASON_STARTS) {
      if (seasons.length < count && Date.UTC(year, month, 1) > time) seasons.push(`${name}-${year}`);
    }
  }
  return seasons;
}

export function seasonLabel(season: string): string {
  const [name = '', year = ''] = season.split('-');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function has<T extends object>(list: T, key: unknown): key is keyof T {
  return typeof key === 'string' && Object.hasOwn(list, key);
}
