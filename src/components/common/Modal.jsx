import { createPortal } from "react-dom";
import { useEffect } from "react";
import "./modal.css";

// Универсальная модалка через Portal. Закрытие по Esc и клику по фону.
// Дети рендерятся в центре; контент модалки решает сам, как выглядеть.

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
