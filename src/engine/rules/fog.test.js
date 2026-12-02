import { describe, it, expect } from "vitest";
import { getVisibleCells } from "./fog.js";
import { makeObservation } from "../observation.js";
import { createInitialState } from "../state.js";
import { generateBoard } from "../generation/map.js";
import { makeSeed } from "../rng.js";
import { MAP_PRESETS, PLAYER } from "../constants.js";

const makeState = (seed = "fog") => {
    const { board, rngState } = generateBoard(
        makeSeed(seed),
        MAP_PRESETS.standard,
    );
    return { ...createInitialState(board, rngState), phase: "play" };
};

describe("fog", () => {
    it("стартовая зона игрока видна всегда", () => {
        const s = makeState();
        const visible = getVisibleCells(s, PLAYER.HUMAN);
        // Нижние 6 рядов (rows-6..rows-1) — все видимы.
        const rows = s.board.length;
        for (let y = rows - 6; y < rows; y++) {
            for (let x = 0; x < s.board[0].length; x++) {
                expect(visible.has(`${x},${y}`)).toBe(true);
            }
        }
    });

    it("скалы видны всегда", () => {
        const s = makeState();
        const visible = getVisibleCells(s, PLAYER.HUMAN);
        s.board.forEach((row, y) =>
            row.forEach((cell, x) => {
                if (cell.terrain === "rock")
                    expect(visible.has(`${x},${y}`)).toBe(true);
            }),
        );
    });

    it("нейтраль вне радиуса обзора не видна", () => {
        const s = makeState();
        const visible = getVisibleCells(s, PLAYER.HUMAN);
        // Верхняя строка (0) — зона ИИ, не видна (если нет юнита рядом).
        expect(visible.has("0,0")).toBe(false);
    });

    it("Observation скрывает невидимых врагов и их оружие", () => {
        const s = makeState();
        const view = makeObservation(s, PLAYER.HUMAN);
        view.units.forEach((u) => {
            if (u.owner === PLAYER.AI) {
                expect(u.weapon).toBe("unknown");
            }
        });
    });

    it("Observation не содержит rngState (нет утечки)", () => {
        const s = makeState();
        const view = makeObservation(s, PLAYER.HUMAN);
        expect(view.rngState).toBeUndefined();
        expect(view.pendingBattle).toBeUndefined();
    });
});
