// Keeping the best total between visits (src/storage.ts).
import { afterEach, expect, it, vi } from 'vitest';
import { loadBest, saveBest } from '../../src/storage.ts';

const KEY = 'how-many-jellybeans-best';

function stubStorage(kept: Map<string, string>): void {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
}

function refuse(): never {
  throw new Error('Storage is blocked');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it('finds the best total of an earlier visit, under the key it has always had', () => {
  const kept = new Map<string, string>();
  stubStorage(kept);

  saveBest(212);

  expect(kept).toEqual(new Map([[KEY, '212']]));
  expect(loadBest()).toBe(212);
});

it('starts from 0 on a first visit, or if what was kept is not a number', () => {
  stubStorage(new Map());
  expect(loadBest()).toBe(0);

  stubStorage(new Map([[KEY, 'lots']]));
  expect(loadBest()).toBe(0);
});

it('plays on without a best total when storage is blocked', () => {
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });

  expect(loadBest()).toBe(0);
  expect(() => saveBest(212)).not.toThrow();
});
