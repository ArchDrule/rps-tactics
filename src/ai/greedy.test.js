import { describe, it, expect } from "vitest";
import { chooseAiAction } from "./greedy.js";
import { createInitialState } from "../engine/state.js";
import { generateBoard } from "../engine/generation/map.js";
import { makeSeed } from "../engine/rng.js";
import { MAP_PRESETS, PLAYER } from "../engine/constants.js";
import { makeObservation } from "../engine/observation.js";

describe("chooseAiAction", () => {
    it("возвращает действие и новый rngState", () => {
        const { board, rngState } = generateBoard(
            makeSeed("ai"),
            MAP_PRESETS.standard,
        );
        const s = {
            ...createInitialState(board, rngState),
            phase: "play",
            activePlayer: PLAYER.AI,
        };
        const view = makeObservation(s, PLAYER.AI);
        const [action, newRng] = chooseAiAction(view, s.rngState);
        expect(action).toBeDefined();
        expect(typeof newRng).toBe("number");
        expect(newRng).not.toBe(s.rngState); // шум потратил случайность
    });

    it("детерминирован по rngState", () => {
        const { board, rngState } = generateBoard(
            makeSeed("ai2"),
            MAP_PRESETS.standard,
        );
        const s = {
            ...createInitialState(board, rngState),
            phase: "play",
            activePlayer: PLAYER.AI,
        };
        const view = makeObservation(s, PLAYER.AI);
        const [a1] = chooseAiAction(view, s.rngState);
        const [a2] = chooseAiAction(view, s.rngState);
        expect(a1).toEqual(a2);
    });

    it("при отсутствии видимых врагов двигается к краю противника", () => {
        const { board, rngState } = generateBoard(
            makeSeed("ai3"),
            MAP_PRESETS.standard,
        );
        const s = {
            ...createInitialState(board, rngState),
            phase: "play",
            activePlayer: PLAYER.AI,
        };
        // Уберём всех людей, чтобы ИИ не видел врагов.
        s.units = s.units.filter((u) => u.owner === PLAYER.AI);
        const view = makeObservation(s, PLAYER.AI);
        const [action] = chooseAiAction(view, s.rngState);
        expect(action.type).toBe("MOVE");
    });
});
