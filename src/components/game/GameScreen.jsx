import { useMemo } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { makeObservation } from "../../engine/observation.js";
import { ACTIONS } from "../../engine/reducer.js";
import { getReachableCells } from "../../engine/movement.js";
import { usePresenter } from "../../presenter/usePresenter.js";
import { useAiTurn } from "./useAiTurn.js";
import Board from "../board/Board.jsx";
import GameHud from "./GameHud.jsx";
import DeployModal from "./DeployModal.jsx";
import "./gameScreen.css";

export default function GameScreen() {
    const state = useGameState();
    const dispatch = useGameDispatch();

    // ВАЖНО: gameScreen рендерит Observation для human, а reducer работает с полным state.
    // dispatch шлёт команды, reducer применяет их к полному state — это правильно.
    const view = useMemo(() => makeObservation(state, "human"), [state]);

    usePresenter();
    useAiTurn();

    const reachable = view.selectedUnitId
        ? getReachableCells(view, view.selectedUnitId)
        : [];

    const unitByCell = new Map(
        view.units
            .filter((u) => u.alive)
            .map((u) => [`${u.pos.x},${u.pos.y}`, u]),
    );
    const reachableSet = new Set(reachable.map((c) => `${c.x},${c.y}`));

    const onCellClick = (x, y) => {
        if (state.uiBusy || state.phase !== "play") return;
        const unit = unitByCell.get(`${x},${y}`);
        if (unit && unit.owner === "human") {
            dispatch({ type: ACTIONS.SELECT_UNIT, unitId: unit.id });
            return;
        }
        if (view.selectedUnitId && reachableSet.has(`${x},${y}`)) {
            dispatch({ type: ACTIONS.MOVE, unitId: view.selectedUnitId, x, y });
            return;
        }
        dispatch({ type: ACTIONS.DESELECT });
    };

    return (
        <div className="game-screen">
            <GameHud view={view} />
            <Board
                view={view}
                reachable={reachable}
                onCellClick={onCellClick}
                showGrid
            />
            <DeployModal />
        </div>
    );
}
