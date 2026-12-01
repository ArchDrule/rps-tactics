import { createContext, useMemo, useReducer } from "react";
import { reducer } from "../engine/reducer.js";

// Два контекста: состояние и dispatch. dispatch стабилен и не вызывает перерисовок,
// поэтому компоненты, которым нужен только dispatch, не зависят от GameState.

export const GameStateContext = createContext(null);
export const GameDispatchContext = createContext(null);

export function GameProvider({ initialState, children }) {
    const [state, dispatch] = useReducer(reducer, initialState);
    const value = useMemo(() => state, [state]);

    return (
        <GameDispatchContext.Provider value={dispatch}>
            <GameStateContext.Provider value={value}>
                {children}
            </GameStateContext.Provider>
        </GameDispatchContext.Provider>
    );
}
