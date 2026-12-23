import { ECHOES, FAMILIES } from './families.js';
import { seeded } from './random.js';

const LOCKS_BETWEEN = 2;
const FAMILIES_NEEDED = 2;
const LOCKS = FAMILIES.flatMap(({ locks }) => locks);

const isSolved = (record, id) => Object.hasOwn(record.locks, id);

const placeOf = (record, id) => record.looks[id]?.n ?? 0;

function isDue(record) {
  const lastEcho = Math.max(...ECHOES.map((id) => placeOf(record, id)));
  const since = LOCKS.filter((id) => isSolved(record, id) && placeOf(record, id) >= lastEcho);
  return since.length >= LOCKS_BETWEEN || LOCKS.every((id) => isSolved(record, id));
}

function hasOldLock(record, { locks }) {
  const last = Math.max(...LOCKS.map((id) => placeOf(record, id)));
  return locks.some((id) => isSolved(record, id) && (last === 0 || placeOf(record, id) < last));
}

const closedLooks = ({ looks }) => Object.values(looks).filter(({ n }) => n > 0).length;

export function nextEcho(record, random = seeded(closedLooks(record))) {
  if (record.echo) return record.echo;
  const known = FAMILIES.filter(({ locks }) => locks.some((id) => isSolved(record, id)));
  if (known.length < FAMILIES_NEEDED || !isDue(record)) return null;
  const next = known.filter((family) => hasOldLock(record, family)).map(({ echoes }) => echoes.find((id) => !record.looks[id])).filter(Boolean);
  return next[Math.floor(random() * next.length)] ?? null;
}
