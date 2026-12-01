import { memo } from 'react';
import { BONUSES, WEAPONS, PLAYER } from '../../engine/constants.js';

// Одна клетка. Получает примитивы + юнита (объект из GameState).
// memo: перерисовывается, только если изменились пропсы.

const WEAPON_SHORT = { rock: 'К', scissors: 'Н', paper: 'Б',
  spear: 'КН', axe: 'КБ', sickle: 'НБ' };

function Cell({ x, y, terrain, bonus, zone, unit, isSelected, isReachable, onClick }) {
  const cls = [
    'cell',
    `cell--${zone}`,
    terrain === 'rock' ? 'cell--rock' : '',
    isReachable ? 'cell--reachable' : '',
    isSelected ? 'cell--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={cls}
      title={`(${x}, ${y})`}
      onClick={() => onClick(x, y)}
      role="button"
      tabIndex={-1}
    >
      {terrain === 'rock' && <span className="cell__rock">▲</span>}
      {bonus && <span className="cell__bonus">{BONUSES[bonus].symbol}</span>}
      {unit && (
        <span className={`cell__unit cell__unit--${unit.owner}`}>
          {WEAPON_SHORT[unit.weapon] || '?'}
        </span>
      )}
    </div>
  );
}

export default memo(Cell);