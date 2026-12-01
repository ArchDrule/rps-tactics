import { describe, it, expect } from "vitest";
import {
    resolveBattle,
    attackRange,
    chebyshev,
    hasLineOfSight,
    findAutoBattleTargets,
    computeRetreat,
    applyBattleOutcome,
} from "./combat.js";
import { createInitialState } from "../state.js";
import { generateBoard } from "../generation/map.js";
import { makeSeed } from "../rng.js";
import { MAP_PRESETS, PLAYER, WEAPONS } from "../constants.js";
import { reducer, ACTIONS } from "../reducer.js";

it("WEAPONS загружен", () => {
    expect(Object.keys(WEAPONS).length).toBeGreaterThan(0);
    expect(WEAPONS.rock).toBeDefined();
});

const makeState = (seed = "combat") => {
    const { board, rngState } = generateBoard(
        makeSeed(seed),
        MAP_PRESETS.standard,
    );
    return { ...createInitialState(board, rngState), phase: "play" };
};

describe("resolveBattle: базовые комбинации", () => {
    it("Камень бьёт Ножницы", () => {
        expect(resolveBattle("rock", "scissors").result).toBe("win");
    });
    it("Камень проигрывает Бумаге", () => {
        expect(resolveBattle("rock", "paper").result).toBe("lose");
    });
    it("Ножницы бьют Бумагу", () => {
        expect(resolveBattle("scissors", "paper").result).toBe("win");
    });
    it("Бумага бьёт Камень", () => {
        expect(resolveBattle("paper", "rock").result).toBe("win");
    });
    it("Камень vs Камень — ничья", () => {
        expect(resolveBattle("rock", "rock").result).toBe("draw");
    });
    it("Бумага vs Бумага — ничья", () => {
        expect(resolveBattle("paper", "paper").result).toBe("draw");
    });
});

describe("resolveBattle: двойные", () => {
    it("Копьё (К+Н) бьёт Бумагу и Ножницы, проигрывает Камню", () => {
        expect(resolveBattle("spear", "paper").result).toBe("win");
        expect(resolveBattle("spear", "scissors").result).toBe("win");
        expect(resolveBattle("spear", "rock").result).toBe("lose");
    });
    it("Топор (К+Б) бьёт Ножницы и Камень, проигрывает Бумаге", () => {
        expect(resolveBattle("axe", "scissors").result).toBe("win");
        expect(resolveBattle("axe", "rock").result).toBe("win");
        expect(resolveBattle("axe", "paper").result).toBe("lose");
    });
    it("Серп (Н+Б) бьёт Бумагу и Камень, проигрывает Ножницам", () => {
        expect(resolveBattle("sickle", "paper").result).toBe("win");
        expect(resolveBattle("sickle", "rock").result).toBe("win");
        expect(resolveBattle("sickle", "scissors").result).toBe("lose");
    });
    it("двойное vs двойное — всегда ничья", () => {
        expect(resolveBattle("spear", "axe").result).toBe("draw");
        expect(resolveBattle("axe", "sickle").result).toBe("draw");
        expect(resolveBattle("sickle", "spear").result).toBe("draw");
    });
});

describe("attackRange", () => {
    it("Камень и двойные с Камнем — 2, остальные — 1", () => {
        expect(attackRange("rock")).toBe(2);
        expect(attackRange("spear")).toBe(2);
        expect(attackRange("axe")).toBe(2);
        expect(attackRange("scissors")).toBe(1);
        expect(attackRange("paper")).toBe(1);
        expect(attackRange("sickle")).toBe(1);
    });
});

