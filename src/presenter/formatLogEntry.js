import { WEAPONS, PLAYER } from "../engine/constants.js";

// Возвращает строку лога для события с точки зрения игрока.
export function formatLogEntry(event, me = PLAYER.HUMAN) {
    const isMine = (unitId) =>
        unitId?.startsWith(me === PLAYER.HUMAN ? "h" : "a");

    const weaponName = (id) => WEAPONS[id]?.label ?? "?";

    switch (event.type) {
        case "UnitMoved":
            if (!isMine(event.unitId)) return null;
            return `${weaponName(event.weapon)}: (${event.from.x},${event.from.y}) → (${event.to.x},${event.to.y})`;

        case "BattleResolved": {
            const iAmAttacker = isMine(event.attackerId);
            const iAmDefender = isMine(event.defenderId);
            if (!iAmAttacker && !iAmDefender) return null;

            // Своё оружие знаем всегда, вражеское — только если разведано.
            const myWeapon = iAmAttacker
                ? event.attackerWeaponBefore
                : event.defenderWeaponBefore;
            const enemyWeapon = iAmAttacker
                ? event.defenderWeaponBefore
                : event.attackerWeaponBefore;
            const enemyRevealed = event.enemyWeaponRevealed === true; // ← задел под разведку

            const myWin =
                (iAmAttacker && event.result === "win") ||
                (iAmDefender && event.result === "lose");
            const draw = event.result === "draw";

            const myName = weaponName(myWeapon);
            const enemyName = enemyRevealed ? weaponName(enemyWeapon) : "Враг";

            if (draw) return `${myName} vs ${enemyName}: ничья, оба отступили`;
            return myWin
                ? `${myName} vs ${enemyName}: победа`
                : `${myName} vs ${enemyName}: поражение`;
        }

        case "UnitDied":
            // Погиб свой — показываем; погиб ИИ — уже отражено в BattleResolved.
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)} погиб на (${event.pos.x},${event.pos.y})`
                : null;

        case "UnitRetreated":
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)} отступил на (${event.pos.x},${event.pos.y})`
                : null;

        case "WeaponBroken":
            return isMine(event.unitId)
                ? `${weaponName(event.weaponBefore)}: двойное оружие сломалось`
                : null;

        case "PaperScatterPending":
            return event.ownerId === me
                ? `Бумага рассыпалась на (${event.pos.x},${event.pos.y})`
                : null;

        case "BreakthroughDetected":
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)} достиг края противника (прорыв)`
                : null;

        case "DeployConfirmed":
            return "Расстановка подтверждена";

        // Задел под будущие события (бонусы):
        case "BonusScout":
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)}: разведка (разведано оружие врагов в радиусе 5)`
                : null;
        case "BonusWeapon":
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)} подобрал оружие`
                : null;
        case "BonusSurprise":
            return isMine(event.unitId)
                ? `${weaponName(event.weapon)}: сюрприз — ${event.description ?? "неизвестный эффект"}`
                : null;
        case "PaperScattered":
            return event.ownerId === me
                ? `Бумага создала препятствия: ${event.positions.map((p) => `(${p.x},${p.y})`).join(", ") || "нет доступных клеток"}`
                : null;
        case "WeaponPicked":
            return isMine(event.unitId)
                ? `Подобрано оружие: ${weaponName(event.weapon)}`
                : null;
        case "WeaponsExchanged":
            return isMine(event.firstId)
                ? `Обмен оружием между ${event.firstId} и ${event.secondId}`
                : null;

        default:
            return null;
    }
}
