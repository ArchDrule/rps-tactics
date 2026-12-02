import { useEffect, useRef } from "react";
import { useGameState, useGameDispatch } from "../context/hooks.js";
import { ACTIONS } from "../engine/reducer.js";

// Проигрывает события из state.events по очереди.
// Пока — просто задержка; на шаге 7 здесь будут анимации.
const EVENT_DELAY_MS = 350;

export function usePresenter() {
    const state = useGameState();
    const dispatch = useGameDispatch();
    const playingRef = useRef(false);

    useEffect(() => {
        if (state.events.length === 0) return;
        if (playingRef.current) return;

        playingRef.current = true;
        dispatch({ type: ACTIONS.SET_UI_BUSY, value: true });

        const events = state.events;
        let i = 0;

        const tick = () => {
            if (i >= events.length) {
                dispatch({ type: ACTIONS.SET_UI_BUSY, value: false });
                dispatch({ type: ACTIONS.EVENTS_CONSUMED });
                playingRef.current = false;
                return;
            }
            i += 1;
            timer = setTimeout(tick, EVENT_DELAY_MS);
        };

        let timer = setTimeout(tick, EVENT_DELAY_MS);

        return () => {
            clearTimeout(timer);
            playingRef.current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.events.length]);
}