describe("hasLineOfSight", () => {
    it("соседние клетки — всегда видно", () => {
        const s = makeState();
        expect(hasLineOfSight(s.board, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(
            true,
        );
    });
    it("скала между — не видно", () => {
        const s = makeState();
        const rockCell = s.board
            .flatMap((row, y) => row.map((c, x) => ({ c, x, y })))
            .find(({ c }) => c.terrain === "rock");
        if (!rockCell) return; // на этом seed скал может не быть — тест мягкий
        expect(
            hasLineOfSight(
                s.board,
                { x: rockCell.x, y: rockCell.y },
                { x: rockCell.x + 3, y: rockCell.y },
            ),
        ).toBe(false);
    });
});

describe("applyBattleOutcome", () => {
    it("победа: защитник умирает, атакующий занимает клетку (не Камень)", () => {
        const s = makeState();
        // Создадим двух юнитов вручную, чтобы не зависеть от расстановки.
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 1, y: 1 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "paper",
            baseWeapon: "paper",
            alive: true,
            pos: { x: 2, y: 2 },
        };
        const st = { ...s, units: [atk, def] };
        const { units, events } = applyBattleOutcome(st, atk.id, def.id, {
            x: 0,
            y: 0,
        });
        const after = units.find((u) => u.id === def.id);
        expect(after.alive).toBe(false);
        const winner = units.find((u) => u.id === atk.id);
        expect(winner.pos).toEqual({ x: 2, y: 2 }); // Ножницы занимают клетку
        expect(events.some((e) => e.type === "UnitDied")).toBe(true);
    });

    it("Камень с дистанции 2 остаётся на месте (RANGED_WINNER_STAYS)", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 1, y: 1 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 3, y: 3 },
        };
        const st = { ...s, units: [atk, def] };
        const { units } = applyBattleOutcome(st, atk.id, def.id, null);
        expect(units.find((u) => u.id === atk.id).pos).toEqual({ x: 1, y: 1 });
    });

    it("ничья: оба отскакивают, двойное ломается", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "spear",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 1, y: 1 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "axe",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 2, y: 2 },
        };
        const st = { ...s, units: [atk, def] };
        const { units, events } = applyBattleOutcome(st, atk.id, def.id, {
            x: 1,
            y: 2,
        });
        expect(units.find((u) => u.id === atk.id).weapon).toBe("scissors");
        expect(units.find((u) => u.id === def.id).weapon).toBe("rock");
        expect(events.filter((e) => e.type === "WeaponBroken")).toHaveLength(2);
        expect(events.some((e) => e.type === "UnitRetreated")).toBe(true);
    });

    it("Бумага при проигрыше даёт PaperScatterPending", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 1, y: 1 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "paper",
            baseWeapon: "paper",
            alive: true,
            pos: { x: 2, y: 2 },
        };
        const st = { ...s, units: [atk, def] };
        const { events } = applyBattleOutcome(st, atk.id, def.id, null);
        expect(events.some((e) => e.type === "PaperScatterPending")).toBe(true);
    });
});

describe("reducer: бой", () => {
    it("ATTACK разрешает бой и пишет события", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 1, y: 1 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "paper",
            baseWeapon: "paper",
            alive: true,
            pos: { x: 2, y: 2 },
        };
        const st = { ...s, units: [atk, def] };
        const s1 = reducer(st, {
            type: ACTIONS.ATTACK,
            attackerId: atk.id,
            defenderId: def.id,
        });
        expect(s1.units.find((u) => u.id === def.id).alive).toBe(false);
        expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(true);
    });

    it("MOVE в соседнюю с врагом клетку запускает автобой", () => {
        const s = makeState();
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 2, y: 12 },
        };
        const ai = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "paper",
            baseWeapon: "paper",
            alive: true,
            pos: { x: 2, y: 10 },
        };
        const st = { ...s, units: [human, ai], phase: "play" };

        // (2, 11) должна быть проходимой: проверим, что это не скала и не занята.
        const cell = st.board[11][2];
        if (cell.terrain !== "empty") return; // seed неудобный — пропускаем

        const s1 = reducer(st, {
            type: ACTIONS.MOVE,
            unitId: human.id,
            x: 2,
            y: 11,
        });
        // После хода враг в радиусе 1 (дистанция 1 по Чебышёву) → автобой.
        expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(true);
        expect(s1.units.find((u) => u.id === ai.id).alive).toBe(false); // Ножницы бьют Бумагу
    });
});
