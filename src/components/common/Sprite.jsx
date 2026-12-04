import "./sprite.css";

// Универсальный компонент покадровой анимации через CSS steps().
// Пока спрайтов нет — рисует цветной квадрат с буквой (fallback).
// Когда появятся спрайт-листы — передайте sheet и manifest.
export default function Sprite({
    sheet,
    state = "idle",
    scale = 2,
    fallback,
    size = 32,
}) {
    if (!sheet) {
        // Плейсхолдер: цветной квадрат с текстом.
        return (
            <span
                className="sprite sprite--fallback"
                style={{ width: size * scale, height: size * scale }}
            >
                {fallback ?? "?"}
            </span>
        );
    }
    return (
        <span
            className={`sprite sprite--${state}`}
            style={{
                "--sprite-sheet": `url(${sheet})`,
                "--sprite-scale": scale,
                "--sprite-size": `${size}px`,
            }}
        />
    );
}
