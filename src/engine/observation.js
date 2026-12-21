import { getVisibleCells } from "./rules/fog.js";

// Observation — то, что видит игрок

const keyOf = (x, y) => `${x},${y}`;

export function makeObservation(state, player) {
    const visible = new Set(getVisibleCells(state, player));

    // невидимые клетки скрываем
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

    const units = state.units
        .filter((u) => u.alive)
        .filter(
            (u) => u.owner === player || visible.has(keyOf(u.pos.x, u.pos.y)),
        )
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
