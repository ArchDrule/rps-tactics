import { DIRECTIONS } from "./constants.js";

// только 4 стороны
export const ORTHOGONAL = DIRECTIONS.filter((d) => d.dx === 0 || d.dy === 0);

export function inBounds(board, x, y) {
    return y >= 0 && y < board.length && x >= 0 && x < board[0].length;
}

export function neighbors(board, x, y, dirs = DIRECTIONS) {
    return dirs
        .map((d) => ({ x: x + d.dx, y: y + d.dy }))
        .filter((p) => inBounds(board, p.x, p.y));
}

export function isFullyConnected(board) {
    let total = 0;
    let start = null;
    board.forEach((row, y) =>
        row.forEach((cell, x) => {
            if (cell.terrain !== "rock") {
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
            if (board[n.y][n.x].terrain !== "rock" && !seen.has(key)) {
                seen.add(key);
                stack.push(n);
            }
        }
    }
    return seen.size === total;
}
