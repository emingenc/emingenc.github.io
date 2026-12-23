import { centerOf } from '../../core/geometry.js';
import { startDash, stepRoom } from '../../core/room.js';
import { isSolved } from '../record.js';
import { isCancel } from './aim.js';
import { frameOfRoom, recordChanged } from './board-state.js';
import { boardTarget, layerTarget, spotTarget, startFlight } from './flights.js';
import { showBanner, stepHelp } from './hints.js';
import { flyHome } from './home.js';
import { deeperFrame, liveLayer, newLayer, restartLayer } from './layers.js';
import { flyToLock } from './lock.js';
import { PADLOCK_RISE, PAUSE, RESTART_PRESS } from './numbers.js';

function arriveInRoom(flow) {
  flow.state.mode = 'room';
  showBanner(flow);
}

function runOf(record, { id, sector, depth, kernel = false }) {
  return { id, sector, kernel, replay: isSolved(record, id), losses: 0, cuts: 0, depth, layers: [] };
}

export function enterRoom(flow, room, cold) {
  const { state } = flow;
  const run = runOf(state.record, room);
  const layer = newLayer(run, 0, frameOfRoom(room));
  run.layers.push(layer);
  state.run = run;
  state.board.here = room.id;
  flow.send('room-enter', { room: room.id, sector: room.sector, cold });
  if (cold) arriveInRoom(flow);
  else startFlight(flow, { kind: 'dive', from: boardTarget(), to: layerTarget(layer) }, arriveInRoom);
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

function leaveRun(flow) {
  const { run } = flow.state;
  const layer = liveLayer(run);
  const beaten = run.kernel && layer.last && layer.room.over === 'won';
  flyHome(flow, layerTarget(layer), beaten ? { losses: run.losses } : {});
}

export function leaveByMap(flow) {
  if (flow.state.newcomer) return;
  flow.send('map-open');
  leaveRun(flow);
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
  flow.send('layer-clear', { room: flow.state.run.id, layer: layer.index, last: layer.last });
  if (layer.last) clearRoom(flow);
}

function onLost(flow, layer) {
  const { run } = flow.state;
  layer.wait = PAUSE.lost;
  layer.losses += 1;
  run.losses += 1;
  flow.send('loss', { room: run.id, layer: layer.index, losses: run.losses });
}

const REACTIONS = {
  burst: (_, layer, { x, y }) => { layer.hole = [x, y]; },
  cut: (flow) => { flow.state.run.cuts += 1; },
  won: onWon,
  lost: onLost,
};

function hear(flow, layer, event) {
  flow.send('room', { layer: layer.index, event });
  REACTIONS[event.type]?.(flow, layer, event);
}

function goDeeper(flow, layer) {
  const { run } = flow.state;
  const next = newLayer(run, layer.index + 1, deeperFrame(layer));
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
  stepHelp(flow.state.run);
  if (!layer.room.over) return;
  layer.since += seconds;
  layer.wait = Math.max(0, layer.wait - seconds);
  if (!layer.wait) moveOn(flow, layer);
}
