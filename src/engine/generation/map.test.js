import { describe, it, expect } from 'vitest';
import { generateBoard } from './map.js';
import { makeSeed } from '../rng.js';
import { MAP_PRESETS, MAP_GEN, BONUSES } from '../constants.js';
import { getZone, ZONE } from '../zones.js';
import { isFullyConnected, neighbors } from '../grid.js';

const SEEDS = Array.from({ length: 100 }, (_, i) => i);

/** Прогоняет проверку по всем пресетам и 100 seed. */
function forEveryMap(check) {
  Object.values(MAP_PRESETS).forEach((preset) => {
    SEEDS.forEach((n) => {
      const { board } = generateBoard(makeSeed(n), preset);
      check(board, preset, n);
    });
  });
}

const cellsOf = (board) => board.flatMap((row, y) => row.map((cell, x) => ({ cell, x, y })));

describe('generateBoard', () => {
  it('детерминирован: один seed — одна и та же карта', () => {
    const a = generateBoard(makeSeed('abc'), MAP_PRESETS.standard);
    const b = generateBoard(makeSeed('abc'), MAP_PRESETS.standard);
    expect(a).toEqual(b);
  });

  it('разные seed дают разные карты', () => {
    const maps = new Set(
      SEEDS.slice(0, 20).map((n) =>
        JSON.stringify(generateBoard(makeSeed(n), MAP_PRESETS.standard).board),
      ),
    );
    expect(maps.size).toBeGreaterThan(15);
  });

  it('возвращает продвинутое состояние генератора', () => {
    const seed = makeSeed('x');
    expect(generateBoard(seed, MAP_PRESETS.standard).rngState).not.toBe(seed);
  });

  it('размеры доски совпадают с пресетом', () => {
    forEveryMap((board, preset) => {
      expect(board).toHaveLength(preset.rows);
      board.forEach((row) => expect(row).toHaveLength(preset.cols));
    });
  });

  it('стартовые зоны чистые: без скал и бонусов', () => {
    forEveryMap((board) => {
      cellsOf(board).forEach(({ cell, y }) => {
        if (getZone(y, board.length) !== ZONE.NEUTRAL) {
          expect(cell.terrain).toBe('empty');
          expect(cell.bonus).toBeNull();
        }
      });
    });
  });

  it('все свободные клетки связаны (карта проходима)', () => {
    forEveryMap((board) => expect(isFullyConnected(board)).toBe(true));
  });

  it('скалы образуют отдельные группы по 2–5 клеток, не касающиеся друг друга', () => {
    forEveryMap((board) => {
      const seen = new Set();
      const key = (x, y) => `${x},${y}`;
      cellsOf(board).forEach(({ cell, x, y }) => {
        if (cell.terrain !== 'rock' || seen.has(key(x, y))) return;
        // Заливка группы по 8 сторонам
        const stack = [{ x, y }];
        seen.add(key(x, y));
        let size = 0;
        while (stack.length) {
          const p = stack.pop();
          size += 1;
          neighbors(board, p.x, p.y).forEach((n) => {
            if (board[n.y][n.x].terrain === 'rock' && !seen.has(key(n.x, n.y))) {
              seen.add(key(n.x, n.y));
              stack.push(n);
            }
          });
        }
        expect(size).toBeGreaterThanOrEqual(MAP_GEN.ROCK_GROUP_MIN);
        expect(size).toBeLessThanOrEqual(MAP_GEN.ROCK_GROUP_MAX);
      });
    });
  });

  it('на стандартной карте есть скалы и бонусы', () => {
    SEEDS.forEach((n) => {
      const { board } = generateBoard(makeSeed(n), MAP_PRESETS.standard);
      const all = cellsOf(board);
      expect(all.filter(({ cell }) => cell.terrain === 'rock').length).toBeGreaterThanOrEqual(2);
      expect(all.filter(({ cell }) => cell.bonus).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('бонусы лежат только на свободных клетках и имеют известный тип', () => {
    forEveryMap((board) => {
      cellsOf(board).forEach(({ cell }) => {
        if (cell.bonus) {
          expect(cell.terrain).toBe('empty');
          expect(BONUSES[cell.bonus]).toBeDefined();
        }
      });
    });
  });
});
