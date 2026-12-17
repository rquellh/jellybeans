// What a shared game says (src/share.ts).
import { expect, it } from 'vitest';
import { shareText } from '../../src/share.ts';

it('has the total, a row of five beans for each jar, and the address', () => {
  const text = shareText([
    { target: 47, poured: 47, score: 100 },
    { target: 150, poured: 120, score: 60 },
    { target: 300, poured: 480, score: 0 },
  ]);

  expect(text.split('\n')).toEqual([
    'How many jellybeans: 160 / 300',
    '🔴🔴🔴🔴🔴 Exactly right!',
    '🟢🟢🟢⚪⚪ 30 missing',
    '⚪⚪⚪⚪⚪ 180 too many',
    'https://jellybeans.ryanquellhorst.com/',
  ]);
});
