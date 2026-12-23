'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STATS_KEY = 'relay.stats.v1';
const RECENTS_KEY = 'relay.recents.v1';

export type PhraseStats = { hits: number; secondsSaved: number };
type MemorySnapshot = { stats: PhraseStats; recents: string[] };

const EMPTY: MemorySnapshot = { stats: { hits: 0, secondsSaved: 0 }, recents: [] };
const listeners = new Set<() => void>();
let snapshot: MemorySnapshot | null = null;

function readSnapshot(): MemorySnapshot {
  if (snapshot) return snapshot;
  if (typeof window === 'undefined') return EMPTY;
  try {
    const stats = JSON.parse(localStorage.getItem(STATS_KEY) || 'null') as PhraseStats | null;
    const recents = JSON.parse(localStorage.getItem(RECENTS_KEY) || 'null') as string[] | null;
    snapshot = { stats: stats ?? EMPTY.stats, recents: recents ?? EMPTY.recents };
  } catch {
    snapshot = EMPTY;
  }
  return snapshot;
}

function getServerSnapshot(): MemorySnapshot {
  return EMPTY;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function commit(next: MemorySnapshot) {
  snapshot = next;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next.stats));
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next.recents));
  } catch {
    // private mode or blocked storage: memory still works for this session
  }
  listeners.forEach((listener) => listener());
}

/** Local phrase-engram memory: recent phrases plus cache-hit stats. */
export function usePhraseMemory() {
  const memory = useSyncExternalStore(subscribe, readSnapshot, getServerSnapshot);

  const remember = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const current = readSnapshot();
    const recents = [clean, ...current.recents.filter((t) => t !== clean)].slice(0, 8);
    commit({ ...current, recents });
  }, []);

  const recordHit = useCallback(() => {
    const current = readSnapshot();
    commit({
      ...current,
      stats: {
        hits: current.stats.hits + 1,
        secondsSaved: current.stats.secondsSaved + 2.5,
      },
    });
  }, []);

  return { stats: memory.stats, recents: memory.recents, remember, recordHit };
}
