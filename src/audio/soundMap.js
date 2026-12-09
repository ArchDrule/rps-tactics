// Сопоставление события игры с именем папки звука.
// Шаги (UnitMoved) намеренно не озвучиваются.
// UnitDied тоже убран: его звук проигрывался бы раньше результата в модалке.
export const SOUND_MAP = {
    "BattleResolved:win": "hit_win",
    "BattleResolved:lose": "hit_lose",
    "BattleResolved:draw": "hit_draw",
    WeaponBroken: "break",
    PaperScatterPending: "scatter",
};

export const MUSIC_TRACKS = {
    menu: "menu_theme",
    battle: "battle_theme",
};
