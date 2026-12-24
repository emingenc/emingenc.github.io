import { RULES } from '../../../core/room.js';
import { createSpring, follow, mixPoint } from '../springs.js';
import { createWall } from '../wall.js';
import { moved } from '../ways.js';
import { createHeroCloth, grownBy } from './cloth.js';
import { drawHero } from './draw.js';
import { createIdle, droopOf, stepIdle } from './idle.js';
import { begin, hear, heldAt, moveTo, pointsNow, sizeOf, standing, stepMode, wholeOf } from './modes.js';
import { GROWN, heldBack } from './poses.js';
import { skeletonOf, trunkOf } from './skeleton.js';
import { FACE, restWish, wishOf } from './wishes.js';
const SLACK = 1.03;
const FASTEST = RULES.dash * SLACK;
const PHASES = { hero: 0, twin: 1.9 };
const RATES = {
crouch: { rate: 17, damping: 0.5 }, lean: { rate: 16, damping: 0.62 }, tilt: { rate: 18, damping: 0.8 }, yaw: { rate: 15 },
lit: { rate: 30 }, grip: { rate: 26, damping: 0.75 }, palm: { rate: 18, damping: 0.6 }, blade: { rate: 30, damping: 0.8 },
};
const GLANCE = 0.24;
const SAFE = { most: 0.9, rate: 9.4, calm: 0.6 };
const ON_WALL = new Set(['build', 'stand', 'land']);
const PLAIN = { steps: 0, worn: null, ready: false };
const pair = () => [createSpring(), createSpring()];
function createSprings() {
return {
crouch: createSpring(), lean: createSpring(), tilt: createSpring(), lit: createSpring(1), yaw: createSpring(FACE.rest),
grip: pair(), palm: pair(), blade: pair(),
};
}
const handOf = ({ way, up }) => Math.sign(way[0] * up[1] - way[1] * up[0]);
function createBody(room, who) {
const body = {
room, who, wall: createWall(room.rim), springs: createSprings(), cloth: createHeroCloth(), scarf: PLAIN, idle: createIdle(who),
time: PHASES[who], calm: false, facing: 1, path: null, goal: null, turn: 0, wonFor: null,
};
moveTo(body, [room[who].x, room[who].y]);
body.hand = handOf(body.stand);
settle(body);
begin(body, 'build');
return body;
}
function settle(body) {
for (const [name, goal] of Object.entries(restWish(body))) {
const springs = [body.springs[name]].flat();
[goal].flat().forEach((value, i) => Object.assign(springs[i], { value, speed: 0 }));
}
body.points = standing(body);
body.cloth.lay(clothBody(body));
}
const yawOf = (facing, turned) => (facing > 0 ? turned : Math.PI - turned);
function followWish({ springs, facing, mode }, wish, seconds) {
const isOnWall = ON_WALL.has(mode);
const goals = { ...wish, yaw: yawOf(facing, isOnWall ? FACE.rest : FACE.dash), lit: isOnWall ? 1 : 0 };
for (const [name, goal] of Object.entries(goals)) {
const all = [springs[name]].flat();
[goal].flat().forEach((value, i) => follow(all[i], value, { ...RATES[name], seconds }));
}
}
function clothBody(body) {
const { points, springs, time, calm } = body;
const yaw = springs.yaw.value;
return { trunk: trunkOf(body), neck: points.neck, ahead: Math.cos(yaw), open: Math.sin(yaw), time: calm ? 0 : time };
}
function scarfOf({ who }, scarf) {
if (who !== 'hero' || !scarf?.worn) return PLAIN;
return { steps: Math.max(1, grownBy(scarf.won ?? 0)), worn: scarf.worn, ready: Boolean(scarf.ready) };
}
function wear(body, scarf) {
const { steps } = body.scarf;
body.scarf = scarfOf(body, scarf);
if (body.scarf.steps === steps) return;
body.cloth = createHeroCloth(body.scarf.steps);
body.cloth.lay(clothBody(body));
}
function step(body, seconds, sight) {
wear(body, sight.scarf);
if (seconds <= 0 || sight.waits) return;
Object.assign(body, { calm: sight.calm, time: body.time + seconds });
stepMode(body, seconds, sight.hole);
stepIdle(body, seconds);
followWish(body, wishOf(body, sight), seconds);
body.points = heldBack(body.points, pointsNow(body), FASTEST * body.hurry * seconds);
body.cloth.step(seconds, clothBody(body), ON_WALL.has(body.mode) ? body.stand : null);
}
function paleOf({ room, calm, time }) {
if (room.grace <= 0 || room.over) return 0;
return calm ? SAFE.calm : SAFE.most * Math.sin(time * SAFE.rate) ** 2;
}
function faceOf({ springs, idle }) {
const turn = springs.yaw.value + GLANCE * idle.weight.value;
return { ahead: Math.cos(turn), open: Math.sin(turn) };
}
function placesOf(body) {
const held = heldAt(body);
return { held, chest: mixPoint(held, mixPoint(body.points.hip, body.points.neck, 1 / 2), GROWN) };
}
function poseOf(body) {
const { mode, since, calm, points, springs, stand, cloth, idle } = body;
if (mode === 'gone') return null;
const skeleton = skeletonOf(body);
const { crown, ahead } = skeleton;
return {
...skeleton, ...placesOf(body), mode, since, stand, at: points.hip,
points: { ...points, look: moved(points.head, crown.way, FACE.out * ahead) },
tails: cloth.tails, coat: cloth.coat, lit: springs.lit.value, grounded: ON_WALL.has(mode) ? 1 : 0, whole: wholeOf(body),
size: sizeOf(body), pale: paleOf(body), blinks: mode === 'fall' || (!calm && idle.shut > 0),
face: faceOf(body), gaze: idle.gaze.map(({ value }) => value), droop: droopOf(body),
};
}
export function createHero(room, who) {
const body = createBody(room, who);
return {
hear: (event) => hear(body, event),
step: (seconds, sight) => step(body, seconds, sight),
pose: () => poseOf(body),
draw({ ctx, shift }) {
const pose = poseOf(body);
if (pose) drawHero(ctx, body, { ...pose, shift });
},
};
}
