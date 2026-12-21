import { useState } from "react";
import { useAudio } from "./AudioProvider.jsx";
import { createGlobalStyle } from "styled-components";

const VolumeControlsStyles = createGlobalStyle`
.volume-controls {
    display: flex;
    gap: 16px;
    font-size: 13px;
    color: #aab0c4;
}

.volume-controls label {
    display: flex;
    align-items: center;
    gap: 6px;
}

.volume-controls input[type="range"] {
    width: 100px;
}
`;


export default function VolumeControls() {
    const audio = useAudio();
    const [music, setMusic] = useState(audio.getMusicVolume());
    const [sfx, setSfx] = useState(audio.getSfxVolume());

    const onMusic = (v) => {
        setMusic(v);
        audio.setMusicVolume(v);
    };
    const onSfx = (v) => {
        setSfx(v);
        audio.setSfxVolume(v);
    };

    return (
        <div className="volume-controls">
            <VolumeControlsStyles />
            <label>
                Музыка
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={music}
                    onChange={(e) => onMusic(parseFloat(e.target.value))}
                />
            </label>
            <label>
                Звуки
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={sfx}
                    onChange={(e) => onSfx(parseFloat(e.target.value))}
                />
            </label>
        </div>
    );
}
