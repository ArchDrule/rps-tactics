import { describe, it, expect } from 'vitest';
import { getReachableCells, isCellWalkable } from './movement.js';
import { createInitialState } from './state.js';
import { reducer, ACTIONS } from './reducer.js';
import { generateBoard } from './generation/map.js';
import { makeSeed } from './rng.js';
import { MAP_PRESETS, RULES } from './constants.js';

const makeState = (seed = 'move') => {
  const { board, rngState } = generateBoard(makeSeed(seed), MAP_PRESETS.standard);
  const s = createInitialState(board, rngState);
  return { ...s, phase: 'play' };
};

describe('movement', () => {
  it('юнит может пройти 1–2 клетки по свободному полю', () => {
    const s = makeState();
    const unit = s.units.find((u) => u.owner === 'human');
    const reachable = getReachableCells(s, unit.id);
    expect(reachable.length).toBeGreaterThan(0);
    reachable.forEach((c) => {
      expect(c.steps).toBeGreaterThanOrEqual(1);
      expect(c.steps).toBeLessThanOrEqual(RULES.MOVE_MAX);
    });
  });

  it('чужая клетка непроходима', () => {
    const s = makeState();
    const unit = s.units.find((u) => u.owner === 'human');
    const enemy = s.units.find((u) => u.owner === 'ai');
    // Просто проверяем, что isCellWalkable на враге даёт false.
    expect(isCellWalkable(s, enemy.pos.x, enemy.pos.y)).toBe(false);
  });
});

describe('reducer: SELECT_UNIT / MOVE', () => {
  it('SELECT_UNIT выбирает своего юнита, повторный клик снимает', () => {
    const s = makeState();
    const unit = s.units.find((u) => u.owner === 'human');
    const s1 = reducer(s, { type: ACTIONS.SELECT_UNIT, unitId: unit.id });
    expect(s1.selectedUnitId).toBe(unit.id);
    const s2 = reducer(s1, { type: ACTIONS.SELECT_UNIT, unitId: unit.id });
    expect(s2.selectedUnitId).toBeNull();
  });

  it('SELECT_UNIT чужого юнита игнорируется', () => {
    const s = makeState();
    const enemy = s.units.find((u) => u.owner === 'ai');
    expect(reducer(s, { type: ACTIONS.SELECT_UNIT, unitId: enemy.id }).selectedUnitId).toBeNull();
  });

  it('MOVE перемещает юнита в доступную клетку и пишет событие', () => {
    const s = makeState();
    const unit = s.units.find((u) => u.owner === 'human');
    const target = getReachableCells(s, unit.id)[0];
    const s1 = reducer(s, { type: ACTIONS.MOVE, unitId: unit.id, x: target.x, y: target.y });
    const moved = s1.units.find((u) => u.id === unit.id);
    expect(moved.pos).toEqual({ x: target.x, y: target.y });
    expect(s1.events.some((e) => e.type === 'UnitMoved')).toBe(true);
  });

  it('MOVE в недоступную клетку игнорируется', () => {
    const s = makeState();
    const unit = s.units.find((u) => u.owner === 'human');
    const s1 = reducer(s, { type: ACTIONS.MOVE, unitId: unit.id, x: 0, y: 0 });
    expect(s1).toBe(s);
  });
});