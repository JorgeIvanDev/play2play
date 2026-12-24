import type {
  CoverId,
  OrgDeclineReason,
  OrgKind,
  ReportReturnReason,
  RequestDeclineReason,
  SeasonId,
  SponsorCategory,
  SportId,
  StateCode,
} from './catalog.ts';
import type { Cents } from './money.ts';

/** A youth sports organization. The interface calls it a "club". */
export interface Organization {
  id: string;
  name: string;
  kind: OrgKind;
  city: string;
  state: StateCode;
  sports: SportId[];
  /** The club's promise that every coach has passed a background check. Required to register. */
  coachesChecked: boolean;
  /** False means this club is never matched with a gambling company's money. */
  acceptsGamblingMoney: boolean;
  status: 'pending' | 'verified' | 'declined';
  declineReason: OrgDeclineReason | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface Sponsor {
  id: string;
  /** Public name used in widget addresses. */
  key: string;
  name: string;
  category: SponsorCategory;
  createdAt: string;
}

export type RequestStatus =
  'submitted' | 'approved' | 'declined' | 'funded' | 'paid' | 'reported' | 'verified';

/** A club asking for scholarships. It counts spots. It never describes a child. */
export interface FundingRequest {
  id: string;
  organizationId: string;
  sport: SportId;
  season: SeasonId;
  spots: number;
  costPerSpotCents: Cents;
  covers: CoverId[];
  status: RequestStatus;
  declineReason: RequestDeclineReason | null;
  submittedAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
}

/** A sponsor's fixed gift. There is deliberately no field that ties it to bets, spend or losses. */
export interface Commitment {
  id: string;
  sponsorId: string;
  sport: SportId | 'any';
  state: StateCode | 'any';
  amountCents: Cents;
  createdAt: string;
}

/** Part of a commitment set aside for one request, always in whole spots. */
export interface Allocation {
  id: string;
  commitmentId: string;
  requestId: string;
  spots: number;
  amountCents: Cents;
  /** Null until an admin has checked the club's count. */
  verifiedSpots: number | null;
  returnedCents: Cents;
  createdAt: string;
}

/** A simulated payment to a club. No money moves in V0.1. */
export interface Payout {
  id: string;
  requestId: string;
  amountCents: Cents;
  approvedBy: string;
  paidBy: string;
  paidAt: string;
  simulated: true;
}

/** A club's count of filled spots. A number, never a list. */
export interface ImpactReport {
  id: string;
  requestId: string;
  spotsFilled: number;
  status: 'submitted' | 'returned' | 'verified';
  returnReason: ReportReturnReason | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export type Book = 'scholarship' | 'operating';
export type EntryKind = 'deposit' | 'reserve' | 'payout' | 'return' | 'fee';

export interface LedgerLine {
  account: string;
  /** Signed. The lines of an entry add up to zero. */
  amountCents: number;
}

export interface LedgerEntry {
  id: string;
  at: string;
  book: Book;
  kind: EntryKind;
  memo: string;
  commitmentId: string | null;
  requestId: string | null;
  lines: LedgerLine[];
}

export type Role = 'organization' | 'sponsor' | 'admin' | 'system';

export interface Actor {
  id: string;
  /** An organization's name or an admin's first name. Never a parent or child. */
  name: string;
  role: Role;
  /** The organization or sponsor this person acts for. */
  memberOf?: string;
}

export interface AuditRecord {
  seq: number;
  at: string;
  actorRole: Role;
  actorName: string;
  action: string;
  subject: string;
  detail: string;
  prevHash: string;
  hash: string;
}

/** Everything the product knows. Each list maps to one database table. */
export interface State {
  organizations: Organization[];
  sponsors: Sponsor[];
  requests: FundingRequest[];
  commitments: Commitment[];
  allocations: Allocation[];
  payouts: Payout[];
  reports: ImpactReport[];
  ledger: LedgerEntry[];
  audit: AuditRecord[];
}

export function emptyState(): State {
  return {
    organizations: [],
    sponsors: [],
    requests: [],
    commitments: [],
    allocations: [],
    payouts: [],
    reports: [],
    ledger: [],
    audit: [],
  };
}
