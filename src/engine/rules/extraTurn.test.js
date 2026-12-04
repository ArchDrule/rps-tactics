import { describe, it, expect } from "vitest";
import { reducer, ACTIONS } from "../reducer.js";
import { createInitialState } from "../state.js";
import { generateBoard } from "../generation/map.js";
import { makeSeed } from "../rng.js";
import { MAP_PRESETS, PLAYER, RULES } from "../constants.js";

const makeState = () => {
    const { board, rngState } = generateBoard(
        makeSeed("extra"),
        MAP_PRESETS.standard,
    );
    return { ...createInitialState(board, rngState), phase: "play" };
};

describe("доп. ход Ножниц", () => {
    it("победа Ножниц не завершает ход (extraTurn)", () => {
        const s = makeState();
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 2, y: 10 },
        };
        const ai = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "paper",
            baseWeapon: "paper",
            alive: true,
            pos: { x: 2, y: 9 },
        };
        const st = { ...s, units: [human, ai] };
        const s1 = reducer(st, {
            type: ACTIONS.ATTACK,
            attackerId: human.id,
            defenderId: ai.id,
        });
        expect(s1.activePlayer).toBe(PLAYER.HUMAN);
        expect(s1.extraTurn?.unitId).toBe(human.id);
    });

    it("победа Камня завершает ход", () => {
        const s = makeState();
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 2, y: 10 },
        };
        const ai = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 2, y: 9 },
        };
        const st = { ...s, units: [human, ai] };
        const s1 = reducer(st, {
            type: ACTIONS.ATTACK,
            attackerId: human.id,
            defenderId: ai.id,
        });
        expect(s1.activePlayer).toBe(PLAYER.AI);
        expect(s1.extraTurn).toBeNull();
    });

    it("ничья не даёт доп. ход", () => {
        const s = makeState();
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 2, y: 10 },
        };
        const ai = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 2, y: 9 },
        };
        const st = { ...s, units: [human, ai] };
        const s1 = reducer(st, {
            type: ACTIONS.ATTACK,
            attackerId: human.id,
            defenderId: ai.id,
        });
        expect(s1.activePlayer).toBe(PLAYER.AI);
        expect(s1.extraTurn).toBeNull();
    });
});
