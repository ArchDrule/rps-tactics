// Сопоставление события игры с именем папки звука.
export const SOUND_MAP = {
    UnitMoved: "step",
    "BattleResolved:win": "hit_win",
    "BattleResolved:lose": "hit_lose",
    "BattleResolved:draw": "hit_draw",
    WeaponBroken: "break",
    PaperScatterPending: "scatter",
};

// Имена папок с музыкой
export const MUSIC_TRACKS = {
    menu: "menu_theme",
    battle: "battle_theme",
};
