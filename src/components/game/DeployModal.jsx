import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import {
    WEAPONS,
    BASE_WEAPON_IDS,
    PLAYER,
    RULES,
} from "../../engine/constants.js";
import Modal from "../common/Modal.jsx";
import "./deploy.css";

// Модалка расстановки. Открыта, пока phase === 'deploy'.
// Два режима: «Случайно» (текущая расстановка + кнопка перемешать)
// и «Вручную» (селект оружия для каждого юнита игрока).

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
