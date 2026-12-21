import { WEAPONS, PLAYER } from "../engine/constants.js";
import { resolveBattle } from "../engine/rules/combat.js";

/**
 * Эвристика выбора цели для ИИ.
 */
export function chooseAiTarget(view, attackerId, targetIds) {
    const attacker = view.units.find((u) => u.id === attackerId);
    if (!attacker || targetIds.length === 0) return null;

    let bestTargetId = targetIds[0];
    let bestScore = -Infinity;

    for (const targetId of targetIds) {
        const enemy = view.units.find((u) => u.id === targetId);
        if (!enemy) continue;

        const enemyWeaponId = enemy.weapon === "unknown" ? null : enemy.weapon;

        let score = 0;
        if (enemyWeaponId) {
            const outcome = resolveBattle(attacker.weapon, enemyWeaponId);
            if (outcome.result === "win") score = 100;
            else if (outcome.result === "draw") score = 10;
            else if (outcome.result === "lose") score = -100;
        }

        if (score > bestScore) {
            bestScore = score;
            bestTargetId = targetId;
        }
    }

    return bestTargetId;
}
