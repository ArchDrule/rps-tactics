import { RULES, DIRECTIONS } from "./constants.js";
import { inBounds } from "./grid.js";
import { unitAt } from "./state.js";

export function isCellWalkable(state, x, y) {
    if (!inBounds(state.board, x, y)) return false;
    const cell = state.board[y][x];
    if (cell.terrain !== "empty") return false;
    if (cell.debris) return false;
    if (unitAt(state, x, y)) return false;
    return true;
}

/**
 * Свободен ли прямой путь от (x0,y0) до (x1,y1) без «прыжков» через
 * скалы/обломки. Строгая версия: для диагонального шага длиной 2
 * проверяются ВСЕ клетки, которые может «задеть» линия.
 */
function isPathClear(state, x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    if (steps <= 1) return true; // соседняя клетка — конечную проверит isCellWalkable

    const sx = Math.sign(dx);
    const sy = Math.sign(dy);

    // Проверяем все клетки «между» началом и концом.
    // Собираем набор кандидатов: для прямого шага — одна клетка по оси,
    // для диагонального — три клетки, которые может задеть линия.
    const candidates = [];
    if (sx !== 0 && sy !== 0) {
        // диагональ: (x0+sx, y0), (x0+sx, y0+sy), (x0, y0+sy)
        candidates.push({ x: x0 + sx, y: y0 });
        candidates.push({ x: x0 + sx, y: y0 + sy });
        candidates.push({ x: x0, y: y0 + sy });
    } else if (sx !== 0) {
        // горизонталь: (x0+sx, y0)
        candidates.push({ x: x0 + sx, y: y0 });
    } else if (sy !== 0) {
        // вертикаль: (x0, y0+sy)
        candidates.push({ x: x0, y: y0 + sy });
    }

    for (const c of candidates) {
        if (!inBounds(state.board, c.x, c.y)) return false;
        const cell = state.board[c.y][c.x];
        if (cell.terrain !== "empty") return false;
        if (cell.debris) return false;
    }
    return true;
}

function isDiagonalBlocked(board, x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return false;
    const a = board[y0][x1];
    const b = board[y1][x0];
    const blocked = (cell) => !cell || cell.terrain === "rock" || !!cell.debris;
    return blocked(a) || blocked(b); // ← строже: хотя бы одна
}

/**
 * @param {object} view  Observation (видимое состояние)
 * @param {string} unitId
 */
export function getReachableCells(view, unitId) {
    const unit = view.units.find((u) => u.id === unitId && u.alive);
    if (!unit) return [];

    const result = new Map();
    const keyOf = (x, y) => `${x},${y}`;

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
                if (!isCellWalkable(view, nx, ny)) {
                    visited.add(k);
                    continue;
                }
                if (isDiagonalBlocked(view.board, p.x, p.y, nx, ny)) {
                    visited.add(k);
                    continue;
                }
                visited.add(k);
                const steps = p.steps + 1;
                result.set(k, { x: nx, y: ny, steps });

                // Автобой — только по видимым врагам (view.units).
                const tempView = {
                    ...view,
                    units: view.units.map((u) =>
                        u.id === unitId ? { ...u, pos: { x: nx, y: ny } } : u,
                    ),
                };
                // Не обрываем маршрут на дистанции атаки. В частности,
                // Камень может выбрать соседнюю клетку рядом с врагом,
                // хотя также сохраняет возможность атаковать с дистанции 2.
                next.push({ x: nx, y: ny, steps });
            }
        }
        frontier = next;
    }

    return [...result.values()];
}
