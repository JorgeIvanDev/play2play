import assert from 'node:assert/strict';
import { execute, type Command, type Context } from '../../src/domain/commands.ts';
import { ADMINS } from '../../src/domain/seed.ts';
import { emptyState, type Actor, type State } from '../../src/domain/types.ts';

export const NOW = '2026-12-24T15:00:00.000Z';
export const { dana, theo } = ADMINS;
export const visitor: Actor = { id: 'new', name: 'New club', role: 'organization' };

/** A small world to run commands in. `ok` expects success; `fails` expects a readable problem. */
export class World {
  state: State;
  #count = 0;
  #minute = 0;

  constructor(state: State = emptyState()) {
    this.state = state;
  }

  #context(actor: Actor): Context {
    // Each command happens a minute after the last, so "first come, first served" is testable.
    const now = new Date(Date.parse(NOW) + this.#minute++ * 60_000).toISOString();
    return { now, actor, newId: (prefix) => `${prefix}_t${++this.#count}` };
  }

  ok(actor: Actor, command: Command): string {
    const result = execute(this.state, command, this.#context(actor));
    assert.ok(result.ok, result.ok ? '' : result.problem.message);
    this.state = result.state;
    return result.createdId ?? '';
  }

  fails(actor: Actor, command: Command, message: RegExp, field?: string): void {
    const before = JSON.stringify(this.state);
    const result = execute(this.state, command, this.#context(actor));
    assert.ok(!result.ok, `Expected ${command.type} to be refused`);
    assert.match(result.problem.message, message);
    assert.equal(result.problem.field, field);
    assert.equal(JSON.stringify(this.state), before, 'A refused command must not change anything');
  }

  club(overrides: Partial<Extract<Command, { type: 'org.register' }>> = {}, verified = true): Actor {
    const id = this.ok(visitor, {
      type: 'org.register',
      name: 'Test Club',
      kind: 'nonprofit',
      city: 'Testville',
      state: 'IL',
      sports: ['soccer'],
      coachesChecked: true,
      acceptsGamblingMoney: true,
      ...overrides,
    });
    if (verified) this.ok(dana, { type: 'org.verify', organizationId: id });
    return { id, name: 'Test Club', role: 'organization', memberOf: id };
  }

  sponsor(key: string, category: 'gambling' | 'games' | 'entertainment' = 'games'): Actor {
    const id = this.ok(dana, { type: 'sponsor.add', key, name: `Sponsor ${key}`, category });
    return { id, name: `Sponsor ${key}`, role: 'sponsor', memberOf: id };
  }

  ask(club: Actor, overrides: Partial<Extract<Command, { type: 'request.submit' }>> = {}): string {
    return this.ok(club, {
      type: 'request.submit',
      organizationId: club.id,
      sport: 'soccer',
      season: 'spring-2027',
      spots: 10,
      costPerSpotCents: 100_00,
      covers: ['fees'],
      ...overrides,
    });
  }

  commit(
    sponsor: Actor,
    amountCents: number,
    sport: 'any' | 'soccer' = 'any',
    state: 'any' | 'IL' | 'OH' = 'any',
  ): string {
    return this.ok(sponsor, { type: 'commitment.create', sponsorId: sponsor.id, sport, state, amountCents });
  }

  request(id: string) {
    return this.state.requests.find((r) => r.id === id)!;
  }
}
