import { createGlobalStyle } from "styled-components";

const SpriteStyles = createGlobalStyle`
.sprite {
    display: inline-block;
    image-rendering: pixelated;
    background-repeat: no-repeat;
}

.sprite--fallback {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #2f6fed;
    color: #fff;
    font-weight: 700;
    font-size: 14px;
    border-radius: 4px;
}

.sprite--idle {
  width: calc(var(--sprite-size) * var(--sprite-scale));
  height: calc(var(--sprite-size) * var(--sprite-scale));
  background-image: var(--sprite-sheet);
  background-size: calc(var(--sprite-size) * var(--sprite-scale) * var(--frames)) calc(var(--sprite-size) * var(--sprite-scale));
  animation: sprite-idle 1s steps(var(--frames)) infinite;
}
@keyframes sprite-idle {
  from { background-position: 0 0; }
  to   { background-position: calc(-1 * var(--sprite-size) * var(--sprite-scale) * var(--frames)) 0; }
}
*/
`;

// компонент покадровой анимации
// пока спрайтов нет, рисует цветной квадрат с буквой (fallback)
export default function Sprite({
    sheet,
    state = "idle",
    scale = 2,
    fallback,
    size = 32,
}) {
    if (!sheet) {
        return (
            <>
                <SpriteStyles />
                <span
                    className="sprite sprite--fallback"
                    style={{ width: size * scale, height: size * scale }}
                >
                    {fallback ?? "?"}
                </span>
            </>
        );
    }
    return (
        <>
            <SpriteStyles />
            <span
                className={`sprite sprite--${state}`}
                style={{
                    "--sprite-sheet": `url(${sheet})`,
                    "--sprite-scale": scale,
                    "--sprite-size": `${size}px`,
                }}
            />
        </>
    );
}
