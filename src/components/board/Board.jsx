import Cell from "./Cell.jsx";
import { getZone } from "../../engine/zones.js";
import { WEAPONS } from "../../engine/constants.js";
import { createGlobalStyle } from "styled-components";

const BoardStyles = createGlobalStyle`
.board {
  --cell: 44px;
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--cell));
  width: max-content;
  border: 2px solid #2c3040;
}

.cell {
  position: relative;
  cursor: pointer;

  box-sizing: border-box;
  width: var(--cell);
  height: var(--cell);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  user-select: none;
}

.board--grid .cell {
  border: 1px solid rgba(255, 255, 255, 0.07);
}

/* Зоны: верх — ИИ, середина — нейтральная, низ — игрок */
.cell--ai {
  background: #2a1d22;
}

.cell--neutral {
  background: #1d212c;
}

.cell--human {
  background: #1b2433;
}

.cell--rock {
  background: #3a3f4f;
}

.cell__rock {
  color: #8b90a3;
}

.cell__bonus {
  color: #f2c14e;
  font-weight: 700;
}

.cell--reachable {
  outline: 2px solid #4a82f2;
  outline-offset: -2px;
  background: #1f2a44;
}

.cell--selected {
  outline: 2px solid #f2c14e;
  outline-offset: -2px;
}

.cell__unit {
  font-weight: 700;
  font-size: 16px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cell__unit--human {
  background: #2f6fed;
  color: #fff;
}

.cell__unit--ai {
  background: #b23a48;
  color: #fff;
}

.cell__fog {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.55);
  pointer-events: none;
  /* клики проходят сквозь */
}

/* Опционально: лёгкая текстура/шум, чтобы туман не был плоским. */
.cell--fogged {
  /* Ничего не меняем, чтобы клетка сохраняла цвет зоны. */
}

.cell__debris {
  color: #d7d0bc;
  font-size: 24px;
  font-weight: 900;
  text-shadow: 1px 1px #5b5140;
}

.scatter-board {
  --cell: 48px;
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--cell));
  width: max-content;
  max-width: 100%;
  border: 2px solid #596174;
  margin: 14px auto;
}

.scatter-board .cell {
  border: 1px solid rgba(255, 255, 255, .13);
  padding: 0;
  color: inherit;
}

.scatter-board .cell:disabled {
  cursor: default;
  opacity: 1;
}

.scatter-board .scatter-cell--pickable {
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(104, 169, 255, .32);
}

.scatter-board .scatter-cell--active {
  outline: 3px solid #f2c14e;
  outline-offset: -3px;
  background: #66551e;
}

.scatter-board .scatter-cell--origin {
  box-shadow: inset 0 0 0 3px #f0a45b;
}

.scatter-origin-mark {
  color: #ffbd7b;
  font-size: 24px;
  font-weight: 900;
}

.cell__unit--extra-turn {
  background: #f2c94c !important;
  color: #352a08 !important;
  box-shadow: 0 0 0 3px rgba(242, 201, 76, 0.42), 0 0 14px rgba(242, 201, 76, 0.9);
  animation: extra-turn-pulse 1.15s ease-in-out infinite alternate;
}

@keyframes extra-turn-pulse {
  from {
    filter: brightness(0.92);
  }

  to {
    filter: brightness(1.2);
  }
}


.cell__unit--cursed {
  outline: 3px solid #c45cff;
  outline-offset: 2px;
  box-shadow: 0 0 0 3px rgba(196, 92, 255, 0.24), 0 0 12px rgba(196, 92, 255, 0.75);
  animation: cursed-pulse 1.15s ease-in-out infinite alternate;
}

@keyframes cursed-pulse {
  from {
    outline-color: rgba(165, 75, 235, 0.65);
    box-shadow: 0 0 0 2px rgba(196, 92, 255, 0.18), 0 0 7px rgba(196, 92, 255, 0.45);
  }

  to {
    outline-color: #e0a0ff;
    box-shadow: 0 0 0 4px rgba(196, 92, 255, 0.38), 0 0 16px rgba(196, 92, 255, 0.95);
  }
}


.cell__unit--mercenary {
  outline: 3px solid #ffffff;
  outline-offset: 2px;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.22), 0 0 12px rgba(255, 255, 255, 0.72);
  animation: mercenary-pulse 1.15s ease-in-out infinite alternate;
}

@keyframes mercenary-pulse {
  from {
    outline-color: rgba(220, 226, 238, 0.65);
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.16), 0 0 7px rgba(255, 255, 255, 0.42);
  }

  to {
    outline-color: #ffffff;
    box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.38), 0 0 16px rgba(255, 255, 255, 0.95);
  }
}

.cell__unit--shielded {
  outline: 3px solid #55d9ff;
  outline-offset: 2px;
  box-shadow: 0 0 0 3px rgba(85, 217, 255, 0.24), 0 0 12px rgba(85, 217, 255, 0.72);
  animation: shield-pulse 1.15s ease-in-out infinite alternate;
}

@keyframes shield-pulse {
  from {
    outline-color: rgba(75, 185, 225, 0.65);
    box-shadow: 0 0 0 2px rgba(85, 217, 255, 0.18), 0 0 7px rgba(85, 217, 255, 0.42);
  }

  to {
    outline-color: #a5efff;
    box-shadow: 0 0 0 4px rgba(85, 217, 255, 0.38), 0 0 16px rgba(85, 217, 255, 0.95);
  }
}
`;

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
    const turnCounter = view.turnCounter || {};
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
            <BoardStyles />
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
                            weaponLabel={WEAPONS[unit?.weapon]?.label ?? ""}
                            beatsDescription={
                                WEAPONS[unit?.weapon]?.beatsDescription ?? ""
                            }
                            isExtraTurn={unit?.id === extraTurnUnitId}
                            isCursed={!!unit?.cursed}
                            isMercenary={!!unit?.mercenary}
                            mercenaryTurnsRemaining={
                                unit?.mercenary
                                    ? Math.max(
                                          0,
                                          (unit.expiresAt ?? 0) -
                                              (turnCounter[unit.owner] ?? 0) -
                                              1,
                                      )
                                    : 0
                            }
                            hasDoubleWeapon={
                                WEAPONS[unit?.weapon]?.kind === "double"
                            }
                            isShielded={
                                unit?.effects?.some(
                                    (effect) => effect.type === "shield",
                                ) ?? false
                            }
                            isSelected={unit?.id === selectedUnitId}
                            isReachable={reachableSet.has(k)}
                            isFogged={
                                view.visible ? !view.visible.has(k) : false
                            }
                            onClick={onCellClick}
                            onContextMenu={onCellContextMenu}
                        />
                    );
                }),
            )}
        </div>
    );
}
