import { execute, type Command, type Result } from '../domain/commands.ts';
import { widgetSummary } from '../domain/impact.ts';
import { checkBooks } from '../domain/invariants.ts';
import { ADMINS, createDemoState } from '../domain/seed.ts';
import type { Actor, FundingRequest, Organization, Sponsor, State } from '../domain/types.ts';
import { DEMO_WIDGETS_KEY, widgetText } from '../widget/render.ts';

/**
 * The public demo runs entirely in the visitor's browser. Each visitor gets a private copy, nobody
 * can vandalize anyone else's, and nothing they type is sent anywhere.
 */

export const DEMO_KEY = 'play2play.demo.v1';

export interface Demo {
  state: State;
  /** The club and sponsor the visitor is currently looking through. */
  clubId: string;
  sponsorId: string;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface DemoStore {
  /** What every page is rendered with before the browser takes over. */
  opening: Demo;
  get(): Demo;
  run(command: Command, actor: Actor): Result;
  view(who: Partial<Pick<Demo, 'clubId' | 'sponsorId'>>): void;
  reset(): void;
  /** Picks up changes made in another tab. */
  reload(): void;
  subscribe(listener: () => void): () => void;
}

export function createDemoStore(storage: Storage | null): DemoStore {
  const state = createDemoState();
  const opening: Demo = {
    state,
    clubId: state.organizations[0]!.id,
    sponsorId: state.sponsors[0]!.id,
  };
  const listeners = new Set<() => void>();
  let demo = load() ?? opening;

  function load(): Demo | null {
    try {
      const saved = JSON.parse(storage?.getItem(DEMO_KEY) ?? 'null') as Demo | null;
      return saved && isUsable(saved) ? saved : null;
    } catch {
      return null;
    }
  }

  function save(next: Demo): void {
    demo = next;
    try {
      storage?.setItem(DEMO_KEY, JSON.stringify(next));
      const widgets = next.state.sponsors.map(({ key }) => [
        key,
        widgetText(widgetSummary(next.state, key)!),
      ]);
      storage?.setItem(DEMO_WIDGETS_KEY, JSON.stringify(Object.fromEntries(widgets)));
    } catch {
      // Storage is full or turned off. The demo still works until the tab is closed.
    }
    for (const listener of listeners) listener();
  }

  return {
    opening,
    get: () => demo,
    run(command, actor) {
      const result = execute(demo.state, command, {
        now: new Date().toISOString(),
        actor,
        newId: randomId,
      });
      if (result.ok) {
        const clubId = command.type === 'org.register' ? result.createdId! : demo.clubId;
        save({ ...demo, state: result.state, clubId });
      }
      return result;
    },
    view: (who) => save({ ...demo, ...who }),
    reset: () => save(opening),
    reload() {
      demo = load() ?? opening;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A saved demo from an older version, or one edited by hand, is dropped rather than repaired. */
function isUsable(saved: Demo): boolean {
  return (
    checkBooks(saved.state).every((check) => check.ok) &&
    saved.state.organizations.some((o) => o.id === saved.clubId) &&
    saved.state.sponsors.some((s) => s.id === saved.sponsorId)
  );
}

function randomId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export const NEW_CLUB: Actor = { id: 'new-club', name: 'New club', role: 'organization' };

export const asClub = (club: Organization): Actor => ({
  id: club.id,
  name: club.name,
  role: 'organization',
  memberOf: club.id,
});

export const asSponsor = (sponsor: Sponsor): Actor => ({
  id: sponsor.id,
  name: sponsor.name,
  role: 'sponsor',
  memberOf: sponsor.id,
});

/** Whoever approved a grant can't also pay it, so the demo signs as the other admin. */
export const payerFor = (request: FundingRequest): Actor =>
  request.approvedBy === ADMINS.dana.id ? ADMINS.theo : ADMINS.dana;

export const adminName = (id: string | null): string =>
  Object.values(ADMINS).find((admin) => admin.id === id)?.name ?? 'An admin';
