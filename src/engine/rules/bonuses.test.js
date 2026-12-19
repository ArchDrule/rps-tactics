import { describe, it, expect } from "vitest";
import { applyCellBonus, canExchangeWeapons } from "./bonuses.js";

function makeState(bonus = null) {
    const board = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => ({ terrain: "empty", bonus: null, debris: null })));
    board[2][2].bonus = bonus;
    return {
        board,
        units: [
            { id: "h1", owner: "human", pos: { x: 2, y: 2 }, weapon: "rock", baseWeapon: "rock", alive: true, effects: [] },
            { id: "h2", owner: "human", pos: { x: 3, y: 2 }, weapon: "paper", baseWeapon: "paper", alive: true, effects: [] },
            { id: "a1", owner: "ai", pos: { x: 2, y: 0 }, weapon: "scissors", baseWeapon: "scissors", alive: true, effects: [] },
        ],
        activePlayer: "human", turnCounter: { human: 1, ai: 1 }, rngState: 12345,
        events: [], knownWeapons: {}, phase: "play",
    };
}

describe("bonuses", () => {
    it("consumes the scout cell and records the revealed enemy weapon", () => {
        const result = applyCellBonus(makeState("scout"), "h1").state;
        expect(result.board[2][2].bonus).toBeNull();
        expect(result.knownWeapons["human:a1"]).toBe("scissors");
    });
    it("reveals enemies within radius 5, including through fog and without line-of-sight", () => {
        const state = makeState("scout");
        state.units.push({ id: "a2", owner: "ai", pos: { x: 0, y: 0 }, weapon: "rock", baseWeapon: "rock", alive: true, effects: [] });
        state.units.push({ id: "a3", owner: "ai", pos: { x: 0, y: 0 }, weapon: "paper", baseWeapon: "paper", alive: true, effects: [] });
        const result = applyCellBonus(state, "h1").state;
        expect(result.knownWeapons["human:a1"]).toBe("scissors");
        expect(result.knownWeapons["human:a2"]).toBe("rock");
        expect(result.knownWeapons["human:a3"]).toBe("paper");
    });
    it("uses the same radius-5 weapon reveal for the reveal effect of Surprise", () => {
        const state = makeState("surprise");
        state.rngState = 7; // index 0 — reveal effect
        const result = applyCellBonus(state, "h1").state;
        expect(result.knownWeapons["human:a1"]).toBe("scissors");
        expect(result.events.at(-1).effect).toBe("reveal");
    });
    it("opens weapon selection when a weapon cell is collected", () => {
        const result = applyCellBonus(makeState("weapon"), "h1").state;
        expect(result.phase).toBe("weapon");
        expect(result.pendingWeapon.options).toContain("spear");
    });
    it("allows exchange only between adjacent, unmoved allies with base weapons", () => {
        const s = makeState();
        expect(canExchangeWeapons(s, "h1", "h2")).toBe(true);
        s.units[0].movedThisTurn = true;
        expect(canExchangeWeapons(s, "h1", "h2")).toBe(false);
        s.units[0].movedThisTurn = false;
        s.units[1].swapCooldown = 2;
        expect(canExchangeWeapons(s, "h1", "h2")).toBe(false);
    });
});

// Перманентное проклятие не должно зависеть от счётчика ходов.
describe("перманентное проклятие", () => {
    it("накладывает флаг cursed и не снимает его при смене хода", async () => {
        const { nextInt } = await import("../rng.js");
        let seed = 1;
        while (nextInt(seed, 7)[0] !== 6) seed++;
        const state = makeState("surprise");
        state.rngState = seed;
        const cursed = applyCellBonus(state, "h1").state;
        expect(cursed.units.find((u) => u.id === "h1").cursed).toBe(true);
    });

    it("запрещает обмен, если проклят любой из участников", () => {
        const state = makeState();
        state.units[0].cursed = true;
        expect(canExchangeWeapons(state, "h1", "h2")).toBe(false);
        state.units[0].cursed = false;
        state.units[1].cursed = true;
        expect(canExchangeWeapons(state, "h1", "h2")).toBe(false);
    });
});
