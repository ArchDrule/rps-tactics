import { BASE_WEAPON_IDS, DOUBLE_WEAPON_IDS, WEAPONS } from "../constants.js";
import { nextInt } from "../rng.js";
import { chebyshev } from "./combat.js";

const keyOf = (p) => `${p.x},${p.y}`;

// Запоминает оружие врагов в квадратном радиусе разведки.
function revealEnemyWeapons(state, owner, origin, radius = 5) {
    const knownWeapons = { ...(state.knownWeapons || {}) };
    const revealed = state.units.filter(
        (u) =>
            u.alive && u.owner !== owner && chebyshev(origin, u.pos) <= radius,
    );
    for (const enemy of revealed)
        knownWeapons[`${owner}:${enemy.id}`] = enemy.weapon;
    return { knownWeapons, revealed };
}

export function applyCellBonus(state, unitId) {
    const unit = state.units.find((u) => u.id === unitId && u.alive);
    if (!unit) return { state, events: [] };
    const cell = state.board[unit.pos.y][unit.pos.x];
    if (!cell?.bonus) return { state, events: [] };

    const board = state.board.map((row) => row.map((c) => ({ ...c })));
    board[unit.pos.y][unit.pos.x].bonus = null;
    let next = { ...state, board };
    const events = [];

    if (cell.bonus === "scout") {
        const { knownWeapons, revealed } = revealEnemyWeapons(
            state,
            unit.owner,
            unit.pos,
            5,
        );
        next = { ...next, knownWeapons };
        events.push({
            type: "BonusScout",
            unitId,
            weapon: unit.weapon,
            revealedUnitIds: revealed.map((u) => u.id),
        });
    } else if (cell.bonus === "weapon") {
        next = {
            ...next,
            pendingWeapon: {
                unitId,
                options: [...BASE_WEAPON_IDS, ...DOUBLE_WEAPON_IDS],
            },
            phase: "weapon",
        };
        events.push({ type: "BonusWeapon", unitId, weapon: unit.weapon });
    } else if (cell.bonus === "surprise") {
        const [index, rngState] = nextInt(state.rngState, 7);
        next = { ...next, rngState };
        if (index === 0) {
            const { knownWeapons, revealed } = revealEnemyWeapons(
                state,
                unit.owner,
                unit.pos,
                5,
            );
            next = { ...next, knownWeapons };
            events.push({
                type: "BonusSurprise",
                unitId,
                weapon: unit.weapon,
                effect: "reveal",
                revealedUnitIds: revealed.map((u) => u.id),
                description: "разведка в радиусе 5 клеток",
            });
        } else if (index === 1) {
            const units = state.units.map((u) =>
                u.id === unitId
                    ? {
                          ...u,
                          effects: [...(u.effects || []), { type: "shield" }],
                      }
                    : u,
            );
            next = { ...next, units };
            events.push({
                type: "BonusSurprise",
                unitId,
                weapon: unit.weapon,
                effect: "shield",
                description: "временный щит",
            });
        } else if (index === 2) {
            next = { ...next, extraTurn: { unitId, chain: 0 } };
            events.push({
                type: "BonusSurprise",
                unitId,
                weapon: unit.weapon,
                effect: "extra-turn",
                description: "дополнительный ход",
            });
        } else if (index === 3) {
            const destinations = [];
            for (let y = 0; y < state.board.length; y++)
                for (let x = 0; x < state.board[0].length; x++) {
                    const distance = chebyshev(unit.pos, { x, y });
                    const c = state.board[y][x];
                    if (
                        distance >= 2 &&
                        distance <= 3 &&
                        c.terrain === "empty" &&
                        !c.debris &&
                        !state.units.some(
                            (u) => u.alive && u.pos.x === x && u.pos.y === y,
                        )
                    )
                        destinations.push({ x, y });
                }
            if (destinations.length) {
                const [destinationIndex, rng2] = nextInt(
                    next.rngState,
                    destinations.length,
                );
                const destination = destinations[destinationIndex];
                next = {
                    ...next,
                    rngState: rng2,
                    units: next.units.map((u) =>
                        u.id === unitId ? { ...u, pos: destination } : u,
                    ),
                };
                events.push({
                    type: "BonusSurprise",
                    unitId,
                    weapon: unit.weapon,
                    effect: "teleport",
                    description: `телепорт на (${destination.x},${destination.y})`,
                });
            } else
                events.push({
                    type: "BonusSurprise",
                    unitId,
                    weapon: unit.weapon,
                    effect: "teleport",
                    description: "телепорт не сработал: нет свободной клетки",
                });
        } else if (index === 4) {
            const adjacent = [];
            for (let dy = -1; dy <= 1; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue;
                    const x = unit.pos.x + dx,
                        y = unit.pos.y + dy;
                    if (
                        y < 0 ||
                        y >= state.board.length ||
                        x < 0 ||
                        x >= state.board[0].length
                    )
                        continue;
                    const c = state.board[y][x];
                    if (
                        c.terrain === "empty" &&
                        !c.debris &&
                        !c.bonus &&
                        !state.units.some(
                            (u) => u.alive && u.pos.x === x && u.pos.y === y,
                        )
                    )
                        adjacent.push({ x, y });
                }
            if (adjacent.length) {
                const [posIndex, rng2] = nextInt(
                    next.rngState,
                    adjacent.length,
                );
                const [weaponIndex, rng3] = nextInt(
                    rng2,
                    BASE_WEAPON_IDS.length,
                );
                const id = `m${next.turnCounter[unit.owner]}_${next.units.filter((u) => u.mercenary).length + 1}`;
                const mercenary = {
                    id,
                    owner: unit.owner,
                    pos: adjacent[posIndex],
                    weapon: BASE_WEAPON_IDS[weaponIndex],
                    baseWeapon: BASE_WEAPON_IDS[weaponIndex],
                    swapCooldown: 0,
                    alive: true,
                    effects: [],
                    mercenary: true,
                    expiresAt: next.turnCounter[unit.owner] + 4,
                };
                next = {
                    ...next,
                    rngState: rng3,
                    units: [...next.units, mercenary],
                };
                events.push({
                    type: "BonusSurprise",
                    unitId,
                    weapon: unit.weapon,
                    effect: "mercenary",
                    description: "временный наёмник на три хода",
                });
            } else
                events.push({
                    type: "BonusSurprise",
                    unitId,
                    weapon: unit.weapon,
                    effect: "mercenary",
                    description: "наёмник не появился: нет свободной клетки",
                });
        } else if (index === 5) {
            const [weaponIndex, rng2] = nextInt(
                next.rngState,
                BASE_WEAPON_IDS.length,
            );
            const weapon = BASE_WEAPON_IDS[weaponIndex];
            const units = next.units.map((u) =>
                u.id === unitId ? { ...u, weapon, baseWeapon: weapon } : u,
            );
            const knownWeapons = Object.fromEntries(
                Object.entries(next.knownWeapons || {}).filter(
                    ([key]) => !key.endsWith(`:${unitId}`),
                ),
            );
            next = { ...next, units, knownWeapons, rngState: rng2 };
            events.push({
                type: "BonusSurprise",
                unitId,
                weapon,
                effect: "random-weapon",
                description: `случайное оружие: ${WEAPONS[weapon].label}`,
            });
        } else {
            const units = next.units.map((u) =>
                u.id === unitId ? { ...u, cursed: true, swapCooldown: 0 } : u,
            );
            next = { ...next, units };
            events.push({
                type: "BonusSurprise",
                unitId,
                weapon: unit.weapon,
                effect: "curse",
                description: "перманентное проклятие: нельзя менять оружие",
            });
        }
    }
    return { state: { ...next, events: [...next.events, ...events] }, events };
}

export function canExchangeWeapons(state, firstId, secondId) {
    const a = state.units.find((u) => u.id === firstId && u.alive);
    const b = state.units.find((u) => u.id === secondId && u.alive);
    if (
        !a ||
        !b ||
        a.id === b.id ||
        a.owner !== state.activePlayer ||
        b.owner !== a.owner
    )
        return false;
    if (
        Math.max(Math.abs(a.pos.x - b.pos.x), Math.abs(a.pos.y - b.pos.y)) !== 1
    )
        return false;
    if (a.movedThisTurn || b.movedThisTurn) return false;
    if (
        a.cursed ||
        b.cursed ||
        (a.swapCooldown || 0) > 0 ||
        (b.swapCooldown || 0) > 0
    )
        return false;
    return (
        WEAPONS[a.weapon]?.kind === "base" && WEAPONS[b.weapon]?.kind === "base"
    );
}
