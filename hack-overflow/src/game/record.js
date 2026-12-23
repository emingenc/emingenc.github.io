import { mergeRecords } from './record/merge.js';
import { oldSave } from './record/old-saves.js';
import { newRecord, repairRecord } from './record/repair.js';
export { newRecord };
export const RECORD_KEY = 'ho-cut-v2';
function readText(storage, key) {
try {
return storage.getItem(key);
} catch {
return undefined;
}
}
function writeText(storage, text) {
try {
storage.setItem(RECORD_KEY, text);
} catch {
}
}
function parsedJson(text) {
try {
return JSON.parse(text);
} catch {
return null;
}
}
const recordIn = (text) => repairRecord(parsedJson(text));
function createWriter(storage, record, last) {
return () => {
const text = readText(storage, RECORD_KEY);
const isFromOtherTab = Boolean(text) && text !== last;
if (isFromOtherTab) Object.assign(record, mergeRecords(record, recordIn(text), recordIn(last)));
last = JSON.stringify(record);
if (text !== undefined) writeText(storage, last);
return isFromOtherTab;
};
}
export function openSave(storage, mix = 0) {
const text = readText(storage, RECORD_KEY);
const older = text === null ? oldSave((key) => parsedJson(readText(storage, key))) : null;
const record = older ? repairRecord(older) : recordIn(text);
const isMixed = record.mix > 0;
record.mix ||= mix;
const write = createWriter(storage, record, text);
if (text === null || (!isMixed && parsedJson(text))) write();
return { record, isReturning: Boolean(text || older), write };
}
export function isSolved(record, key) {
return Object.hasOwn(record.locks, key) && record.locks[key].clears > 0;
}
export function solvedKeys(record) {
return Object.keys(record.locks).filter((key) => isSolved(record, key));
}
