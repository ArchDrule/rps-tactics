import { describe, expect, it } from "vitest";
import { reducer, ACTIONS } from "./reducer.js";
import { makeObservation } from "./observation.js";

function makeState() {
    const board = Array.from({ length: 5 }, () =>
        Array.from({ length: 5 }, () => ({ terrain: "empty", bonus: null, debris: null })),
    );
    return {
        board,
        units: [
            { id: "h1", owner: "human", pos: { x: 1, y: 2 }, weapon: "rock", baseWeapon: "rock", swapCooldown: 0, alive: true, effects: [] },
            { id: "h2", owner: "human", pos: { x: 2, y: 2 }, weapon: "paper", baseWeapon: "paper", swapCooldown: 0, alive: true, effects: [] },
            { id: "a1", owner: "ai", pos: { x: 1, y: 1 }, weapon: "scissors", baseWeapon: "scissors", swapCooldown: 0, alive: true, effects: [] },
        ],
        activePlayer: "human",
        turnCounter: { human: 1, ai: 1 },
        rngState: 1,
        phase: "play",
        winner: null,
        selectedUnitId: null,
        uiBusy: false,
        events: [],
        pendingBattle: null,
        pendingScatter: null,
        pendingWeapon: null,
        pendingSwap: null,
        knownWeapons: {},
        extraTurn: null,
        log: [],
    };
}

describe("обмен оружием и последующий бой", () => {
    it("использует новое оружие защищающегося после обмена", () => {
        let state = reducer(makeState(), {
            type: ACTIONS.EXCHANGE_WEAPONS,
            firstId: "h1",
            secondId: "h2",
        });

        expect(state.units.find((u) => u.id === "h1").weapon).toBe("paper");
        state = reducer(state, { type: ACTIONS.ATTACK, attackerId: "a1", defenderId: "h1" });

        const battle = state.events.find((event) => event.type === "BattleResolved");
        expect(battle.defenderWeaponBefore).toBe("paper");
        expect(battle.result).toBe("win");
        expect(state.units.find((u) => u.id === "h1").alive).toBe(false);
    });

    it("обновляет и обратный сценарий: после обмена атакующий проигрывает", () => {
        const initial = makeState();
        initial.units = initial.units.map((unit) =>
            unit.id === "h2" ? { ...unit, weapon: "rock", baseWeapon: "rock" } : unit,
        );
        let state = reducer(initial, {
            type: ACTIONS.EXCHANGE_WEAPONS,
            firstId: "h1",
            secondId: "h2",
        });
        // h1 получает Rock; Scissors атакуют Rock и проигрывают.
        state = reducer(state, { type: ACTIONS.ATTACK, attackerId: "a1", defenderId: "h1" });
        const battle = state.events.find((event) => event.type === "BattleResolved");
        expect(battle.defenderWeaponBefore).toBe("rock");
        expect(battle.result).toBe("lose");
        expect(state.units.find((u) => u.id === "h1").alive).toBe(true);
    });
});


describe("актуальность разведданных об оружии", () => {
    it("не раскрывает оружие видимого врага без разведки", () => {
        const state = makeState();
        state.units = state.units.map((unit) =>
            unit.id === "h1" ? { ...unit, weapon: "paper", baseWeapon: "paper" } : unit,
        );
        state.knownWeapons = {};

        const view = makeObservation(state, "ai");
        expect(view.units.find((unit) => unit.id === "h1").weapon).toBe("unknown");
    });

    it("показывает оружие видимого врага после разведки", () => {
        const state = makeState();
        state.knownWeapons = { "ai:h1": "rock" };
        const view = makeObservation(state, "ai");
        expect(view.units.find((unit) => unit.id === "h1").weapon).toBe("rock");
    });
});


describe("проклятие запрета смены оружия", () => {
    it("блокирует обмен оружием, если проклят хотя бы один союзник", () => {
        const state = makeState();
        state.units = state.units.map((unit) => unit.id === "h1" ? { ...unit, cursed: true } : unit);
        const next = reducer(state, { type: ACTIONS.EXCHANGE_WEAPONS, firstId: "h1", secondId: "h2" });
        expect(next.units.find((u) => u.id === "h1").weapon).toBe("rock");
        expect(next.units.find((u) => u.id === "h2").weapon).toBe("paper");
    });

    it("разрешает подобрать оружие с бонусной клетки, не снимая проклятие", () => {
        const state = makeState();
        state.phase = "weapon";
        state.pendingWeapon = { unitId: "h1", options: ["paper"] };
        state.units = state.units.map((unit) => unit.id === "h1" ? { ...unit, cursed: true } : unit);
        const next = reducer(state, { type: ACTIONS.CHOOSE_BONUS_WEAPON, weapon: "paper" });
        const unit = next.units.find((u) => u.id === "h1");
        expect(unit.weapon).toBe("paper");
        expect(unit.cursed).toBe(true);
    });

    it("не позволяет проклятому юниту выполнить прямую смену оружия", () => {
        const state = makeState();
        state.pendingSwap = { unitId: "h1", ownerId: "human", availableAt: 1 };
        state.units = state.units.map((unit) => unit.id === "h1" ? { ...unit, cursed: true } : unit);
        const next = reducer(state, { type: ACTIONS.SWAP_WEAPON, unitId: "h1", weapon: "paper" });
        expect(next.units.find((u) => u.id === "h1").weapon).toBe("rock");
        expect(next.pendingSwap).not.toBeNull();
    });

    it("не создаёт возможность сменить оружие после победы проклятого юнита", () => {
        const state = makeState();
        state.units = state.units.map((unit) => unit.id === "h1"
            ? { ...unit, weapon: "paper", baseWeapon: "paper", cursed: true }
            : unit.id === "a1" ? { ...unit, weapon: "rock", baseWeapon: "rock" } : unit);
        const next = reducer(state, { type: ACTIONS.ATTACK, attackerId: "h1", defenderId: "a1" });
        expect(next.pendingSwap).toBeNull();
    });
});
