import Modal from "../common/Modal.jsx";
import { useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS, PLAYER } from "../../engine/constants.js";

export default function TargetPicker({ view }) {
    const dispatch = useGameDispatch();
    const { pendingBattle } = view;

    // Показываем только в фазе 'target'
    if (view.phase !== "target" || !pendingBattle) return null;
    if (pendingBattle.attackerOwner !== PLAYER.HUMAN) return null; // защита

    const targets = pendingBattle.targets
        .map((id) => view.units.find((u) => u.id === id))
        .filter(Boolean);

    return (
        <Modal title="Выбор цели">
            <p className="target-picker__hint">
                Несколько врагов в радиусе атаки. Выберите, с кем драться.
            </p>
            <div className="target-picker__list">
                {targets.map((t) => (
                    <button
                        key={t.id}
                        className="target-picker__item"
                        onClick={() =>
                            dispatch({
                                type: ACTIONS.RESOLVE_TARGET,
                                defenderId: t.id,
                            })
                        }
                    >
                        <span className={`cell__unit cell__unit--${t.owner}`}>
                            {WEAPONS[t.weapon]?.label?.[0] ?? "?"}
                        </span>
                        <span>
                            ({t.pos.x}, {t.pos.y})
                        </span>
                    </button>
                ))}
            </div>
        </Modal>
    );
}
