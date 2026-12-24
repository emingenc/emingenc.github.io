import { circuitSeed } from '../circuits.js';
import { aimOf, drawAimLines } from './aim.js';
import { drawBodies, drawCancel, drawDash, drawSpider, joltOf } from './cast.js';
import { drawFoes, drawLinks } from './foes.js';
import { paintGround, paintVeil, paintWall } from './ground.js';
import { drawRisingLock } from './padlock.js';
import { powerViewOf } from './power-views.js';
import { twistViewOf } from './twist-views.js';
function drawCast(pen, scene, look) {
const { room, layer } = scene;
const twist = twistViewOf(room);
twist.floor(pen, scene);
if (scene.preview) twist.aim(pen, scene);
drawAimLines(pen, scene.preview);
if (scene.preview?.power) powerViewOf(scene.preview.power).aim(pen, scene);
drawLinks(pen, scene);
pen.squeeze.draw(pen.ctx, room);
pen.marks.drawBeams(pen.ctx, room);
drawDash(pen, room);
drawFoes(pen, scene);
twist.over(pen, scene);
for (const spider of room.spiders) drawSpider(pen, scene, spider);
if (look.lock && room.over === 'won') drawRisingLock(pen, layer);
paintVeil(pen, layer);
look.behindHero?.();
drawBodies(pen);
if (scene.cancel) drawCancel(pen);
}
export function drawStage({ kit: { stage: { ctx } }, actors }, { room }, { colour }) {
paintWall({ ctx, colour }, room);
drawBodies({ ctx, bodies: actors.bodiesOf(room), jolt: null });
}
export function drawLayer({ kit, floors, marks, squeeze, actors }, layer, look) {
const { room, spec } = layer;
const { calm } = kit;
const bodies = actors.bodiesOf(room);
const pen = {
ctx: kit.stage.ctx, calm, time: calm ? 0 : look.time, colour: look.colour,
clear: Boolean(kit.stage.world), floors, marks, squeeze, bodies, jolt: joltOf(bodies.blow, kit.effects.tremble()),
};
const wires = floors.wiresOf(spec.shape, circuitSeed(spec.id + spec.index));
const scene = { layer, room, wires, ...aimOf(room, look) };
paintGround(pen, scene);
if (look.live || look.flying || room.over === 'won') drawCast(pen, scene, look);
}
