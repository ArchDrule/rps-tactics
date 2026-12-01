import { WEAPONS, RULES, BASE } from "../constants.js";
import { inBounds } from "../grid.js";

// Чистые функции боя. Без React, без мутаций состояния.
// Все проверки идут через WEAPONS (данные), а не if-цепочки.

/**
 * Разрешает бой между двумя оружиями.
 * @returns {{ result: 'win' | 'lose' | 'draw', winnerWeapon: string | null, loserWeapon: string | null, reason: string }}
 */
export function resolveBattle(attackerWeaponId, defenderWeaponId) {
    console.log("WEAPONS keys:", Object.keys(WEAPONS || {}));
    const a = WEAPONS[attackerWeaponId];
    const d = WEAPONS[defenderWeaponId];
    if (!a || !d) {
        throw new Error(
            `Unknown weapon: ${attackerWeaponId} vs ${defenderWeaponId}`,
        );
    }

    // 1. Двойное vs двойное — всегда ничья.
    if (a.kind === "double" && d.kind === "double") {
        return {
            result: "draw",
            winnerWeapon: null,
            loserWeapon: null,
            reason: "double-vs-double",
        };
    }

    // 2. Одинаковое базовое — ничья.
    if (a.kind === "base" && d.kind === "base" && a.id === d.id) {
        return {
            result: "draw",
            winnerWeapon: null,
            loserWeapon: null,
            reason: "same-base",
        };
    }

    // 3. Базовое vs базовое — по таблице.
    if (a.kind === "base" && d.kind === "base") {
        if (a.beats.includes(d.id))
            return {
                result: "win",
                winnerWeapon: a.id,
                loserWeapon: d.id,
                reason: "attacker-beats",
            };
        if (d.beats.includes(a.id))
            return {
                result: "lose",
                winnerWeapon: d.id,
                loserWeapon: a.id,
                reason: "defender-beats",
            };
        return {
            result: "draw",
            winnerWeapon: null,
            loserWeapon: null,
            reason: "fallback",
        };
    }

    // 4. Базовое vs двойное: базовое бьёт, если двойное ему проигрывает (d.loses содержит a.id).
    if (a.kind === "base" && d.kind === "double") {
        if (d.loses.includes(a.id))
            return {
                result: "win",
                winnerWeapon: a.id,
                loserWeapon: d.id,
                reason: "base-beats-double",
            };
        if (d.beats.includes(a.id))
            return {
                result: "lose",
                winnerWeapon: d.id,
                loserWeapon: a.id,
                reason: "double-beats-base",
            };
        return {
            result: "draw",
            winnerWeapon: null,
            loserWeapon: null,
            reason: "fallback",
        };
    }

    // 5. Двойное vs базовое: двойное бьёт, если a.beats содержит d.id.
    if (a.kind === "double" && d.kind === "base") {
        if (a.beats.includes(d.id))
            return {
                result: "win",
                winnerWeapon: a.id,
                loserWeapon: d.id,
                reason: "double-beats-base",
            };
        if (a.loses.includes(d.id))
            return {
                result: "lose",
                winnerWeapon: d.id,
                loserWeapon: a.id,
                reason: "base-beats-double",
            };
        return {
            result: "draw",
            winnerWeapon: null,
            loserWeapon: null,
            reason: "fallback",
        };
    }

    return {
        result: "draw",
        winnerWeapon: null,
        loserWeapon: null,
        reason: "fallback",
    };
}

/**
 * Может ли юнит атаковать с расстояния? Камень и двойные с Камнем — да (range 2).
 */
export function attackRange(weaponId) {
    return WEAPONS[weaponId]?.range ?? 1;
}

