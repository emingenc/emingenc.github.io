import { foeIsOpen, pressureOf } from '../core/room.js';
import { createActors } from './cast/actors.js';
import { aimOf } from './room/aim.js';
import { createFloors } from './room/floor.js';
import { hearRoomEvent } from './room/hear.js';
import { drawLayer, drawStage } from './room/layer.js';
import { createMarks } from './room/marks.js';
import { drawPadlock } from './room/padlock.js';
import { createPulse } from './room/pulse.js';
import { createSqueeze } from './room/squeeze.js';
import { twistViewOf } from './room/twist-views.js';
const START_LEAD = 0.34;
const CLOSE_TIMES = 3;
function liveLayerOf(state) {
return state.mode === 'room' && state.run ? state.run.layers.at(-1) : null;
}
function topPressure(room) {
if (room.over) return 0;
const open = room.foes.filter((foe) => foeIsOpen(room, foe));
return Math.max(0, ...open.map((foe) => pressureOf(room, foe)));
}
const leftLayers = ({ run }, live) => (run ? run.layers.filter((layer) => layer !== live && layer.room.over) : []);
function stepView({ floors, marks, squeeze, pulse }, seconds, state) {
const layer = liveLayerOf(state);
floors.step(seconds);
for (const { room } of leftLayers(state, layer)) marks.rest(room, seconds);
pulse(seconds, layer ? topPressure(layer.room) : 0);
if (!layer) return;
marks.step(layer.room, seconds);
squeeze.step(layer.room, seconds);
twistViewOf(layer.room).step(layer.room, seconds);
}
function castLayers({ mode, run }) {
if (!run) return [];
const count = mode === 'flight' ? 2 : 1;
return run.layers.slice(-count);
}
function isFarOff({ flight, run }, layer) {
const flysIn = flight && (flight.kind === 'dive' || flight.kind === 'deeper');
return Boolean(flysIn) && layer === run.layers.at(-1) && flight.seconds - flight.elapsed > START_LEAD;
}
function animate({ kit, actors }, seconds, state) {
for (const layer of castLayers(state)) {
const aim = aimOf(layer.room, { live: layer === liveLayerOf(state), aim: state.aim });
const hole = layer.last ? null : layer.hole;
const scarf = { won: state.run.won, worn: layer.room.spec.power, ready: layer.room.charge > 0 };
actors.step(layer.room, seconds, { calm: kit.calm, waits: isFarOff(state, layer), aim, hole, scarf });
}
}
export function createRoomView(kit) {
const floors = createFloors(kit);
const parts = {
kit, floors, marks: createMarks(), squeeze: createSqueeze(kit.calm), pulse: createPulse(kit.sound), actors: createActors(),
close: { left: CLOSE_TIMES },
};
return {
hear: (event, state) => hearRoomEvent(parts, event, state),
step: (seconds, state) => stepView(parts, seconds, state),
animate: (seconds, state) => animate(parts, seconds, state),
bodiesOf: parts.actors.bodiesOf,
timeOf: parts.marks.timeOf,
draw: (layer, look) => drawLayer(parts, layer, look),
stage: (layer, look) => drawStage(parts, layer, look),
floor: (shape, look) => floors.paint(shape, { ...look, wires: floors.wiresOf(shape, look.seed) }),
padlock: (at, look) => drawPadlock(kit.stage.ctx, at, look),
};
}
