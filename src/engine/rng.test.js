import { describe, it, expect } from 'vitest';
import { makeSeed, nextFloat, nextInt, shuffle } from './rng.js';

describe('rng', () => {
  it('чистота: одинаковый state даёт одинаковый результат', () => {
    expect(nextFloat(123)).toEqual(nextFloat(123));
  });

  it('значения лежат в [0, 1)', () => {
    let s = makeSeed('test');
    for (let i = 0; i < 1000; i++) {
      let v;
      [v, s] = nextFloat(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('одна и та же последовательность по одному seed', () => {
    const run = (seed) => {
      let s = seed;
      const out = [];
      for (let i = 0; i < 5; i++) {
        let v;
        [v, s] = nextInt(s, 100);
        out.push(v);
      }
      return out;
    };
    expect(run(makeSeed(42))).toEqual(run(makeSeed(42)));
    expect(run(makeSeed(42))).not.toEqual(run(makeSeed(43)));
  });

  it('shuffle сохраняет элементы и не мутирует исходный массив', () => {
    const src = [1, 2, 3, 4, 5, 6];
    const [out] = shuffle(makeSeed(7), src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(src);
  });
});
