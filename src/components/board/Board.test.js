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


describe("обозначение проклятия", () => {
    it("добавляет юниту пурпурный класс проклятия", () => {
        const unit = { id: "h1", owner: "human", pos: { x: 0, y: preset.rows - 1 }, weapon: "rock", alive: true, cursed: true };
        const html = renderToStaticMarkup(createElement(Board, { view: { ...view, units: [unit] } }));
        expect(html).toContain("cell__unit--cursed");
        expect(html).toContain("Перманентное проклятие");
    });
});


describe("визуальные маркеры бонусов", () => {
    const bonusBoard = generateBoard(makeSeed("bonus-ui"), MAP_PRESETS.standard).board;
    const renderUnit = (unit, turnCounter = { human: 1, ai: 1 }) =>
        renderToStaticMarkup(createElement(Board, {
            view: { board: bonusBoard, units: [unit], selectedUnitId: null, visible: new Set(), turnCounter },
        }));

    it("показывает белую обводку наёмника и оставшееся число ходов", () => {
        const unit = {
            id: "m1", owner: "human", pos: { x: 0, y: preset.rows - 1 },
            weapon: "rock", alive: true, mercenary: true, expiresAt: 5,
        };
        const html = renderUnit(unit, { human: 1, ai: 1 });
        expect(html).toContain("cell__unit--mercenary");
        expect(html).toContain("осталось ходов — 3");
    });

    it("показывает зелёную обводку для двойного оружия", () => {
        const unit = {
            id: "h1", owner: "human", pos: { x: 0, y: preset.rows - 1 },
            weapon: "spear", alive: true,
        };
        expect(renderUnit(unit)).toContain("cell__unit--double-weapon");
    });

    it("убирает маркер двойного оружия после его поломки", () => {
        const unit = {
            id: "h1", owner: "human", pos: { x: 0, y: preset.rows - 1 },
            weapon: "rock", alive: true,
        };
        expect(renderUnit(unit)).not.toContain("cell__unit--double-weapon");
    });
});
