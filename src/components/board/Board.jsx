import Cell from "./Cell.jsx";
import { getZone } from "../../engine/zones.js";
import "./board.css";

export default function Board({
    view,
    reachable = [],
    onCellClick,
    onCellContextMenu,
    extraTurnUnitId = null,
    showGrid = true,
}) {
    const { board, units, selectedUnitId } = view;
    const rows = board.length;
    const cols = board[0].length;
    const reachableSet = new Set(reachable.map((c) => `${c.x},${c.y}`));
    const unitByCell = new Map(
        units.filter((u) => u.alive).map((u) => [`${u.pos.x},${u.pos.y}`, u]),
    );

    return (
        <div
            className={`board${showGrid ? " board--grid" : ""}`}
            style={{ "--cols": cols }}
            role="group"
            aria-label="Поле боя"
        >
            {board.flatMap((row, y) =>
                row.map((cell, x) => {
                    const k = `${x},${y}`;
                    const unit = unitByCell.get(k) || null;
                    return (
                        <Cell
                            key={k}
                            x={x}
                            y={y}
                            terrain={cell.terrain}
                            bonus={cell.bonus}
                            debris={cell.debris}
                            zone={getZone(y, rows)}
                            unit={unit}
                            isExtraTurn={unit?.id === extraTurnUnitId}
                            isSelected={unit?.id === selectedUnitId}
                            isReachable={reachableSet.has(k)}
                            isFogged={view.visible ? !view.visible.has(k) : false}
                            onClick={onCellClick}
                            onContextMenu={onCellContextMenu}
                        />
                    );
                }),
            )}
        </div>
    );
}
