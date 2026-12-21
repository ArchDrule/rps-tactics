import { MAP_PRESETS } from "../../engine/constants.js";

// панель настройки карты.
export default function MapControls({
    presetKey,
    onPresetChange,
    seedText,
    onSeedChange,
    onRandomSeed,
    showGrid,
    onShowGridChange,
    onStart,
}) {
    return (
        <form className="panel" onSubmit={(e) => e.preventDefault()}>
            <label className="field">
                Размер карты
                <select
                    value={presetKey}
                    onChange={(e) => onPresetChange(e.target.value)}
                >
                    {Object.entries(MAP_PRESETS).map(([key, preset]) => (
                        <option key={key} value={key}>
                            {preset.label} ({preset.cols}×{preset.rows})
                        </option>
                    ))}
                </select>
            </label>

            <label className="field">
                Зерно (seed)
                <input
                    type="text"
                    value={seedText}
                    onChange={(e) => onSeedChange(e.target.value)}
                />
            </label>

            <button type="button" onClick={onRandomSeed}>
                Случайная карта
            </button>

            <label className="check">
                <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => onShowGridChange(e.target.checked)}
                />
                Показывать сетку
            </label>

            <button type="button" onClick={onStart}>
                В бой
            </button>
        </form>
    );
}
