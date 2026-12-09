import { useEffect, useRef, useState } from "react";
import Modal from "../common/Modal.jsx";
import { useGameState, useGameDispatch } from "../../context/hooks.js";
import { ACTIONS } from "../../engine/reducer.js";
import { WEAPONS } from "../../engine/constants.js";
import { useAudio } from "../../audio/AudioProvider.jsx";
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

    // Звук удара ровно один раз, на фазе clash.
    // hit_* всегда с точки зрения игрока.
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
