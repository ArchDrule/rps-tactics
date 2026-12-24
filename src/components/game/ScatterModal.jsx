import { useMemo, useState } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { getScatterCandidates } from "../../engine/rules/paper.js";
import { getZone } from "../../engine/zones.js";
import { BONUSES } from "../../engine/constants.js";
import Modal from "../common/Modal.jsx";

const SHORT = {
    rock: "К",
    scissors: "Н",
    paper: "Б",
    spear: "КН",
    axe: "КБ",
    sickle: "НБ",
};

export default function ScatterModal() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const [selected, setSelected] = useState([]);
    const pending = state.pendingScatter;
    const snapshot = pending?.snapshot || state;
    const candidates = useMemo(
        () => (pending ? getScatterCandidates(snapshot, pending.pos) : []),
        [pending, snapshot],
    );
    if (state.phase !== "scatter" || !pending) return null;
    const candidateSet = new Set(candidates.map((p) => `${p.x},${p.y}`));
    const unitByCell = new Map(
        snapshot.units
            .filter((u) => u.alive)
            .map((u) => [`${u.pos.x},${u.pos.y}`, u]),
    );
    const rows = snapshot.board.length;
    const cols = snapshot.board[0].length;
    const x0 = Math.max(0, pending.pos.x - 3),
        x1 = Math.min(cols - 1, pending.pos.x + 3);
    const y0 = Math.max(0, pending.pos.y - 3),
        y1 = Math.min(rows - 1, pending.pos.y + 3);
    const toggle = (p) =>
        setSelected((old) =>
            old.some((q) => q.x === p.x && q.y === p.y)
                ? old.filter((q) => q.x !== p.x || q.y !== p.y)
                : old.length < 2
                  ? [...old, p]
                  : old,
        );
    return (
        <Modal title="Рассыпание бумаги" onClose={null}>
            <p>
                Выберите до двух клеток в пределах 3 клеток от места гибели.
                Поле показано в том состоянии, в котором его видела Бумага.
            </p>
            <div className="scatter-board" style={{ "--cols": x1 - x0 + 1 }}>
                {Array.from({ length: y1 - y0 + 1 }, (_, ry) => {
                    const y = y0 + ry;
                    return Array.from({ length: x1 - x0 + 1 }, (_, rx) => {
                        const x = x0 + rx,
                            key = `${x},${y}`;
                        const cell = snapshot.board[y][x],
                            unit = unitByCell.get(key);
                        const canPick = candidateSet.has(key);
                        const active = selected.some(
                            (p) => p.x === x && p.y === y,
                        );
                        return (
                            <button
                                key={key}
                                type="button"
                                title={`(${x}, ${y})`}
                                disabled={!canPick}
                                className={`cell cell--${getZone(y, rows)}${cell.terrain === "rock" ? " cell--rock" : ""}${active ? " scatter-cell--active" : ""}${x === pending.pos.x && y === pending.pos.y ? " scatter-cell--origin" : ""}${canPick ? " scatter-cell--pickable" : ""}`}
                                onClick={() => canPick && toggle({ x, y })}
                            >
                                {cell.terrain === "rock" && (
                                    <span className="cell__rock">▲</span>
                                )}
                                {cell.bonus && (
                                    <span className="cell__bonus">
                                        {BONUSES[cell.bonus]?.symbol}
                                    </span>
                                )}
                                {cell.debris && (
                                    <span className="cell__debris">▧</span>
                                )}
                                {unit && (
                                    <span
                                        className={`cell__unit cell__unit--${unit.owner}`}
                                    >
                                        {SHORT[unit.weapon] || "?"}
                                    </span>
                                )}
                                {x === pending.pos.x &&
                                    y === pending.pos.y &&
                                    !unit && (
                                        <span className="scatter-origin-mark">
                                            ✕
                                        </span>
                                    )}
                            </button>
                        );
                    });
                })}
            </div>
            <p>Выбрано: {selected.length}/2</p>
            <button
                onClick={() => {
                    dispatch({
                        type: ACTIONS.SCATTER_PAPER,
                        positions: selected,
                    });
                    setSelected([]);
                }}
            >
                Подтвердить
            </button>
        </Modal>
    );
}
