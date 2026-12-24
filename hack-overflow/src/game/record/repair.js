import { ECHOES } from '../../core/families.js';
import { wonPowers } from '../../core/growth.js';
import { ROOMS } from '../../core/levels.js';
import { RUNG } from '../../core/skill.js';
import { countOf, isObject, isText, keptEntries, listOf } from './values.js';
const LOCKS = new Set(ROOMS.map(({ id }) => id));
const PROBLEMS = new Set([...LOCKS, ...ECHOES]);
export function newRecord() {
return { version: 2, mix: 0, locks: {}, cleared: {}, told: [], sound: true, ended: false, looks: {}, open: {}, echo: null, worn: null };
}
function repairLook(value) {
if (!isObject(value)) return null;
return {
n: countOf(value.n),
rung: Math.min(RUNG.allLines, Math.max(RUNG.oneLine, countOf(value.rung))),
plan: typeof value.plan === 'boolean' ? value.plan : null,
tries: countOf(value.tries),
help: countOf(value.help),
};
}
function repairLock(value) {
const clears = countOf(value?.clears);
return clears > 0 ? { clears, best: repairLook(value.best) } : null;
}
function repairPlates(value) {
if (!Array.isArray(value?.slots)) return null;
return {
slots: value.slots.map((text) => (isText(text) ? text : null)),
fixed: listOf(value.fixed).filter(Number.isInteger),
struck: listOf(value.struck).filter(isText),
};
}
export function repairRecord(data) {
const stored = isObject(data) ? data : {};
const looks = keptEntries(stored.looks, PROBLEMS, repairLook);
const isWaiting = ECHOES.includes(stored.echo) && !looks[stored.echo]?.n;
const locks = keptEntries(stored.locks, LOCKS, repairLock);
return {
...newRecord(),
mix: countOf(stored.mix),
locks,
worn: wonPowers({ locks }).includes(stored.worn) ? stored.worn : null,
cleared: keptEntries(stored.cleared, LOCKS, (value) => (value === true ? true : null)),
told: listOf(stored.told).filter(isText),
sound: stored.sound !== false,
ended: stored.ended === true,
looks,
open: keptEntries(stored.open, PROBLEMS, repairPlates),
echo: isWaiting ? stored.echo : null,
};
}
