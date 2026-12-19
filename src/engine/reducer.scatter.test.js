import { describe, expect, it } from "vitest";
import { reducer, ACTIONS } from "./reducer.js";
import { PLAYER } from "./constants.js";

function stateWithHumanPaperPending({ extraTurn = null } = {}) {
    const board = Array.from({ length: 6 }, () =>
        Array.from({ length: 6 }, () => ({ terrain: "empty", bonus: null, debris: null })),
    );
    return {
        board, units: [], activePlayer: PLAYER.AI,
        turnCounter: { [PLAYER.HUMAN]: 2, [PLAYER.AI]: 3 },
        rngState: 1, phase: "battle", winner: null, selectedUnitId: null,
        uiBusy: false, events: [], pendingBattle: null,
        pendingScatter: { ownerId: PLAYER.HUMAN, pos: { x: 2, y: 2 }, snapshot: { board, units: [] } },
        pendingWeapon: null, pendingSwap: null, knownWeapons: {}, extraTurn, log: [],
    };
}

describe("human paper scatter after an AI battle", () => {
    it("switches to the human scatter phase instead of leaving the AI in a blocked phase", () => {
        const next = reducer(stateWithHumanPaperPending(), { type: ACTIONS.BATTLE_ANIMATED });
        expect(next.phase).toBe("scatter");
        expect(next.activePlayer).toBe(PLAYER.HUMAN);
        expect(next.pendingScatter?.ownerId).toBe(PLAYER.HUMAN);
    });


    it("обновляет позиции юнитов в модалке после дополнительного хода победивших Ножниц", () => {
        const initial = stateWithHumanPaperPending();
        initial.units = [
            { id: "scissors", owner: PLAYER.AI, weapon: "scissors", alive: true,
              pos: { x: 2, y: 2 }, movedThisTurn: true },
        ];
        initial.pendingScatter.snapshot.units = [
            { ...initial.units[0], pos: { x: 2, y: 2 } },
        ];
        // Ножницы завершают дополнительный ход уже на новой клетке.
        const afterExtraMove = {
            ...initial,
            units: [{ ...initial.units[0], pos: { x: 4, y: 3 } }],
        };
        const next = reducer(afterExtraMove, { type: ACTIONS.END_TURN });
        expect(next.phase).toBe("scatter");
        expect(next.pendingScatter.snapshot.units.find((u) => u.id === "scissors").pos)
            .toEqual({ x: 4, y: 3 });
    });

    it("waits for the AI scissors extra turn before opening the human scatter modal", () => {
        const next = reducer(stateWithHumanPaperPending({ extraTurn: { unitId: "a1", chain: 1 } }), { type: ACTIONS.BATTLE_ANIMATED });
        expect(next.phase).toBe("play");
        expect(next.activePlayer).toBe(PLAYER.AI);
        const afterAiTurn = reducer({ ...next, extraTurn: null }, { type: ACTIONS.END_TURN });
        expect(afterAiTurn.phase).toBe("scatter");
        expect(afterAiTurn.activePlayer).toBe(PLAYER.HUMAN);
    });
});
