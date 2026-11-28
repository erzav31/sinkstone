// A small seeded random source (xorshift32), so one seed always grows the same island, the same
// veins and the same clouds. Gameplay never draws from it: only generation and decoration do.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    /** A whole number in [0, n). */
    int: (n) => Math.floor(next() * n),
    /** A float in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** True with probability p, for the generation rules that only want a sprinkle. */
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** A stable 0..1 value for a cell, so decoration never flickers between frames. */
    hash: (x, y, salt = 0) => {
      // Every product is imul'd: plain multiplication on a cell coordinate loses low bits once the
      // result passes 2^53, which would make far-apart cells share one pattern.
      let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 2246822519);
      h = (h ^ (h >>> 13)) >>> 0;
      h = Math.imul(h, 1274126177) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
  };
}
