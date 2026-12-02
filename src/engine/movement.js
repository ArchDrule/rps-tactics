import { RULES, DIRECTIONS } from "./constants.js";
import { inBounds } from "./grid.js";
import { unitAt } from "./state.js";
import { findAutoBattleTargets } from "./rules/combat.js";

export function isCellWalkable(state, x, y) {
    if (!inBounds(state.board, x, y)) return false;
    const cell = state.board[y][x];
    if (cell.terrain !== "empty") return false;
    if (cell.debris) return false;
    if (unitAt(state, x, y)) return false;
    return true;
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
                const { targets } = findAutoBattleTargets(tempView, unitId);
                if (targets.length === 0) {
                    next.push({ x: nx, y: ny, steps });
                }
            }
        }
        frontier = next;
    }

    return [...result.values()];
}
