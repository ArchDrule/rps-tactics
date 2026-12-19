import { getVisibleCells } from "./rules/fog.js";

// Observation — то, что видит игрок. Полный GameState сюда не попадает.
// ИИ получает Observation, а не state, поэтому физически не может «читерить».

const keyOf = (x, y) => `${x},${y}`;

/**
 * @param {import('./types.js').GameState} state
 * @param {'human' | 'ai'} player
 * @returns {{
 *   board: import('./types.js').Cell[][],
 *   units: import('./types.js').Unit[],
 *   activePlayer: 'human' | 'ai',
 *   turnCounter: Object,
 *   phase: string,
 *   winner: string | null,
 *   selectedUnitId: string | null,
 *   uiBusy: boolean,
 *   events: any[],
 *   visible: Set<string>,
 * }}
 */
export function makeObservation(state, player) {
    const visible = new Set(getVisibleCells(state, player));

    // Доска: невидимые клетки скрываем (bonus = null, если не видно).
    const board = state.board.map((row, y) =>
        row.map((cell, x) => {
            const k = keyOf(x, y);
            if (!visible.has(k)) {
                return { terrain: "empty", bonus: null, debris: cell.debris };
            }
            return {
                terrain: cell.terrain,
                bonus: cell.bonus,
                debris: cell.debris,
            };
        }),
    );

    // Свои юниты видны всегда; вражеские — только в обычной зоне видимости.
    // Разведка раскрывает оружие, но никогда не раскрывает позицию в тумане войны.
    const units = state.units
        .filter((u) => u.alive)
        .filter((u) => u.owner === player || visible.has(keyOf(u.pos.x, u.pos.y)))
        .map((u) => {
            if (u.owner === player) return { ...u };
            const known = state.knownWeapons?.[`${player}:${u.id}`];
            return known
                ? { ...u, weapon: known, baseWeapon: known }
                : { ...u, weapon: "unknown", baseWeapon: "unknown" };
        });

    return {
        board,
        units,
        activePlayer: state.activePlayer,
        turnCounter: state.turnCounter,
        phase: state.phase,
        winner: state.winner,
        selectedUnitId: state.selectedUnitId,
        uiBusy: state.uiBusy,
        events: state.events,
        visible,
        log: state.log,
        pendingBattle: state.pendingBattle,
        pendingScatter: state.pendingScatter,
        pendingWeapon: state.pendingWeapon,
        pendingSwap: state.pendingSwap,
        extraTurn: state.extraTurn,
    };
}
