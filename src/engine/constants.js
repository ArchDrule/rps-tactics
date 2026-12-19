// Константы и «данные правил». Здесь нет ни React, ни случайности, ни логики хода.
// Главная идея: правила оружия описаны ДАННЫМИ (таблица), а не цепочками if.
// Тогда новое оружие = новая строка, а движок боя остаётся прежним.

// ---------- Настройки правил (можно менять, не трогая код движка) ----------
export const RULES = Object.freeze({
    UNITS_PER_PLAYER: 8,
    MOVE_MIN: 1,
    MOVE_MAX: 2,
    VISION_RADIUS: 3, // квадрат 7x7 вокруг юнита
    ROCK_RANGE: 2, // дальность атаки Камня
    DEBRIS_LIFETIME_TURNS: 3, // обломки Бумаги живут 3 хода владельца
    SCATTER_CELLS: 2,
    WEAPON_SWAP_COOLDOWN: 2, // 2–3 хода, настраивается
    EXTRA_TURN_CHAIN_LIMIT: 2, // максимум доп. ходов Ножниц подряд (null = без лимита)

    // Решения, принятые при обсуждении:
    DRAW_COSTS_TURN: true, // ничья тратит ход
    RANGED_WINNER_STAYS: true, // Камень, победив с дистанции 2, остаётся на месте
    BREAKTHROUGH_BEFORE_BATTLE: true, // прорыв засчитывается сразу, ДО автобоя
});

// ---------- Карта ----------
export const MAP_PRESETS = Object.freeze({
    small: { label: "Малая", cols: 6, rows: 14 },
    standard: { label: "Стандартная", cols: 6, rows: 18 },
    long: { label: "Длинная", cols: 6, rows: 24 },
});
export const START_ZONE_ROWS = 6; // высота стартовой зоны каждого игрока

// Параметры случайной генерации карты
export const MAP_GEN = Object.freeze({
    ROCK_COVERAGE: 0.2, // доля нейтральной зоны, которую занимают скалы
    ROCK_GROUP_MIN: 2,
    ROCK_GROUP_MAX: 5,
    BONUS_RATIO: 0.12, // доля свободных клеток нейтральной зоны с бонусом
    MAX_ATTEMPTS: 50, // защита от бесконечного цикла при размещении скал
});

// ---------- Бонусные клетки ----------
// symbol — временная буква-плейсхолдер, потом заменим пиксель-артом.
// «Ремонт» пока не вводим: в документе он помечен «если будет введён».
export const BONUSES = Object.freeze({
    scout: { id: "scout", label: "Разведка", symbol: "Р" },
    weapon: { id: "weapon", label: "Подбор оружия", symbol: "О" },
    surprise: { id: "surprise", label: "Сюрприз", symbol: "?" },
});
export const BONUS_IDS = Object.freeze(Object.keys(BONUSES));

// ---------- Игроки ----------
export const PLAYER = Object.freeze({ HUMAN: "human", AI: "ai" });

// ---------- Базовые виды оружия ----------
export const BASE = Object.freeze({
    ROCK: "rock",
    SCISSORS: "scissors",
    PAPER: "paper",
});

// Кто кого бьёт в базовом цикле: Камень > Ножницы > Бумага > Камень
const BASE_BEATS = {
    [BASE.ROCK]: [BASE.SCISSORS],
    [BASE.SCISSORS]: [BASE.PAPER],
    [BASE.PAPER]: [BASE.ROCK],
};

/**
 * Собирает описание оружия из его «компонентов».
 * Базовое оружие состоит из одного компонента, двойное — из двух.
 * Особенности выводятся из состава автоматически:
 *   есть Камень   -> дальность 2
 *   есть Ножницы  -> доп. ход после победы
 *   есть Бумага   -> рассыпание при проигрыше
 * Поэтому «базовые бонусы сохраняются» у двойных без отдельных правил.
 */
function makeWeapon(id, label, components, beatsDescription = "") {
    const beats = new Set();
    components.forEach((c) => BASE_BEATS[c].forEach((b) => beats.add(b)));

    // Проигрывает тому, кого не бьёт (из трёх базовых).
    // У БАЗОВОГО оружия свой тип исключаем: Камень против Камня — ничья, не поражение.
    // У ДВОЙНОГО не исключаем: Копьё (К+Н) проигрывает Камню по условию.
    const isBase = components.length === 1;
    const loses = Object.values(BASE).filter(
        (b) => !beats.has(b) && !(isBase && components.includes(b)),
    );

    return Object.freeze({
        id,
        label,
        kind: components.length === 1 ? "base" : "double",
        components,
        beatsDescription,
        beats: Object.freeze([...beats]),
        loses: Object.freeze(loses),
        range: components.includes(BASE.ROCK) ? RULES.ROCK_RANGE : 1,
        extraTurnOnWin: components.includes(BASE.SCISSORS),
        scatterOnLose: components.includes(BASE.PAPER),
        disposable: components.length > 1, // двойное ломается после любого боя
    });
}

export const WEAPONS = Object.freeze({
    rock: makeWeapon("rock", "Камень", [BASE.ROCK]),
    scissors: makeWeapon("scissors", "Ножницы", [BASE.SCISSORS]),
    paper: makeWeapon("paper", "Бумага", [BASE.PAPER]),
    spear: makeWeapon(
        "spear",
        "Копьё",
        [BASE.ROCK, BASE.SCISSORS],
        "Побеждает: Бумага, Ножницы\nПрогрывает: Камень",
    ),
    axe: makeWeapon(
        "axe",
        "Топор",
        [BASE.ROCK, BASE.PAPER],
        "Побеждает: Ножницы, Камень\nПрогрывает: Бумага",
    ),
    sickle: makeWeapon(
        "sickle",
        "Серп",
        [BASE.SCISSORS, BASE.PAPER],
        "Побеждает: Бумага, Камень\nПрогрывает: Ножницы",
    ),
});

export const BASE_WEAPON_IDS = Object.freeze(Object.values(BASE));
export const DOUBLE_WEAPON_IDS = Object.freeze(["spear", "axe", "sickle"]);

// ---------- Направления движения (8 сторон) ----------
export const DIRECTIONS = Object.freeze([
    { dx: 0, dy: -1 },
    { dx: 1, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 1, dy: 1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: -1, dy: -1 },
]);

// ---------- Расстановка ----------
// Сколько юнитов с каким базовым оружием получает игрок при случайной расстановке.
// Сумма должна быть равна RULES.UNITS_PER_PLAYER.
export const DEPLOY_POOL = Object.freeze({
    rock: 3,
    scissors: 3,
    paper: 2,
});
