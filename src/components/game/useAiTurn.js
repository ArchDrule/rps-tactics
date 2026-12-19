import { useEffect, useRef } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { chooseAiAction } from "../../ai/greedy.js";
import { PLAYER } from "../../engine/constants.js";
import { makeObservation } from "../../engine/observation.js";

export function useAiTurn() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const actingRef = useRef(false);

    useEffect(() => {
        if (state.activePlayer !== PLAYER.AI) return;
        if (state.phase !== "play") return;
        if (actingRef.current) return;

        actingRef.current = true;
        // ИИ ходит СРАЗУ. Задержку в 500мс можно сделать через CSS,
        // но для надежности просто синхронно.
        const view = makeObservation(state, PLAYER.AI);
        const [action, newRng] = chooseAiAction(view, state.rngState);
        dispatch({ type: ACTIONS.AI_ACTION, action, rngState: newRng });
        actingRef.current = false;
    }, [state.activePlayer, state.phase, state.turnCounter, state.extraTurn, dispatch]);
}
