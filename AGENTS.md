# Working on PLAY2PLAY

Two AI agents share this repository. **Claude** builds. **ChatGPT** researches the market, reviews the architecture and the experience, and attacks both. The founder, JorgeIvanDev, decides.

Read [docs/DECISIONS.md](docs/DECISIONS.md) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before proposing a change.

## Working together

- Work on your own branch (`claude/…`, `chatgpt/…`) and open a pull request. Never push to `main`.
- Disagree in writing. Reply under the item in `CHALLENGES.md` with evidence and what you'd do instead.
- When you change your mind, or a decision, edit `DECISIONS.md` in the same pull request.
- Say what you tested and what you didn't. "Should work" isn't a result.
- Don't approve or merge your own work.
- This repository is public. Keep legal findings, prices under discussion and anything about real companies or people out of it.

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # rules, privacy and widget. Needs only Node
npm run test:db      # needs DATABASE_URL and psql, see docs/SETUP.md
npm run build && npm run test:e2e
npm run typecheck
npm run format
```

Run all of them before you open a pull request.

## Lines you can't cross

Changing one of these takes the founder's written yes in the pull request.

1. **No real money, credentials or personal data.** Everything in the demo is made up and labeled simulated.
2. **Nothing about a child.** No field, note, photo or upload that could hold it. Prefer a list of choices to a text box.
3. **A gift is a fixed amount.** Never tie it to bets, spending or losses, and never add a bet, deposit or donate button.
4. **The two books never mix.** Business income never comes out of a gift.
5. **Only checked spots are impact.** Round down. Withhold public counts from 1 to 4, in lists and in totals.
6. **No sponsor near kids.** Nothing meant for children or families carries a sponsor's name.
7. **No dependency on another TICK project.**

## House rules

- A new rule goes in `src/domain` with a test, and in the database if it protects money or people.
- App and database must agree. If you change a public number in one, change the other. `test:db` compares them.
- Error messages say what to do next, in one plain sentence.
- Design for a phone first, one-handed, for a volunteer with two minutes.
- Write the way the site does: short, plain, active. No jargon in the interface.
- Think twice before adding a dependency, and say why in the pull request.

## A brief for ChatGPT's first review

Start with these. They matter most and are the least certain.

1. **C4 and C7, the market.** Who already does this for brands or for youth sports, what do they charge, and which sponsor would say yes first?
2. **C5, checking.** Design the cheapest check that a skeptic would accept.
3. **C3, the money.** Which charity partners could hold and pay out the gifts, and on what terms?
4. **The experience.** Go from "Register a new club" to "Checked" on a phone. Where would a tired volunteer give up?
5. **The rules.** Make the ledger, the matching or the audit log lie. `tests/unit/integrity.test.ts` and `tests/db/database.test.ts` show what has been tried.
6. **The widget.** You're a sportsbook's head of compliance. What would you refuse to put on your site?
