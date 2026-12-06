import { createContext, useContext, useEffect } from "react";
import { audioManager } from "./AudioManager.js";

const AudioContext = createContext(null);

// Глобы собирают ВСЕ файлы сразу на этапе сборки Vite.
const sfxGlob = import.meta.glob("/src/assets/sounds/**/*.mp3", {
    eager: true,
    query: "?url",
    import: "default",
});
const musicGlob = import.meta.glob("/src/assets/music/**/*.mp3", {
    eager: true,
    query: "?url",
    import: "default",
});

export function AudioProvider({ children }) {
    useEffect(() => {
        // Инициализируем контекст звука один раз. Если пользователь ещё не кликал,
        // браузер может отложить создание AudioContext — это не критично, init()
        // вызывается повторно при первом действии.
        audioManager.init();
        audioManager.loadSfx(sfxGlob);
    }, []);

    return (
        <AudioContext.Provider value={audioManager}>
            {children}
        </AudioContext.Provider>
    );
}

export function useAudio() {
    const ctx = useContext(AudioContext);
    if (!ctx) throw new Error("useAudio must be used inside <AudioProvider>");
    return ctx;
}

// Хелпер для запуска музыки — используется в App.jsx при смене экрана.
export function playMusicFor(screen) {
    const key = screen === "game" ? "battle" : "menu";
    audioManager.playMusic(key, musicGlob);
}
