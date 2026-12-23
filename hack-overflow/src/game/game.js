import { BOARD_FRAME } from '../core/board.js';
import { roomById } from '../core/levels.js';
import { aimAt, refreshAim, turnAim } from './flow/aim.js';
import { confirmBoard, pressAhead, pressBoard, turnBoard } from './flow/board-input.js';
import { frameOfRoom, newBoard, recordChanged, stepBoard } from './flow/board-state.js';
import { closeEnding, stepEnding } from './flow/ending.js';
import { spotTarget, stepFlight } from './flow/flights.js';
import { bannerOf, ghostOf, hintOf, legendOf } from './flow/hints.js';
import { growLayers, liveLayer } from './flow/layers.js';
import { acceptLock, failLock, keepTries, leaveLock, openLock } from './flow/lock.js';
import { FIRST_ROOM } from './flow/numbers.js';
import { confirmRoom, enterRoom, leaveByMap, pressRoom, stepRun } from './flow/room-run.js';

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
    get banner() { return bannerOf(this); },
    get ghost() { return ghostOf(this); },
    get legend() { return legendOf(this); },
  };
}

function begin(flow) {
  const { state } = flow;
  if (!state.newcomer) return;
  const room = roomById(FIRST_ROOM);
  if (!state.record.cleared[FIRST_ROOM]) {
    enterRoom(flow, room, true);
    return;
  }
  flow.lockSpot = spotTarget(frameOfRoom(room), [0, 0]);
  openLock(flow, FIRST_ROOM);
}

function update(flow, seconds) {
  const { state } = flow;
  const { flight } = state;
  stepBoard(state.board, seconds, Boolean(flight));
  growLayers(state.run, seconds);
  STEP[state.mode]?.(flow, seconds);
  if (flight?.press && !state.flight) act(flow, PRESS, flight.press);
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
  return { state: newState(record), calm, events, send, arrive: null, lockSpot: null, left: new Map() };
}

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
    lockAccepted: (result) => acceptLock(flow, result),
    lockTried: (result) => keepTries(flow, result),
    lockLeft: (result) => leaveLock(flow, result),
    lockFailed: () => failLock(flow),
    takeEvents: () => flow.events.splice(0),
  };
}
