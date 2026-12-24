import { centerOf } from '../../core/geometry.js';
import { growthOf } from '../../core/growth.js';
import { startDash, stepRoom } from '../../core/room.js';
import { isSolved } from '../record.js';
import { isCancel } from './aim.js';
import { frameOfRoom, recordChanged } from './board-state.js';
import { layerTarget, spotTarget, startFlight } from './flights.js';
import { isNew, stepHelp } from './hints.js';
import { flyHome } from './home.js';
import { deeperFrame, dressLayer, liveLayer, newLayer, restartLayer, resumeRun } from './layers.js';
import { lessonsOf } from './lessons.js';
import { flyToLock } from './lock.js';
import { dropCutNote, noteCut, noteHit } from './notes.js';
import { PADLOCK_RISE, PAUSE, RESTART_PRESS } from './numbers.js';
const HEARTS_TOLD = 'hearts';
function arriveInRoom({ state }) {
dressLayer(state.run);
const layer = liveLayer(state.run);
state.mode = 'room';
layer.lessons = lessonsOf(state.run, layer.spec, state.record.told);
}
function newRun(record, room) {
const { id, sector, depth, kernel = false } = room;
const run = { id, sector, kernel, replay: isSolved(record, id), ...growthOf(record), losses: 0, cuts: 0, depth, layers: [] };
run.layers.push(newLayer(run, 0, frameOfRoom(room)));
return run;
}
function takeRun({ left, state }, room) {
const run = left.get(room.id);
if (!run) return newRun(state.record, room);
left.delete(room.id);
Object.assign(run, growthOf(state.record));
resumeRun(run);
return run;
}
export function enterRoom(flow, room, from) {
const { state } = flow;
const run = takeRun(flow, room);
const layer = liveLayer(run);
state.run = run;
state.board.here = room.id;
flow.send('room-enter', { room: room.id, sector: room.sector, cold: !from });
if (from) startFlight(flow, { kind: 'dive', from, to: layerTarget(layer), passed: layer.index }, arriveInRoom);
else arriveInRoom(flow);
}
export function pressRoom(flow, point) {
const layer = liveLayer(flow.state.run);
if (layer.room.over) {
if (layer.room.over === 'lost' && layer.since > RESTART_PRESS) restartLayer(flow);
return;
}
if (isCancel(layer.room, point)) return;
layer.idle = 0;
layer.presses += 1;
startDash(layer.room, point);
}
export function confirmRoom(flow) {
const { aim, run } = flow.state;
pressRoom(flow, aim?.target ?? centerOf(liveLayer(run).room.shape));
}
const isWon = ({ last, room }) => last && room.over === 'won';
function leaveRun(flow) {
const { run } = flow.state;
const layer = liveLayer(run);
const beaten = run.kernel && isWon(layer);
flyHome(flow, layerTarget(layer), beaten ? { losses: run.losses } : {});
}
export function leaveByMap(flow) {
const { newcomer, run } = flow.state;
if (newcomer) return;
if (!isWon(liveLayer(run))) flow.left.set(run.id, run);
flow.send('map-open');
leaveRun(flow);
}
function learn(flow, { lessons }) {
if (!lessons.length) return;
flow.state.record.told.push(...lessons.map(({ key }) => key));
recordChanged(flow);
}
function clearRoom(flow) {
const { run, record } = flow.state;
flow.send('room-clear', { room: run.id, cuts: run.cuts, losses: run.losses });
if (run.replay || run.kernel) return;
record.cleared[run.id] = true;
recordChanged(flow);
}
function onWon(flow, layer) {
layer.wait = PAUSE.won;
layer.note = null;
flow.send('layer-clear', { room: flow.state.run.id, layer: layer.index, last: layer.last });
learn(flow, layer);
if (layer.last) clearRoom(flow);
}
function onLost(flow, layer) {
const { run } = flow.state;
layer.wait = PAUSE.lost;
layer.losses += 1;
run.losses += 1;
flow.send('loss', { room: run.id, layer: layer.index, losses: run.losses });
}
function onCut(flow, layer, cut) {
flow.state.run.cuts += 1;
if (isNew(flow.state.board) && !layer.room.over) noteCut(layer, cut);
}
function onHit(_, layer, blow) {
noteHit(layer, blow);
}
function onBurst(_, layer, { x, y, boss }) {
if (layer.sealed !== layer.room) layer.hole = [x, y];
if (boss) layer.sealed = layer.room;
dropCutNote(layer);
}
const REACTIONS = {
burst: onBurst,
cut: onCut,
hit: onHit,
won: onWon,
lost: onLost,
};
function hear(flow, layer, event) {
flow.send('room', { layer: layer.index, event });
REACTIONS[event.type]?.(flow, layer, event);
}
function tellOfHearts(flow, { room }, next) {
const { board, record } = flow.state;
if (room.hearts >= next.room.hearts || !isNew(board) || record.told.includes(HEARTS_TOLD)) return;
record.told.push(HEARTS_TOLD);
next.healed = true;
recordChanged(flow);
}
function goDeeper(flow, layer) {
const { run } = flow.state;
const next = newLayer(run, layer.index + 1, deeperFrame(layer));
tellOfHearts(flow, layer, next);
run.layers.push(next);
startFlight(flow, { kind: 'deeper', from: layerTarget(layer), to: layerTarget(next) }, arriveInRoom);
}
function moveOn(flow, layer) {
const { run } = flow.state;
if (layer.room.over === 'lost') restartLayer(flow);
else if (!layer.last) goDeeper(flow, layer);
else if (run.replay || run.kernel) leaveRun(flow);
else if (layer.since > PADLOCK_RISE) {
flyToLock(flow, run.id, { from: layerTarget(layer), to: spotTarget(layer.frame, layer.hole) });
}
}
export function stepRun(flow, seconds) {
const layer = liveLayer(flow.state.run);
layer.idle += seconds;
for (const event of stepRoom(layer.room, seconds)) hear(flow, layer, event);
stepHelp(flow.state.run, seconds);
if (!layer.room.over) return;
layer.since += seconds;
layer.wait = Math.max(0, layer.wait - seconds);
if (!layer.wait) moveOn(flow, layer);
}
