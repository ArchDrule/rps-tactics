import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MAP_PRESETS, BONUSES } from "./engine/constants.js";
import { makeSeed } from "./engine/rng.js";
import { generateBoard } from "./engine/generation/map.js";
import { createInitialState } from "./engine/state.js";
import Board from "./components/board/Board.jsx";
import MapControls from "./components/setup/MapControls.jsx";
import { GameProvider } from "./context/GameProvider.jsx";
import GameScreen from "./components/game/GameScreen.jsx";
import { AudioProvider, playMusicFor } from "./audio/AudioProvider.jsx";
import { useAudio } from "./audio/AudioProvider.jsx";
import VolumeControls from "./audio/VolumeControls.jsx";
import { createGlobalStyle } from "styled-components";

const AppGlobalStyles = createGlobalStyle`
:root {
  color-scheme: dark;
  font-family: system-ui, sans-serif;
}

body {
  margin: 0;
  background: #14161c;
  color: #e8e8ee;
}

.app {
  max-width: 760px;
  margin: 0 auto;
  padding: 24px;
}

.layout {
  display: flex;
  gap: 32px;
  align-items: flex-start;
  flex-wrap: wrap;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 220px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
}

.field select,
.field input[type='text'] {
  padding: 6px 8px;
  background: #1d212c;
  color: inherit;
  border: 1px solid #2c3040;
  border-radius: 4px;
}

.check {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}

button {
  padding: 8px 12px;
  background: #2f6fed;
  color: #fff;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

button:hover {
  background: #4a82f2;
}

.legend {
  margin: 20px 0 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
  color: #aab0c4;
}
`;

// позже будет система экранов
export default function App() {
    const [screen, setScreen] = useState("setup");
    const [presetKey, setPresetKey] = useState("standard");
    const [seedText, setSeedText] = useState("rps");
    const [showGrid, setShowGrid] = useState(true);

    const { data: generated } = useQuery({
        queryKey: ["generated-board", presetKey, seedText],
        queryFn: () =>
            generateBoard(makeSeed(seedText), MAP_PRESETS[presetKey]),
        staleTime: Infinity,
    });

    useEffect(() => {
        playMusicFor(screen);
    }, [screen]);

    const handleStart = () => setScreen("game");

    return (
        <AudioProvider>
            <>
                <AppGlobalStyles />
                <main className="app">
                    {!generated ? (
                        <p>Подготовка карты…</p>
                    ) : (
                        <>
                            <h1>RPS Tactics</h1>
                            <VolumeControls />
                            {screen === "setup" ? (
                                <>
                                    <p>
                                        Настройка карты. Одинаковый seed всегда
                                        даёт одинаковую карту.
                                    </p>
                                    <div className="layout">
                                        <aside>
                                            <MapControls
                                                presetKey={presetKey}
                                                onPresetChange={setPresetKey}
                                                seedText={seedText}
                                                onSeedChange={setSeedText}
                                                onRandomSeed={() =>
                                                    setSeedText(
                                                        Math.random()
                                                            .toString(36)
                                                            .slice(2, 8),
                                                    )
                                                }
                                                showGrid={showGrid}
                                                onShowGridChange={setShowGrid}
                                                onStart={handleStart}
                                            />
                                            <ul className="legend">
                                                <li>Верх: стартовая зона ИИ</li>
                                                <li>
                                                    Низ: стартовая зона игрока
                                                </li>
                                                <li>▲ скала (непроходима)</li>
                                                {Object.values(BONUSES).map(
                                                    (b) => (
                                                        <li key={b.id}>
                                                            {b.symbol}:{" "}
                                                            {b.label}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        </aside>
                                        <Board
                                            view={{
                                                board: generated.board,
                                                units: [],
                                                selectedUnitId: null,
                                            }}
                                        />
                                    </div>
                                </>
                            ) : (
                                <GameProvider
                                    initialState={createInitialState(
                                        generated.board,
                                        generated.rngState,
                                    )}
                                >
                                    <GameScreen />
                                </GameProvider>
                            )}
                        </>
                    )}
                </main>
            </>
        </AudioProvider>
    );
}
