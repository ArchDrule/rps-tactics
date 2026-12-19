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
import { getReachableCells } from "../movement.js";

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

describe("computeRetreat: ровно 1 клетка", () => {
    it("атакующий отскакивает на 1, даже если пришёл с 2 клеток", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            alive: true,
            pos: { x: 3, y: 15 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            alive: true,
            pos: { x: 3, y: 14 },
        };
        const st = { ...s, units: [atk, def] };
        const retreat = computeRetreat(st, atk, def.pos);
        expect(retreat).toEqual({ x: 3, y: 16 });
    });

    it("если клетка отскока занята — остаёмся на месте", () => {
        const s = makeState();
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            alive: true,
            pos: { x: 2, y: 10 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            alive: true,
            pos: { x: 2, y: 9 },
        };
        const blocker = {
            ...s.units[2],
            owner: PLAYER.HUMAN,
            alive: true,
            pos: { x: 2, y: 11 },
        };
        const st = { ...s, units: [atk, def, blocker] };
        const retreat = computeRetreat(st, atk, def.pos);
        expect(retreat).toEqual({ x: 2, y: 10 }); // остался
    });

    it("ничья: отскоки не накладывают юнитов друг на друга", () => {
        const s = makeState();
        // Ставим двух одинаковых юнитов в узком месте, чтобы отскок был
        // вынужденно в одну и ту же клетку.
        const atk = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 0 },
        };
        const def = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 1 },
        };
        const st = { ...s, units: [atk, def] };
        const { units } = applyBattleOutcome(st, atk.id, def.id, null);

        const a = units.find((u) => u.id === atk.id);
        const b = units.find((u) => u.id === def.id);
        expect(a.pos).not.toEqual(b.pos); // не наложились
    });
});

it("MOVE рядом с двумя врагами не застревает в phase battle", () => {
    const s = makeState();
    const human = {
        ...s.units[0],
        owner: PLAYER.HUMAN,
        weapon: "scissors",
        baseWeapon: "scissors",
        alive: true,
        pos: { x: 2, y: 12 },
    };
    const ai1 = {
        ...s.units[1],
        owner: PLAYER.AI,
        weapon: "paper",
        baseWeapon: "paper",
        alive: true,
        pos: { x: 2, y: 10 },
    };
    const ai2 = {
        ...s.units[2],
        owner: PLAYER.AI,
        weapon: "paper",
        baseWeapon: "paper",
        alive: true,
        pos: { x: 3, y: 10 },
    };
    const st = { ...s, units: [human, ai1, ai2], phase: "play" };
    const cell = st.board[11][2];
    if (cell.terrain !== "empty") return;
    const s1 = reducer(st, {
        type: ACTIONS.MOVE,
        unitId: human.id,
        x: 2,
        y: 11,
    });
    expect(s1.phase).toBe("play"); // не 'battle'
    expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(true);
});

it("если клетка отскока — скала, юнит остаётся на месте", () => {
    const s = makeState();
    // Ставим скалу прямо за атакующим.
    s.board[11][2] = { ...s.board[11][2], terrain: "rock" };
    const atk = {
        ...s.units[0],
        owner: PLAYER.HUMAN,
        alive: true,
        pos: { x: 2, y: 10 },
    };
    const def = {
        ...s.units[1],
        owner: PLAYER.AI,
        alive: true,
        pos: { x: 2, y: 9 },
    };
    const st = { ...s, units: [atk, def] };
    expect(computeRetreat(st, atk, def.pos)).toEqual({ x: 2, y: 10 }); // остался
});

it("на краю поля отскок не выводит за границу", () => {
    const s = makeState();
    const atk = {
        ...s.units[0],
        owner: PLAYER.HUMAN,
        alive: true,
        pos: { x: 0, y: 0 },
    };
    const def = {
        ...s.units[1],
        owner: PLAYER.AI,
        alive: true,
        pos: { x: 0, y: 1 },
    };
    const st = { ...s, units: [atk, def] };
    // Атакующий на верхнем краю, отскок «от защитника» — вверх, за край → остаётся.
    expect(computeRetreat(st, atk, def.pos)).toEqual({ x: 0, y: 0 });
});

