import { layerSpec } from '../../core/levels.js';
import { createRoom } from '../../core/room.js';
import { EASE, GROW, NEST } from './numbers.js';
import { powerIn } from './powers.js';
export const liveLayer = (run) => run.layers.at(-1);
const easeAfter = (losses) => Math.max(EASE.floor, 1 - EASE.step * losses);
const specOf = (run, { index, losses }) => ({ ...layerSpec(run.id, index, easeAfter(losses)), power: powerIn(run, index) });
function freshRoom(run, layer) {
const spec = specOf(run, layer);
return { spec, room: createRoom(spec), hole: null, note: null, wait: 0, since: 0, taught: 0, healed: false };
}
export function newLayer(run, index, frame) {
return {
index, last: index === run.depth - 1, frame,
grow: index ? 0 : 1, losses: 0, presses: 0, idle: 0, ghost: null, lessons: [],
...freshRoom(run, { index, losses: 0 }),
};
}
export function dressLayer(run) {
const layer = liveLayer(run);
const now = specOf(run, layer);
if (now.twist !== layer.spec.twist || now.power !== layer.spec.power) Object.assign(layer, freshRoom(run, layer));
}
export function restartLayer(flow) {
const { run } = flow.state;
const layer = liveLayer(run);
Object.assign(layer, freshRoom(run, layer));
flow.send('restart', { room: run.id, layer: layer.index });
}
export function resumeRun(run) {
const layer = liveLayer(run);
if (layer.room.over === 'won') run.layers.push(newLayer(run, layer.index + 1, deeperFrame(layer)));
else Object.assign(layer, { idle: 0, ghost: null }, freshRoom(run, layer));
}
export function deeperFrame({ frame, hole }) {
return { x: frame.x + hole[0] * frame.k, y: frame.y + hole[1] * frame.k, k: frame.k * NEST };
}
export function growLayers(run, seconds) {
for (const layer of run?.layers ?? []) layer.grow = Math.min(1, layer.grow + seconds / GROW);
}
