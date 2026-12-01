import { describe, it, expect } from "vitest";
import { createInitialState, randomizeHumanWeapons } from "./state.js";
import { reducer, ACTIONS } from "./reducer.js";
import { generateBoard } from "./generation/map.js";
import { makeSeed } from "./rng.js";
import { MAP_PRESETS, PLAYER, BASE_WEAPON_IDS } from "./constants.js";

const makeState = (seed = "deploy") => {
    const { board, rngState } = generateBoard(
        makeSeed(seed),
        MAP_PRESETS.standard,
    );
    return createInitialState(board, rngState);
};

describe("deploy", () => {
    it("стартует в фазе deploy", () => {
        expect(makeState().phase).toBe("deploy");
    });

    it("SET_UNIT_WEAPON меняет оружие юнита игрока", () => {
        const s = makeState();
        const unit = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const s1 = reducer(s, {
            type: ACTIONS.SET_UNIT_WEAPON,
            unitId: unit.id,
            weapon: "paper",
        });
        const after = s1.units.find((u) => u.id === unit.id);
        expect(after.weapon).toBe("paper");
        expect(after.baseWeapon).toBe("paper");
    });

    it("SET_UNIT_WEAPON игнорирует чужого юнита и двойное оружие", () => {
        const s = makeState();
        const enemy = s.units.find((u) => u.owner === PLAYER.AI);
        const s1 = reducer(s, {
            type: ACTIONS.SET_UNIT_WEAPON,
            unitId: enemy.id,
            weapon: "paper",
        });
        expect(s1).toBe(s);

        const own = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const s2 = reducer(s, {
            type: ACTIONS.SET_UNIT_WEAPON,
            unitId: own.id,
            weapon: "spear", // двойное — запрещено при расстановке
        });
        expect(s2).toBe(s);
    });

    it("SET_UNIT_WEAPON не работает в фазе play", () => {
        const s = makeState();
        const s1 = reducer(s, { type: ACTIONS.CONFIRM_DEPLOY });
        const unit = s1.units.find((u) => u.owner === PLAYER.HUMAN);
        const s2 = reducer(s1, {
            type: ACTIONS.SET_UNIT_WEAPON,
            unitId: unit.id,
            weapon: "rock",
        });
        expect(s2).toBe(s1);
    });

    it("CONFIRM_DEPLOY переводит в play и очищает выбор", () => {
        const s = makeState();
        const s1 = reducer(s, { type: ACTIONS.CONFIRM_DEPLOY });
        expect(s1.phase).toBe("play");
        expect(s1.selectedUnitId).toBeNull();
        expect(s1.events.some((e) => e.type === "DeployConfirmed")).toBe(true);
    });

    it("CONFIRM_DEPLOY из play игнорируется", () => {
        const s = { ...makeState(), phase: "play" };
        expect(reducer(s, { type: ACTIONS.CONFIRM_DEPLOY })).toBe(s);
    });

    it("RANDOMIZE_DEPLOY перемешивает оружие и продвигает rngState", () => {
        const s = makeState();
        const s1 = reducer(s, { type: ACTIONS.RANDOMIZE_DEPLOY });
        expect(s1.rngState).not.toBe(s.rngState);
        // набор оружия сохраняется
        const before = s.units
            .filter((u) => u.owner === PLAYER.HUMAN)
            .map((u) => u.baseWeapon)
            .sort();
        const after = s1.units
            .filter((u) => u.owner === PLAYER.HUMAN)
            .map((u) => u.baseWeapon)
            .sort();
        expect(after).toEqual(before);
    });

    it("randomizeHumanWeapons не трогает юнитов ИИ и позиции", () => {
        const s = makeState();
        const [units] = randomizeHumanWeapons(s);
        s.units.forEach((orig, i) => {
            expect(units[i].pos).toEqual(orig.pos);
            if (orig.owner === PLAYER.AI)
                expect(units[i].weapon).toBe(orig.weapon);
        });
    });

    it("все базовые типы доступны для выбора", () => {
        expect(new Set(BASE_WEAPON_IDS)).toEqual(
            new Set(["rock", "scissors", "paper"]),
        );
    });
});
