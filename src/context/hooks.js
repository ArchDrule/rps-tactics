import { useContext } from "react";
import { GameStateContext, GameDispatchContext } from "./GameProvider.jsx";

export function useGameState() {
    const ctx = useContext(GameStateContext);
    if (!ctx)
        throw new Error("useGameState must be used inside <GameProvider>");
    return ctx;
}

export function useGameDispatch() {
    const ctx = useContext(GameDispatchContext);
    if (!ctx)
        throw new Error("useGameDispatch must be used inside <GameProvider>");
    return ctx;
}