it("MOVE рядом с двумя врагами не застревает в phase battle (авто-выбор ближайшего)", () => {
    const s = makeState();
    const human = {
        ...s.units[0],
        owner: PLAYER.HUMAN,
        weapon: "scissors",
        baseWeapon: "scissors",
        alive: true,
        pos: { x: 2, y: 12 },
    };
    const ai1 = {
        ...s.units[1],
        owner: PLAYER.AI,
        weapon: "paper",
        baseWeapon: "paper",
        alive: true,
        pos: { x: 2, y: 10 },
    };
    const ai2 = {
        ...s.units[2],
        owner: PLAYER.AI,
        weapon: "paper",
        baseWeapon: "paper",
        alive: true,
        pos: { x: 3, y: 10 },
    };
    const st = { ...s, units: [human, ai1, ai2], phase: "play" };
    const cell = st.board[11][2];
    if (cell.terrain !== "empty") return;

    const s1 = reducer(st, {
        type: ACTIONS.MOVE,
        unitId: human.id,
        x: 2,
        y: 11,
    });
    expect(s1.phase).toBe("play"); // не 'battle'
    expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(true);
});

it("Камень с дистанции 2 по двум врагам (Бумага + Камень) не застревает", () => {
    const s = makeState();
    const human = {
        ...s.units[0],
        owner: PLAYER.HUMAN,
        weapon: "rock",
        baseWeapon: "rock",
        alive: true,
        pos: { x: 3, y: 14 },
    };
    const paper = {
        ...s.units[1],
        owner: PLAYER.AI,
        weapon: "paper",
        baseWeapon: "paper",
        alive: true,
        pos: { x: 3, y: 12 },
    };
    const rock = {
        ...s.units[2],
        owner: PLAYER.AI,
        weapon: "rock",
        baseWeapon: "rock",
        alive: true,
        pos: { x: 4, y: 12 },
    };
    const st = { ...s, units: [human, paper, rock], phase: "play" };
    const s1 = reducer(st, {
        type: ACTIONS.MOVE,
        unitId: human.id,
        x: 3,
        y: 13,
    });
    // Два врага -> phase battle, pendingBattle, боя ещё нет.
    expect(s1.phase).toBe("battle");
    expect(s1.pendingBattle).not.toBeNull();
    expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(false);

    // Игрок выбирает цель (например, Бумагу).
    const s2 = reducer(s1, {
        type: ACTIONS.RESOLVE_BATTLE,
        defenderId: paper.id,
    });
    expect(s2.phase).toBe("battle"); // всё ещё battle, ждём анимацию
    expect(s2.events.some((e) => e.type === "BattleResolved")).toBe(true);

    // Завершаем анимацию.
    const s3 = reducer(s2, { type: ACTIONS.BATTLE_ANIMATED });
    expect(s3.phase).toBe("play");
});

describe("getReachableCells: не проходит сквозь клетку автобоя", () => {
    it("MOVE на (0,2) против врагов на (0,0),(1,0) вызывает бой (BattleResolved + два UnitRetreated)", () => {
        const s = makeState();
        // Чистим прямоугольник, чтобы не зависеть от скал.
        for (let y = 0; y <= 4; y++) {
            for (let x = 0; x <= 2; x++) {
                s.board[y][x] = { terrain: "empty", bonus: null, debris: null };
            }
        }
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 3 },
        };
        const ai1 = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 0 },
        };
        const ai2 = {
            ...s.units[2],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 1, y: 0 },
        };
        const st = { ...s, units: [human, ai1, ai2], phase: "play" };

        const s1 = reducer(st, {
            type: ACTIONS.MOVE,
            unitId: human.id,
            x: 0,
            y: 2,
        });
        expect(s1.phase).toBe("battle");
        expect(s1.events.some((e) => e.type === "BattleResolved")).toBe(false); // ждём выбора

        // Выбираем цель ai1.
        const s2 = reducer(s1, {
            type: ACTIONS.RESOLVE_BATTLE,
            defenderId: ai1.id,
        });
        expect(s2.events.some((e) => e.type === "BattleResolved")).toBe(true);
        expect(
            s2.events.filter((e) => e.type === "UnitRetreated"),
        ).toHaveLength(2); // ничья
    });

    it("getReachableCells: (0,2) достижима, занятые врагами (0,0) и (1,0) — нет", () => {
        const s = makeState();
        for (let y = 0; y <= 4; y++) {
            for (let x = 0; x <= 2; x++) {
                s.board[y][x] = { terrain: "empty", bonus: null, debris: null };
            }
        }
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 3 },
        };
        const ai1 = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 0 },
        };
        const ai2 = {
            ...s.units[2],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 1, y: 0 },
        };
        const st = { ...s, units: [human, ai1, ai2], phase: "play" };

        const reachable = getReachableCells(st, human.id);
        const keys = new Set(reachable.map((c) => `${c.x},${c.y}`));

        expect(keys.has("0,2")).toBe(true); // шаг 1, вход вызовет бой — можно
        expect(keys.has("0,0")).toBe(false); // занята врагом
        expect(keys.has("1,0")).toBe(false); // занята врагом
        // (0,1) НЕ проверяем: она может быть достижима обходным путём,
        // а может нет — зависит от рельефа. Это не контракт функции.
    });

    it("hasLineOfSight: скала между блокирует (прямоугольник)", () => {
        const s = makeState();
        // (0,1) — скала, (0,2)→(0,0) не видно.
        s.board[1][0] = { terrain: "rock", bonus: null, debris: null };
        expect(hasLineOfSight(s.board, { x: 0, y: 2 }, { x: 0, y: 0 })).toBe(
            false,
        );
    });

    it("hasLineOfSight: диагональ (0,2)→(1,0), (0,1) — скала, блокирует", () => {
        const s = makeState();
        s.board[1][0] = { terrain: "rock", bonus: null, debris: null };
        expect(hasLineOfSight(s.board, { x: 0, y: 2 }, { x: 1, y: 0 })).toBe(
            false,
        );
    });

    it("hasLineOfSight: чистая диагональ (0,2)→(1,0) видна", () => {
        const s = makeState();
        for (let y = 0; y <= 2; y++) {
            for (let x = 0; x <= 1; x++) {
                s.board[y][x] = { terrain: "empty", bonus: null, debris: null };
            }
        }
        expect(hasLineOfSight(s.board, { x: 0, y: 2 }, { x: 1, y: 0 })).toBe(
            true,
        );
    });
});

