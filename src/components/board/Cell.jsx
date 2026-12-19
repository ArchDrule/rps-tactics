import { memo } from "react";
import { BONUSES } from "../../engine/constants.js";

const WEAPON_SHORT = {
    rock: "К",
    scissors: "Н",
    paper: "Б",
    spear: "КН",
    axe: "КБ",
    sickle: "НБ",
    unknown: "?",
};

function Cell({
    x,
    y,
    terrain,
    bonus,
    debris,
    zone,
    unit,
    isSelected,
    isReachable,
    isFogged,
    onClick,
    onContextMenu,
    isExtraTurn = false,
}) {
    const cls = [
        "cell",
        `cell--${zone}`,
        terrain === "rock" ? "cell--rock" : "",
        isReachable ? "cell--reachable" : "",
        isSelected ? "cell--selected" : "",
        isFogged ? "cell--fogged" : "",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div
            className={cls}
            title={`(${x}, ${y})`}
            onClick={() => onClick(x, y)}
            onContextMenu={(event) => onContextMenu?.(event, x, y)}
        >
            {terrain === "rock" && <span className="cell__rock">▲</span>}
            {!isFogged && bonus && (
                <span className="cell__bonus">{BONUSES[bonus].symbol}</span>
            )}
            {debris && <span className="cell__debris" title="Обломки бумаги">▧</span>}
            {unit && (
                <span className={`cell__unit cell__unit--${unit.owner}${isExtraTurn ? " cell__unit--extra-turn" : ""}`} title={isExtraTurn ? "Доступен дополнительный ход" : undefined}>
                    {WEAPON_SHORT[unit.weapon] || "?"}
                </span>
            )}
            {isFogged && <span className="cell__fog" />}
        </div>
    );
}

export default memo(Cell);
