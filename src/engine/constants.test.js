import { describe, it, expect } from 'vitest';
import { WEAPONS, BASE_WEAPON_IDS, DOUBLE_WEAPON_IDS } from './constants.js';

describe('таблица оружия', () => {
  it('базовый цикл: Камень > Ножницы > Бумага > Камень', () => {
    expect(WEAPONS.rock.beats).toEqual(['scissors']);
    expect(WEAPONS.scissors.beats).toEqual(['paper']);
    expect(WEAPONS.paper.beats).toEqual(['rock']);
    expect(WEAPONS.rock.loses).toEqual(['paper']);
  });

  it('особенности базового оружия', () => {
    expect(WEAPONS.rock.range).toBe(2);
    expect(WEAPONS.scissors.extraTurnOnWin).toBe(true);
    expect(WEAPONS.paper.scatterOnLose).toBe(true);
    expect(WEAPONS.rock.disposable).toBe(false);
  });

  it('двойное бьёт ровно два типа и проигрывает одному', () => {
    DOUBLE_WEAPON_IDS.forEach((id) => {
      expect(WEAPONS[id].beats).toHaveLength(2);
      expect(WEAPONS[id].loses).toHaveLength(1);
      expect(WEAPONS[id].disposable).toBe(true);
    });
  });

  it('значения из условия: Копьё, Топор, Серп', () => {
    expect([...WEAPONS.spear.beats].sort()).toEqual(['paper', 'scissors']);
    expect(WEAPONS.spear.loses).toEqual(['rock']);
    expect([...WEAPONS.axe.beats].sort()).toEqual(['rock', 'scissors']);
    expect(WEAPONS.axe.loses).toEqual(['paper']);
    expect([...WEAPONS.sickle.beats].sort()).toEqual(['paper', 'rock']);
    expect(WEAPONS.sickle.loses).toEqual(['scissors']);
  });

  it('двойные сохраняют базовые бонусы по составу', () => {
    expect(WEAPONS.spear.range).toBe(2); // есть Камень
    expect(WEAPONS.spear.extraTurnOnWin).toBe(true); // есть Ножницы
    expect(WEAPONS.axe.scatterOnLose).toBe(true); // есть Бумага
    expect(WEAPONS.sickle.range).toBe(1); // Камня нет
  });

  it('все id в списках существуют', () => {
    [...BASE_WEAPON_IDS, ...DOUBLE_WEAPON_IDS].forEach((id) => {
      expect(WEAPONS[id]).toBeDefined();
    });
  });
});
