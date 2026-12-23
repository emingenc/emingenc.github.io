export const RECORD_KEY = 'ho-cut-v1';

const GRID_KEY = 'ho-grid-v1';
const ONELINER_KEY = 'ho-oneliner-v1';
const OLD_VERSION = 1;
const NEVER_SOLVED = -1;
const BEST_MAX = 3;
const HISTORY_KINDS = new Set(['run', 'submit']);

export function newRecord() {
  return { version: 1, locks: {}, cleared: {}, pending: {}, told: [], sound: true, ended: false };
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function countOf(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function listOf(value) {
  return Array.isArray(value) ? value : [];
}

function keptEntries(raw, keys, repair) {
  const entries = Object.entries(isObject(raw) ? raw : {})
    .filter(([key]) => keys.has(key))
    .map(([key, value]) => [key, repair(value)])
    .filter(([, value]) => value !== null);
  return Object.fromEntries(entries);
}

function repairLock(value) {
  const clears = countOf(value?.clears);
  return clears > 0 ? { best: Math.min(BEST_MAX, countOf(value.best)), clears } : null;
}

function isHistoryEntry(entry) {
  return typeof entry?.text === 'string' && typeof entry.outcomes === 'string' && HISTORY_KINDS.has(entry.kind);
}

function repairTries(list) {
  return listOf(list).filter(isHistoryEntry).map(({ text, outcomes, kind }) => ({ text, outcomes, kind }));
}

function repairHistory(value) {
  if (!isObject(value)) return null;
  return {
    submitted: repairTries(value.submitted),
    judged: repairTries(value.judged),
    visibleFails: countOf(value.visibleFails),
    revealed: value.revealed === true,
  };
}

function repairRecord(data, keys) {
  return {
    ...newRecord(),
    locks: keptEntries(data?.locks, keys, repairLock),
    cleared: keptEntries(data?.cleared, keys, (value) => (value === true ? true : null)),
    pending: keptEntries(data?.pending, keys, repairHistory),
    told: listOf(data?.told).filter((id) => typeof id === 'string'),
    sound: data?.sound !== false,
    ended: data?.ended === true,
  };
}

function readText(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return undefined;
  }
}

function parsedJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function oldSave(storage, key) {
  const data = parsedJson(readText(storage, key));
  return data?.version === OLD_VERSION ? data : null;
}

function gridLocks(data) {
  return Object.entries(data?.locks ?? {})
    .filter(([, lock]) => isObject(lock))
    .map(([key, lock]) => [key, { best: lock.best, clears: Math.max(1, countOf(lock.clears)) }]);
}

function onelinerLocks(data) {
  return Object.entries(data?.profile?.problems ?? {})
    .filter(([, problem]) => Number.isFinite(problem?.solvedSeq) && problem.solvedSeq !== NEVER_SOLVED)
    .map(([key]) => [key, { best: 1, clears: 1 }]);
}

function higherLock(held, next) {
  return { best: Math.max(countOf(held?.best), countOf(next.best)), clears: Math.max(countOf(held?.clears), next.clears) };
}

function importedLocks(storage) {
  const found = [...gridLocks(oldSave(storage, GRID_KEY)), ...onelinerLocks(oldSave(storage, ONELINER_KEY))];
  const locks = new Map();
  for (const [key, lock] of found) locks.set(key, higherLock(locks.get(key), lock));
  return Object.fromEntries(locks);
}

function importOldSaves(storage, keys) {
  const record = repairRecord({ locks: importedLocks(storage) }, keys);
  saveRecord(storage, record);
  return { record, imported: solvedKeys(record).length };
}

export function loadRecord(storage, lockKeys) {
  const keys = new Set(lockKeys);
  const text = readText(storage, RECORD_KEY);
  if (text === null) return importOldSaves(storage, keys);
  return { record: repairRecord(parsedJson(text), keys), imported: 0 };
}

export function saveRecord(storage, record) {
  try {
    storage.setItem(RECORD_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function isSolved(record, key) {
  return Object.hasOwn(record.locks, key) && record.locks[key].clears > 0;
}

export function solvedKeys(record) {
  return Object.keys(record.locks).filter((key) => isSolved(record, key));
}
