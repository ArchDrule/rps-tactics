import { RULES } from "../constants.js";
import { inBounds } from "../grid.js";
import { getZone, ZONE } from "../zones.js";

// Видимость. Возвращает Set ключей "x,y", которые видит игрок.

const keyOf = (x, y) => `${x},${y}`;

/** Прямоугольник между a и b (включая края). Скалы и debris блокируют. */
function rectangleClear(board, a, b) {
    const x0 = Math.min(a.x, b.x),
        x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y),
        y1 = Math.max(a.y, b.y);
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            if (x === a.x && y === a.y) continue;
            if (x === b.x && y === b.y) continue;
            if (!inBounds(board, x, y)) return false;
            const cell = board[y][x];
            if (cell.terrain === "rock" || cell.debris) return false;
        }
    }
    return true;
}

/**
 * Множество видимых клеток для игрока.
 * @param {import('../types.js').GameState} state
 * @param {'human' | 'ai'} player
 * @returns {Set<string>}
 */
export function getVisibleCells(state, player) {
    const visible = new Set();
    const rows = state.board.length;

    // 1. Стартовая зона игрока видна всегда.
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < state.board[y].length; x++) {
            if (
                getZone(y, rows) === (player === "human" ? ZONE.HUMAN : ZONE.AI)
            ) {
                visible.add(keyOf(x, y));
            }
        }
    }

    // 2. Скалы и debris видны всегда (статичный террейн + публичные события).
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < state.board[y].length; x++) {
            const cell = state.board[y][x];
            if (cell.terrain === "rock" || cell.debris)
                visible.add(keyOf(x, y));
        }
    }

    // 3. Радиус обзора каждого своего юнита (chebyshev ≤ VISION_RADIUS, LOS).
    const r = RULES.VISION_RADIUS;
    for (const unit of state.units) {
        if (!unit.alive || unit.owner !== player) continue;
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                const x = unit.pos.x + dx;
                const y = unit.pos.y + dy;
                if (!inBounds(state.board, x, y)) continue;
                if (rectangleClear(state.board, unit.pos, { x, y })) {
                    visible.add(keyOf(x, y));
                }
            }
        }
    }

    return visible;
}
