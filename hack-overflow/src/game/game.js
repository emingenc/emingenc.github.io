import { BOARD_FRAME } from '../core/board.js';
import { roomById } from '../core/levels.js';
import { aimAt, refreshAim, turnAim } from './flow/aim.js';
import { confirmBoard, pressAhead, pressBoard, turnBoard } from './flow/board-input.js';
import { frameOfRoom, newBoard, recordChanged, stepBoard, syncBoard } from './flow/board-state.js';
import { closeEnding, stepEnding } from './flow/ending.js';
import { spotTarget, stepFlight } from './flow/flights.js';
import { goOn } from './flow/goals.js';
import { bannerOf, callOf, ghostOf, hintOf, legendOf } from './flow/hints.js';
import { growLayers, liveLayer } from './flow/layers.js';
import { failLock, leaveLock } from './flow/leave.js';
import { callEcho, keepWork, openEcho, openLock, openSkill, solveLock } from './flow/lock.js';
import { FIRST_ROOM } from './flow/numbers.js';
import { bringOldGifts, buttonPower, growthOnMap, pressPower, stepGift } from './flow/powers.js';
import { confirmRoom, enterRoom, leaveByMap, pressRoom, stepRun } from './flow/room-run.js';
import { giveTip } from './flow/tips.js';
const PRESS = { room: pressRoom, board: pressBoard, flight: pressAhead };
const TURN = { room: turnAim, board: turnBoard };
const CONFIRM = { room: confirmRoom, board: confirmBoard };
const TO_BOARD = { room: leaveByMap, ending: closeEnding };
const STEP = { flight: stepFlight, room: stepRun, ending: stepEnding };
function newState(record) {
return {
mode: 'board', record, board: newBoard(record),
run: null, flight: null, lock: null, aim: null, ending: null,
get newcomer() { return this.board.solved.length === 0; },
get inputFrame() { return this.mode === 'room' ? liveLayer(this.run).frame : BOARD_FRAME; },
get hint() { return hintOf(this); },
get call() { return callOf(this); },
get banner() { return bannerOf(this); },
get ghost() { return ghostOf(this); },
get legend() { return legendOf(this); },
get power() { return buttonPower(this); },
get growth() { return growthOnMap(this); },
};
}
function beginNew(flow) {
const room = roomById(FIRST_ROOM);
if (!flow.state.record.cleared[FIRST_ROOM]) {
enterRoom(flow, room, null);
return;
}
flow.lockSpot = spotTarget(frameOfRoom(room), [0, 0]);
openLock(flow, FIRST_ROOM);
}
function begin(flow) {
const { state } = flow;
if (state.newcomer) {
beginNew(flow);
return;
}
if (callEcho(state.record)) recordChanged(flow);
bringOldGifts(flow);
giveTip(flow, null);
}
function update(flow, seconds) {
const { state } = flow;
stepBoard(state.board, seconds, Boolean(state.flight));
growLayers(state.run, seconds);
STEP[state.mode]?.(flow, seconds);
goOn(flow, seconds);
stepGift(flow);
refreshAim(state);
}
function act(flow, actions, point) {
actions[flow.state.mode]?.(flow, point);
refreshAim(flow.state);
}
function setSound(flow, on) {
flow.state.record.sound = on;
flow.send('sound', { on });
recordChanged(flow);
}
function newFlow({ record, calm = false }) {
const events = [];
const send = (type, fields) => events.push({ type, ...fields });
const way = { arrive: null, lockSpot: null, outcome: null, goal: null, left: new Map() };
return { state: newState(record), calm, events, send, ...way };
}
const lockCalls = (flow) => ({
openEcho: () => openEcho(flow),
openSkill: () => openSkill(flow),
keepWork: (work) => keepWork(flow, work),
lockSolved: (work) => solveLock(flow, work),
lockLeft: (goal) => leaveLock(flow, goal),
lockFailed: () => failLock(flow),
});
export function createGame(setup) {
const flow = newFlow(setup);
begin(flow);
return {
state: flow.state,
update: (seconds) => update(flow, seconds),
press: (point) => act(flow, PRESS, point),
aim: (point) => aimAt(flow.state, point),
turn: (way) => TURN[flow.state.mode]?.(flow, way),
confirm: () => act(flow, CONFIRM),
toBoard: () => TO_BOARD[flow.state.mode]?.(flow),
setSound: (on) => setSound(flow, on),
pressPower: () => pressPower(flow),
...lockCalls(flow),
refresh: () => syncBoard(flow.state),
takeEvents: () => flow.events.splice(0),
};
}
