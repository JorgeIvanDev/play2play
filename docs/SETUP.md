# Setup

## Run it

Node 22.18 or newer. V0.1 has no environment variables.

```bash
npm install
npm run dev
```

**Commit the lockfile.** The first `npm install` creates `package-lock.json`. V0.1 was built without access to the npm registry, so the repository doesn't have one yet. Commit yours, then change `npm install` to `npm ci` in `.github/workflows/ci.yml`. Until then, direct dependencies are pinned but the packages underneath them can shift.

## Test it

| Command                             | What it covers                                                         | Needs                |
| ----------------------------------- | ---------------------------------------------------------------------- | -------------------- |
| `npm test`                          | Business rules, ledger, privacy, widget, demo storage                  | Only Node            |
| `npm run test:db`                   | Migrations, constraints, access rules, and that app and database agree | Postgres 15+, `psql` |
| `npm run build && npm run test:e2e` | A visitor clicking through every flow, on a phone and a desktop        | Playwright's browser |
| `npm run typecheck`                 | Types                                                                  | `npm install`        |
| `npm run format`                    | Formatting                                                             | `npm install`        |

Pull requests run all of them. When a step fails, the end of its output is attached to the pull request.

For the database tests, any throwaway Postgres will do:

```bash
docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
```

For the browser tests, run `npx playwright install chromium` once. To test a deployed copy, set `E2E_BASE_URL`.

## Put it on Vercel

1. Go to https://vercel.com/new and import `JorgeIvanDev/play2play`.
2. Change nothing and deploy. `vercel.json` sets the framework, and there are no variables to add.
3. Every push to a pull request then gets its own preview.

`main` holds only this project's first commit until V0.1 is merged, so its first deployment will be empty. Previews of `claude/v0.1` are the real thing.

Two things to know:

- **Previews ask for a Vercel login by default.** That is Vercel's Deployment Protection, not our app. The production address is public. To share a preview, use Share on the deployment, or change Deployment Protection in the project's settings.
- **Vercel's free Hobby plan is for personal or non-commercial use** ([Vercel's terms](https://vercel.com/terms)). Move to Pro before PLAY2PLAY does business.

## Connect Supabase

V0.1 doesn't connect to a database. The schema, access rules and seed are ready and tested on plain Postgres 16 and 17 with a small stand-in for Supabase's roles. They have not been run on a hosted Supabase project yet.

```bash
npx supabase init          # keeps the files that are already here
npx supabase link --project-ref <your-project>
npx supabase db push --include-seed
```

To check it worked, run this in the SQL editor. It should return Thimblewick's numbers:

```sql
select public.widget_summary('thimblewick');
```

What V0.2 needs to go live on it, in order:

1. **Public numbers.** Replace the body of `publishedSummary()` in `src/lib/published.ts` with a call to `widget_summary`. It returns the same shape.
2. **Sign-in.** Supabase Auth with an emailed link, and a row in `memberships` for each person.
3. **Writes.** A server action that loads the state, runs `execute()`, and saves `changesBetween()` through `apply_changes()`. If it fails with code `40001`, someone else got there first: reload and run it again.

Use Supabase's new keys. The publishable key is safe in the browser. The secret key belongs only on the server, and must never go in a variable that starts with `NEXT_PUBLIC_`. Supabase is [retiring the older `anon` and `service_role` keys](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys).

## Change the demo's data

Edit `src/domain/seed.ts`, then run `npm run seed:write` to update `supabase/seed.sql`. A test fails if the two drift apart. The dates sit around December 2026, so refresh them when they start to look old. Keep every name made up, and search for new ones first: our first choices for a game studio and a sportsbook turned out to be close to real trademarks.
