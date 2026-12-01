// Генератор случайных чисел mulberry32 в «чистом» виде.
//
// Зачем не Math.random()? Reducer обязан быть чистой функцией: одинаковые
// входные данные -> одинаковый результат. React в StrictMode вызывает reducer
// дважды, и с Math.random() два вызова дали бы разные состояния.
//
// Решение: состояние генератора (одно число) хранится в GameState.
// Каждая функция берёт state и возвращает [значение, новый state].

/** Превращает любое число или строку в стартовое состояние (seed). */
export function makeSeed(input) {
  const str = String(input);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Случайное число [0, 1). Возвращает [value, newState]. */
export function nextFloat(state) {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), next | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Целое число [0, maxExclusive). */
export function nextInt(state, maxExclusive) {
  const [v, s] = nextFloat(state);
  return [Math.floor(v * maxExclusive), s];
}

/** Случайный элемент массива. */
export function pick(state, array) {
  const [i, s] = nextInt(state, array.length);
  return [array[i], s];
}

/** Перемешивание Фишера–Йейтса. Исходный массив не меняется. */
export function shuffle(state, array) {
  const result = [...array];
  let s = state;
  for (let i = result.length - 1; i > 0; i--) {
    let j;
    [j, s] = nextInt(s, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return [result, s];
}
