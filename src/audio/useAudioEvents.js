import { useEffect, useRef } from "react";
import { useGameState } from "../context/hooks.js";
import { useAudio } from "./AudioProvider.jsx";
import { SOUND_MAP } from "./soundMap.js";

export function useAudioEvents() {
    const state = useGameState();
    const audio = useAudio();
    const processedRef = useRef(new Set());

    useEffect(() => {
        state.events.forEach((event) => {
            const key = [
                event.type,
                event.attackerId ?? event.unitId ?? "",
                event.defenderId ?? "",
                event.result ?? "",
            ].join("|");

            if (processedRef.current.has(key)) return;
            processedRef.current.add(key);

            const specificKey = `${event.type}:${event.result}`;
            const folder = SOUND_MAP[specificKey] || SOUND_MAP[event.type];
            if (folder) audio.playSfx(folder);
        });

        if (state.events.length === 0) {
            processedRef.current.clear();
        }
    }, [state.events, audio]);
}
