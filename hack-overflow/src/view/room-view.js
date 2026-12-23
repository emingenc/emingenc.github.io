import { foeIsOpen, pressureOf } from '../core/room.js';
import { createFloors } from './room/floor.js';
import { hearRoomEvent } from './room/hear.js';
import { drawLayer } from './room/layer.js';
import { createMarks } from './room/marks.js';
import { drawPadlock } from './room/padlock.js';
import { createPulse } from './room/pulse.js';

function liveLayerOf(state) {
  return state.mode === 'room' && state.run ? state.run.layers.at(-1) : null;
}

function topPressure(room) {
  if (room.over) return 0;
  const open = room.foes.filter((foe) => foeIsOpen(room, foe));
  return Math.max(0, ...open.map((foe) => pressureOf(room, foe)));
}

function stepView({ floors, marks, pulse }, seconds, state) {
  const layer = liveLayerOf(state);
  floors.step(seconds);
  pulse(seconds, layer ? topPressure(layer.room) : 0);
  if (layer) marks.step(layer.room, seconds);
}

export function createRoomView(kit) {
  const floors = createFloors(kit);
  const parts = { kit, floors, marks: createMarks(), pulse: createPulse(kit.sound) };
  return {
    hear: (event, state) => hearRoomEvent(parts, event, state),
    step: (seconds, state) => stepView(parts, seconds, state),
    draw: (layer, look) => drawLayer(parts, layer, look),
    floor: (shape, look) => floors.paint(shape, { ...look, wires: floors.wiresOf(shape, look.seed) }),
    padlock: (at, look) => drawPadlock(kit.stage.ctx, at, look),
  };
}
