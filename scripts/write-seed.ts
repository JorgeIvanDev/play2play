import { writeFileSync } from 'node:fs';
import { changesBetween } from '../src/domain/changes.ts';
import { createDemoState } from '../src/domain/seed.ts';
import { emptyState } from '../src/domain/types.ts';

/** Writes supabase/seed.sql from the same demo data the app uses. Run: npm run seed:write */
const { rows } = changesBetween(emptyState(), createDemoState());
const tables = Object.entries(rows).map(
  ([table, list]) => `  "${table}": [\n${list.map((row) => `    ${JSON.stringify(row)}`).join(',\n')}\n  ]`,
);

writeFileSync(
  new URL('../supabase/seed.sql', import.meta.url),
  `-- Made by scripts/write-seed.ts. Don't edit by hand; run "npm run seed:write".
-- Every club, sponsor, town and dollar here is made up.
select public.apply_changes(0, $seed$
{
${tables.join(',\n')}
}
$seed$::jsonb);
`,
);
