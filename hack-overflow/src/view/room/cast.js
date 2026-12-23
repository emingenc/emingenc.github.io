import { holds, rimPoint, rimPosition } from '../../core/geometry.js';
import { COLOURS } from '../palette.js';
import { drawRays } from './rays.js';
import { TURN, fill, stroke, traceCircle, traceCross, traceLine } from './trace.js';

const HERO = { size: 1.55, lift: 0.14, shadow: 1.2, wide: 1.25, flat: 0.85 };
const HALO = { radius: 0.85, width: 0.06, alpha: 0.35, swing: 0.25, rate: 5 };
const LEAP = { from: 0.3, seconds: 0.2 };
const CANCEL = { reach: 0.36, width: 0.13, edge: 0.26 };
const SPIDER = { size: 1.3, far: 9, sense: 5, halo: 0.6, haloAlpha: 0.25, haloGain: 0.45, throb: 0.25, rate: 20, pale: 0.35 };
const WAY = { first: 0.9, last: 0.9, gap: 0.7, radius: 0.13, grow: 0.07, speed: 1.4, alpha: 0.75, gain: 0.25 };
const GLOW = [{ width: 0.8, alpha: 0.35, core: false }, { width: 0.34, alpha: 0.8, core: false }, { width: 0.13, alpha: 1, core: true }];

const closenessOf = (spider) => Math.max(0, 1 - (spider.gap ?? SPIDER.far) / SPIDER.sense);

function wayLeft({ rim, hero }, spider) {
  const ahead = (rimPosition(rim, [hero.x, hero.y]) - spider.at) * spider.turn;
  return ((ahead % rim.length) + rim.length) % rim.length;
}

function drawWay({ ctx, time }, room, spider) {
  if (room.over || spider.fleeing > 0 || !spider.turn) return;
  const end = wayLeft(room, spider) - WAY.last;
  const close = closenessOf(spider);
  const radius = WAY.radius + WAY.grow * close;
  ctx.beginPath();
  for (let along = WAY.first + ((time * WAY.speed) % WAY.gap); along < end; along += WAY.gap) {
    const [left, top] = rimPoint(room.rim, spider.at + along * spider.turn);
    ctx.moveTo(left + radius, top);
    ctx.arc(left, top, radius, 0, TURN);
  }
  fill(ctx, COLOURS.red, WAY.alpha + WAY.gain * close);
}

function willSquash(preview, at) {
  return Boolean(preview && !preview.hits.length && preview.gains.some((shape) => holds(shape, at)));
}

export function drawSpider(pen, { room, preview }, spider) {
  if (spider.away > 0) return;
  const [left, top, turn] = rimPoint(room.rim, spider.at);
  const close = closenessOf(spider);
  const alpha = room.grace > 0 ? SPIDER.pale : 1;
  drawWay(pen, room, spider);
  traceCircle(pen.ctx, [left, top], SPIDER.halo + close * SPIDER.throb * Math.sin(pen.time * SPIDER.rate));
  fill(pen.ctx, COLOURS.red, (SPIDER.haloAlpha + close * SPIDER.haloGain) * alpha);
  pen.ctx.globalAlpha = 1;
  pen.sprites.draw(pen.ctx, 'mite', { x: left, y: top, size: SPIDER.size, turn, alpha });
  if (willSquash(preview, [left, top])) drawRays(pen, [left, top]);
}

export function drawDash(pen, room) {
  if (!room.dash) return;
  const { ctx } = pen;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const path of room.dash.paths.filter((one) => one.head)) {
    const colour = path.who === 'twin' ? COLOURS.violet : pen.colour;
    for (const { width, alpha, core } of GLOW) {
      ctx.globalAlpha = alpha;
      traceLine(ctx, path.from, path.head);
      stroke(ctx, core ? COLOURS.ink : colour, width);
    }
  }
  ctx.restore();
}

function facingOf(dir) {
  if (!dir) return 'down';
  if (Math.abs(dir[0]) > Math.abs(dir[1])) return dir[0] > 0 ? 'right' : 'left';
  return dir[1] < 0 ? 'up' : 'down';
}

function leapOf({ room, layer }, who) {
  if (who !== 'hero' || room.over !== 'won' || !layer.hole || layer.last) return 0;
  return Math.max(0, Math.min(1, (layer.since - LEAP.from) / LEAP.seconds));
}

function placeOf(scene, who, path) {
  const body = scene.room[who];
  const at = path?.head ?? [body.x, body.y];
  const leap = leapOf(scene, who);
  if (leap >= 1) return null;
  const hole = scene.layer.hole ?? at;
  return [at[0] + (hole[0] - at[0]) * leap, at[1] + (hole[1] - at[1]) * leap];
}

function drawHalo({ ctx, time }, at) {
  ctx.globalAlpha = HALO.alpha + HALO.swing * Math.sin(time * HALO.rate);
  traceCircle(ctx, at, HALO.radius);
  stroke(ctx, COLOURS.ink, HALO.width);
  ctx.globalAlpha = 1;
}

function spriteOf(who, path) {
  return {
    name: `hero-${facingOf(path?.dir)}-${path ? 1 : 0}`,
    tint: who === 'twin' ? COLOURS.violet : null,
    stretch: path ? [HERO.wide, HERO.flat] : [1, 1],
  };
}

function drawBody(pen, scene, who) {
  const { room } = scene;
  const path = room.dash?.paths.find((one) => one.who === who);
  const at = placeOf(scene, who, path);
  if (!at) return;
  if (!room.over && !path && who === 'hero') drawHalo(pen, at);
  const { name, ...look } = spriteOf(who, path);
  pen.sprites.draw(pen.ctx, 'hero-shadow', { x: at[0], y: at[1], size: HERO.shadow });
  pen.sprites.draw(pen.ctx, name, { ...look, x: at[0], y: at[1] - HERO.lift, size: HERO.size });
}

export function drawBodies(pen, scene) {
  if (scene.room.twin) drawBody(pen, scene, 'twin');
  drawBody(pen, scene, 'hero');
}

export function drawCancel({ ctx }, room) {
  const at = [room.hero.x, room.hero.y - HERO.lift];
  ctx.lineCap = 'round';
  traceCross(ctx, at, CANCEL.reach);
  stroke(ctx, COLOURS.bg, CANCEL.width + CANCEL.edge);
  stroke(ctx, COLOURS.ink, CANCEL.width);
  ctx.lineCap = 'butt';
}
