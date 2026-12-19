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

describe("владелец и исполнитель дополнительного хода", () => {
    it("передаёт дополнительный ход владельцу победивших Ножниц ИИ", () => {
        const s = makeState();
        const human = { ...s.units[0], owner: PLAYER.HUMAN, weapon: "paper", baseWeapon: "paper", alive: true, pos: { x: 2, y: 10 } };
        const ai = { ...s.units[1], owner: PLAYER.AI, weapon: "scissors", baseWeapon: "scissors", alive: true, pos: { x: 2, y: 9 } };
        const otherHuman = { ...s.units[2], owner: PLAYER.HUMAN, weapon: "rock", baseWeapon: "rock", alive: true, pos: { x: 5, y: 10 } };
        const st = { ...s, activePlayer: PLAYER.HUMAN, units: [human, ai, otherHuman] };
        const next = reducer(st, { type: ACTIONS.ATTACK, attackerId: human.id, defenderId: ai.id });
        expect(next.activePlayer).toBe(PLAYER.AI);
        expect(next.extraTurn?.unitId).toBe(ai.id);
        expect(next.extraTurn?.ownerId).toBe(PLAYER.AI);
        expect(reducer({ ...next, phase: "play" }, { type: ACTIONS.SELECT_UNIT, unitId: otherHuman.id })).toBe(next);
    });

    it("не позволяет другому своему юниту выполнить дополнительный ход", () => {
        const s = makeState();
        const scissors = { ...s.units[0], owner: PLAYER.HUMAN, weapon: "scissors", baseWeapon: "scissors", alive: true, pos: { x: 2, y: 10 } };
        const other = { ...s.units[1], owner: PLAYER.HUMAN, weapon: "rock", baseWeapon: "rock", alive: true, pos: { x: 5, y: 10 } };
        const st = { ...s, activePlayer: PLAYER.HUMAN, units: [scissors, other], extraTurn: { unitId: scissors.id, ownerId: PLAYER.HUMAN, chain: 1 } };
        expect(reducer(st, { type: ACTIONS.SELECT_UNIT, unitId: other.id })).toBe(st);
        expect(reducer(st, { type: ACTIONS.MOVE, unitId: other.id, x: 5, y: 9 })).toBe(st);
    });
});