describe("MOVE: Камень против двух врагов на дистанции 2", () => {
    it("бой происходит (events содержат BattleResolved), а не «свободный вход»", () => {
        const s = makeState();
        for (let y = 0; y <= 4; y++) {
            for (let x = 0; x <= 2; x++) {
                s.board[y][x] = { terrain: "empty", bonus: null, debris: null };
            }
        }
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 3 },
        };
        const ai1 = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 0 },
        };
        const ai2 = {
            ...s.units[2],
            owner: PLAYER.AI,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 1, y: 0 },
        };
        const st = { ...s, units: [human, ai1, ai2], phase: "play" };

        const s1 = reducer(st, {
            type: ACTIONS.MOVE,
            unitId: human.id,
            x: 0,
            y: 2,
        });

        expect(s1.phase).toBe("battle");

        // Выбираем цель ai1.
        const s2 = reducer(s1, {
            type: ACTIONS.RESOLVE_BATTLE,
            defenderId: ai1.id,
        });
        expect(s2.events.some((e) => e.type === "BattleResolved")).toBe(true);
        // Ничья (Камень vs Камень) → оба отскочили.
        expect(s2.events.some((e) => e.type === "UnitRetreated")).toBe(true);

        const s3 = reducer(s2, { type: ACTIONS.BATTLE_ANIMATED });
        expect(s3.phase).toBe("play");
    });
});

describe("автоматическое завершение хода", () => {
    it("MOVE без боя переключает ход на ИИ", () => {
        const s = makeState();
        const human = {
            ...s.units.find((u) => u.owner === PLAYER.HUMAN),
            pos: { x: 2, y: 15 },
        };
        const st = { ...s, units: [human], phase: "play" };
        const target = getReachableCells(st, human.id)[0];
        const s1 = reducer(st, {
            type: ACTIONS.MOVE,
            unitId: human.id,
            x: target.x,
            y: target.y,
        });
        expect(s1.activePlayer).toBe(PLAYER.AI);
        expect(s1.selectedUnitId).toBeNull();
    });

    it("MOVE с автобоем тоже переключает ход на ИИ", () => {
        const s = makeState();
        for (let y = 0; y <= 4; y++)
            for (let x = 0; x <= 2; x++)
                s.board[y][x] = { terrain: "empty", bonus: null, debris: null };
        const human = {
            ...s.units[0],
            owner: PLAYER.HUMAN,
            weapon: "rock",
            baseWeapon: "rock",
            alive: true,
            pos: { x: 0, y: 3 },
        };
        const ai = {
            ...s.units[1],
            owner: PLAYER.AI,
            weapon: "scissors",
            baseWeapon: "scissors",
            alive: true,
            pos: { x: 0, y: 1 },
        };
        const st = { ...s, units: [human, ai], phase: "play" };
        const s1 = reducer(st, {
            type: ACTIONS.MOVE,
            unitId: human.id,
            x: 0,
            y: 2,
        });
        expect(s1.phase).toBe("battle");
        const s2 = reducer(s1, { type: ACTIONS.BATTLE_ANIMATED });
        expect(s2.phase).toBe("play");
        expect(s2.activePlayer).toBe(PLAYER.AI);
    });

    it("SELECT_UNIT не завершает ход", () => {
        const s = makeState();
        const human = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const s1 = reducer(
            { ...s, phase: "play" },
            { type: ACTIONS.SELECT_UNIT, unitId: human.id },
        );
        expect(s1.activePlayer).toBe(PLAYER.HUMAN);
    });
});

