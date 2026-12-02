import { useEffect, useRef } from "react";
import { useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS, PLAYER } from "../../engine/constants.js";
import { formatLogEntry } from "../../presenter/formatLogEntry.js";
import "./hud.css";

export default function GameHud({ view }) {
    const dispatch = useGameDispatch();
    const selected = view.units.find((u) => u.id === view.selectedUnitId);
    const logRef = useRef(null);

    // Автоскролл вниз при каждом новом ходе в истории.
    useEffect(() => {
        if (logRef.current) {
            logRef.current.scrollTop = logRef.current.scrollHeight;
        }
    }, [view.log.length]);

    return (
        <div className="hud">
            <div className="info-block">
                <div>
                    Ход: {view.activePlayer === PLAYER.HUMAN ? "игрок" : "ИИ"}
                </div>
                {selected ? (
                    <div>
                        Выбран <b>{WEAPONS[selected.weapon]?.label ?? "?"}</b> —{" "}
                        ({selected.pos.x},{selected.pos.y})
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

            <div className="hud__log" ref={logRef}>
                {view.log.map((entry, i) => {
                    const lines = entry.events
                        .map((e) => formatLogEntry(e))
                        .filter(Boolean);
                    if (lines.length === 0) return null;
                    return (
                        <div key={i} className="hud__log-turn">
                            <div className="hud__log-turn-num">
                                Ход {entry.turn}
                            </div>
                            {lines.map((line, j) => (
                                <div key={j} className="hud__log-line">
                                    {line}
                                </div>
                            ))}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
