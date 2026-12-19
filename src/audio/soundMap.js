// Сопоставление события игры с именем папки звука.
// Звук рассыпания запускается при появлении запроса на выбор клеток.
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
