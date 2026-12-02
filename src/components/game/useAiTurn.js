import { useEffect, useRef } from "react";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { chooseAiAction } from "../../ai/greedy.js";
import { PLAYER } from "../../engine/constants.js";
import { makeObservation } from "../../engine/observation.js";

const AI_DELAY_MS = 600;

export function useAiTurn() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const actingRef = useRef(false);

    useEffect(() => {
        if (state.activePlayer !== PLAYER.AI) return;
        if (state.uiBusy || state.phase !== "play") return;
        if (actingRef.current) return;

        actingRef.current = true;
        const timer = setTimeout(() => {
            const view = makeObservation(state, PLAYER.AI);
            const [action, newRng] = chooseAiAction(view, state.rngState);
            console.log(
                "[AI] action:",
                action.type,
                action,
                "phase:",
                state.phase,
                "uiBusy:",
                state.uiBusy,
            );
            dispatch({ type: ACTIONS.AI_ACTION, action, rngState: newRng });
            actingRef.current = false;
        }, AI_DELAY_MS);

        return () => {
            clearTimeout(timer);
            actingRef.current = false;
        };
    }, [state.activePlayer, state.uiBusy, state.phase, state.turnCounter]);
}
