# Architecture

The rules are plain TypeScript in `src/domain`. They know nothing about Next.js, the browser or a database, so the demo, the tests and a future server all run the same ones.

```mermaid
flowchart LR
  Pages["Club, sponsor and admin pages"] -->|command| Rules["execute()<br/>src/domain"]
  Rules -->|new state| Demo["Demo store<br/>visitor's browser"]
  Demo --> Pages
  Rules -. "V0.2: changesBetween()" .-> DB[("Postgres<br/>apply_changes()")]
  Seed["Demo data"] --> Published["publishedSummary()"]
  DB -. "V0.2: widget_summary()" .-> Published
  Published --> Embed["/embed, /proof, /api/v1"]
  Embed --> Site["Sponsor's site or app"]
```

Dotted lines are built and tested in the database, and not connected in V0.1.

## One way to change anything

Every change is a command, such as `request.approve`. `execute(state, command, context)` checks who is asking and whether it's allowed, then returns a whole new state or a sentence saying what to fix. It never does half a change.

Each accepted command also writes:

- **Ledger entries**, if money moved. Each belongs to one book and adds up to zero.
- **An audit record**, holding a hash of the one before it, so an edited or missing record shows.

After a commitment, an approval or a return, `matchFunds()` sets money aside. Clubs are served in the order they were approved. The most restricted gift is used first. Money moves in whole spots.

## Where things are

| Path                  | What it is                                                                     |
| --------------------- | ------------------------------------------------------------------------------ |
| `src/domain`          | The rules: commands, matching, ledger, audit, privacy, public numbers          |
| `src/domain/seed.ts`  | The demo's starting point, built by running real commands                      |
| `src/widget`          | The widget page, its options and its snippets                                  |
| `src/lib`             | The demo store, "what happens next" messages, and the source of public numbers |
| `src/app`             | Pages and routes. `(demo)` holds the four portals                              |
| `public/embed.js`     | The script a sponsor pastes                                                    |
| `supabase/migrations` | Tables, then rules, then access                                                |
| `tests`               | `unit`, `db` and `e2e`                                                         |

## The database is a second lock

If the app had a bug, or someone wrote SQL by hand, these still hold:

| Promise                                  | What enforces it                                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| Scholarship and business money never mix | Foreign keys. A line can only name an account that exists in its entry's book |
| Entries balance                          | A constraint checked when the transaction commits                             |
| History can't be rewritten               | Triggers refuse edits and deletes on ledger, payments, commitments and log    |
| The audit log is genuine                 | Postgres recomputes every hash as records arrive                              |
| Two people per payment                   | A foreign key to the approver, plus a check that the payer is someone else    |
| Nobody spends the same dollar twice      | Each write names the last record it saw. If that has moved on, it is refused  |
| Clubs' refusal of gambling money         | Checked on every write                                                        |
| People see only their own side           | Row-level security on every table                                             |

Nobody writes to a table directly, not even the server's own key. `apply_changes()` is the only way in, and only the server may call it.

The tests replay the whole demo, plus several hundred random commands, through a real Postgres. They then compare every row and every public number with what the app computed.

## Words

| In the interface | In the code    | Meaning                                                             |
| ---------------- | -------------- | ------------------------------------------------------------------- |
| Club             | `Organization` | Any youth sports organization: club, league, school or city program |
| Spot             | `spots`        | One kid's place on a team for one season                            |
| Gift             | `Commitment`   | A sponsor's fixed amount for a sport and a place                    |
| Set aside        | `Allocation`   | Part of a gift reserved for one request                             |
| Checked          | `verified`     | An admin confirmed the count after the season                       |

## Not in V0.1

Real payments, sign-in, a live database, email, file uploads, sponsor logos, refunds outside the count, partial payouts, and any country but the US.
