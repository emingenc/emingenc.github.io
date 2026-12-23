import { circuitSeed } from '../circuits.js';
import { drawAimLines } from './aim.js';
import { drawBodies, drawCancel, drawDash, drawSpider } from './cast.js';
import { drawFoe, drawLinks } from './foes.js';
import { paintGround, paintVeil } from './ground.js';
import { drawRisingLock } from './padlock.js';

function aimOf(room, look) {
  const aiming = look.live && look.aim && !room.dash && !room.over;
  if (!aiming) return { preview: null, cancel: false };
  return { preview: look.aim.cancel ? null : look.aim.preview, cancel: look.aim.cancel };
}

function drawCast(pen, scene, look) {
  const { room, layer } = scene;
  drawAimLines(pen, scene.preview);
  drawLinks(pen, scene);
  for (const foe of room.foes) drawFoe(pen, scene, foe);
  for (const spider of room.spiders) drawSpider(pen, scene, spider);
  pen.marks.drawBeams(pen.ctx, room);
  drawDash(pen, room);
  if (look.lock && room.over === 'won') drawRisingLock(pen, layer);
  drawBodies(pen, scene);
  if (scene.cancel) drawCancel(pen, room);
  pen.marks.drawHurt(pen, room);
  paintVeil(pen, layer);
}

export function drawLayer({ kit, floors, marks }, layer, look) {
  const { room, spec } = layer;
  const { sprites, calm } = kit;
  const pen = { ctx: kit.stage.ctx, sprites, calm, time: calm ? 0 : look.time, colour: look.colour, floors, marks };
  const wires = floors.wiresOf(spec.shape, circuitSeed(spec.id + spec.index));
  const scene = { layer, room, wires, ...aimOf(room, look) };
  paintGround(pen, scene);
  if (look.live || look.flying || room.over === 'won') drawCast(pen, scene, look);
}
