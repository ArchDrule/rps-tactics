import { describe, it, expect } from "vitest";
import { createInitialState, unitAt } from "./state.js";
import { generateBoard } from "./generation/map.js";
import { makeSeed } from "./rng.js";
import { MAP_PRESETS, RULES, PLAYER } from "./constants.js";
import { getZone, ZONE } from "./zones.js";

const makeState = (seed = "test") => {
    const { board, rngState } = generateBoard(
        makeSeed(seed),
        MAP_PRESETS.standard,
    );
    return createInitialState(board, rngState);
};

describe("createInitialState", () => {
    it("у каждого игрока ровно UNITS_PER_PLAYER юнитов", () => {
        const s = makeState();
        expect(s.units.filter((u) => u.owner === PLAYER.HUMAN)).toHaveLength(
            RULES.UNITS_PER_PLAYER,
        );
        expect(s.units.filter((u) => u.owner === PLAYER.AI)).toHaveLength(
            RULES.UNITS_PER_PLAYER,
        );
    });

    it("юниты стоят в своих зонах и не пересекаются", () => {
        const s = makeState();
        const keys = new Set();
        s.units.forEach((u) => {
            const zone = getZone(u.pos.y, s.board.length);
            expect(zone).toBe(u.owner === PLAYER.HUMAN ? ZONE.HUMAN : ZONE.AI);
            const k = `${u.pos.x},${u.pos.y}`;
            expect(keys.has(k)).toBe(false);
            keys.add(k);
        });
    });

    it("в пуле есть все три базовых типа", () => {
        const s = makeState();
        const types = new Set(
            s.units
                .filter((u) => u.owner === PLAYER.HUMAN)
                .map((u) => u.weapon),
        );
        expect(types.has("rock")).toBe(true);
        expect(types.has("scissors")).toBe(true);
        expect(types.has("paper")).toBe(true);
    });

    it("детерминирован по seed", () => {
        expect(makeState("abc")).toEqual(makeState("abc"));
    });

    it("фаза deploy, ход игрока, winner null", () => {
        const s = makeState();
        expect(s.phase).toBe("deploy");
        expect(s.activePlayer).toBe(PLAYER.HUMAN);
        expect(s.winner).toBeNull();
    });
});
