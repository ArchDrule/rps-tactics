import { useEffect, useMemo, useRef, useState } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { makeObservation } from "../../engine/observation.js";
import { ACTIONS } from "../../engine/reducer.js";
import { getReachableCells } from "../../engine/movement.js";
import { usePresenter } from "../../presenter/usePresenter.js";
import { useAiTurn } from "./useAiTurn.js";
import { useAudioEvents } from "../../audio/useAudioEvents.js";
import { useAudio } from "../../audio/AudioProvider.jsx";
import Board from "../board/Board.jsx";
import GameHud from "./GameHud.jsx";
import DeployModal from "./DeployModal.jsx";
import "./gameScreen.css";
import BattleModal from "../battle/BattleModal.jsx";
import TargetPicker from "../battle/TargetPicker.jsx";
import ScatterModal from "./ScatterModal.jsx";
import WeaponPickupModal from "./WeaponPickupModal.jsx";
import ExchangePanel from "./ExchangePanel.jsx";
import VictorySwapPanel from "./VictorySwapPanel.jsx";

export default function GameScreen() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const [exchangeUnitId, setExchangeUnitId] = useState(null);
    const audio = useAudio();
    const previousExtraTurnRef = useRef(state.extraTurn);

    const view = useMemo(() => makeObservation(state, "human"), [state]);

    usePresenter();
    useAiTurn();
    useAudioEvents();

    useEffect(() => {
        const previous = previousExtraTurnRef.current;
        const current = state.extraTurn;
        if (current && current !== previous) audio.playSfx("additional_move");
        previousExtraTurnRef.current = current;
    }, [state.extraTurn, audio]);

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
        if (state.phase !== "play") return;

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

    const onCellContextMenu = (event, x, y) => {
        event.preventDefault();
        if (state.phase !== "play" || state.activePlayer !== "human") return;
        const unit = unitByCell.get(`${x},${y}`);
        if (unit?.owner === "human") setExchangeUnitId(unit.id);
    };

    return (
        <div className="game-screen">
            <GameHud view={view} />
            <Board
                view={view}
                reachable={reachable}
                onCellClick={onCellClick}
                onCellContextMenu={onCellContextMenu}
                extraTurnUnitId={state.extraTurn?.unitId ?? null}
                showGrid
            />
            <DeployModal />
            <BattleModal />
            <TargetPicker view={view} />
            <ScatterModal />
            <WeaponPickupModal />
            {exchangeUnitId && <ExchangePanel firstId={exchangeUnitId} onClose={() => setExchangeUnitId(null)} />}
            <VictorySwapPanel />
        </div>
    );
}
