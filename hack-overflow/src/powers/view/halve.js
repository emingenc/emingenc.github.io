import { centerOf } from '../../core/geometry.js';
import { COLOURS, powerColour } from '../../view/palette.js';
import { line, paint, traceShape } from '../../view/room/trace.js';
import { HALVE } from '../halve.js';
import { playUse } from './use.js';
const VEIL = 0.16;
const EDGE = { colour: COLOURS.ink, width: 0.09 };
const INSET = 0.07;
const RING = { from: 0.4, radius: 1.3, seconds: 0.55, width: 0.14 };
function placesOf({ foes }, { x: left, y: top, foes: [, ...others] }) {
return [[left, top], ...foes.filter(({ id }) => others.includes(id)).map((foe) => [foe.x, foe.y])];
}
function insetOf(shape) {
const [left, top] = centerOf(shape);
return shape.map(([across, down]) => [across + (left - across) * INSET, down + (top - down) * INSET]);
}
const falling = ({ pockets, power }) => pockets.filter(({ foes }) => foes.length && foes.every(({ id }) => power.foes.includes(id)));
export const HALVE_VIEW = {
aim({ ctx }, { preview }) {
for (const { shape } of falling(preview)) {
traceShape(ctx, insetOf(shape));
paint(ctx, COLOURS.ink, VEIL);
line(ctx, EDGE);
}
},
hear(scene, event) {
playUse(scene, event, HALVE.words);
const colour = powerColour(event.name);
for (const at of placesOf(scene.layer.room, event)) scene.effects.ring(at, { ...RING, colour });
},
};
