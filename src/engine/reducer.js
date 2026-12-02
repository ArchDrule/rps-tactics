import { PLAYER, BASE_WEAPON_IDS, WEAPONS } from "./constants.js";
import { getReachableCells } from "./movement.js";
import { randomizeHumanWeapons } from "./state.js";
import { findAutoBattleTargets, applyBattleOutcome } from "./rules/combat.js";
import { makeObservation } from "./observation.js";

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
    SET_UI_BUSY: "SET_UI_BUSY",
    AI_ACTION: "AI_ACTION",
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

            // ВАЖНО: для проверки хода используем Observation текущего игрока,
            // чтобы ИИ не спотыкался о невидимых врагов, а игрок — о тех, кого не видит.
            const view = makeObservation(state, state.activePlayer);
            const reachable = getReachableCells(view, action.unitId);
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
            }

            if (targets.length === 0) {
                return reducer(next, { type: ACTIONS.END_TURN });
            }

            const chosen = pickClosestTarget(next, action.unitId, targets);
            return reducer(next, {
                type: ACTIONS.ATTACK,
                attackerId: action.unitId,
                defenderId: chosen,
            });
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
            const afterBattle = {
                ...state,
                units,
                phase: "play",
                pendingBattle: null,
                events: [...state.events, ...events],
            };

            // TODO(шаг 7): если победили Ножницы (extraTurnOnWin) — дать доп. ход
            // вместо END_TURN. Сейчас — просто завершаем ход.
            return reducer(afterBattle, { type: ACTIONS.END_TURN });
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
                // events: [],
            };
        }

        case ACTIONS.EVENTS_CONSUMED:
            return { ...state, events: [] };

        case ACTIONS.SET_UI_BUSY:
            return { ...state, uiBusy: action.value };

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
                // events НЕ затираем: presenter заберёт их через EVENTS_CONSUMED
            };
        }

        case ACTIONS.AI_ACTION: {
            if (state.activePlayer !== PLAYER.AI) return state;
            const withRng = { ...state, rngState: action.rngState };
            const next = reducer(withRng, action.action);

            // Если ход ИИ отклонён (state не изменился) — принудительно завершаем ход,
            // чтобы useAiTurn не крутил таймеры бесконечно.
            if (next === withRng) {
                return reducer(withRng, { type: ACTIONS.END_TURN });
            }
            return next;
        }

        default:
            return state;
    }
}

function pickClosestTarget(state, attackerId, targetIds) {
    const attacker = state.units.find((u) => u.id === attackerId);
    const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    let best = targetIds[0];
    let bestD = Infinity;
    targetIds.forEach((id) => {
        const t = state.units.find((u) => u.id === id);
        const d = cheb(attacker.pos, t.pos);
        if (d < bestD) {
            bestD = d;
            best = id;
        }
    });
    return best;
}
