import { useEffect, useMemo, useState } from "react";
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

// Временный экран шага 2: просмотр сгенерированной карты.
// Позже его заменит система экранов (меню → настройка → игра → итог).

export default function App() {
    const [screen, setScreen] = useState("setup");
    const [presetKey, setPresetKey] = useState("standard");
    const [seedText, setSeedText] = useState("rps");
    const [showGrid, setShowGrid] = useState(true);

    const generated = useMemo(
        () => generateBoard(makeSeed(seedText), MAP_PRESETS[presetKey]),
        [presetKey, seedText],
    );

    useEffect(() => {
        playMusicFor(screen);
    }, [screen]);

    // Кнопка «В бой»: создаём состояние и переключаем экран.
    const handleStart = () => setScreen("game");

    return (
        <AudioProvider>
            <main className="app">
                <h1>RPS Tactics</h1>
                <VolumeControls />
                {screen === "setup" ? (
                    <>
                        <p>
                            Настройка карты. Одинаковый seed всегда даёт
                            одинаковую карту.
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
                                    <li>Низ: стартовая зона игрока</li>
                                    <li>▲ скала (непроходима)</li>
                                    {Object.values(BONUSES).map((b) => (
                                        <li key={b.id}>
                                            {b.symbol}: {b.label}
                                        </li>
                                    ))}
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
            </main>
        </AudioProvider>
    );
}
