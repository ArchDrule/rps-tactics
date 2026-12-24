import { useMemo } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { PLAYER, WEAPONS } from "../../engine/constants.js";
import { canExchangeWeapons } from "../../engine/rules/bonuses.js";
import Modal from "../common/Modal.jsx";

export default function ExchangePanel({ firstId, onClose }) {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const allies = useMemo(
        () =>
            state.units.filter(
                (u) =>
                    u.alive &&
                    u.owner === PLAYER.HUMAN &&
                    u.id !== firstId &&
                    canExchangeWeapons(state, firstId, u.id),
            ),
        [state, firstId],
    );
    const first = state.units.find((u) => u.id === firstId);
    if (!first || state.phase !== "play" || state.activePlayer !== PLAYER.HUMAN)
        return null;
    return (
        <Modal title="Обмен оружием" onClose={onClose}>
            <p>
                Выберите соседнего союзника для обмена с юнитом на (
                {first.pos.x}, {first.pos.y}). Оба юнита должны иметь базовое
                оружие и не двигаться в этом ходу.
            </p>
            {allies.length ? (
                <div className="exchange-options">
                    {allies.map((u) => (
                        <button
                            key={u.id}
                            onClick={() => {
                                dispatch({
                                    type: ACTIONS.EXCHANGE_WEAPONS,
                                    firstId,
                                    secondId: u.id,
                                });
                                onClose();
                            }}
                        >
                            <span className="cell__unit cell__unit--human">
                                {u.weapon === "rock"
                                    ? "К"
                                    : u.weapon === "paper"
                                      ? "Б"
                                      : "Н"}
                            </span>
                            {WEAPONS[u.weapon]?.label} — ({u.pos.x}, {u.pos.y})
                        </button>
                    ))}
                </div>
            ) : (
                <p>Нет доступных соседних союзников для обмена.</p>
            )}
        </Modal>
    );
}
