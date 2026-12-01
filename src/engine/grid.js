import { DIRECTIONS } from './constants.js';

// Общие помощники для работы с сеткой. Пригодятся и генерации карты,
// и движению, и туману войны, и ИИ.

/** Только 4 стороны (без диагоналей): вверх, вправо, вниз, влево. */
export const ORTHOGONAL = DIRECTIONS.filter((d) => d.dx === 0 || d.dy === 0);

/** board[y][x] существует? */
export function inBounds(board, x, y) {
  return y >= 0 && y < board.length && x >= 0 && x < board[0].length;
}

/** Соседние клетки внутри поля. По умолчанию — 8 сторон. */
export function neighbors(board, x, y, dirs = DIRECTIONS) {
  return dirs
    .map((d) => ({ x: x + d.dx, y: y + d.dy }))
    .filter((p) => inBounds(board, p.x, p.y));
}

/**
 * Все ли непроходимые-свободные клетки связаны между собой (ходом в 8 сторон)?
 * Так мы гарантируем, что скалы не создадут «карманов», до которых нельзя дойти,
 * и не перекроют поле целиком.
 */
export function isFullyConnected(board) {
  let total = 0;
  let start = null;
  board.forEach((row, y) =>
    row.forEach((cell, x) => {
      if (cell.terrain !== 'rock') {
        total += 1;
        if (!start) start = { x, y };
      }
    }),
  );
  if (!start) return true;

  const seen = new Set([`${start.x},${start.y}`]);
  const stack = [start];
  while (stack.length > 0) {
    const p = stack.pop();
    for (const n of neighbors(board, p.x, p.y)) {
      const key = `${n.x},${n.y}`;
      if (board[n.y][n.x].terrain !== 'rock' && !seen.has(key)) {
        seen.add(key);
        stack.push(n);
      }
    }
  }
  return seen.size === total;
}
