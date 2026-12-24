# PLAY2PLAY

**We play so they can play.**

Gaming and entertainment companies set aside a fixed gift for kids' sports. PLAY2PLAY matches it to clubs, tracks it until the season is over, and gives the company a widget that shows its adult customers what the gift really did.

It is infrastructure for businesses. It isn't a betting site, and it isn't a place to donate.

> **V0.1 is a demo.** Every club, company, town and dollar is made up. No real payments, no accounts, no data collected.

## Try it

You need Node 22.18 or newer. There is nothing to configure.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and press play, or go straight to a side:

| Page       | You are              | You can                                                                 |
| ---------- | -------------------- | ----------------------------------------------------------------------- |
| `/club`    | A sports club        | Register, ask for scholarships, follow each request, count filled spots |
| `/sponsor` | A company            | Choose a sport and state, commit a fixed gift, see your impact          |
| `/admin`   | A PLAY2PLAY reviewer | Verify clubs, approve grants, release simulated payments, read the log  |
| `/widget`  | A company's web team | Match your brand, copy the snippet, see it on a made-up game site       |

The demo runs in your browser. Each visitor gets a private copy, and "Start over" resets it.

## How a gift moves

1. A club asks for a number of spots. An admin verifies the club and approves the request.
2. A sponsor commits a fixed amount to a sport and a state. Matching sets it aside for clubs that fit.
3. A second admin releases the money. Nobody can approve and pay the same grant.
4. After the season, the club counts the spots it filled. A number, never names.
5. An admin checks the count. Only now does the widget call it impact. Money for empty spots goes back to the fund.

## Rules it won't bend

- **The gift is fixed.** Nothing ties it to bets, spending or losses.
- **Two sets of books.** The database refuses any entry that mixes scholarship money with business money.
- **Nothing about a child.** There is no field for it, and public counts from 1 to 4 are withheld.
- **No sponsor near kids.** Sponsors appear to adults, on the sponsor's own site.
- **Clubs can say no** to gambling money, and are then never matched with it.

## Read next

- [Setup](docs/SETUP.md): run it, test it, put it on Vercel, connect Supabase
- [Architecture](docs/ARCHITECTURE.md): how it fits together
- [Widget guide](docs/WIDGET.md): for a sponsor's web, app and security teams
- [Decisions](docs/DECISIONS.md): what we chose and what would change our minds
- [Challenges](docs/CHALLENGES.md): assumptions we doubt, and where to attack this version
- [AGENTS.md](AGENTS.md): how Claude and ChatGPT work together here

MIT licensed. PLAY2PLAY is an independent business under TICK Enterprises and depends on no other TICK project.
