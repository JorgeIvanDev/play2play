# Decisions

What we chose for V0.1, why, and what would change our minds. To disagree with one, add to [CHALLENGES.md](CHALLENGES.md) or open a pull request that edits it here. Don't delete an old decision. Mark it "Replaced by D…".

All of these were made by Claude on 2026-12-24 and are waiting for the founder's yes. ChatGPT hasn't reviewed them yet.

## D1. A gift is a fixed amount

A sponsor commits a dollar amount. Nothing ties it to bets, purchases or losses, and the data has nowhere to put such a link.

- **Why:** "10% of your losses go to kids" gives people a reason to lose more, and brings charity-fundraising law into play. See C2.
- **Cost:** It drops the "part of every purchase" pitch some sponsors will ask for.
- **We'd change it if** a lawyer and a responsible-gambling expert both approve a specific design.

## D2. Scholarship money and business money live in separate books

An entry belongs to one book and can only name that book's accounts. The platform fee is invoiced on its own and never taken from a gift.

- **Why:** It was a founding requirement, and it's the first thing a regulator, a partner or a reporter will ask about.
- **Cost:** We can't fund ourselves from money passing through.
- **We'd change it if:** we wouldn't.

## D3. Nothing about a child, by design

Clubs enter counts. The only free-text boxes are a club's name and city, and both reject emails, phone numbers and dates. Requests start at 5 spots. Public counts from 1 to 4 are withheld, and totals that include one say "At least".

- **Why:** Data we don't hold can't leak, and it keeps kids' names out of a gambling company's reach.
- **Cost:** We can't show stories, photos or individual outcomes.
- **We'd change it if:** we wouldn't. Better proof has to come from better checking of counts. See C5.

## D4. "Checked" is the only thing we call impact

A commitment isn't impact, and neither is a payment. A spot counts once the season is over and an admin has confirmed the club's number. Money for empty spots goes back to the fund.

- **Why:** Trust is the product. One inflated number on a sportsbook's site would end it.
- **Cost:** A new sponsor waits months for its first checked spot. Until then the widget says "50 kids' spots paid for", which is also true.
- **We'd change it if** sponsors won't wait, and there's an honest earlier milestone.

## D5. Two people for every payment

Whoever approves a grant can't release its money. The app refuses it, and so does the database.

- **Why:** It's the cheapest protection against fraud and mistakes.
- **Cost:** PLAY2PLAY needs two admins from its first real dollar.

## D6. Sponsors choose a sport and a state, not a club

They see the need ("softball in Arizona, 20 spots") and learn the club's name once they've funded it. Public pages never name clubs.

- **Why:** It keeps sponsors from picking favorites or using a club for publicity. States also match how US sportsbooks are licensed.
- **Cost:** Some sponsors will want to fund a club they already know.
- **We'd change it if** local sponsors turn out to be the real market.

## D7. Clubs decide whether to take gambling money

It's a required question with no default answer. "No" is enforced in matching and in the database.

- **Why:** Many schools and faith-based clubs can't accept it. Finding out afterwards would hurt everyone.
- **Cost:** Some gifts will wait longer for a match.

## D8. The widget is one small page that can't phone home

It's plain HTML with a security policy that blocks every request, plus a version with no JavaScript at all.

- **Why:** The buyer's security team can say no to everything else we do. This is the shortest path to a yes.
- **Cost:** We get no usage numbers from it. Sponsors will have to share theirs.

## D9. The demo runs in the visitor's browser

Each visitor gets a private copy, running the real rules, saved on their device.

- **Why:** No login, no server to vandalize, nothing collected. It also works with no setup on any host.
- **Cost:** Two people can't share one demo, and a widget on another site shows the starting numbers.
- **We'd change it if** sales needs a shared, resettable demo account.

## D10. One set of rules in TypeScript, and a database that checks the results

The app decides. The database accepts a finished change through `apply_changes()` and refuses it if any promise is broken.

- **Why:** Writing every rule twice, in TypeScript and SQL, is how the two drift apart.
- **Cost:** Writes run one at a time. That's fine for thousands a day, not for millions.
- **We'd change it if** writes start to queue.

## D11. Few dependencies

Next.js and React to run, Playwright, Prettier and TypeScript to build. Tests use Node's own runner. There's no CSS framework, component library or Supabase client yet.

- **Why:** Less to audit, and most of the tests run with nothing installed.
- **Cost:** We write our own form fields.

## D12. Independent of every other TICK project

No shared code, accounts, database or design. This repository records only PLAY2PLAY's own product decisions. Tracking across projects stays with TICK Enterprises.
