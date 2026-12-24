import { widgetSummary, type WidgetSummary } from '../domain/impact.ts';
import { createDemoState } from '../domain/seed.ts';
import type { State } from '../domain/types.ts';

/**
 * The numbers served to widgets, the proof page and the API.
 *
 * V0.1 serves the demo's starting data. To go live, replace the body of `publishedSummary` with a
 * call to the database's `widget_summary(key)`. It returns this exact shape, which the database
 * tests check.
 */
let demo: State | undefined;

export async function publishedSummary(key: string): Promise<WidgetSummary | null> {
  demo ??= createDemoState();
  return widgetSummary(demo, key);
}
