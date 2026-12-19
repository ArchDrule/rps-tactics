import { getReachableCells } from "../engine/movement.js";
import {
    findAutoBattleTargets,
    resolveBattle,
} from "../engine/rules/combat.js";
import { ACTIONS } from "../engine/reducer.js";
import { nextFloat } from "../engine/rng.js";

/**
 * Жадный ИИ с патрулированием и небольшим шумом.
 * @param {object} view  Observation для ИИ
 * @param {number} rngState
 * @returns {[object, number]}  [action, newRngState]
 */
export function chooseAiAction(view, rngState) {
    let s = rngState;
    const me = view.activePlayer;
    const myUnits = view.units.filter((u) => u.alive && u.owner === me &&
        (!view.extraTurn || u.id === view.extraTurn.unitId));
    if (myUnits.length === 0) return [{ type: ACTIONS.END_TURN }, s];

    const rows = view.board.length;
    const cols = view.board[0].length;
    const enemySideY = me === "human" ? 0 : rows - 1; // куда идти, если врагов не видно

    let best = null;

    for (const unit of myUnits) {
        const reachable = getReachableCells(view, unit.id);
        if (reachable.length === 0) continue;

        for (const opt of reachable) {
            const tempView = {
                ...view,
                units: view.units.map((u) =>
                    u.id === unit.id
                        ? { ...u, pos: { x: opt.x, y: opt.y } }
                        : u,
                ),
            };
            const { targets } = findAutoBattleTargets(tempView, unit.id, unit.pos);

            let score;
            let noise;
            [noise, s] = nextFloat(s); // небольшой шум на каждую опцию

            if (targets.length > 0) {
                // Бой: оцениваем исход по каждому врагу, берём лучший.
                let bestOutcomeScore = -Infinity;
                for (const targetId of targets) {
                    const enemy = view.units.find((u) => u.id === targetId);
                    const enemyWeapon =
                        enemy.weapon === "unknown" ? null : enemy.weapon;
                    const outcome = enemyWeapon
                        ? resolveBattle(unit.weapon, enemyWeapon)
                        : { result: "draw" };
                    const sc =
                        outcome.result === "win"
                            ? 100
                            : outcome.result === "draw"
                              ? 10
                              : -100;
                    if (sc > bestOutcomeScore) bestOutcomeScore = sc;
                }
                score = bestOutcomeScore + noise * 5;
            } else {
                // Нет видимых врагов — патрулируем к противоположному краю.
                const enemies = view.units.filter(
                    (u) => u.alive && u.owner !== me,
                );
                if (enemies.length > 0) {
                    const cheb = (a, b) =>
                        Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
                    const dist = Math.min(
                        ...enemies.map((e) =>
                            cheb({ x: opt.x, y: opt.y }, e.pos),
                        ),
                    );
                    score = -dist + noise * 5;
                } else {
                    // Врагов не видно вообще — двигаемся к enemySideY.
                    const distToEdge = Math.abs(opt.y - enemySideY);
                    score = -distToEdge + noise * 5;
                }
            }

            if (!best || score > best.score) {
                best = {
                    score,
                    action: {
                        type: ACTIONS.MOVE,
                        unitId: unit.id,
                        x: opt.x,
                        y: opt.y,
                    },
                };
            }
        }
    }

    return [best?.action ?? { type: ACTIONS.END_TURN }, s];
}
