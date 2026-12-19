// Типов в JS нет, поэтому описываем структуры данных через JSDoc.
// Этот файл ничего не экспортирует и не исполняется: он нужен редактору
// (подсказки VS Code) и читателю (документация модели).

/**
 * @typedef {'human' | 'ai'} PlayerId
 */

/**
 * @typedef {Object} Pos
 * @property {number} x  столбец (0 .. cols-1)
 * @property {number} y  строка  (0 .. rows-1), 0 — верхний край
 */

/**
 * @typedef {Object} Weapon  (см. WEAPONS в constants.js)
 * @property {string} id
 * @property {string} label
 * @property {'base' | 'double'} kind
 * @property {string[]} beats   какие БАЗОВЫЕ типы бьёт
 * @property {string[]} loses   каким БАЗОВЫМ типам проигрывает
 * @property {number} range     дальность атаки
 * @property {boolean} extraTurnOnWin
 * @property {boolean} scatterOnLose
 * @property {boolean} disposable
 */

/**
 * @typedef {Object} Unit
 * @property {string} id
 * @property {PlayerId} owner
 * @property {Pos} pos
 * @property {string} weapon      id текущего оружия
 * @property {string} baseWeapon  id базового оружия (к нему возврат после двойного)
 * @property {number} swapCooldown
 * @property {boolean} cursed      перманентный запрет смены и обмена оружия
 * @property {boolean} alive
 * @property {Array<{type: string}>} effects
 * @property {boolean} movedThisTurn
 */

/**
 * @typedef {Object} Cell
 * @property {'empty' | 'rock'} terrain
 * @property {'scout' | 'weapon' | 'surprise' | null} bonus   тип бонуса или null
 * @property {{ owner: PlayerId, expiresAt: number } | null} debris
 */

/**
 * @typedef {Object} GameState
 * @property {Cell[][]} board
 * @property {Unit[]} units
 * @property {PlayerId} activePlayer
 * @property {Object<PlayerId, number>} turnCounter
 * @property {number} rngState
 * @property {'deploy' | 'play' | 'battle' | 'scatter' | 'gameover'} phase
 * @property {PlayerId | null} winner
 * @property {string | null} selectedUnitId   // выбранный юнит игрока (для подсветки)
 * @property {boolean} uiBusy                 // блокировка ввода (анимации, ход ИИ)
 * @property {Array<Object>} events           // события последнего действия (см. шаг 5)
 * @property {null | { attackerId: string, targets: string[], fromPos: {x:number,y:number} }} pendingBattle
 * @property {null | { unitId: string, chain: number }} extraTurn
 * @property {null | { ownerId: PlayerId, pos: Pos }} pendingScatter
 * @property {null | { unitId: string, options: string[], fromPos?: Pos }} pendingWeapon
 * @property {null | { unitId: string, ownerId: PlayerId, availableAt: number }} pendingSwap
 * @property {Object<string, string>} knownWeapons
 */

export {};
