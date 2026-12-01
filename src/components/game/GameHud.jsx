import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS, PLAYER } from "../../engine/constants.js";

// Верхняя панель: чей ход, выбранный юнит, кнопки. Пока минимально.

export default function GameHud() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const selected = state.units.find((u) => u.id === state.selectedUnitId);

    return (
        <div className="hud">
            <div>
                Ход: {state.activePlayer === PLAYER.HUMAN ? "игрок" : "ИИ"}
            </div>
            {selected ? (
                <div>
                    Выбран {selected.id} ({WEAPONS[selected.weapon].label}) —{" "}
                    {selected.pos.x}, {selected.pos.y}
                </div>
            ) : (
                <div>Юнит не выбран</div>
            )}
            <button
                onClick={() => dispatch({ type: ACTIONS.DESELECT })}
                disabled={!selected}
            >
                Снять выбор
            </button>
        </div>
    );
}
