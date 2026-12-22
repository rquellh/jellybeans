// What a shared game says (src/share.ts).
import { expect, it } from 'vitest';
import { shareText } from '../../src/share.ts';

it('has the total, a row of five beans for each jar, and the address', () => {
  const results = [
    { target: 47, poured: 47, score: 100 },
    { target: 150, poured: 120, score: 60 },
    { target: 300, poured: 480, score: 0 },
  ];
  const text = shareText(results, null);

  expect(text.split('\n')).toEqual([
    'Jellybeans: 160 / 300',
    '🔴🔴🔴🔴🔴 Exactly right!',
    '🟢🟢🟢⚪⚪ 30 missing',
    '⚪⚪⚪⚪⚪ 180 too many',
    'https://jellybeans.ryanquellhorst.com/',
  ]);

  expect(shareText(results, 12)).toBe(text.replace('Jellybeans:', 'Jellybeans #12:'));
});
