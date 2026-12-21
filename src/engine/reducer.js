import { PLAYER, BASE_WEAPON_IDS, WEAPONS, RULES } from "./constants.js";
import { getReachableCells } from "./movement.js";
import { randomizeHumanWeapons } from "./state.js";
import { findAutoBattleTargets, applyBattleOutcome } from "./rules/combat.js";
import { makeObservation } from "./observation.js";
import { chooseAiTarget } from "../ai/chooseTarget.js";
import {
    getScatterCandidates,
    scatterPaper,
    expireDebris,
} from "./rules/paper.js";
import { applyCellBonus, canExchangeWeapons } from "./rules/bonuses.js";
import { nextInt } from "./rng.js";

function invalidateWeaponIntel(state, unitIds) {
    const ids = new Set(unitIds);
    const knownWeapons = Object.fromEntries(
        Object.entries(state.knownWeapons || {}).filter(([key]) => {
            const separator = key.lastIndexOf(":");
            return !ids.has(key.slice(separator + 1));
        }),
    );
    return { ...state, knownWeapons };
}

export const ACTIONS = Object.freeze({
    SELECT_UNIT: "SELECT_UNIT",
    DESELECT: "DESELECT",
    MOVE: "MOVE",
    ATTACK: "ATTACK",
    RESOLVE_TARGET: "RESOLVE_TARGET",
    SET_UNIT_WEAPON: "SET_UNIT_WEAPON",
    RANDOMIZE_DEPLOY: "RANDOMIZE_DEPLOY",
    CONFIRM_DEPLOY: "CONFIRM_DEPLOY",
    END_TURN: "END_TURN",
    EVENTS_CONSUMED: "EVENTS_CONSUMED",
    SET_UI_BUSY: "SET_UI_BUSY",
    AI_ACTION: "AI_ACTION",
    BATTLE_ANIMATED: "BATTLE_ANIMATED",
    SCATTER_PAPER: "SCATTER_PAPER",
    CHOOSE_BONUS_WEAPON: "CHOOSE_BONUS_WEAPON",
    SKIP_BONUS_WEAPON: "SKIP_BONUS_WEAPON",
    EXCHANGE_WEAPONS: "EXCHANGE_WEAPONS",
    SWAP_WEAPON: "SWAP_WEAPON",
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
            if (state.extraTurn && action.unitId !== state.extraTurn.unitId)
                return state;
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
            if (state.extraTurn && action.unitId !== state.extraTurn.unitId)
                return state;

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
                    ? {
                          ...u,
                          pos: { x: action.x, y: action.y },
                          movedThisTurn: true,
                      }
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

            const bonusResult = applyCellBonus(next, action.unitId);
            next = bonusResult.state;
            if (next.phase === "weapon") {
                next = {
                    ...next,
                    pendingWeapon: { ...next.pendingWeapon, fromPos },
                };
                if (state.activePlayer === PLAYER.AI) {
                    const [index, rngState] = nextInt(
                        next.rngState,
                        next.pendingWeapon.options.length,
                    );
                    return reducer(
                        { ...next, rngState },
                        {
                            type: ACTIONS.CHOOSE_BONUS_WEAPON,
                            weapon: next.pendingWeapon.options[index],
                        },
                    );
                }
                return next;
            }

            const { targets, breakthrough } = findAutoBattleTargets(
                next,
                action.unitId,
                fromPos,
            );
            if (breakthrough) {
                next.events.push({
                    type: "BreakthroughDetected",
                    unitId: action.unitId,
                    weapon: unit.weapon,
                });
            }

            if (targets.length === 0) {
                if (next.extraTurn && !state.extraTurn) return next;
                return reducer(
                    { ...next, extraTurn: null },
                    { type: ACTIONS.END_TURN },
                );
            }
            if (targets.length === 1) {
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: action.unitId,
                    defenderId: targets[0],
                    fromPos,
                });
            }

            if (state.activePlayer === PLAYER.AI) {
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
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: action.unitId,
                    defenderId: targets[0],
                    fromPos,
                });
            }

            // игрок: показываем модалку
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
            if (state.extraTurn && action.attackerId !== state.extraTurn.unitId)
                return state;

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
                phase: "battle",
                pendingBattle: null,
                extraTurn: null,
                pendingScatter: events.find(
                    (e) => e.type === "PaperScatterPending",
                )
                    ? {
                          ownerId: events.find(
                              (e) => e.type === "PaperScatterPending",
                          ).ownerId,
                          pos: events.find(
                              (e) => e.type === "PaperScatterPending",
                          ).pos,
                          snapshot: {
                              board: state.board,
                              units: units.map((u) => ({ ...u })),
                          },
                      }
                    : (state.pendingScatter ?? null),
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
            const pendingSwap =
                winner && !winner.cursed && (winner.swapCooldown || 0) <= 0
                    ? {
                          unitId: winner.id,
                          ownerId: winner.owner,
                          availableAt: state.turnCounter[winner.owner] + 1,
                      }
                    : winner
                      ? null
                      : (state.pendingSwap ?? null);
            const battleState = { ...afterBattle, pendingSwap };
            const winsWithScissors =
                winner && WEAPONS[winner.weapon]?.extraTurnOnWin;
            const chain = state.extraTurn?.chain ?? 0;

            if (
                winsWithScissors &&
                (RULES.EXTRA_TURN_CHAIN_LIMIT == null ||
                    chain < RULES.EXTRA_TURN_CHAIN_LIMIT)
            ) {
                return {
                    ...battleState,
                    extraTurn: {
                        unitId: winner.id,
                        ownerId: winner.owner,
                        chain: chain + 1,
                    },
                    activePlayer: winner.owner,
                    selectedUnitId: winner.id,
                };
            }
            return battleState;
        }

        case ACTIONS.RESOLVE_TARGET: {
            if (state.phase !== "target" || !state.pendingBattle) return state;
            if (!state.pendingBattle.targets.includes(action.defenderId))
                return state;

            const { attackerId, fromPos } = state.pendingBattle;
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
            return { ...invalidateWeaponIntel(state, [action.unitId]), units };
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
            if (
                state.pendingScatter &&
                state.pendingScatter.ownerId === PLAYER.AI
            ) {
                const candidates = getScatterCandidates(
                    state,
                    state.pendingScatter.pos,
                ).slice(0, RULES.SCATTER_CELLS);
                const scattered = scatterPaper(
                    state,
                    state.pendingScatter,
                    candidates,
                );
                return reducer(
                    {
                        ...state,
                        board: scattered.board,
                        pendingScatter: null,
                        events: [
                            ...state.events,
                            {
                                type: "PaperScattered",
                                ownerId: PLAYER.AI,
                                positions: scattered.placed,
                            },
                        ],
                    },
                    { type: ACTIONS.END_TURN },
                );
            }
            if (
                state.pendingScatter?.ownerId === PLAYER.HUMAN &&
                state.activePlayer === PLAYER.HUMAN
            ) {
                return { ...state, phase: "scatter", selectedUnitId: null };
            }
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

            const nextState = {
                ...state,
                board: expireDebris(
                    state.board,
                    nextPlayer,
                    turnCounter[nextPlayer],
                ),
                units: state.units
                    .filter(
                        (u) =>
                            !u.mercenary || u.expiresAt > turnCounter[u.owner],
                    )
                    .map((u) => ({
                        ...u,
                        movedThisTurn: false,
                        swapCooldown:
                            u.owner === nextPlayer
                                ? Math.max(0, (u.swapCooldown || 0) - 1)
                                : u.swapCooldown || 0,
                    })),
                activePlayer: nextPlayer,
                turnCounter,
                selectedUnitId: null,
                extraTurn: null,
                pendingSwap:
                    state.pendingSwap?.ownerId === state.activePlayer &&
                    state.turnCounter[state.activePlayer] >=
                        state.pendingSwap.availableAt
                        ? null
                        : state.pendingSwap,
                log,
                events: [],
            };
            if (
                nextState.pendingScatter?.ownerId === PLAYER.HUMAN &&
                nextPlayer === PLAYER.HUMAN
            ) {
                const pendingScatter = {
                    ...nextState.pendingScatter,
                    snapshot: {
                        board: nextState.board,
                        units: nextState.units.map((u) => ({ ...u })),
                    },
                };
                return { ...nextState, pendingScatter, phase: "scatter" };
            }
            return nextState;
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
            if (state.pendingScatter?.ownerId === PLAYER.AI) {
                const candidates = getScatterCandidates(
                    after,
                    state.pendingScatter.pos,
                ).slice(0, RULES.SCATTER_CELLS);
                const scattered = scatterPaper(
                    after,
                    state.pendingScatter,
                    candidates,
                );
                const auto = {
                    ...after,
                    board: scattered.board,
                    pendingScatter: null,
                    events: [
                        ...after.events,
                        {
                            type: "PaperScattered",
                            ownerId: PLAYER.AI,
                            positions: scattered.placed,
                        },
                    ],
                };
                return reducer(auto, { type: ACTIONS.END_TURN });
            }
            if (
                state.pendingScatter?.ownerId === PLAYER.HUMAN &&
                state.activePlayer === PLAYER.HUMAN
            ) {
                return { ...after, phase: "scatter" };
            }
            return reducer(after, { type: ACTIONS.END_TURN });
        }

        case ACTIONS.SCATTER_PAPER: {
            if (state.phase !== "scatter" || !state.pendingScatter)
                return state;
            const { board, placed } = scatterPaper(
                state,
                state.pendingScatter,
                action.positions || [],
            );
            const next = {
                ...state,
                board,
                pendingScatter: null,
                phase: "play",
                events: [
                    ...state.events,
                    {
                        type: "PaperScattered",
                        ownerId: state.pendingScatter.ownerId,
                        positions: placed,
                    },
                ],
            };
            return reducer(next, { type: ACTIONS.END_TURN });
        }

        case ACTIONS.CHOOSE_BONUS_WEAPON: {
            if (state.phase !== "weapon" || !state.pendingWeapon) return state;
            const { unitId, options } = state.pendingWeapon;
            if (!options.includes(action.weapon) || !WEAPONS[action.weapon])
                return state;
            const currentUnit = state.units.find((u) => u.id === unitId);
            if (!currentUnit) return state;
            const units = state.units.map((u) =>
                u.id === unitId
                    ? {
                          ...u,
                          weapon: action.weapon,
                          baseWeapon:
                              WEAPONS[action.weapon].kind === "base"
                                  ? action.weapon
                                  : u.baseWeapon,
                          swapCooldown:
                              (u.swapCooldown || 0) > 0
                                  ? u.swapCooldown
                                  : RULES.WEAPON_SWAP_COOLDOWN + 1,
                      }
                    : u,
            );
            const next = {
                ...invalidateWeaponIntel(state, [unitId]),
                units,
                phase: "play",
                pendingWeapon: null,
                events: [
                    ...state.events,
                    { type: "WeaponPicked", unitId, weapon: action.weapon },
                ],
            };
            const { targets } = findAutoBattleTargets(next, unitId);
            if (targets.length === 1)
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: unitId,
                    defenderId: targets[0],
                    fromPos: state.pendingWeapon.fromPos,
                });
            if (targets.length > 1 && state.activePlayer === PLAYER.HUMAN)
                return {
                    ...next,
                    phase: "target",
                    pendingBattle: {
                        attackerId: unitId,
                        targets,
                        fromPos: state.pendingWeapon.fromPos,
                        attackerOwner: state.activePlayer,
                    },
                };
            if (targets.length > 1) {
                const targetId = chooseAiTarget(
                    makeObservation(next, PLAYER.AI),
                    unitId,
                    targets,
                );
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: unitId,
                    defenderId: targetId || targets[0],
                    fromPos: state.pendingWeapon.fromPos,
                });
            }
            return reducer(
                { ...next, extraTurn: null },
                { type: ACTIONS.END_TURN },
            );
        }

        case ACTIONS.SKIP_BONUS_WEAPON: {
            if (state.phase !== "weapon" || !state.pendingWeapon) return state;
            const unitId = state.pendingWeapon.unitId;
            const next = { ...state, phase: "play", pendingWeapon: null };
            const { targets } = findAutoBattleTargets(next, unitId);
            if (targets.length === 1)
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: unitId,
                    defenderId: targets[0],
                    fromPos: state.pendingWeapon.fromPos,
                });
            if (targets.length > 1 && state.activePlayer === PLAYER.HUMAN)
                return {
                    ...next,
                    phase: "target",
                    pendingBattle: {
                        attackerId: unitId,
                        targets,
                        fromPos: state.pendingWeapon.fromPos,
                        attackerOwner: state.activePlayer,
                    },
                };
            if (targets.length > 1) {
                const targetId = chooseAiTarget(
                    makeObservation(next, PLAYER.AI),
                    unitId,
                    targets,
                );
                return reducer(next, {
                    type: ACTIONS.ATTACK,
                    attackerId: unitId,
                    defenderId: targetId || targets[0],
                    fromPos: state.pendingWeapon.fromPos,
                });
            }
            return reducer(
                { ...next, extraTurn: null },
                { type: ACTIONS.END_TURN },
            );
        }

        case ACTIONS.SWAP_WEAPON: {
            const pending = state.pendingSwap;
            if (
                !pending ||
                state.phase !== "play" ||
                pending.ownerId !== state.activePlayer ||
                state.turnCounter[state.activePlayer] < pending.availableAt ||
                pending.unitId !== action.unitId ||
                !isHumanBaseWeapon(action.weapon)
            )
                return state;
            const unit = state.units.find(
                (u) => u.id === pending.unitId && u.alive,
            );
            if (!unit || unit.cursed || (unit.swapCooldown || 0) > 0)
                return state;
            const units = state.units.map((u) =>
                u.id === unit.id
                    ? {
                          ...u,
                          weapon: action.weapon,
                          baseWeapon: action.weapon,
                          swapCooldown: RULES.WEAPON_SWAP_COOLDOWN + 1,
                      }
                    : u,
            );
            return reducer(
                {
                    ...invalidateWeaponIntel(state, [unit.id]),
                    units,
                    pendingSwap: null,
                    events: [
                        ...state.events,
                        {
                            type: "WeaponPicked",
                            unitId: unit.id,
                            weapon: action.weapon,
                        },
                    ],
                },
                { type: ACTIONS.END_TURN },
            );
        }

        case ACTIONS.EXCHANGE_WEAPONS: {
            if (
                state.phase !== "play" ||
                state.uiBusy ||
                !canExchangeWeapons(state, action.firstId, action.secondId)
            )
                return state;
            const a = state.units.find((u) => u.id === action.firstId);
            const b = state.units.find((u) => u.id === action.secondId);
            const units = state.units.map((u) =>
                u.id === a.id
                    ? { ...u, weapon: b.weapon, baseWeapon: b.baseWeapon }
                    : u.id === b.id
                      ? { ...u, weapon: a.weapon, baseWeapon: a.baseWeapon }
                      : u,
            );
            return reducer(
                {
                    ...invalidateWeaponIntel(state, [a.id, b.id]),
                    units,
                    events: [
                        ...state.events,
                        {
                            type: "WeaponsExchanged",
                            firstId: a.id,
                            secondId: b.id,
                        },
                    ],
                },
                { type: ACTIONS.END_TURN },
            );
        }

        default:
            return state;
    }
}
