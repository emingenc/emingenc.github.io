import { buildTray } from './tray.js';
import { canAppendChip, appendChip, removeLastChip, removeChipAt, clearLine } from './line.js';
import { applyRun, applySubmit, applyShowLine } from './run-judge.js';
import { BUILD_PHASE } from './run-phase.js';

function emptyLockFields() {
return { line:[],visibleFails:0,revealed:false,lastRun:null,lastSubmit:null,stars:null };
}
function startLock(catalog,key,attempt) {
const tray = buildTray(catalog.problemByKey.get(key),attempt);
return { key,tray,...emptyLockFields() };
}
function withLine(run,line) {
return { ...run,lock:{ ...run.lock,line } };
}
function chipIndexFromId(optionId) {
const match = /^chip-(\d+)$/.exec(optionId);
return match ? Number(match[1]) :null;
}
function applyChip(run,index) {
if (run.phase !== BUILD_PHASE || index === null) return run;
if (index < 0 || index >= run.lock.tray.order.length) return run;
if (!canAppendChip(run.lock.line)) return run;
return withLine(run,appendChip(run.lock.line,run.lock.tray.order[index]));
}
function removeIndexFromId(optionId) {
const match = /^remove-(\d+)$/.exec(optionId);
return match ? Number(match[1]) :null;
}
function applyRemoveAt(run,index) {
return run.phase === BUILD_PHASE ? withLine(run,removeChipAt(run.lock.line,index)) :run;
}
function applyBackspace(run) {
return run.phase === BUILD_PHASE ? withLine(run,removeLastChip(run.lock.line)) :run;
}
function applyClear(run) {
return run.phase === BUILD_PHASE ? withLine(run,clearLine()) :run;
}
const ACT_HANDLERS = {
backspace:(catalog,run) => applyBackspace(run),
clear:(catalog,run) => applyClear(run),
run:(catalog,run) => applyRun(catalog,run),
submit:(catalog,run) => applySubmit(catalog,run),
'show-line':(catalog,run) => applyShowLine(run),
};
function act(catalog,run,optionId) {
const chipIndex = chipIndexFromId(optionId);
if (chipIndex !== null) return applyChip(run,chipIndex);
const removeIndex = removeIndexFromId(optionId);
if (removeIndex !== null) return applyRemoveAt(run,removeIndex);
const handler = ACT_HANDLERS[optionId];
return handler ? handler(catalog,run) :run;
}

export { act, startLock };
