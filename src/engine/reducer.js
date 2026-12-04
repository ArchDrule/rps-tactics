import { PLAYER, BASE_WEAPON_IDS, WEAPONS, RULES } from "./constants.js";
import { getReachableCells } from "./movement.js";
import { randomizeHumanWeapons } from "./state.js";
import { findAutoBattleTargets, applyBattleOutcome } from "./rules/combat.js";
import { makeObservation } from "./observation.js";
import { chooseAiTarget } from "../ai/chooseTarget.js";

export const ACTIONS = Object.freeze({
    SELECT_UNIT: "SELECT_UNIT",
    DESELECT: "DESELECT",
    MOVE: "MOVE",
    ATTACK: "ATTACK",
    RESOLVE_TARGET: "RESOLVE_TARGET", // Заменили RESOLVE_BATTLE
    SET_UNIT_WEAPON: "SET_UNIT_WEAPON",
    RANDOMIZE_DEPLOY: "RANDOMIZE_DEPLOY",
    CONFIRM_DEPLOY: "CONFIRM_DEPLOY",
    END_TURN: "END_TURN",
    EVENTS_CONSUMED: "EVENTS_CONSUMED",
    SET_UI_BUSY: "SET_UI_BUSY",
    AI_ACTION: "AI_ACTION",
    BATTLE_ANIMATED: "BATTLE_ANIMATED",
});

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
                        weapon: unit.weapon,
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
                next.events.push({
                    type: "BreakthroughDetected",
                    unitId: action.unitId,
                    weapon: unit.weapon,
                });
            }

            if (targets.length === 0) {
                return reducer(next, { type: ACTIONS.END_TURN });
            }
            if (targets.length === 1) {
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: action.unitId,
                    defenderId: targets[0],
                    fromPos,
                });
            }

            // Несколько врагов
            if (state.activePlayer === PLAYER.AI) {
                // ИИ сам выбирает цель, модалка не нужна
                const chosenTargetId = chooseAiTarget(
                    makeObservation(next, PLAYER.AI),
                    action.unitId,
                    targets,
                );
                if (chosenTargetId) {
                    return reducer(next, {
                        type: ACTIONS.ATTACK,
                        attackerId: action.unitId,
                        defenderId: chosenTargetId,
                        fromPos,
                    });
                }
                // Fallback (не должно случиться): бьёт первого
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: action.unitId,
                    defenderId: targets[0],
                    fromPos,
                });
            }

            // Игрок: показываем модалку
            return {
                ...next,
                phase: "target",
                pendingBattle: {
                    attackerId: action.unitId,
                    targets,
                    fromPos,
                    attackerOwner: state.activePlayer,
                },
            };
        }

        case ACTIONS.ATTACK: {
            if (state.phase !== "play" && state.phase !== "target")
                return state;
            if (state.uiBusy) return state;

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
            const outcome = events.find((e) => e.type === "BattleResolved");
            const afterBattle = {
                ...state,
                units,
                phase: "battle", // Пауза для модалки
                pendingBattle: null,
                events: [...state.events, ...events],
            };

            const winnerId =
                outcome?.result === "win"
                    ? action.attackerId
                    : outcome?.result === "lose"
                      ? action.defenderId
                      : null;
            const winner = winnerId
                ? units.find((u) => u.id === winnerId)
                : null;
            const winsWithScissors =
                winner && WEAPONS[winner.weapon]?.extraTurnOnWin;
            const chain = state.extraTurn?.chain ?? 0;

            if (
                winsWithScissors &&
                (RULES.EXTRA_TURN_CHAIN_LIMIT == null ||
                    chain < RULES.EXTRA_TURN_CHAIN_LIMIT)
            ) {
                return {
                    ...afterBattle,
                    extraTurn: { unitId: winner.id, chain: chain + 1 },
                    selectedUnitId: winner.id,
                };
            }
            return afterBattle; // НЕ ВЫЗЫВАЕМ END_TURN
        }

        case ACTIONS.RESOLVE_TARGET: {
            if (state.phase !== "target" || !state.pendingBattle) return state;
            if (!state.pendingBattle.targets.includes(action.defenderId))
                return state;

            const { attackerId, fromPos } = state.pendingBattle;
            // Переводим фазу в play и вызываем ATTACK
            return reducer(
                { ...state, phase: "play", pendingBattle: null },
                {
                    type: ACTIONS.ATTACK,
                    attackerId,
                    defenderId: action.defenderId,
                    fromPos,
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
            const log =
                state.events.length > 0
                    ? [
                          ...state.log,
                          {
                              turn: state.turnCounter[state.activePlayer],
                              events: state.events,
                          },
                      ]
                    : state.log;

            return {
                ...state,
                activePlayer: nextPlayer,
                turnCounter,
                selectedUnitId: null,
                extraTurn: null,
                log,
                events: [], // <--- ВАЖНО: очищаем события здесь!
            };
        }

        case ACTIONS.EVENTS_CONSUMED:
            return { ...state, events: [] };

        case ACTIONS.SET_UI_BUSY:
            return { ...state, uiBusy: action.value };

        case ACTIONS.AI_ACTION: {
            if (state.activePlayer !== PLAYER.AI) return state;
            const withRng = { ...state, rngState: action.rngState };
            const next = reducer(withRng, action.action);
            if (next === withRng) {
                return reducer(withRng, { type: ACTIONS.END_TURN });
            }
            return next;
        }

        case ACTIONS.BATTLE_ANIMATED: {
            if (state.phase !== "battle") return state;
            const after = { ...state, phase: "play", pendingBattle: null };

            if (state.extraTurn) return after;
            return reducer(after, { type: ACTIONS.END_TURN });
        }

        default:
            return state;
    }
}
