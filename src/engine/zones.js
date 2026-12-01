import { START_ZONE_ROWS } from './constants.js';

// Зоны поля. Они НЕ хранятся в клетках: зону всегда можно вычислить
// из номера строки и высоты поля. Меньше данных — меньше шансов на рассинхрон.
//
// Ориентация: строка 0 — верхний край (стартовая зона ИИ),
// последняя строка — нижний край (стартовая зона игрока).

export const ZONE = Object.freeze({
  AI: 'ai',
  NEUTRAL: 'neutral',
  HUMAN: 'human',
});

/**
 * @param {number} y     номер строки
 * @param {number} rows  высота поля
 * @returns {'ai' | 'neutral' | 'human'}
 */
export function getZone(y, rows) {
  if (y < START_ZONE_ROWS) return ZONE.AI;
  if (y >= rows - START_ZONE_ROWS) return ZONE.HUMAN;
  return ZONE.NEUTRAL;
}
