import Modal from "../common/Modal.jsx";
import { useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS, PLAYER } from "../../engine/constants.js";
import { createGlobalStyle } from "styled-components";

const TargetPickerStyles = createGlobalStyle`
.target-picker__hint { 
    margin: 0 0 12px; 
    color: #aab0c4; 
    font-size: 14px; 
}
.target-picker__list { 
    display: flex; 
    flex-direction: 
    column; 
    gap: 8px; 
}
.target-picker__item { 
    display: flex; 
    align-items: center; 
    gap: 12px; 
    padding: 8px 12px; 
    background: #14161c; 
    color: inherit; 
    border: 1px solid #2c3040; 
    border-radius: 4px; 
    cursor: 
    pointer; 
    font-size: 14px; 
}
.target-picker__item:hover { 
    border-color: #4a82f2; 
}
`;

export default function TargetPicker({ view }) {
    const dispatch = useGameDispatch();
    const { pendingBattle } = view;

    if (view.phase !== "target" || !pendingBattle) return null;
    if (pendingBattle.attackerOwner !== PLAYER.HUMAN) return null; // защита

    const targets = pendingBattle.targets
        .map((id) => view.units.find((u) => u.id === id))
        .filter(Boolean);

    return (
        <>
            <TargetPickerStyles />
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
                            <span
                                className={`cell__unit cell__unit--${t.owner}`}
                            >
                                {WEAPONS[t.weapon]?.label?.[0] ?? "?"}
                            </span>
                            <span>
                                ({t.pos.x}, {t.pos.y})
                            </span>
                        </button>
                    ))}
                </div>
            </Modal>
        </>
    );
}
