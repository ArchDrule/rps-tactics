import { useEffect } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { getReachableCells } from "../../engine/movement.js";
import Board from "../board/Board.jsx";
import GameHud from "./GameHud.jsx";
import DeployModal from "./DeployModal.jsx";

export default function GameScreen() {
    const state = useGameState();
    const dispatch = useGameDispatch();

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === "Escape") dispatch({ type: ACTIONS.DESELECT });
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [dispatch]);

    const reachable = state.selectedUnitId
        ? getReachableCells(state, state.selectedUnitId)
        : [];

    const unitByCell = new Map(
        state.units
            .filter((u) => u.alive)
            .map((u) => [`${u.pos.x},${u.pos.y}`, u]),
    );
    const reachableSet = new Set(reachable.map((c) => `${c.x},${c.y}`));

    const onCellClick = (x, y) => {
        const unit = unitByCell.get(`${x},${y}`);
        if (unit && unit.owner === "human") {
            dispatch({ type: ACTIONS.SELECT_UNIT, unitId: unit.id });
            return;
        }
        if (state.selectedUnitId && reachableSet.has(`${x},${y}`)) {
            dispatch({
                type: ACTIONS.MOVE,
                unitId: state.selectedUnitId,
                x,
                y,
            });
            return;
        }
        dispatch({ type: ACTIONS.DESELECT });
    };

    return (
        <div className="game-screen">
            <GameHud />
            <div style={{ fontSize: 12, opacity: 0.6 }}>
                phase: {state.phase}
            </div>
            <Board
                board={state.board}
                units={state.units}
                selectedUnitId={state.selectedUnitId}
                reachable={reachable}
                onCellClick={onCellClick}
                showGrid
            />
            <DeployModal />
        </div>
    );
}
