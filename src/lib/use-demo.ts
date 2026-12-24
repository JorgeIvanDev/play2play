'use client';

import { useSyncExternalStore } from 'react';
import { createDemoStore, type DemoStore } from './demo-store.ts';

let store: DemoStore | undefined;

function demoStore(): DemoStore {
  if (store) return store;
  if (typeof window === 'undefined') return (store = createDemoStore(null));
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // The browser blocks storage on this page. The demo keeps its changes in memory instead.
  }
  const created = createDemoStore(storage);
  window.addEventListener('storage', () => created.reload());
  return (store = created);
}

/** The demo as it is now, plus everything that can change it. */
export function useDemo() {
  const demo = demoStore();
  const current = useSyncExternalStore(demo.subscribe, demo.get, () => demo.opening);
  const club = current.state.organizations.find((o) => o.id === current.clubId)!;
  const sponsor = current.state.sponsors.find((s) => s.id === current.sponsorId)!;
  return { ...current, club, sponsor, run: demo.run, view: demo.view, reset: demo.reset };
}

const never = () => () => {};

/** False while the page is still the pre-built one, true once the browser has taken over. */
export function useIsLive(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
