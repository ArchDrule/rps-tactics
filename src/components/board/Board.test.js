import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Board from './Board.jsx';
import { generateBoard } from '../../engine/generation/map.js';
import { makeSeed } from '../../engine/rng.js';
import { MAP_PRESETS } from '../../engine/constants.js';

// Лёгкий тест компонента без браузера: рендерим в строку HTML и считаем клетки.

describe('<Board />', () => {
  const preset = MAP_PRESETS.standard;
  const { board } = generateBoard(makeSeed('ui'), preset);
  const html = renderToStaticMarkup(createElement(Board, { board }));
  const count = (needle) => html.split(needle).length - 1;

  it('рисует cols × rows клеток', () => {
    expect(count('class="cell ')).toBe(preset.cols * preset.rows);
  });

  it('число скал на экране равно числу скал в данных', () => {
    const rocks = board.flat().filter((c) => c.terrain === 'rock').length;
    expect(count('cell--rock')).toBe(rocks);
  });

  it('число бонусов на экране равно числу бонусов в данных', () => {
    const bonuses = board.flat().filter((c) => c.bonus).length;
    expect(count('cell__bonus')).toBe(bonuses);
  });

  it('передаёт число столбцов в CSS-переменную', () => {
    expect(html).toContain(`--cols:${preset.cols}`);
  });
});
