import { WEAPONS, RULES, BASE } from "../constants.js";
import { inBounds } from "../grid.js";

// Чистые функции боя. Без React, без мутаций состояния.
// Все проверки идут через WEAPONS (данные), а не if-цепочки.

/**
 * Разрешает бой между двумя оружиями.
 * @returns {{ result: 'win' | 'lose' | 'draw', winnerWeapon: string | null, loserWeapon: string | null, reason: string }}
 */
export function resolveBattle(attackerWeaponId, defenderWeaponId) {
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

    const x0 = Math.min(a.x, b.x),
        x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y),
        y1 = Math.max(a.y, b.y);
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            if (x === a.x && y === a.y) continue;
            if (x === b.x && y === b.y) continue;
            if (!inBounds(board, x, y)) return false;
            const cell = board[y][x];
            if (cell.terrain === "rock" || cell.debris) return false;
        }
    }
    return true;
}

/**
 * Находит врагов, с которыми возможен автобой после хода юнита.
 * @returns {{ targets: string[], breakthrough: boolean }}
 *   targets — id врагов в радиусе атаки с LOS
 *   breakthrough — юнит на краю зоны противника (заготовка под BREAKTHROUGH_BEFORE_BATTLE)
 */
export function findAutoBattleTargets(state, unitId, fromPos = null) {
    const unit = state.units.find((u) => u.id === unitId && u.alive);
    if (!unit) return { targets: [], breakthrough: false };

    const range = attackRange(unit.weapon);
    const enemyOwner = unit.owner === "human" ? "ai" : "human";
    const targets = [];

    state.units.forEach((other) => {
        if (!other.alive || other.owner !== enemyOwner) return;
        const d = chebyshev(unit.pos, other.pos);
        const enemyRange = attackRange(other.weapon);
        if (d > Math.max(range, enemyRange)) return;
        // Бой начинается при намеренном пересечении границы зоны поражения:
        // либо ходящий юнит вошёл в собственную дальность атаки, либо вошёл
        // в дальность атаки противника. Проверяем каждую зону отдельно:
        // дальности оружия могут отличаться (например, Камень против Бумаги).
        // Простое появление юнита в зоне после исхода другого боя не вызывает
        // этот код и потому не запускает цепочку автоматических боёв.
        if (fromPos) {
            const previousDistance = chebyshev(fromPos, other.pos);
            const enteredOwnAttackRange = previousDistance > range && d <= range;
            const enteredEnemyThreatRange = previousDistance > enemyRange && d <= enemyRange;
            if (!enteredOwnAttackRange && !enteredEnemyThreatRange) return;
        }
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
 * Отскок при ничьей: ровно на 1 клетку в направлении awayFrom (от противника).
 * Если клетка занята/скала/край/препятствие — остаёмся на месте.
 * @param {object} state
 * @param {{pos: {x:number,y:number}, id: string}} unit
 * @param {{x:number,y:number}} awayFrom  позиция противника, от которого отскакиваем
 * @returns {{x:number,y:number}}
 */
export function computeRetreat(state, unit, awayFrom) {
    const dx = Math.sign(unit.pos.x - awayFrom.x);
    const dy = Math.sign(unit.pos.y - awayFrom.y);
    // Если юниты в одной клетке (теоретически не должно быть) — отскок невозможен.
    if (dx === 0 && dy === 0) return { ...unit.pos };

    const nx = unit.pos.x + dx;
    const ny = unit.pos.y + dy;
    if (isCellFree(state, nx, ny, unit.id)) return { x: nx, y: ny };
    return { ...unit.pos }; // отскок невозможен — остаёмся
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

        const shielded = (def.effects || []).some((effect) => effect.type === "shield");
        if (shielded) {
            def.effects = def.effects.filter((effect) => effect.type !== "shield");
            events.push({ type: "ShieldConsumed", unitId: defenderId, pos: { ...def.pos } });
        } else {
            def.alive = false;
            events.push({ type: "UnitDied", unitId: defenderId, weapon: def.baseWeapon, pos: { ...def.pos } });
            // Камень (дальность 2) остаётся на месте; остальные занимают клетку.
            if (!ranged) atk.pos = { ...def.pos };
        }

        // Бумага рассыпается только при реальной гибели.
        if (!shielded && WEAPONS[def.weapon]?.scatterOnLose) {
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

        const shielded = (atk.effects || []).some((effect) => effect.type === "shield");
        if (shielded) {
            atk.effects = atk.effects.filter((effect) => effect.type !== "shield");
            events.push({ type: "ShieldConsumed", unitId: attackerId, pos: { ...atk.pos } });
        } else {
            atk.alive = false;
            events.push({ type: "UnitDied", unitId: attackerId, weapon: atk.baseWeapon, pos: { ...atk.pos } });
            if (!ranged) def.pos = { ...atk.pos };
        }

        // Бумага рассыпается только при реальной гибели.
        if (!shielded && WEAPONS[atk.weapon]?.scatterOnLose) {
            events.push({
                type: "PaperScatterPending",
                ownerId: atk.owner,
                pos: { ...atk.pos },
            });
        }
        breakIfDouble(atk);
        breakIfDouble(def);
    } else {
        const atk = units.find((u) => u.id === attackerId);
        const def = units.find((u) => u.id === defenderId);
        const atkPos = { ...atk.pos };
        const defPos = { ...def.pos };

        // 1. Сначала считаем отскок атакующего (без него самого в проверке).
        const atkRetreat = computeRetreat(
            state,
            { ...atk, pos: atkPos },
            defPos,
        );
        atk.pos = atkRetreat;

        // 2. Теперь для защитника — состояние, где атакующий УЖЕ на новой позиции.
        const stateAfterAtk = {
            ...state,
            units: units.map((u) =>
                u.id === atk.id ? { ...u, pos: atkRetreat } : u,
            ),
        };
        const defRetreat = computeRetreat(
            stateAfterAtk,
            { ...def, pos: defPos },
            atkPos,
        );
        def.pos = defRetreat;

        // 3. Страховка: если всё-таки совпало (например, computeRetreat вернул
        // одинаковое «остаться на месте»), отодвигаем защитника на исходную
        // позицию — или, если он уже там, он реально остаётся.
        if (def.pos.x === atk.pos.x && def.pos.y === atk.pos.y) {
            // Пробуем вернуть защитника в его исходную клетку.
            const originalFree =
                defPos.x !== atk.pos.x || defPos.y !== atk.pos.y;
            if (originalFree) {
                def.pos = defPos;
            } else {
                // Совсем крайний случай: защитник остаётся, атакующий сдвигается назад.
                atk.pos = atkPos;
            }
        }

        events.push(
            { type: "UnitRetreated", unitId: atk.id, pos: { ...atk.pos } },
            { type: "UnitRetreated", unitId: def.id, pos: { ...def.pos } },
        );
        breakIfDouble(atk);
        breakIfDouble(def);
    }

    return { units, events, outcome };
}
