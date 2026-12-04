import { WEAPONS, PLAYER } from "../engine/constants.js";
import { resolveBattle } from "../engine/rules/combat.js";

/**
 * Эвристика выбора цели для ИИ.
 * @param {object} view Observation
 * @param {string} attackerId
 * @param {string[]} targetIds
 * @returns {string} id выбранной цели
 */
export function chooseAiTarget(view, attackerId, targetIds) {
    const attacker = view.units.find((u) => u.id === attackerId);
    if (!attacker || targetIds.length === 0) return null;

    let bestTargetId = targetIds[0];
    let bestScore = -Infinity;

    for (const targetId of targetIds) {
        const enemy = view.units.find((u) => u.id === targetId);
        if (!enemy) continue;

        // Оружие врага может быть неизвестно (туман). Если неизвестно, считаем шансы равными.
        const enemyWeaponId = enemy.weapon === "unknown" ? null : enemy.weapon;

        let score = 0;
        if (enemyWeaponId) {
            const outcome = resolveBattle(attacker.weapon, enemyWeaponId);
            if (outcome.result === "win") score = 100;
            else if (outcome.result === "draw") score = 10;
            else if (outcome.result === "lose") score = -100;
        }

        // Если несколько целей с одинаковым счетом, выбираем ту, что ближе к краю (чтобы быстрее прорваться)
        // или просто первую по порядку. Для детерминизма просто оставляем первую.
        if (score > bestScore) {
            bestScore = score;
            bestTargetId = targetId;
        }
    }

    return bestTargetId;
}
