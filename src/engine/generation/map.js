import { MAP_GEN, BONUS_IDS } from '../constants.js';
import { ORTHOGONAL, neighbors, isFullyConnected } from '../grid.js';
import { ZONE, getZone } from '../zones.js';
import { nextInt, pick, shuffle } from '../rng.js';

// Генерация карты. Вся случайность идёт через rng.js, поэтому
// один и тот же seed всегда даёт одну и ту же карту.
//
// Внутри генерации мы меняем (мутируем) только что созданную ЛОКАЛЬНУЮ доску.
// Это нормально: снаружи функция остаётся чистой — те же аргументы, тот же результат,
// и ни один внешний объект не изменяется.

const keyOf = (p) => `${p.x},${p.y}`;

function forEachCell(board, fn) {
  board.forEach((row, y) => row.forEach((cell, x) => fn(cell, x, y)));
}

/** Пустая доска. Array.from с функцией создаёт КАЖДУЮ клетку отдельным объектом. */
export function createEmptyBoard(cols, rows) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ terrain: 'empty', bonus: null, debris: null })),
  );
}

// ---------- Скалы ----------

/** Можно ли поставить скалу сюда: нейтральная зона, пусто, рядом нет других скал. */
function canHoldRock(board, x, y) {
  if (getZone(y, board.length) !== ZONE.NEUTRAL) return false;
  if (board[y][x].terrain !== 'empty') return false;
  return neighbors(board, x, y).every((n) => board[n.y][n.x].terrain !== 'rock');
}

/**
 * Собирает одну группу скал размером 2–5 клеток, «наращивая» её от случайной клетки.
 * Ничего не пишет на доску — только возвращает клетки группы (или null).
 * Правило «рядом нет чужих скал» не даёт группам слипаться в одну большую.
 */
function buildRockGroup(board, rngState) {
  let s = rngState;

  const candidates = [];
  forEachCell(board, (_cell, x, y) => {
    if (canHoldRock(board, x, y)) candidates.push({ x, y });
  });
  if (candidates.length === 0) return [null, s];

  let start;
  [start, s] = pick(s, candidates);

  let extra;
  [extra, s] = nextInt(s, MAP_GEN.ROCK_GROUP_MAX - MAP_GEN.ROCK_GROUP_MIN + 1);
  const size = MAP_GEN.ROCK_GROUP_MIN + extra;

  const group = new Map([[keyOf(start), start]]);
  while (group.size < size) {
    // Граница группы: соседи по 4 сторонам, куда ещё можно нарастить скалу.
    const frontier = new Map();
    for (const p of group.values()) {
      for (const n of neighbors(board, p.x, p.y, ORTHOGONAL)) {
        const k = keyOf(n);
        if (!group.has(k) && canHoldRock(board, n.x, n.y)) frontier.set(k, n);
      }
    }
    if (frontier.size === 0) break;

    let next;
    [next, s] = pick(s, [...frontier.values()]);
    group.set(keyOf(next), next);
  }

  if (group.size < MAP_GEN.ROCK_GROUP_MIN) return [null, s];
  return [[...group.values()], s];
}

/** Расставляет группы скал, пока не наберётся нужная доля нейтральной зоны. */
function placeRocks(board, rngState) {
  let s = rngState;

  let neutralCells = 0;
  forEachCell(board, (_cell, _x, y) => {
    if (getZone(y, board.length) === ZONE.NEUTRAL) neutralCells += 1;
  });
  const target = Math.floor(neutralCells * MAP_GEN.ROCK_COVERAGE);

  let covered = 0;
  for (let attempt = 0; attempt < MAP_GEN.MAX_ATTEMPTS && covered < target; attempt++) {
    let group;
    [group, s] = buildRockGroup(board, s);
    if (!group) continue;

    group.forEach((p) => {
      board[p.y][p.x].terrain = 'rock';
    });
    if (isFullyConnected(board)) {
      covered += group.length;
    } else {
      // Группа отрезала часть поля — откатываем и пробуем другую.
      group.forEach((p) => {
        board[p.y][p.x].terrain = 'empty';
      });
    }
  }
  return s;
}

// ---------- Бонусы ----------

/** Бонусы лежат только на свободных клетках нейтральной зоны. */
function placeBonuses(board, rngState) {
  let s = rngState;

  const free = [];
  forEachCell(board, (cell, x, y) => {
    if (
      getZone(y, board.length) === ZONE.NEUTRAL &&
      cell.terrain === 'empty' &&
      cell.bonus === null
    ) {
      free.push({ x, y });
    }
  });

  const count = Math.round(free.length * MAP_GEN.BONUS_RATIO);
  let shuffled;
  [shuffled, s] = shuffle(s, free);

  for (const p of shuffled.slice(0, count)) {
    let id;
    [id, s] = pick(s, BONUS_IDS);
    board[p.y][p.x].bonus = id;
  }
  return s;
}

// ---------- Главная функция ----------

/**
 * @param {number} rngState  состояние генератора (см. makeSeed в rng.js)
 * @param {{ cols: number, rows: number }} size
 * @returns {{ board: import('../types.js').Cell[][], rngState: number }}
 */
export function generateBoard(rngState, { cols, rows }) {
  const board = createEmptyBoard(cols, rows);
  let s = rngState;
  s = placeRocks(board, s);
  s = placeBonuses(board, s);
  return { board, rngState: s };
}
