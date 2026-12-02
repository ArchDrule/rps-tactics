import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Board from "./Board.jsx";
import { generateBoard } from "../../engine/generation/map.js";
import { makeSeed } from "../../engine/rng.js";
import { MAP_PRESETS } from "../../engine/constants.js";

describe("<Board />", () => {
    const preset = MAP_PRESETS.standard;
    const { board } = generateBoard(makeSeed("ui"), preset);
    const view = { board, units: [], selectedUnitId: null, visible: new Set() };
    const html = renderToStaticMarkup(createElement(Board, { view }));
    const count = (needle) => html.split(needle).length - 1;

    it("рисует cols × rows клеток", () => {
        expect(count('class="cell ')).toBe(preset.cols * preset.rows);
    });

    it("число скал на экране равно числу скал в данных", () => {
        const rocks = board.flat().filter((c) => c.terrain === "rock").length;
        expect(count("cell--rock")).toBe(rocks);
    });

    it("бонус не рисуется в тумане", () => {
        const bonuses = board.flat().filter((c) => c.bonus).length;
        expect(bonuses).toBeGreaterThan(0); // на seed 'ui' бонусы есть
        // view с пустым visible → всё в тумане → бонусов на экране 0.
        const html = renderToStaticMarkup(
            createElement(Board, {
                view: {
                    board,
                    units: [],
                    selectedUnitId: null,
                    visible: new Set(),
                },
            }),
        );
        expect(html.split("cell__bonus").length - 1).toBe(0);
    });

    it("бонус рисуется, если клетка видима", () => {
        const bonusCell = board
            .flatMap((row, y) => row.map((c, x) => ({ c, x, y })))
            .find(({ c }) => c.bonus);
        if (!bonusCell) return; // на всякий случай
        // Помечаем видимой только клетку с бонусом.
        const visible = new Set([`${bonusCell.x},${bonusCell.y}`]);
        const html = renderToStaticMarkup(
            createElement(Board, {
                view: { board, units: [], selectedUnitId: null, visible },
            }),
        );
        expect(html.split("cell__bonus").length - 1).toBe(1);
    });

    it("передаёт число столбцов в CSS-переменную", () => {
        expect(html).toContain(`--cols:${preset.cols}`);
    });

    it("рисует юнитов из view.units", () => {
        const unit = {
            id: "h1",
            owner: "human",
            pos: { x: 0, y: preset.rows - 1 },
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
        };
        const htmlWithUnit = renderToStaticMarkup(
            createElement(Board, { view: { ...view, units: [unit] } }),
        );
        expect(htmlWithUnit).toContain("cell__unit--human");
    });
});
