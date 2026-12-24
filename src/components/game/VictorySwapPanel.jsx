import { useState } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { BASE_WEAPON_IDS, PLAYER, WEAPONS } from "../../engine/constants.js";

export default function VictorySwapPanel() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const pending = state.pendingSwap;
    const [weapon, setWeapon] = useState("rock");
    if (
        !pending ||
        pending.ownerId !== PLAYER.HUMAN ||
        state.activePlayer !== PLAYER.HUMAN ||
        state.turnCounter.human < pending.availableAt
    )
        return null;
    const unit = state.units.find((u) => u.id === pending.unitId && u.alive);
    if (!unit) return null;
    return (
        <section className="exchange-panel">
            <b>
                Награда за победу: смена оружия для{" "}
                {WEAPONS[unit.weapon]?.label ?? "?"} на ({unit.pos.x},{" "}
                {unit.pos.y})
            </b>
            <select value={weapon} onChange={(e) => setWeapon(e.target.value)}>
                {BASE_WEAPON_IDS.map((id) => (
                    <option key={id} value={id}>
                        {WEAPONS[id].label}
                    </option>
                ))}
            </select>
            <button
                disabled={(unit.swapCooldown || 0) > 0}
                onClick={() =>
                    dispatch({
                        type: ACTIONS.SWAP_WEAPON,
                        unitId: unit.id,
                        weapon,
                    })
                }
            >
                Сменить оружие (тратит ход)
            </button>
            {(unit.swapCooldown || 0) > 0 && (
                <small>Смена пока недоступна: действует перезарядка.</small>
            )}
        </section>
    );
}