/** Манхэттен/Чебышёв — для 8 направлений используем Чебышёва (max по модулю). */
export function chebyshev(a, b) {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/**
 * Проверка линии атаки (LOS): нет ли скалы или обломков между a и b.
 * Используем алгоритм Брезенхэма по клеткам; скалы и debris блокируют.
 * Для соседних клеток (расстояние 1) всегда true.
 */
export function hasLineOfSight(board, a, b) {
    const dist = chebyshev(a, b);
    if (dist <= 1) return true;

    // Брезенхэм между центрами клеток.
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const sx = a.x < b.x ? 1 : -1;
    const sy = a.y < b.y ? 1 : -1;
    let err = dx - dy;
    let x = a.x;
    let y = a.y;

    while (true) {
        if (x === b.x && y === b.y) return true;
        const e2 = 2 * err;
        if (e2 > -dy) {
            err -= dy;
            x += sx;
        }
        if (e2 < dx) {
            err += dx;
            y += sy;
        }
        if (x === b.x && y === b.y) return true;
        if (!inBounds(board, x, y)) return false;
        const cell = board[y][x];
        if (cell.terrain === "rock") return false;
        if (cell.debris) return false;
    }
}

/**
 * Находит врагов, с которыми возможен автобой после хода юнита.
 * @returns {{ targets: string[], breakthrough: boolean }}
 *   targets — id врагов в радиусе атаки с LOS
 *   breakthrough — юнит на краю зоны противника (заготовка под BREAKTHROUGH_BEFORE_BATTLE)
 */
export function findAutoBattleTargets(state, unitId) {
    const unit = state.units.find((u) => u.id === unitId && u.alive);
    if (!unit) return { targets: [], breakthrough: false };

    const range = attackRange(unit.weapon);
    const enemyOwner = unit.owner === "human" ? "ai" : "human";
    const targets = [];

    state.units.forEach((other) => {
        if (!other.alive || other.owner !== enemyOwner) return;
        const d = chebyshev(unit.pos, other.pos);
        if (d > range) return;
        if (!hasLineOfSight(state.board, unit.pos, other.pos)) return;
        targets.push(other.id);
    });

    // Заготовка: прорыв. На шаге 9 проверим, что это стартовый край врага.
    const breakthrough = isOnEnemyStartEdge(state, unit);
    return { targets, breakthrough };
}

/** Юнит на крайней линии врага? (верх для игрока, низ для ИИ). */
function isOnEnemyStartEdge(state, unit) {
    const rows = state.board.length;
    if (unit.owner === "human") return unit.pos.y === 0;
    return unit.pos.y === rows - 1;
}

/**
 * Отскок при ничьей: пытаемся вернуть юнита туда, откуда он пришёл,
 * иначе — в любую свободную соседнюю клетку, иначе остаёмся на месте.
 * @returns {Pos} новая позиция (может совпадать с исходной)
 */
export function computeRetreat(state, unit, fromPos) {
    if (fromPos && isCellFree(state, fromPos.x, fromPos.y, unit.id)) {
        return { x: fromPos.x, y: fromPos.y };
    }
    // Соседи по 8 направлениям, ищем свободную.
    const dirs = [
        { dx: 0, dy: -1 },
        { dx: 1, dy: -1 },
        { dx: 1, dy: 0 },
        { dx: 1, dy: 1 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 1 },
        { dx: -1, dy: 0 },
        { dx: -1, dy: -1 },
    ];
    for (const d of dirs) {
        const nx = unit.pos.x + d.dx;
        const ny = unit.pos.y + d.dy;
        if (isCellFree(state, nx, ny, unit.id)) return { x: nx, y: ny };
    }
    return { ...unit.pos };
}

function isCellFree(state, x, y, exceptId) {
    if (!inBounds(state.board, x, y)) return false;
    const cell = state.board[y][x];
    if (cell.terrain !== "empty") return false;
    if (cell.debris) return false;
    return !state.units.some(
        (u) => u.alive && u.id !== exceptId && u.pos.x === x && u.pos.y === y,
    );
}

/**
 * Применяет исход боя к юнитам. Возвращает новые units и события.
 * Не мутирует state.
 */
export function applyBattleOutcome(
    state,
    attackerId,
    defenderId,
    battleFromPos,
) {
    const attacker = state.units.find((u) => u.id === attackerId);
    const defender = state.units.find((u) => u.id === defenderId);
    if (!attacker || !defender) return { units: state.units, events: [] };

    const outcome = resolveBattle(attacker.weapon, defender.weapon);
    const events = [
        {
            type: "BattleResolved",
            attackerId,
            defenderId,
            result: outcome.result,
            winnerWeapon: outcome.winnerWeapon,
            loserWeapon: outcome.loserWeapon,
            reason: outcome.reason,
            attackerWeaponBefore: attacker.weapon,
            defenderWeaponBefore: defender.weapon,
        },
    ];

    let units = state.units.map((u) => ({ ...u, pos: { ...u.pos } }));

    // Двойное оружие ломается после любого боя (включая ничью) — вернуть baseWeapon.
    const breakIfDouble = (u) => {
        const w = WEAPONS[u.weapon];
        if (w?.disposable) {
            u.weapon = u.baseWeapon;
            events.push({
                type: "WeaponBroken",
                unitId: u.id,
                weaponBefore: w.id,
            });
        }
    };

    if (outcome.result === "win") {
        // Победил атакующий.
        const atk = units.find((u) => u.id === attackerId);
        const def = units.find((u) => u.id === defenderId);
        const w = WEAPONS[atk.weapon];
        const ranged = w.range >= 2 && RULES.RANGED_WINNER_STAYS;

        def.alive = false;
        events.push({
            type: "UnitDied",
            unitId: defenderId,
            pos: { ...def.pos },
        });
        // Камень (дальность 2) остаётся на месте; Ножницы/Бумага — занимают клетку.
        if (!ranged) atk.pos = { ...def.pos };

        // Бумага защищалась и проиграла — рассыпание (заготовка).
        if (WEAPONS[def.baseWeapon]?.scatterOnLose) {
            events.push({
                type: "PaperScatterPending",
                ownerId: def.owner,
                pos: { ...def.pos },
            });
        }
        breakIfDouble(atk);
        breakIfDouble(def);
    } else if (outcome.result === "lose") {
        // Победил защищающийся.
        const atk = units.find((u) => u.id === attackerId);
        const def = units.find((u) => u.id === defenderId);
        const w = WEAPONS[def.weapon];
        const ranged = w.range >= 2 && RULES.RANGED_WINNER_STAYS;

        atk.alive = false;
        events.push({
            type: "UnitDied",
            unitId: attackerId,
            pos: { ...atk.pos },
        });
        if (!ranged) def.pos = { ...atk.pos };

        // Бумага атаковала и проиграла — рассыпание (заготовка).
        if (WEAPONS[atk.baseWeapon]?.scatterOnLose) {
            events.push({
                type: "PaperScatterPending",
                ownerId: atk.owner,
                pos: { ...atk.pos },
            });
        }
        breakIfDouble(atk);
        breakIfDouble(def);
    } else {
        // Ничья: оба отскакивают.
        const atk = units.find((u) => u.id === attackerId);
        const def = units.find((u) => u.id === defenderId);
        const atkRetreat = computeRetreat(
            { ...state, units },
            atk,
            battleFromPos,
        );
        const defRetreat = computeRetreat({ ...state, units }, def, null);
        atk.pos = atkRetreat;
        def.pos = defRetreat;
        events.push(
            { type: "UnitRetreated", unitId: atk.id, pos: { ...atk.pos } },
            { type: "UnitRetreated", unitId: def.id, pos: { ...def.pos } },
        );
        breakIfDouble(atk);
        breakIfDouble(def);
    }

    return { units, events, outcome };
}
