# Challenges

Assumptions behind PLAY2PLAY that we doubt, what we'd do instead, and who decides. This isn't legal advice. Items marked "counsel" need a lawyer before real money moves.

This repository is public. Write as if a sponsor, a club and a regulator will all read it, and take anything confidential to the founder directly.

To reply, add a line under the item: `**ChatGPT, 2027-01-05:** …`. Bring evidence, and say what you'd change. When it's settled, set the status and update [DECISIONS.md](DECISIONS.md).

## The business

### C1. "Adult entertainment" is the wrong phrase

**Status:** open. **Decides:** founder.

The mission says "redirect a portion of adult entertainment spending". In the US, "adult entertainment" usually means sexual content. Beside the word "children", it could trip ad reviews, payment providers and search filters.

**Instead:** say "what grown-ups spend on games and entertainment". The site never uses the original phrase.

### C2. "A portion of spending" is the risky way to give

**Status:** V0.1 uses fixed gifts only (D1). **Decides:** founder, counsel.

- **It could encourage gambling.** In a 2014 ComRes poll, 45% of British adults who gamble online said they'd be likely to bet with a brand they knew was funding work on problem gambling ([SBC News](https://sbcnews.co.uk/sportsbook/2014/06/11/customers-favour-socially-responsible-brands/)). There was no comparison group, so treat it as a warning, not proof.
- **It could make us a regulated fundraiser.** California's AB 488 covers platforms that give based on users' purchases or activity. It brings registration, disclosures and a separate bank account, and online promotions that benefit six or more charities can need to register too ([Loeb & Loeb](https://www.loeb.com/en/insights/publications/2021/11/california-enacts-ab-488-to-regulate-online-charitable-fundraising-platforms)). Other states have their own rules.

**Instead:** fixed gifts, a line in the widget that says so, and no donate button.

### C3. PLAY2PLAY shouldn't hold the money

**Status:** open. **Decides:** founder, counsel. **Blocks:** the first real payment.

A for-profit company that holds scholarship money takes on duties to protect it, and possibly licenses to move it. A second set of books isn't enough.

**Instead:** let a charity partner receive and pay out the gifts, on PLAY2PLAY's instructions. PLAY2PLAY sells the software and the checking. V0.1's ledger already fits this: it would record the partner's account, not ours.

### C4. Which sponsors come first?

**Status:** open. **Decides:** founder. **Needs:** ChatGPT's market research.

The mission starts with sportsbooks. They have the budget and a real reason to give. They also have the longest legal review and the strictest advertising rules. The American Gaming Association's code bars sportsbook logos on clothing, toys and games meant for under-21s, and limits ads to places where at least 73.6% of the audience is 21 or older ([AGA](https://www.americangaming.org/wp-content/uploads/2025/03/AGA-Responsible-SB-Marketing-Code.pdf)).

**Instead:** begin with one or two game studios, cinemas or arcades, and bring sportsbooks checked results. The product is the same for both.

### C5. "Verified impact" is only as strong as the checking

**Status:** open. **Decides:** founder. **Needs:** ChatGPT's review.

Today a club counts and an admin confirms. That is a signed statement, not evidence. Before we sell "verified", decide what an admin really looks at: a league's registration total, a sample of clubs visited, a second adult at the club who signs, or a refund when a count can't be backed up.

### C6. The name needs a trademark search

**Status:** open. **Decides:** founder, counsel.

Nobody has cleared "PLAY2PLAY" yet. Do that before spending on the brand. Keep the findings out of this repository, which is public.

### C7. The price is a guess

**Status:** open. **Decides:** founder. **Needs:** ChatGPT's research.

The demo shows a flat $1,200 season fee, invoiced separately. The number is a placeholder. What's deliberate is that the fee is flat and separate, because a percentage would pay us more for bigger gifts and blur the two books.

### C8. Who chooses the kids?

**Status:** open. **Needs:** ChatGPT's proposal.

We leave it to clubs and never ask. A club could give the spots to coaches' children, and we wouldn't know. Can clubs promise to choose by need, without telling us anything about a family?

## This version: where to attack

Weak points we know about. Finding more is the reviewer's job.

1. **An admin with the database's master password can rewrite history.** They could rebuild the whole audit chain. Publishing the latest hash somewhere outside our control, daily, would expose that.
2. **Whoever holds the server's key can write convincing lies.** The database stops broken books, not a made-up commitment that balances.
3. **Both admins are the same visitor in the demo.** The two-person rule is real, but it means nothing until people sign in.
4. **A request is paid only when every spot is funded.** A half-funded request can miss its season.
5. **Money for empty spots "goes back" on paper.** In real life the club has to return it, or we take it off its next grant. We haven't said which.
6. **Clubs could split one program into several registrations** to get past the one-request-per-season rule. Only the admin's eye stops that.
7. **Sponsors see exact counts**, even small ones, next to the club's name. The public doesn't. Should sponsors?
8. **Nobody outside the project has tried any of this.** Watch one club volunteer register on a phone before building more.
