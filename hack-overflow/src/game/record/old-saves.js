import { rungNow } from '../../core/skill.js';
import { repairRecord } from './repair.js';
import { countOf, isObject } from './values.js';

const LAST_KEY = 'ho-cut-v1';
const GRID_KEY = 'ho-grid-v1';
const ONELINER_KEY = 'ho-oneliner-v1';
const OLD_VERSION = 1;
const NEVER_SOLVED = -1;

function fromLast(data) {
  const { locks, cleared } = repairRecord(data);
  const rung = rungNow({ locks, looks: {} });
  const seen = Object.keys({ ...cleared, ...data.pending }).filter((id) => !locks[id]);
  return { ...data, looks: Object.fromEntries(seen.map((id) => [id, { rung }])) };
}

function gridLocks(data) {
  return Object.entries(data?.locks ?? {})
    .filter(([, lock]) => isObject(lock))
    .map(([key, lock]) => [key, { clears: Math.max(1, countOf(lock.clears)) }]);
}

function onelinerLocks(data) {
  return Object.entries(data?.profile?.problems ?? {})
    .filter(([, problem]) => Number.isFinite(problem?.solvedSeq) && problem.solvedSeq !== NEVER_SOLVED)
    .map(([key]) => [key, { clears: 1 }]);
}

export function oldSave(read) {
  const [last, grid, oneliner] = [LAST_KEY, GRID_KEY, ONELINER_KEY].map(read).map((data) => (data?.version === OLD_VERSION ? data : null));
  if (last) return fromLast(last);
  const locks = Object.fromEntries([...onelinerLocks(oneliner), ...gridLocks(grid)]);
  return Object.keys(locks).length ? { locks } : null;
}
