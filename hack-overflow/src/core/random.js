const STEP = 0x6D2B79F5;
const FIRST_SHIFT = 15;
const SECOND_SHIFT = 7;
const LAST_SHIFT = 14;
const SECOND_MIX = 61;
const RANGE = 4294967296;
const HASH_START = 2166136261;
const HASH_PRIME = 16777619;

export function seeded(seed) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + STEP) | 0;
    let mixed = Math.imul(state ^ (state >>> FIRST_SHIFT), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> SECOND_SHIFT), SECOND_MIX | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> LAST_SHIFT)) >>> 0) / RANGE;
  };
}

export function hashText(text) {
  let hash = HASH_START;
  for (const letter of text) {
    hash ^= letter.charCodeAt(0);
    hash = Math.imul(hash, HASH_PRIME);
  }
  return hash >>> 0;
}
