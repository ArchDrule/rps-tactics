import { useEffect, useState } from "react";
import Modal from "../common/Modal.jsx";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS } from "../../engine/constants.js";
import "./battle.css";

const PHASES = ["intro", "reveal", "clash", "result", "outro"];
const PHASE_MS = {
    intro: 800,
    reveal: 800,
    clash: 800,
    result: 1000,
    outro: 500,
};

export default function BattleModal() {
    const state = useGameState();
    const dispatch = useGameDispatch();

    // Локальный стейт для текущего боя.
    // Мы берем событие ОДИН РАЗ и храним его, пока модалка открыта.
    const [activeBattle, setActiveBattle] = useState(null);
    const [phaseIdx, setPhaseIdx] = useState(0);

    // Ищем непроигранное событие боя.
    // Мы используем _played, чтобы не брать одно и то же событие дважды.
    const newBattleEvent = state.events.find(
        (e) => e.type === "BattleResolved" && !e._played,
    );

    useEffect(() => {
        // Если открыта модалка (есть activeBattle) — мы не ищем новые события.
        if (activeBattle) return;

        // Если есть новое событие — начинаем новый бой.
        if (newBattleEvent) {
            // Помечаем событие как проигранное, чтобы больше его не брать.
            // (Мутируем локально, так как это копия в стейте).
            newBattleEvent._played = true;
            setActiveBattle(newBattleEvent);
            setPhaseIdx(0);
        }
    }, [newBattleEvent, activeBattle]);

    useEffect(() => {
        if (!activeBattle) return;

        if (phaseIdx >= PHASES.length) {
            // Анимация закончилась — закрываем модалку и разрешаем игру.
            setActiveBattle(null);
            dispatch({ type: ACTIONS.BATTLE_ANIMATED });
            return;
        }

        const timer = setTimeout(() => {
            setPhaseIdx((prev) => prev + 1);
        }, PHASE_MS[PHASES[phaseIdx]]);

        return () => clearTimeout(timer);
    }, [phaseIdx, activeBattle, dispatch]);

    if (!activeBattle) return null;

    const phase = PHASES[phaseIdx] ?? "outro";

    const attackerIsHuman = activeBattle.attackerId.startsWith("h");

    const humanWeaponId = attackerIsHuman
        ? activeBattle.attackerWeaponBefore
        : activeBattle.defenderWeaponBefore;

    const aiWeaponId = attackerIsHuman
        ? activeBattle.defenderWeaponBefore
        : activeBattle.attackerWeaponBefore;

    let resultLabel = "Ничья";
    if (activeBattle.result === "win") {
        resultLabel = attackerIsHuman ? "Победа" : "Поражение";
    } else if (activeBattle.result === "lose") {
        resultLabel = attackerIsHuman ? "Поражение" : "Победа";
    }

    const humanWeapon = WEAPONS[humanWeaponId]?.label ?? "?";

    // Оружие ИИ скрыто до фазы clash
    const isRevealed =
        phase === "clash" || phase === "result" || phase === "outro";
    const aiWeapon = isRevealed ? (WEAPONS[aiWeaponId]?.label ?? "?") : "?";

    return (
        <Modal title="Бой" onClose={null}>
            <div className="battle-modal__scene">
                <div className="battle-modal__side">
                    <span className="cell__unit cell__unit--human">
                        {humanWeapon[0] || "?"}
                    </span>
                    <div>{humanWeapon}</div>
                </div>
                <div>vs</div>
                <div className="battle-modal__side">
                    <span className="cell__unit cell__unit--ai">
                        {isRevealed ? aiWeapon[0] || "?" : "?"}
                    </span>
                    <div>{aiWeapon}</div>
                </div>
            </div>
            {phase === "result" && (
                <div className="battle-modal__result">
                    <b>{resultLabel}</b>
                </div>
            )}
        </Modal>
    );
}
