import { createPortal } from "react-dom";
import { useEffect } from "react";
import { createGlobalStyle } from "styled-components";

const ModalStyles = createGlobalStyle`
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
}

.modal {
    background: #1d212c;
    border: 1px solid #2c3040;
    border-radius: 8px;
    min-width: 320px;
    max-width: 90vw;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
}

.modal__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid #2c3040;
}

.modal__header h2 {
    margin: 0;
    font-size: 18px;
}

.modal__close {
    background: transparent;
    color: #aab0c4;
    font-size: 22px;
    padding: 0 8px;
}

.modal__body {
    padding: 16px;
    overflow: auto;
}
`;


// универсальная модалка
// закрытие по Esc и клику в фоне

export default function Modal({ title, onClose, children }) {
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === "Escape" && onClose) onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return createPortal(
        <div className="modal-backdrop" onClick={onClose}>
            <ModalStyles />
            <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onClick={(e) => e.stopPropagation()}
            >
                <header className="modal__header">
                    <h2>{title}</h2>
                    {onClose && (
                        <button
                            className="modal__close"
                            onClick={onClose}
                            aria-label="Закрыть"
                        >
                            ×
                        </button>
                    )}
                </header>
                <div className="modal__body">{children}</div>
            </div>
        </div>,
        document.body,
    );
}
