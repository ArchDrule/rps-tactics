import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import {
    WEAPONS,
    BASE_WEAPON_IDS,
    PLAYER,
    RULES,
} from "../../engine/constants.js";
import Modal from "../common/Modal.jsx";
import { createGlobalStyle } from "styled-components";

const DeployStyles = createGlobalStyle`
.deploy__hint {
    margin: 0 0 12px;
    color: #aab0c4;
    font-size: 14px;
}

.deploy__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
}

.deploy__table th,
.deploy__table td {
    text-align: left;
    padding: 6px 8px;
    border-bottom: 1px solid #2c3040;
}

.deploy__table select {
    padding: 4px 6px;
    background: #14161c;
    color: inherit;
    border: 1px solid #2c3040;
    border-radius: 4px;
}

.deploy__pos {
    color: #8b90a3;
    font-variant-numeric: tabular-nums;
}

.deploy__counts {
    display: flex;
    gap: 16px;
    margin: 12px 0;
    font-size: 13px;
    color: #aab0c4;
}

.deploy__warn {
    margin: 0 0 12px;
    padding: 8px 10px;
    background: #3a2a1d;
    border-left: 3px solid #f2c14e;
    border-radius: 4px;
    font-size: 13px;
    color: #f2c14e;
}

.deploy__actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 8px;
}

.deploy__btn {
    padding: 8px 14px;
    border-radius: 4px;
    cursor: pointer;
    border: 0;
    font-size: 14px;
}

.deploy__btn--primary {
    background: #2f6fed;
    color: #fff;
}

.deploy__btn--primary:hover {
    background: #4a82f2;
}

.deploy__btn--ghost {
    background: transparent;
    color: #aab0c4;
    border: 1px solid #2c3040;
}

.deploy__btn--ghost:hover {
    color: #e8e8ee;
    border-color: #4a82f2;
}
`;

export default function DeployModal() {
    const state = useGameState();
    const dispatch = useGameDispatch();

    if (state.phase !== "deploy") return null;

    const humanUnits = state.units.filter((u) => u.owner === PLAYER.HUMAN);
    const counts = { rock: 0, scissors: 0, paper: 0 };
    humanUnits.forEach((u) => {
        counts[u.baseWeapon] = (counts[u.baseWeapon] || 0) + 1;
    });
    const missing = BASE_WEAPON_IDS.filter((id) => counts[id] === 0);

    const onWeaponChange = (unitId, weapon) =>
        dispatch({ type: ACTIONS.SET_UNIT_WEAPON, unitId, weapon });

    return (
        <Modal title="Расстановка" onClose={null}>
            <DeployStyles />
            <p className="deploy__hint">
                У каждого из {RULES.UNITS_PER_PLAYER} юнитов выберите базовое
                оружие. ИИ расставлен автоматически.
            </p>

            <table className="deploy__table">
                <thead>
                    <tr>
                        <th>Юнит</th>
                        <th>Оружие</th>
                        <th>Позиция</th>
                    </tr>
                </thead>
                <tbody>
                    {humanUnits.map((u) => (
                        <tr key={u.id}>
                            <td>{u.id}</td>
                            <td>
                                <select
                                    value={u.baseWeapon}
                                    onChange={(e) =>
                                        onWeaponChange(u.id, e.target.value)
                                    }
                                >
                                    {BASE_WEAPON_IDS.map((id) => (
                                        <option key={id} value={id}>
                                            {WEAPONS[id].label}
                                        </option>
                                    ))}
                                </select>
                            </td>
                            <td className="deploy__pos">
                                ({u.pos.x}, {u.pos.y})
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="deploy__counts">
                {BASE_WEAPON_IDS.map((id) => (
                    <span key={id} className="deploy__count">
                        {WEAPONS[id].label}: <b>{counts[id] || 0}</b>
                    </span>
                ))}
            </div>

            {missing.length > 0 && (
                <p className="deploy__warn">
                    Внимание: нет юнитов с оружием{" "}
                    {missing.map((id) => WEAPONS[id].label).join(", ")}. Играть
                    можно, но будет сложнее.
                </p>
            )}

            <div className="deploy__actions">
                <button
                    type="button"
                    className="deploy__btn deploy__btn--ghost"
                    onClick={() => dispatch({ type: ACTIONS.RANDOMIZE_DEPLOY })}
                >
                    Перегенерировать случайно
                </button>
                <button
                    type="button"
                    className="deploy__btn deploy__btn--primary"
                    onClick={() => dispatch({ type: ACTIONS.CONFIRM_DEPLOY })}
                >
                    В бой
                </button>
            </div>
        </Modal>
    );
}
