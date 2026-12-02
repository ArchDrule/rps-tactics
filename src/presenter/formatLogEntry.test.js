import { describe, it, expect } from "vitest";
import { formatLogEntry } from "./formatLogEntry.js";

describe("formatLogEntry", () => {
    it("движение своего юнита — показывает оружие и координаты", () => {
        expect(
            formatLogEntry({
                type: "UnitMoved",
                unitId: "h1",
                weapon: "rock",
                from: { x: 0, y: 0 },
                to: { x: 1, y: 1 },
            }),
        ).toBe("Камень: (0,0) → (1,1)");
    });
    it("движение ИИ — скрыто", () => {
        expect(
            formatLogEntry({
                type: "UnitMoved",
                unitId: "a1",
                weapon: "rock",
                from: { x: 0, y: 0 },
                to: { x: 1, y: 1 },
            }),
        ).toBeNull();
    });
    it("бой с участием своего юнита — победа, враг без оружия", () => {
        expect(
            formatLogEntry({
                type: "BattleResolved",
                attackerId: "h1",
                defenderId: "a1",
                result: "win",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "scissors",
            }),
        ).toBe("Камень vs Враг: победа");
    });
    it("бой с участием своего юнита — поражение", () => {
        expect(
            formatLogEntry({
                type: "BattleResolved",
                attackerId: "h1",
                defenderId: "a1",
                result: "lose",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "paper",
            }),
        ).toBe("Камень vs Враг: поражение");
    });
    it("бой с участием своего юнита — ничья", () => {
        expect(
            formatLogEntry({
                type: "BattleResolved",
                attackerId: "h1",
                defenderId: "a1",
                result: "draw",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "rock",
            }),
        ).toBe("Камень vs Враг: ничья, оба отступили");
    });
    it("бой с разведанным врагом — показывает оружие", () => {
        expect(
            formatLogEntry({
                type: "BattleResolved",
                attackerId: "h1",
                defenderId: "a1",
                result: "win",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "scissors",
                enemyWeaponRevealed: true,
            }),
        ).toBe("Камень vs Ножницы: победа");
    });
    it("бой между ИИ — скрыт", () => {
        expect(
            formatLogEntry({
                type: "BattleResolved",
                attackerId: "a1",
                defenderId: "a2",
                result: "win",
                attackerWeaponBefore: "rock",
                defenderWeaponBefore: "scissors",
            }),
        ).toBeNull();
    });
    it("смерть своего юнита — показывает оружие", () => {
        expect(
            formatLogEntry({
                type: "UnitDied",
                unitId: "h1",
                weapon: "rock",
                pos: { x: 1, y: 1 },
            }),
        ).toBe("Камень погиб на (1,1)");
    });
    it("смерть ИИ — скрыта", () => {
        expect(
            formatLogEntry({
                type: "UnitDied",
                unitId: "a1",
                weapon: "rock",
                pos: { x: 1, y: 1 },
            }),
        ).toBeNull();
    });
});
