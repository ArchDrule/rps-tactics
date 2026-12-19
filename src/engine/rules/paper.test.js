import { describe, it, expect } from "vitest";
import { getScatterCandidates, scatterPaper, expireDebris } from "./paper.js";
import { PLAYER } from "../constants.js";

const state = () => ({
    board: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => ({ terrain: "empty", bonus: null, debris: null }))),
    units: [], turnCounter: { [PLAYER.HUMAN]: 3, [PLAYER.AI]: 2 },
});

describe("paper debris", () => {
    it("returns up to nine valid cells around the death position", () => {
        expect(getScatterCandidates(state(), { x: 2, y: 2 })).toHaveLength(9);
    });
    it("places at most two debris cells and sets owner-relative expiry", () => {
        const s = state();
        const result = scatterPaper(s, { ownerId: PLAYER.HUMAN, pos: { x: 2, y: 2 } }, [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
        expect(result.placed).toHaveLength(2);
        expect(result.board[1][1].debris.expiresAt).toBe(7);
    });
    it("expires only the owner's debris when their counter reaches expiresAt", () => {
        const board = state().board.map((row) => row.map((c) => ({ ...c })));
        board[0][0].debris = { owner: PLAYER.HUMAN, expiresAt: 4 };
        board[0][1].debris = { owner: PLAYER.AI, expiresAt: 4 };
        const next = expireDebris(board, PLAYER.HUMAN, 4);
        expect(next[0][0].debris).toBeNull();
        expect(next[0][1].debris).not.toBeNull();
    });
});
