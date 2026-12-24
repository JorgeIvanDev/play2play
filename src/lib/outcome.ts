import type { Command } from '../domain/commands.ts';
import { fundedSpots } from '../domain/matching.ts';
import { formatMoney } from '../domain/money.ts';
import type { State } from '../domain/types.ts';
import { payerFor, type Demo } from './demo-store.ts';

/** What just happened, and who acts next. This is what turns four screens into one story. */
export interface Outcome {
  text: string;
  next?: { label: string; href: string; view?: Partial<Pick<Demo, 'clubId' | 'sponsorId'>> };
}

export function outcomeOf(command: Command, after: State): Outcome | null {
  const request = 'requestId' in command ? after.requests.find((r) => r.id === command.requestId) : undefined;
  const club = after.organizations.find(
    (o) => o.id === (request?.organizationId ?? ('organizationId' in command ? command.organizationId : '')),
  );
  const toAdmin = { label: 'Go to Admin', href: '/admin' };

  switch (command.type) {
    case 'org.register':
      return {
        text: 'Club registered. An admin checks it next. You can ask for scholarships right away.',
      };
    case 'org.verify':
      return { text: `${club!.name} is verified.` };
    case 'org.decline':
      return { text: `${club!.name} was declined.` };
    case 'request.submit':
      return { text: 'Request sent. An admin reviews it next.', next: toAdmin };
    case 'request.approve': {
      if (request!.status === 'funded') {
        return {
          text: `Approved, and a gift already covers it. ${payerFor(request!).name} can release the money.`,
        };
      }
      const funded = fundedSpots(after, request!.id);
      return {
        text:
          funded > 0
            ? `Approved. ${funded} of ${request!.spots} spots are funded so far.`
            : 'Approved. No gift reaches this club yet, so a sponsor can fund it now.',
        next: { label: 'Fund it as a sponsor', href: '/sponsor/fund' },
      };
    }
    case 'request.decline':
      return { text: `Declined. ${club!.name} can see why and ask again.` };
    case 'request.pay':
      return {
        text: `Released ${formatMoney(request!.spots * request!.costPerSpotCents)} (simulated). When the season ends, the club counts its spots.`,
        next: { label: `Count as ${club!.name}`, href: '/club', view: { clubId: club!.id } },
      };
    case 'report.submit':
      return { text: 'Count sent. An admin checks it next.', next: toAdmin };
    case 'report.verify': {
      const allocation = after.allocations.find((a) => a.requestId === request!.id)!;
      const sponsorId = after.commitments.find((c) => c.id === allocation.commitmentId)!.sponsorId;
      const sponsor = after.sponsors.find((s) => s.id === sponsorId)!;
      return {
        text: `Checked. ${sponsor.name}’s widget now shows these spots.`,
        next: { label: 'See the widget', href: '/widget', view: { sponsorId } },
      };
    }
    case 'report.return':
      return { text: `Sent back. ${club!.name} can count again.` };
    default:
      return null;
  }
}
