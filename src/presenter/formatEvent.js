import { WEAPONS } from "../engine/constants.js";

// Человекочитаемое описание события для лога.
export function formatEvent(event) {
    switch (event.type) {
        case "UnitMoved":
            return `Юнит ${event.unitId}: (${event.from.x},${event.from.y}) → (${event.to.x},${event.to.y})`;
        case "BattleResolved": {
            const res = { win: "победа", lose: "поражение", draw: "ничья" }[
                event.result
            ];
            return `Бой ${event.attackerId} vs ${event.defenderId}: ${res} (${WEAPONS[event.attackerWeaponBefore]?.label} vs ${WEAPONS[event.defenderWeaponBefore]?.label})`;
        }
        case "UnitDied":
            return `Юнит ${event.unitId} погиб на (${event.pos.x},${event.pos.y})`;
        case "UnitRetreated":
            return `Юнит ${event.unitId} отступил на (${event.pos.x},${event.pos.y})`;
        case "WeaponBroken":
            return `Юнит ${event.unitId}: двойное оружие ${WEAPONS[event.weaponBefore]?.label} сломалось`;
        case "PaperScatterPending":
            return `Бумага юнита ${event.ownerId} рассыпалась на (${event.pos.x},${event.pos.y})`;
        case "BreakthroughDetected":
            return `Прорыв: юнит ${event.unitId} достиг края противника`;
        case "DeployConfirmed":
            return "Расстановка подтверждена";
        default:
            return event.type;
    }
}
