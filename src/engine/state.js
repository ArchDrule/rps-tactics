import { RULES, DEPLOY_POOL, PLAYER } from "./constants.js";
import { nextInt, shuffle } from "./rng.js";
import { getZone, ZONE } from "./zones.js";

// Создание стартового состояния и расстановка юнитов.

const keyOf = (p) => `${p.x},${p.y}`;

/** Собирает пул оружия по DEPLOY_POOL и перемешивает по seed. */
function buildWeaponPool(rngState) {
    const pool = [];
    for (const [id, count] of Object.entries(DEPLOY_POOL)) {
        for (let i = 0; i < count; i++) pool.push(id);
    }
    // На всякий случай добиваем/обрезаем до RULES.UNITS_PER_PLAYER.
    while (pool.length < RULES.UNITS_PER_PLAYER) pool.push("rock");
    pool.length = RULES.UNITS_PER_PLAYER;
    return shuffle(rngState, pool);
}

/** Свободные клетки зоны игрока (без скал и занятых). */
function freeCellsInZone(board, zone, taken) {
    const cells = [];
    board.forEach((row, y) =>
        row.forEach((cell, x) => {
            if (
                getZone(y, board.length) === zone &&
                cell.terrain === "empty" &&
                !taken.has(keyOf({ x, y }))
            ) {
                cells.push({ x, y });
            }
        }),
    );
    return cells;
}

/** Расставляет UNITS_PER_PLAYER юнитов в зоне игрока по seed. */
function deployUnits(board, owner, zone, rngState, idPrefix) {
    let s = rngState;
    const taken = new Set();

    let weapons;
    [weapons, s] = buildWeaponPool(s);

    let cells;
    [cells, s] = shuffle(s, freeCellsInZone(board, zone, taken));

    const units = [];
    for (let i = 0; i < RULES.UNITS_PER_PLAYER && i < cells.length; i++) {
        const pos = cells[i];
        taken.add(keyOf(pos));
        const weapon = weapons[i];
        units.push({
            id: `${idPrefix}${i + 1}`,
            owner,
            pos,
            weapon,
            baseWeapon: weapon,
            swapCooldown: 0,
            alive: true,
            effects: [],
        });
    }
    return [units, s];
}

/**
 * Создаёт стартовое состояние из готовой доски и rngState (после generateBoard).
 * @param {import('./types.js').Cell[][]} board
 * @param {number} rngState
 * @returns {import('./types.js').GameState}
 */
export function createInitialState(board, rngState) {
    let s = rngState;

    let humanUnits;
    [humanUnits, s] = deployUnits(board, PLAYER.HUMAN, ZONE.HUMAN, s, "h");
    let aiUnits;
    [aiUnits, s] = deployUnits(board, PLAYER.AI, ZONE.AI, s, "a");

    return {
        board,
        units: [...humanUnits, ...aiUnits],
        activePlayer: PLAYER.HUMAN,
        turnCounter: { [PLAYER.HUMAN]: 1, [PLAYER.AI]: 1 },
        rngState: s,
        phase: "deploy", // модалка расстановки переведёт в 'play' по подтверждению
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

/** Утилита для тестов и отладки: юнит по id. */
export function findUnit(state, id) {
    return state.units.find((u) => u.id === id) || null;
}

/** Юнит, стоящий на клетке (или null). */
export function unitAt(state, x, y) {
    return (
        state.units.find((u) => u.alive && u.pos.x === x && u.pos.y === y) ||
        null
    );
}

/**
 * Перемешивает оружие юнитов игрока по seed (для кнопки «Перегенерировать»).
 * Возвращает [units, newRngState]. Позиции не меняются.
 */
export function randomizeHumanWeapons(state) {
    let s = state.rngState;
    const human = state.units.filter((u) => u.owner === PLAYER.HUMAN);
    const weapons = human.map((u) => u.baseWeapon);
    let shuffled;
    [shuffled, s] = shuffle(s, weapons);

    let i = 0;
    const units = state.units.map((u) => {
        if (u.owner !== PLAYER.HUMAN) return u;
        const w = shuffled[i++];
        return { ...u, weapon: w, baseWeapon: w };
    });
    return [units, s];
}
