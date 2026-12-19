import { RULES } from "../constants.js";
import { inBounds } from "../grid.js";

const keyOf = ({ x, y }) => `${x},${y}`;

/** Клетки вокруг места гибели бумаги, пригодные для размещения обломков. */
export function getScatterCandidates(state, pos) {
    const result = [];
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const x = pos.x + dx;
            const y = pos.y + dy;
            if (!inBounds(state.board, x, y)) continue;
            const cell = state.board[y][x];
            if (cell.terrain !== "empty" || cell.debris || cell.bonus) continue;
            if (state.units.some((u) => u.alive && u.pos.x === x && u.pos.y === y)) continue;
            result.push({ x, y });
        }
    }
    return result;
}

/** Ставит выбранные обломки. expiresAt = начало четвёртого будущего хода владельца. */
export function scatterPaper(state, pending, positions) {
    const candidates = new Set(getScatterCandidates(state, pending.pos).map(keyOf));
    const unique = [...new Map(positions.map((p) => [keyOf(p), p])).values()]
        .filter((p) => candidates.has(keyOf(p)))
        .slice(0, RULES.SCATTER_CELLS);
    const board = state.board.map((row) => row.map((cell) => ({ ...cell })));
    const expiresAt = state.turnCounter[pending.ownerId] + RULES.DEBRIS_LIFETIME_TURNS + 1;
    for (const pos of unique) board[pos.y][pos.x].debris = { owner: pending.ownerId, expiresAt };
    return { board, placed: unique };
}

export function expireDebris(board, owner, turnCounter) {
    return board.map((row) => row.map((cell) =>
        cell.debris?.owner === owner && cell.debris.expiresAt <= turnCounter
            ? { ...cell, debris: null }
            : cell,
    ));
}
