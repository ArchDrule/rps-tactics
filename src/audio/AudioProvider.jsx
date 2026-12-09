import { createContext, useContext, useEffect } from "react";
import { audioManager } from "./AudioManager.js";

const AudioContext = createContext(null);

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
        audioManager.init();
        audioManager.loadSfx(sfxGlob);

        // Разблокировка после первого жеста пользователя.
        const unlock = () => {
            audioManager.init();
            audioManager.unlockMusic();
        };
        window.addEventListener("pointerdown", unlock, { once: true });
        return () => window.removeEventListener("pointerdown", unlock);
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

export function playMusicFor(screen) {
    const key = screen === "game" ? "battle" : "menu";
    audioManager.playMusic(key, musicGlob);
}
