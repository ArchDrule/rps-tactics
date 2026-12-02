import { useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS, PLAYER } from "../../engine/constants.js";
import { formatEvent } from "../../presenter/formatEvent.js";

export default function GameHud({ view }) {
    const dispatch = useGameDispatch();
    const selected = view.units.find((u) => u.id === view.selectedUnitId);

    return (
        <div className="hud">
            <div>
                Ход: {view.activePlayer === PLAYER.HUMAN ? "игрок" : "ИИ"}
            </div>
            {selected ? (
                <div>
                    Выбран {selected.id} (
                    {WEAPONS[selected.weapon]?.label ?? "?"}) — {selected.pos.x}
                    ,{selected.pos.y}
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
            <div className="hud__log">
                {view.events.length === 0
                    ? "—"
                    : view.events.map((e, i) => (
                          <div key={i}>{formatEvent(e)}</div>
                      ))}
            </div>
        </div>
    );
}
