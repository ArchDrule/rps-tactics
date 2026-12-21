import { START_ZONE_ROWS } from "./constants.js";

export const ZONE = Object.freeze({
    AI: "ai",
    NEUTRAL: "neutral",
    HUMAN: "human",
});

export function getZone(y, rows) {
    if (y < START_ZONE_ROWS) return ZONE.AI;
    if (y >= rows - START_ZONE_ROWS) return ZONE.HUMAN;
    return ZONE.NEUTRAL;
}
