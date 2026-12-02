import { describe, it, expect } from "vitest";
import { formatEvent } from "./formatEvent.js";

describe("formatEvent", () => {
    it("UnitMoved", () => {
        expect(
            formatEvent({
                type: "UnitMoved",
                unitId: "h1",
                from: { x: 0, y: 0 },
                to: { x: 1, y: 1 },
            }),
        ).toContain("h1");
    });
    it("BattleResolved", () => {
        expect(
            formatEvent({
                type: "BattleResolved",
                attackerId: "h1",
                defenderId: "a1",
                result: "win",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "scissors",
            }),
        ).toContain("победа");
    });
});
