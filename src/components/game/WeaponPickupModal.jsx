import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS } from "../../engine/constants.js";
import Modal from "../common/Modal.jsx";

export default function WeaponPickupModal() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    if (state.phase !== "weapon" || !state.pendingWeapon) return null;
    return (
        <Modal title="Подбор оружия" onClose={null}>
            <p>
                Выберите оружие. Двойное оружие одноразовое и после боя вернётся
                к базовому.
            </p>
            <div className="weapon-pick-list">
                {state.pendingWeapon.options.map((id) => (
                    <button
                        key={id}
                        title={WEAPONS[id].beatsDescription}
                        onClick={() =>
                            dispatch({
                                type: ACTIONS.CHOOSE_BONUS_WEAPON,
                                weapon: id,
                            })
                        }
                    >
                        {WEAPONS[id].label}
                    </button>
                ))}
            </div>
            <button
                onClick={() => dispatch({ type: ACTIONS.SKIP_BONUS_WEAPON })}
            >
                Оставить текущее оружие
            </button>
        </Modal>
    );
}
