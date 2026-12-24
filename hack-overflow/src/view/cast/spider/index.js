import { distance } from '../../../core/geometry.js';
import { returnPlace } from '../../../core/room/spiders.js';
import { bend } from '../bones.js';
import { onlyInside } from '../ink.js';
import { createSpring, follow, hold, mix, mixPoint, smooth } from '../springs.js';
import { createWall, placeOn, seenFrom } from '../wall.js';
import { along, moved, unitOf, wayTo } from '../ways.js';
import { drawSpiderPose } from './draw.js';
import { TOUCH_DOWN, createLegs, moveLegs, placeLegs } from './gait.js';
import { drawCrack, drawDanger } from './place.js';
const BONES = { upper: 0.97, lower: 1.22 };
const HIPS = [{ ahead: 0.3, wide: 0.1 }, { ahead: 0.16, wide: 0.13 }, { ahead: 0, wide: 0.13 }, { ahead: -0.14, wide: 0.1 }];
const BOW = { most: 0.09, side: 0.4, wall: 0.5 };
const HIP_DROP = -0.05;
const REACH = 0.97;
const STAND = { high: 0.5, half: 1.1, gain: 0.02, bob: 0.1, breath: 0.022, breathRate: 4.4, still: 0.2 };
const SWAY = { back: 8, most: 0.22 };
const RATE = { yaw: 10, half: 14, threat: 11, pace: 9, pale: 9, bob: 14, left: 25, thrown: 12 };
const THREAT = { bite: 0.6, sense: 1.9, rear: 0.3, pitch: 0.34, lunge: 0.36, wave: 0.09, waveRate: 13 };
const RAISED = { ahead: 1.25, high: 0.7, deep: 0.42 };
const HOP = { seconds: 0.24, high: 0.5, turnAfter: 0.05, tuck: 0.62, drop: -0.34, early: 0.02, push: 1.7, give: 1.06 };
const RISE = { seconds: 0.46, from: -1, first: 0.12, gap: 0.05, tuck: 0.3, drop: -0.2 };
const FALL = { seconds: 0.8, high: 0.75, spin: 2.7, fadeFrom: 0.5 };
const CURLED = { ahead: 0.3, high: -0.16, deep: 0.24 };
const KNOCK = { seconds: 1.2, beats: 2.5 };
const BLINK = { gap: 2.7, seconds: 0.13 };
const FAR = 9;
const RETREAT = { speed: 3, rate: 15 };
const facingOf = ({ turn }) => ((turn ?? 1) > 0 ? 0 : Math.PI);
function createBody(room, spider) {
const yaw = facingOf(spider);
const body = {
room, spider, wall: createWall(room.rim), legs: createLegs(), frame: null, stand: null, mode: 'rise', since: 0, time: 0,
place: spider.at, speed: 0, sway: 0, clock: 0, fled: false, calm: false, yaw: createSpring(yaw),
half: createSpring(STAND.half), threat: createSpring(), pace: createSpring(), bob: createSpring(), pale: createSpring(),
left: createSpring(), height: 0, climb: 0,
};
enter(body);
return body;
}
function setMode(body, mode) {
Object.assign(body, { mode, since: 0 });
if (HEIGHTS[mode]) body.left = { value: body.height - HEIGHTS[mode](body), speed: body.climb };
}
function enter(body) {
setMode(body, 'rise');
Object.assign(body, {
place: body.spider.at, speed: 0, sway: 0, yaw: createSpring(facingOf(body.spider)), threat: createSpring(),
pace: createSpring(), bob: createSpring(), left: createSpring(),
});
stand(body);
placeLegs(body.legs, body.wall, { place: body.place, yaw: body.yaw.value });
for (const leg of body.legs) Object.assign(leg, { state: 'air', foot: placeOn(body.frame, goalBelow(leg)) });
}
const goalBelow = ({ home, side }) => [home * RISE.tuck, RISE.drop, side * RISE.tuck];
const ENDS = { rise: RISE.seconds, hop: HOP.seconds, fall: FALL.seconds, dig: RISE.seconds };
const AWAY = ['fall', 'dig', 'gone'];
const isBeaten = ({ room, spider }) => spider.squashed || room.over === 'won';
const isAwayIn = ({ room, spider }) => spider.away > 0 || room.over === 'won';
function changeMode(body) {
const { spider, mode, since } = body;
const isAway = AWAY.includes(mode);
const isDone = since >= (ENDS[mode] ?? Infinity);
const bites = spider.fleeing > 0 && !body.fled;
body.fled = spider.fleeing > 0;
if (isAwayIn(body)) {
if (!isAway) setMode(body, isBeaten(body) ? 'fall' : 'dig');
else if (isDone) setMode(body, 'gone');
} else if (isAway) enter(body);
else if (bites) setMode(body, 'hop');
else if (isDone) setMode(body, 'walk');
}
function threatOf({ room, spider }) {
if (room.over || room.grace > 0 || spider.fleeing > 0 || spider.away > 0) return 0;
return hold(1 - ((spider.gap ?? FAR) - THREAT.bite) / THREAT.sense, 0, 1);
}
function backOff({ speed, spider }, seconds) {
return mix(speed, spider.turn * RETREAT.speed, 1 - Math.exp(-RETREAT.rate * seconds)) * seconds;
}
function followRules(body, seconds) {
const { room, spider, wall } = body;
const walked = room.over === 'lost' && spider.fleeing > 0 ? backOff(body, seconds) : wall.between(body.place, spider.at);
body.speed = walked / seconds;
body.place += walked;
const isBackingOff = body.mode === 'hop' && body.since < HOP.turnAfter;
if (!isBackingOff) follow(body.yaw, facingOf(spider), { rate: RATE.yaw, seconds });
follow(body.half, STAND.half + STAND.gain * Math.abs(body.speed), { rate: RATE.half, seconds });
follow(body.threat, threatOf(body), { rate: RATE.threat, seconds });
follow(body.pace, body.speed, { rate: RATE.pace, seconds });
body.sway = swayOf(body, seconds);
follow(body.bob, bobOf(body), { rate: RATE.bob, seconds });
follow(body.left, 0, { rate: body.mode === 'fall' ? RATE.thrown : RATE.left, seconds });
follow(body.pale, room.grace > 0 || AWAY.includes(body.mode) ? 1 : 0, { rate: RATE.pale, seconds });
}
function swayOf({ sway, pace, speed }, seconds) {
const push = (pace.value - speed - SWAY.back * sway) * seconds;
const free = SWAY.most - Math.sign(push) * sway;
return sway + Math.sign(push) * free * (1 - Math.exp(-Math.abs(push) / free));
}
function bobOf({ calm, clock, speed, time }) {
if (Math.abs(speed) > STAND.still) return STAND.bob * Math.sin(clock * 2 * Math.PI * 2);
return calm ? 0 : STAND.breath * Math.sin(time * STAND.breathRate);
}
const hopped = (part) => HOP.give * part ** HOP.push * (1 + HOP.push * (1 - part));
const HEIGHTS = {
walk: ({ bob }) => STAND.high + bob.value,
hop: ({ since }) => STAND.high + HOP.high * Math.sin(Math.PI * hopped(hold(since / HOP.seconds, 0, 1))),
rise: ({ since }) => mix(RISE.from, STAND.high, smooth(since / RISE.seconds)),
dig: ({ since }) => mix(STAND.high, RISE.from, smooth(since / RISE.seconds)),
fall: ({ since }) => STAND.high + FALL.high * (1 - (1 - hold(since / FALL.seconds, 0, 1)) ** 2),
};
function turned({ at, way, up }, angle) {
const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
return {
at, way: [way[0] * cos + up[0] * sin, way[1] * cos + up[1] * sin], up: [up[0] * cos - way[0] * sin, up[1] * cos - way[1] * sin],
};
}
function stand(body) {
const { mode, wall, place, half, yaw, threat, sway, left } = body;
const facing = Math.cos(yaw.value);
const spin = mode === 'fall' ? FALL.spin * hold(body.since / FALL.seconds, 0, 1) : 0;
body.stand = wall.standAt(place + sway, half.value);
body.height = HEIGHTS[mode](body) + left.value;
const at = placeOn(body.stand, [facing * THREAT.lunge * threat.value ** 2, body.height]);
body.frame = turned({ ...body.stand, at }, facing * (THREAT.pitch * threat.value + spin));
}
const GOALS = {
rise: ({ since }, leg) => (since < RISE.first + leg.row * RISE.gap ? goalBelow(leg) : null),
dig: ({ since }, leg) => (since < leg.row * RISE.gap ? null : goalBelow(leg)),
hop: ({ since, yaw }, { home, side }) => (
since < HOP.seconds - TOUCH_DOWN - HOP.early ? [home * HOP.tuck * Math.cos(yaw.value), HOP.drop, side * HOP.tuck] : null
),
fall: (body, { home, side }) => [Math.sign(home) * CURLED.ahead, CURLED.high, side * CURLED.deep],
walk({ threat, yaw, time, calm, spider }, { row, side }) {
if (row > 0 || threat.value < THREAT.rear || spider.fleeing > 0) return null;
const wave = calm ? 0 : THREAT.wave * Math.sin(time * THREAT.waveRate + side);
const { ahead, high, deep } = RAISED;
return [ahead * Math.cos(yaw.value) - side * deep * Math.sin(yaw.value), high + wave, side * deep];
},
};
function hipOf({ yaw }, { row, side }) {
const { ahead, wide } = HIPS[row];
const [cos, sin] = [Math.cos(yaw.value), Math.sin(yaw.value)];
return [ahead * cos - side * wide * sin, HIP_DROP, ahead * sin + side * wide * cos];
}
const footOf = ({ frame }, leg) => [...seenFrom(frame, leg.foot), leg.deep];
function isTorn(body, leg) {
const [hip, foot] = [hipOf(body, leg), footOf(body, leg)];
return Math.hypot(foot[0] - hip[0], foot[1] - hip[1], foot[2] - hip[2]) > (BONES.upper + BONES.lower) * REACH;
}
function walkLegs(body, seconds) {
const { wall, frame, place, speed, yaw, clock } = body;
const walk = {
wall, frame, place, speed, yaw: yaw.value, turning: yaw.speed, clock,
goalOf: (leg) => GOALS[body.mode](body, leg), isTorn: (leg) => isTorn(body, leg),
};
body.clock = moveLegs(body.legs, walk, seconds);
}
function step(body, seconds, { calm, waits }) {
if (seconds <= 0 || waits) return;
Object.assign(body, { calm, since: body.since + seconds, time: body.time + seconds });
changeMode(body);
if (body.mode === 'gone') return;
const { height } = body;
followRules(body, seconds);
stand(body);
body.climb = (body.height - height) / seconds;
walkLegs(body, seconds);
}
function shinOf({ frame, wall }, knee, foot) {
const middle = mixPoint(knee, foot, 1 / 2);
const [dx, dy] = unitOf(wayTo(knee, foot));
const side = hold(along(wayTo(frame.at, middle), [-dy, dx]) / BOW.side, -1, 1);
const free = distance(middle, wall.pointAt(wall.placeOf(middle)));
return moved(middle, [-dy, dx], side * Math.min(BOW.most, free * BOW.wall));
}
function limbOf(body, leg) {
const hip = hipOf(body, leg);
const { joint, tip } = bend(hip, footOf(body, leg), BONES);
const [root, knee, foot] = [hip, joint, tip].map((point) => placeOn(body.frame, point));
const shin = shinOf(body, knee, foot);
return { hip: root, knee, shin, foot, depths: [hip[2], joint[2], tip[2]], planted: leg.state === 'down', step: leg.steps };
}
function poseOf(body) {
if (body.mode === 'gone') return null;
const { mode, since, time, frame, yaw, threat, pale, calm, height } = body;
const fade = mode === 'fall' ? hold((FALL.seconds - since) / (FALL.seconds - FALL.fadeFrom), 0, 1) : 1;
return {
mode, since, frame, height, at: frame.at, angle: Math.atan2(body.stand.way[1], body.stand.way[0]), yaw: yaw.value,
legs: body.legs.map((leg) => limbOf(body, leg)), bones: BONES, jaw: threat.value, pale: pale.value, fade,
blinks: !calm && time % BLINK.gap < BLINK.seconds,
};
}
function draw({ wall, place, room, mode, since, threat }, pose, ctx) {
drawDanger(ctx, wall, { place, heat: threat.value, pale: pose.pale });
if (mode !== 'rise' && mode !== 'dig') {
drawSpiderPose(ctx, pose);
return;
}
drawCrack(ctx, wall, { place, done: since / RISE.seconds });
onlyInside(ctx, room.shape, () => drawSpiderPose(ctx, pose));
}
function drawKnock(ctx, { room, spider, wall, calm }) {
if (room.over || !(spider.away > 0) || spider.away > KNOCK.seconds) return;
const place = returnPlace(room);
const beat = Math.abs(Math.sin(Math.PI * KNOCK.beats * (1 - spider.away / KNOCK.seconds)));
drawDanger(ctx, wall, { place, heat: 0, pale: calm ? 0 : 1 - beat });
}
export function createSpider(room, spider) {
const body = createBody(room, spider);
return {
hear() {},
step: (seconds, sight) => step(body, seconds, sight),
pose: () => poseOf(body),
draw({ ctx }, look = {}) {
const pose = poseOf(body);
if (pose) draw(body, { ...pose, ...look }, ctx);
else drawKnock(ctx, body);
},
};
}