describe("автобой только при намеренном входе в радиус", () => {
    it("не запускает повторный бой, если враг уже был в радиусе до шага", () => {
        const s = makeState("no-chain");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "rock";
        defender.weapon = "rock";
        attacker.pos = { x: 2, y: 5 };
        defender.pos = { x: 4, y: 5 };
        const moved = { ...attacker.pos, x: 3 };
        const next = { ...s, units: s.units.map((u) => u.id === attacker.id ? { ...u, pos: moved } : u) };
        expect(findAutoBattleTargets(next, attacker.id, attacker.pos).targets).toEqual([]);
    });

    it("запускает бой, когда юнит сам входит в радиус атаки", () => {
        const s = makeState("enter-range");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "rock";
        attacker.pos = { x: 1, y: 5 };
        defender.pos = { x: 4, y: 5 };
        const next = { ...s, units: s.units.map((u) => u.id === attacker.id ? { ...u, pos: { x: 2, y: 5 } } : u) };
        expect(findAutoBattleTargets(next, attacker.id, attacker.pos).targets).toContain(defender.id);
    });

    it("Камень может выбрать соседнюю клетку рядом с врагом", () => {
        const s = makeState("rock-adjacent");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "rock";
        attacker.pos = { x: 2, y: 5 };
        defender.pos = { x: 4, y: 5 };
        const cells = getReachableCells(s, attacker.id);
        expect(cells.some((c) => c.x === 3 && c.y === 5)).toBe(true);
    });
});

describe("бой при намеренном входе в зону поражения противника", () => {
    it("начинает бой, когда юнит входит в дальность атаки врага, даже если сам уже мог атаковать", () => {
        const s = makeState("enter-enemy-threat-range");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "rock"; // дальность 2
        defender.weapon = "paper"; // дальность 1
        attacker.pos = { x: 1, y: 5 };
        defender.pos = { x: 3, y: 5 };
        const fromPos = { ...attacker.pos };
        const next = { ...s, units: s.units.map((u) => u.id === attacker.id ? { ...u, pos: { x: 2, y: 5 } } : u) };
        expect(findAutoBattleTargets(next, attacker.id, fromPos).targets).toContain(defender.id);
    });

    it("начинает бой, когда юнит входит в свою дальность атаки", () => {
        const s = makeState("enter-own-attack-range");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "paper";
        defender.weapon = "rock";
        attacker.pos = { x: 1, y: 5 };
        defender.pos = { x: 3, y: 5 };
        const fromPos = { ...attacker.pos };
        const next = { ...s, units: s.units.map((u) => u.id === attacker.id ? { ...u, pos: { x: 2, y: 5 } } : u) };
        expect(findAutoBattleTargets(next, attacker.id, fromPos).targets).toContain(defender.id);
    });

    it("не запускает бой, если перемещение не пересекло ни одну границу зоны атаки", () => {
        const s = makeState("already-inside-threat");
        const attacker = s.units.find((u) => u.owner === PLAYER.HUMAN);
        const defender = s.units.find((u) => u.owner === PLAYER.AI);
        s.board = s.board.map((row) => row.map(() => ({ terrain: "empty", bonus: null, debris: null })));
        attacker.weapon = "rock";
        defender.weapon = "rock";
        attacker.pos = { x: 1, y: 5 };
        defender.pos = { x: 3, y: 5 };
        const fromPos = { ...attacker.pos };
        const next = { ...s, units: s.units.map((u) => u.id === attacker.id ? { ...u, pos: { x: 2, y: 5 } } : u) };
        expect(findAutoBattleTargets(next, attacker.id, fromPos).targets).toEqual([]);
    });
});
