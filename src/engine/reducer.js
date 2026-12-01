import { PLAYER, BASE_WEAPON_IDS, WEAPONS } from "./constants.js";
import { getReachableCells } from "./movement.js";
import { randomizeHumanWeapons } from "./state.js";
import { findAutoBattleTargets, applyBattleOutcome } from "./rules/combat.js";

// Чистый reducer: (state, action) -> newState. Без Math.random и без мутаций.
// Случайность — только через rngState в state (см. engine/rng.js).

export const ACTIONS = Object.freeze({
    SELECT_UNIT: "SELECT_UNIT",
    DESELECT: "DESELECT",
    MOVE: "MOVE",
    ATTACK: "ATTACK",
    RESOLVE_BATTLE: "RESOLVE_BATTLE",
    SET_UNIT_WEAPON: "SET_UNIT_WEAPON",
    RANDOMIZE_DEPLOY: "RANDOMIZE_DEPLOY",
    CONFIRM_DEPLOY: "CONFIRM_DEPLOY",
    END_TURN: "END_TURN",
    EVENTS_CONSUMED: "EVENTS_CONSUMED",
});

function withEvents(state, events) {
    return { ...state, events: [...state.events, ...events] };
}

/** Активный юнит принадлежит текущему игроку? */
function isOwnActiveUnit(state, unitId) {
    const unit = state.units.find((u) => u.id === unitId);
    return !!unit && unit.alive && unit.owner === state.activePlayer;
}

function isHumanBaseWeapon(weaponId) {
    return (
        BASE_WEAPON_IDS.includes(weaponId) && WEAPONS[weaponId]?.kind === "base"
    );
}

export function reducer(state, action) {
    switch (action.type) {
        case ACTIONS.SELECT_UNIT: {
            if (state.uiBusy || state.phase !== "play") return state;
            if (!isOwnActiveUnit(state, action.unitId)) return state;
            // Повторный клик по тому же юниту — снять выбор.
            const selectedUnitId =
                state.selectedUnitId === action.unitId ? null : action.unitId;
            return { ...state, selectedUnitId };
        }

        case ACTIONS.DESELECT: {
            if (state.selectedUnitId === null) return state;
            return { ...state, selectedUnitId: null };
        }

        case ACTIONS.MOVE: {
            if (state.uiBusy || state.phase !== "play") return state;
            if (!isOwnActiveUnit(state, action.unitId)) return state;

            const reachable = getReachableCells(state, action.unitId);
            const target = reachable.find(
                (c) => c.x === action.x && c.y === action.y,
            );
            if (!target) return state;

            const unit = state.units.find((u) => u.id === action.unitId);
            const fromPos = { ...unit.pos };

            const units = state.units.map((u) =>
                u.id === action.unitId
                    ? { ...u, pos: { x: action.x, y: action.y } }
                    : u,
            );
            let next = {
                ...state,
                units,
                selectedUnitId: action.unitId,
                events: [
                    ...state.events,
                    {
                        type: "UnitMoved",
                        unitId: action.unitId,
                        from: fromPos,
                        to: { x: action.x, y: action.y },
                    },
                ],
            };

            // Автобой после хода.
            const { targets, breakthrough } = findAutoBattleTargets(
                next,
                action.unitId,
            );
            if (breakthrough) {
                next = {
                    ...next,
                    events: [
                        ...next.events,
                        { type: "BreakthroughDetected", unitId: action.unitId },
                    ],
                };
                // На шаге 9 здесь будет проверка победы.
            }
            if (targets.length === 1) {
                // Один враг — сразу бой.
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: action.unitId,
                    defenderId: targets[0],
                    fromPos,
                });
            }
            if (targets.length > 1) {
                // Несколько — ждём выбора (модалка на шаге 7).
                return {
                    ...next,
                    phase: "battle",
                    pendingBattle: {
                        attackerId: action.unitId,
                        targets,
                        fromPos,
                    },
                    events: [
                        ...next.events,
                        {
                            type: "BattlePending",
                            attackerId: action.unitId,
                            targets,
                        },
                    ],
                };
            }
            return next;
        }

        case ACTIONS.ATTACK: {
            if (state.uiBusy || state.phase !== "play") return state;
            const attacker = state.units.find(
                (u) => u.id === action.attackerId,
            );
            const defender = state.units.find(
                (u) => u.id === action.defenderId,
            );
            if (!attacker || !defender || !attacker.alive || !defender.alive)
                return state;
            if (attacker.owner !== state.activePlayer) return state;

            const { units, events } = applyBattleOutcome(
                state,
                action.attackerId,
                action.defenderId,
                action.fromPos || null,
            );
            return {
                ...state,
                units,
                phase: "play",
                pendingBattle: null,
                events: [...state.events, ...events],
            };
        }

        case ACTIONS.RESOLVE_BATTLE: {
            // Игрок выбрал цель из модалки (шаг 7).
            if (state.phase !== "battle" || !state.pendingBattle) return state;
            return reducer(
                { ...state, phase: "play", pendingBattle: null },
                {
                    type: ACTIONS.ATTACK,
                    attackerId: action.attackerId,
                    defenderId: action.defenderId,
                    fromPos: state.pendingBattle.fromPos,
                },
            );
        }

        case ACTIONS.SET_UNIT_WEAPON: {
            if (state.phase !== "deploy") return state;
            if (!isHumanBaseWeapon(action.weapon)) return state;
            const unit = state.units.find((u) => u.id === action.unitId);
            if (!unit || unit.owner !== PLAYER.HUMAN) return state;
            if (unit.baseWeapon === action.weapon) return state;

            const units = state.units.map((u) =>
                u.id === action.unitId
                    ? { ...u, weapon: action.weapon, baseWeapon: action.weapon }
                    : u,
            );
            return { ...state, units };
        }

        case ACTIONS.RANDOMIZE_DEPLOY: {
            if (state.phase !== "deploy") return state;
            const [units, rngState] = randomizeHumanWeapons(state);
            return { ...state, units, rngState };
        }

        case ACTIONS.CONFIRM_DEPLOY: {
            if (state.phase !== "deploy") return state;
            return {
                ...state,
                phase: "play",
                selectedUnitId: null,
                events: [...state.events, { type: "DeployConfirmed" }],
            };
        }

        case ACTIONS.END_TURN: {
            const nextPlayer =
                state.activePlayer === PLAYER.HUMAN ? PLAYER.AI : PLAYER.HUMAN;
            const turnCounter = {
                ...state.turnCounter,
                [nextPlayer]: state.turnCounter[nextPlayer] + 1,
            };
            return {
                ...state,
                activePlayer: nextPlayer,
                turnCounter,
                selectedUnitId: null,
                events: [],
            };
        }

        case ACTIONS.EVENTS_CONSUMED:
            return { ...state, events: [] };

        default:
            return state;
    }
}
