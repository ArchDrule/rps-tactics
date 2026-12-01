import { RULES, DIRECTIONS } from "./constants.js";
import { inBounds } from "./grid.js";
import { unitAt } from "./state.js";

// Чистые функции движения. Без React, без мутаций.

/** Можно ли встать на клетку: в границах, не скала, не занята живым юнитом. */
export function isCellWalkable(state, x, y) {
    if (!inBounds(state.board, x, y)) return false;
    const cell = state.board[y][x];
    if (cell.terrain !== "empty") return false;
    if (cell.debris) return false; // обломки Бумаги блокируют (появятся на шаге 9)
    if (unitAt(state, x, y)) return false;
    return true;
}

/**
 * Доступные клетки для хода 1..MOVE_MAX в 8 направлениях.
 * Пока без учёта тумана и автобоя — это шаг 3a.
 * Возвращает массив { x, y, steps }.
 */
export function getReachableCells(state, unitId) {
    const unit = state.units.find((u) => u.id === unitId && u.alive);
    if (!unit) return [];

    const result = new Map(); // key -> {x,y,steps} (минимальное число шагов)
    const keyOf = (x, y) => `${x},${y}`;

    // BFS по 8 направлениям, но с ограничением: нельзя «перепрыгнуть» занятую клетку,
    // поэтому проверяем каждую клетку пути отдельно.
    let frontier = [{ x: unit.pos.x, y: unit.pos.y, steps: 0 }];
    const visited = new Set([keyOf(unit.pos.x, unit.pos.y)]);

    while (frontier.length) {
        const next = [];
        for (const p of frontier) {
            if (p.steps >= RULES.MOVE_MAX) continue;
            for (const d of DIRECTIONS) {
                const nx = p.x + d.dx;
                const ny = p.y + d.dy;
                const k = keyOf(nx, ny);
                if (visited.has(k)) continue;
                if (!isCellWalkable(state, nx, ny)) {
                    // Клетку помечаем посещённой, чтобы не проверять её повторно,
                    // но пройти сквозь неё нельзя — не добавляем в frontier.
                    visited.add(k);
                    continue;
                }
                visited.add(k);
                const steps = p.steps + 1;
                result.set(k, { x: nx, y: ny, steps });
                next.push({ x: nx, y: ny, steps });
            }
        }
        frontier = next;
    }

    return [...result.values()];
}
