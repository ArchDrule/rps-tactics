import { useEffect, useMemo, useRef, useState } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { makeObservation } from "../../engine/observation.js";
import { ACTIONS } from "../../engine/reducer.js";
import { getReachableCells } from "../../engine/movement.js";
import { useAiTurn } from "./useAiTurn.js";
import { useAudioEvents } from "../../audio/useAudioEvents.js";
import { useAudio } from "../../audio/AudioProvider.jsx";
import Board from "../board/Board.jsx";
import GameHud from "./GameHud.jsx";
import DeployModal from "./DeployModal.jsx";
import BattleModal from "../battle/BattleModal.jsx";
import TargetPicker from "../battle/TargetPicker.jsx";
import ScatterModal from "./ScatterModal.jsx";
import WeaponPickupModal from "./WeaponPickupModal.jsx";
import ExchangePanel from "./ExchangePanel.jsx";
import VictorySwapPanel from "./VictorySwapPanel.jsx";
import { createGlobalStyle } from "styled-components";

const GameScreenStyles = createGlobalStyle`
    .game-screen {
        display: flex;
        gap: 32px;
        align-items: flex-start;
        flex-wrap: wrap;
    }
    .scatter-grid, .weapon-pick-list { 
        display: grid; 
        grid-template-columns: repeat(3, minmax(0, 1fr)); 
        gap: 8px; 
        margin: 12px 0; 
    }
    .scatter-cell--active { 
        outline: 2px solid #e6c45a; 
        background: #66551e; 
    }
    .exchange-panel { 
        display: flex; 
        flex-wrap: wrap; 
        align-items: center; 
        gap: 8px; 
        padding: 10px; 
        margin-top: 12px; 
        background: #202532; 
        border: 1px solid #343b4b; 
        border-radius: 6px; 
    }
    .exchange-panel select { 
        max-width: 180px; 
        padding: 6px; 
        background: #171b24; 
        color: inherit; 
        border: 1px solid #42495b; 
    }
    .exchange-panel small { 
        width: 100%; 
        color: #aab0c4; 
    }
    .exchange-options { 
        display: grid; 
        gap: 8px; 
        min-width: 240px; 
    }
    .exchange-options button { 
        display: flex; 
        align-items: center; 
        gap: 10px; 
        text-align: left; 
        padding: 9px 12px; 
        background: #202a3a; 
        color: inherit; 
        border: 1px solid #46536b; 
        border-radius: 5px; 
        cursor: pointer; 
    }
    .exchange-options button:hover {
        background: #2b3a51; 
    }
`;

export default function GameScreen() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const [exchangeUnitId, setExchangeUnitId] = useState(null);
    const audio = useAudio();
    const previousExtraTurnRef = useRef(state.extraTurn);

    const view = useMemo(() => makeObservation(state, "human"), [state]);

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
            <GameScreenStyles />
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
            {exchangeUnitId && (
                <ExchangePanel
                    firstId={exchangeUnitId}
                    onClose={() => setExchangeUnitId(null)}
                />
            )}
            <VictorySwapPanel />
        </div>
    );
}
