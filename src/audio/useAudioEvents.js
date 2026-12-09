import { useEffect, useRef } from "react";
import { useGameState } from "../context/hooks.js";
import { useAudio } from "./AudioProvider.jsx";
import { SOUND_MAP } from "./soundMap.js";

// События, звук которых привязан к фазе анимации (см. BattleModal).
const SKIP_TYPES = new Set(["BattleResolved", "UnitDied"]);

export function useAudioEvents() {
    const state = useGameState();
    const audio = useAudio();
    const processedRef = useRef(new Set());

    useEffect(() => {
        state.events.forEach((event) => {
            if (SKIP_TYPES.has(event.type)) return;

            const key = [
                event.type,
                event.attackerId ?? event.unitId ?? "",
                event.defenderId ?? "",
                event.result ?? "",
            ].join("|");

            if (processedRef.current.has(key)) return;
            processedRef.current.add(key);

            const folder = SOUND_MAP[event.type];
            if (folder) audio.playSfx(folder);
        });

        if (state.events.length === 0) {
            processedRef.current.clear();
        }
    }, [state.events, audio]);
}
