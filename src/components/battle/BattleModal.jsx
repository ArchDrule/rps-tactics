import { useEffect, useRef, useState } from "react";
import Modal from "../common/Modal.jsx";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS } from "../../engine/constants.js";
import { useAudio } from "../../audio/AudioProvider.jsx";
import { createGlobalStyle } from "styled-components";

const BattleStyles = createGlobalStyle`
.target-picker__hint {
    margin: 0 0 12px;
    color: #aab0c4;
    font-size: 14px;
}

.target-picker__list {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.target-picker__item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    background: #14161c;
    color: inherit;
    border: 1px solid #2c3040;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
}

.target-picker__item:hover {
    border-color: #4a82f2;
}

/* Модалка боя */
.battle-modal__scene {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 24px;
    min-height: 160px;
    font-size: 18px;
}

.battle-modal__side {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
}

.battle-modal__result {
    text-align: center;
    font-size: 16px;
    margin-top: 12px;
}
`;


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
    const audio = useAudio();

    const [activeBattle, setActiveBattle] = useState(null);
    const [phaseIdx, setPhaseIdx] = useState(0);
    const clashPlayedRef = useRef(false);

    const newBattleEvent = state.events.find(
        (e) => e.type === "BattleResolved" && !e._played,
    );

    useEffect(() => {
        if (activeBattle) return;
        if (newBattleEvent) {
            newBattleEvent._played = true;
            setActiveBattle(newBattleEvent);
            setPhaseIdx(0);
            clashPlayedRef.current = false;
        }
    }, [newBattleEvent, activeBattle]);

    useEffect(() => {
        if (!activeBattle) return;
        if (phaseIdx >= PHASES.length) {
            setActiveBattle(null);
            dispatch({ type: ACTIONS.BATTLE_ANIMATED });
            return;
        }
        const timer = setTimeout(
            () => setPhaseIdx((prev) => prev + 1),
            PHASE_MS[PHASES[phaseIdx]],
        );
        return () => clearTimeout(timer);
    }, [phaseIdx, activeBattle, dispatch]);

    const phase = PHASES[phaseIdx] ?? "outro";

    useEffect(() => {
        if (!activeBattle) return;
        if (phase !== "clash" || clashPlayedRef.current) return;
        clashPlayedRef.current = true;

        const attackerIsHuman = activeBattle.attackerId.startsWith("h");
        let folder;
        if (activeBattle.result === "draw") {
            folder = "hit_draw";
        } else {
            const humanWon =
                (activeBattle.result === "win" && attackerIsHuman) ||
                (activeBattle.result === "lose" && !attackerIsHuman);
            folder = humanWon ? "hit_win" : "hit_lose";
        }
        audio.playSfx(folder);
    }, [phase, activeBattle, audio]);

    if (!activeBattle) return null;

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

    const isRevealed =
        phase === "clash" || phase === "result" || phase === "outro";
    const aiWeapon = isRevealed ? (WEAPONS[aiWeaponId]?.label ?? "?") : "?";

    return (
        <Modal title="Бой" onClose={null}>
            <BattleStyles />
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
