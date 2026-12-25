export default {
'src/twists/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { usePlay, bootTwists });
const { loadAgain } = $need('src/again.js');
const { roomById } = $need('src/core/levels.js');
const { useTwists } = $need('src/core/room/twists.js');
const { bootPowers } = $need('src/powers/index.js');
const { useSpider } = $need('src/view/cast/actors.js');
const { useBosses } = $need('src/view/cast/foe/kinds.js');
const { createSpider } = $need('src/view/cast/spider/index.js');
const { useTwistViews } = $need('src/view/room/twist-views.js');
const ZONES = [
() => $part('src/twists/zones/archive.js'),
() => $part('src/twists/zones/narrows.js'),
() => $part('src/twists/zones/harbour.js'),
() => $part('src/twists/zones/stepwell.js'),
() => $part('src/twists/zones/night-line.js'),
() => $part('src/twists/zones/kernel.js'),
];
function usePlay({ twists, views, looks = {} }) {
useTwists(twists);
useTwistViews(views);
useBosses(looks);
for (const look of Object.values(looks)) look.load();
}
async function openZone(load, win) {
try {
const { PLAY } = await loadAgain(load, win);
usePlay(PLAY);
return true;
} catch (error) {
console.error('The play of a zone did not load.', error);
return false;
}
}
function bootTwists({ win, zones = ZONES } = {}) {
useSpider(createSpider);
bootPowers();
return {
async openZones(ids) {
const sectors = new Set(ids.map((id) => roomById(id).sector));
const there = await Promise.all([...sectors].map((sector) => openZone(zones[sector], win)));
return there.every(Boolean);
},
};
}
},
'src/view/cast/spider/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSpider });
const { distance } = $need('src/core/geometry.js');
const { returnPlace } = $need('src/core/room/spiders.js');
const { bend } = $need('src/view/cast/bones.js');
const { onlyInside } = $need('src/view/cast/ink.js');
const { createSpring, follow, hold, mix, mixPoint, smooth } = $need('src/view/cast/springs.js');
const { createWall, placeOn, seenFrom } = $need('src/view/cast/wall.js');
const { along, moved, unitOf, wayTo } = $need('src/view/cast/ways.js');
const { drawSpiderPose } = $need('src/view/cast/spider/draw.js');
const { TOUCH_DOWN, createLegs, moveLegs, placeLegs } = $need('src/view/cast/spider/gait.js');
const { drawCrack, drawDanger } = $need('src/view/cast/spider/place.js');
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
function createSpider(room, spider) {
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
},
'src/view/cast/spider/place.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawDanger, drawCrack });
const { COLOURS } = $need('src/view/palette.js');
const { stroke } = $need('src/view/room/trace.js');
const { traceBones } = $need('src/view/cast/ink.js');
const STRETCHES = [{ reach: 1.05, width: 0.12 }, { reach: 0.84, width: 0.17 }, { reach: 0.6, width: 0.21 }];
const HEAT = { longer: 0.5, wider: 0.5 };
const LEAST_LIGHT = 0.04;
const CRACK = { reach: 0.55, open: 0.22, shut: 0.74, width: 0.24, edge: 0.05 };
function drawDanger(ctx, wall, { place, heat, pale }) {
const lit = 1 - pale;
if (lit < LEAST_LIGHT) return;
Object.assign(ctx, { globalAlpha: 1, lineCap: 'butt', lineJoin: 'round' });
for (const { reach, width } of STRETCHES) {
traceBones(ctx, wall.stretch(place, reach * lit * (1 + HEAT.longer * heat)));
stroke(ctx, COLOURS.red, width * (1 + HEAT.wider * heat));
}
}
function openOf(done) {
if (done < CRACK.open) return done / CRACK.open;
return done > CRACK.shut ? Math.max(0, 1 - (done - CRACK.shut) / (1 - CRACK.shut)) : 1;
}
function drawCrack(ctx, wall, { place, done }) {
const reach = CRACK.reach * openOf(done);
if (reach <= 0) return;
ctx.lineCap = 'butt';
traceBones(ctx, wall.stretch(place, reach + CRACK.edge));
stroke(ctx, COLOURS.red, CRACK.width);
traceBones(ctx, wall.stretch(place, reach));
stroke(ctx, COLOURS.bg, CRACK.width);
}
},
'src/view/cast/spider/gait.js': ($out, $need, $part, $here) => {
Object.assign($out, { createLegs, moveLegs, placeLegs });
const { hold, mix, mixPoint, smooth } = $need('src/view/cast/springs.js');
const { placeOn, seenFrom } = $need('src/view/cast/wall.js');
const { moved } = $need('src/view/cast/ways.js');
const HOMES = [
{ home: 1.3, spread: 0.42 }, { home: 0.58, spread: 0.66 }, { home: -0.55, spread: 0.66 }, { home: -1.38, spread: 0.42 },
];
const HALF_BEAT = 0.5;
const RIPPLE = 0.025;
const NEAR = 1;
const FAR = -1;
const STRIDE = { least: 0.74, gain: 0.115, most: 2.4 };
const STANCE = { walk: 0.62, run: 0.5, slow: 2, fast: 14 };
const SWING = { least: 0.045, most: 0.2, high: 0.24, gain: 0.012, highest: 0.4 };
const MOST_BEATS = 8;
const TURN = { beats: 0.45, still: 1 };
const LOOK_AHEAD = 0.3;
const AROUND = 0.3;
const AIR_RATE = 22;
const NEARER = 0.12;
const TOUCH_DOWN = 0.07;
function createLegs() {
return [NEAR, FAR].flatMap((side) => HOMES.map(({ home, spread }, row) => {
const isEven = (row % 2 === 0) === (side === NEAR);
return {
row, side, home, spread, beat: (isEven ? 0 : HALF_BEAT) + row * RIPPLE,
state: 'air', foot: [0, 0], deep: side * spread, part: 0, steps: 0, from: null, done: 0, total: 0,
};
}));
}
function paceOf({ speed, turning }) {
const fast = Math.abs(speed);
const stride = Math.min(STRIDE.most, STRIDE.least + STRIDE.gain * fast);
const turns = Math.max(0, Math.abs(turning) - TURN.still) * TURN.beats;
const beats = Math.min(MOST_BEATS, fast / stride + turns);
const stance = mix(STANCE.walk, STANCE.run, hold((fast - STANCE.slow) / (STANCE.fast - STANCE.slow), 0, 1));
return { stance, beats, half: beats > 0 ? Math.min(LOOK_AHEAD, stance / beats / 2) : 0 };
}
const homeOf = ({ home, side, spread }, yaw) => home * Math.cos(yaw) - side * spread * Math.sin(yaw);
const depthOf = ({ home, side, spread }, yaw) => home * Math.sin(yaw) + side * spread * Math.cos(yaw);
function timeLeft({ done, total, part }, { beats }) {
const due = beats > 0 ? (1 - part) / beats : Infinity;
return Math.min((1 - done) * total, Math.max(due, (1 - done) * SWING.least));
}
function landingOf(leg, { place, speed, yaw, turning, pace }, left) {
const ahead = left + pace.half;
return place + speed * ahead + homeOf(leg, hold(yaw + turning * ahead, 0, Math.PI));
}
function lift(leg, wall, total) {
const from = { foot: leg.foot, deep: leg.deep, place: wall.placeOf(leg.foot) };
Object.assign(leg, { state: 'step', from, done: 0, total });
}
function plant(leg, wall, { along, yaw }) {
Object.assign(leg, { state: 'down', foot: wall.pointAt(along), deep: depthOf(leg, yaw) });
}
function land(leg, walk, along) {
const { wall, place, yaw } = walk;
for (let share = 1; share > 0; share -= NEARER) {
plant(leg, wall, { along: mix(place, along, share), yaw });
if (!walk.isTorn(leg)) return;
}
}
function awayFrom(wall, { from, done }, along) {
return wall.standAt(from.place + wall.between(from.place, along) * smooth(done), AROUND).up;
}
function step(leg, walk, seconds) {
const { wall, speed, yaw, pace } = walk;
const wait = timeLeft(leg, pace);
const along = landingOf(leg, walk, Math.max(0, wait - seconds));
if (seconds >= wait) {
land(leg, walk, along);
return;
}
leg.done += (1 - leg.done) * (seconds / wait);
const high = Math.min(SWING.highest, SWING.high + SWING.gain * Math.abs(speed)) * Math.sin(Math.PI * leg.done);
leg.foot = moved(mixPoint(leg.from.foot, wall.pointAt(along), smooth(leg.done)), awayFrom(wall, leg, along), high);
leg.deep = mix(leg.from.deep, depthOf(leg, yaw), smooth(leg.done));
}
function float(leg, { frame, goal }, seconds) {
const near = 1 - Math.exp(-AIR_RATE * seconds);
const foot = placeOn(frame, mixPoint(seenFrom(frame, leg.foot), goal, near));
Object.assign(leg, { state: 'air', foot, deep: mix(leg.deep, goal[2], near) });
}
function moveLeg(leg, walk, seconds) {
const { wall, pace, clock } = walk;
const before = leg.part;
leg.part = (((clock + leg.beat) % 1) + 1) % 1;
const goal = walk.goalOf(leg);
if (goal) {
float(leg, { ...walk, goal }, seconds);
return;
}
if (leg.state === 'air') lift(leg, wall, TOUCH_DOWN);
const isDue = leg.state === 'down' && leg.part >= pace.stance && before < pace.stance;
if (isDue || (leg.state === 'down' && walk.isTorn(leg))) {
lift(leg, wall, hold((1 - pace.stance) / Math.max(pace.beats, 1), SWING.least, SWING.most));
leg.steps += 1;
}
if (leg.state === 'step') step(leg, walk, seconds);
}
function moveLegs(legs, walk, seconds) {
const pace = paceOf(walk);
const clock = walk.clock + pace.beats * seconds;
for (const leg of legs) moveLeg(leg, { ...walk, pace, clock }, seconds);
return clock;
}
function placeLegs(legs, wall, { place, yaw }) {
for (const leg of legs) plant(leg, wall, { along: place + homeOf(leg, yaw), yaw });
}
Object.assign($out, { TOUCH_DOWN });
},
'src/view/cast/spider/draw.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawSpiderPose });
const { TURN, traceCircle } = $need('src/view/room/trace.js');
const { COLOURS } = $need('src/view/palette.js');
const { createRamp, drawLimb, drawShell, traceSoft, useBodyFrame } = $need('src/view/cast/ink.js');
const { mix } = $need('src/view/cast/springs.js');
const OFF = '#6d4553';
const NEAR_LEG = createRamp(COLOURS.red, OFF);
const FAR_LEG = createRamp('#7d1c30', '#3b2933');
const JOINT = createRamp('#ff9aa6', '#8b6673');
const HOT = createRamp('#fff1f3', '#9c7f89');
const SHELL = '#170710';
const RIM = 0.065;
const NEAR = { hip: 0.13, knee: 0.11, shin: 0.08, foot: 0.04 };
const FAR = { hip: 0.09, knee: 0.08, shin: 0.06, foot: 0.03 };
const LEG = { casing: 0.07, knee: 0.048, foot: 0.052 };
const ABDOMEN = { ahead: -0.6, high: 0.12, long: 0.44, tall: 0.31, deep: 0.36, tail: 0.34 };
const THORAX = { ahead: 0.08, high: 0, long: 0.32, tall: 0.2, deep: 0.24, tail: -0.1 };
const HEAD = { ahead: 0.42, high: 0.01, long: 0.2, tall: 0.18, deep: 0.2, tail: 0 };
const EGG_POINTS = 14;
const GLASS = { along: 0.17, high: 0.15 };
const EYES = [{ ahead: 0.12, up: 0.02, out: 0.09, radius: 0.09 }, { ahead: 0.01, up: 0.09, out: 0.14, radius: 0.045 }]
.flatMap((eye) => [eye, { ...eye, out: -eye.out }]);
const EYE = { hidden: -0.03, wide: 1.2, open: 0.6, shut: 0.18, slant: 0.5 };
const FANG = { ahead: 0.53, high: -0.1, root: 0.08, tip: 0.015 };
const CLOSED = { ahead: 0.05, high: -0.2 };
const OPEN = [{ ahead: 0.2, high: -0.12 }, { ahead: 0.24, high: 0.03 }];
function eggOf({ ahead, high, long, tall, deep, tail }, yaw) {
const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
const wide = Math.hypot(long * cos, deep * sin);
return Array.from({ length: EGG_POINTS }, (_, i) => {
const angle = (i / EGG_POINTS) * TURN;
const thin = 1 + tail * cos * Math.cos(angle);
return [ahead * cos + Math.cos(angle) * wide, high + Math.sin(angle) * tall * thin];
});
}
function drawLeg(ctx, leg, { colour, light, widths }) {
const { hip, knee, shin, foot } = widths;
drawLimb(ctx, [leg.hip, leg.knee, leg.shin], { widths: [hip, knee, shin], colour, casing: LEG.casing });
drawLimb(ctx, [leg.shin, leg.foot], { widths: [shin, foot], colour, casing: 0 });
ctx.fillStyle = light;
traceCircle(ctx, leg.knee, LEG.knee);
ctx.fill();
if (!leg.planted) return;
traceCircle(ctx, leg.foot, LEG.foot);
ctx.fill();
}
function drawLegs(ctx, { legs, pale }, isNear) {
const look = isNear
? { colour: NEAR_LEG(pale), light: JOINT(pale), widths: NEAR }
: { colour: FAR_LEG(pale), light: NEAR_LEG(pale), widths: FAR };
for (const leg of legs) if ((leg.depths[2] >= 0) === isNear) drawLeg(ctx, leg, look);
}
function drawGlass(ctx, { yaw, pale, jaw }) {
const cos = Math.cos(yaw);
const [left, high] = [ABDOMEN.ahead * cos, ABDOMEN.high];
const wide = GLASS.along * Math.abs(cos);
ctx.fillStyle = jaw > 0 ? HOT(pale + (1 - jaw)) : NEAR_LEG(pale);
ctx.beginPath();
for (const side of [-1, 1]) {
ctx.moveTo(left, high);
ctx.lineTo(left + side * wide, high + GLASS.high);
ctx.lineTo(left + side * wide, high - GLASS.high);
ctx.closePath();
}
ctx.fill();
}
function drawFangs(ctx, { yaw, jaw, pale }) {
const cos = Math.cos(yaw);
const { ahead, high, root, tip } = FANG;
for (const open of OPEN) {
const end = [(ahead + mix(CLOSED.ahead, open.ahead, jaw)) * cos, high + mix(CLOSED.high, open.high, jaw)];
drawLimb(ctx, [[ahead * cos, high], end], { widths: [root, tip], colour: HOT(pale), casing: 0 });
}
}
function lookOf({ scared, blinks }) {
if (scared) return { size: EYE.wide, open: 1, slant: 0 };
return { size: 1, open: blinks ? EYE.shut : EYE.open, slant: EYE.slant };
}
function drawEyes(ctx, pose) {
const [cos, sin] = [Math.cos(pose.yaw), Math.sin(pose.yaw)];
const { size, open, slant } = lookOf(pose);
ctx.fillStyle = HOT(pose.pale);
for (const { ahead, up, out, radius } of EYES) {
if (ahead * sin + out * cos < EYE.hidden) continue;
const left = (HEAD.ahead + ahead) * cos - out * sin;
ctx.beginPath();
ctx.ellipse(left, HEAD.high + up, radius * size, radius * size * open, -slant * Math.sign(out), 0, TURN);
ctx.fill();
}
}
function drawPart(ctx, part, { yaw, pale }) {
traceSoft(ctx, eggOf(part, yaw));
drawShell(ctx, { shell: SHELL, rim: NEAR_LEG(pale), width: RIM });
}
function inBody(ctx, pose, draw) {
ctx.save();
useBodyFrame(ctx, pose.frame);
draw(ctx, pose);
ctx.restore();
}
const drawThorax = (ctx, pose) => drawPart(ctx, THORAX, pose);
function drawAbdomen(ctx, pose) {
drawPart(ctx, ABDOMEN, pose);
drawGlass(ctx, pose);
}
function drawHead(ctx, pose) {
drawFangs(ctx, pose);
drawPart(ctx, HEAD, pose);
drawEyes(ctx, pose);
}
function drawSpiderPose(ctx, pose) {
ctx.save();
ctx.globalAlpha *= pose.fade;
drawLegs(ctx, pose, false);
inBody(ctx, pose, drawThorax);
drawLegs(ctx, pose, true);
inBody(ctx, pose, drawAbdomen);
inBody(ctx, pose, drawHead);
ctx.restore();
}
},
'src/powers/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { bootPowers });
const { usePowers } = $need('src/core/room/powers.js');
const { usePowerCard, usePowerViews } = $need('src/view/room/power-views.js');
const { EXPRESS } = $need('src/powers/express.js');
const { HALVE } = $need('src/powers/halve.js');
const { PAIR } = $need('src/powers/pair.js');
const { TWIN_CUT } = $need('src/powers/twin.js');
const { SHIELD } = $need('src/powers/undo.js');
const { atLanding } = $need('src/powers/view/at-landing.js');
const { createPowerCard } = $need('src/powers/view/card.js');
const { EXPRESS_VIEW } = $need('src/powers/view/express.js');
const { HALVE_VIEW } = $need('src/powers/view/halve.js');
const { PAIR_VIEW } = $need('src/powers/view/pair.js');
const { TWIN_CUT_VIEW } = $need('src/powers/view/twin.js');
const { SHIELD_VIEW } = $need('src/powers/view/undo.js');
function bootPowers() {
usePowers({ pair: PAIR, twin: TWIN_CUT, undo: SHIELD, halve: HALVE, express: EXPRESS });
usePowerViews({
pair: atLanding(PAIR_VIEW), twin: atLanding(TWIN_CUT_VIEW), undo: SHIELD_VIEW, halve: atLanding(HALVE_VIEW), express: EXPRESS_VIEW,
});
usePowerCard(createPowerCard);
}
},
'src/powers/view/undo.js': ($out, $need, $part, $here) => {
const { playNotes } = $need('src/powers/view/use.js');
const SHIELD_VIEW = { hear: playNotes };
Object.assign($out, { SHIELD_VIEW });
},
'src/powers/view/use.js': ($out, $need, $part, $here) => {
Object.assign($out, { playNotes, playUse });
const { powerColour } = $need('src/view/palette.js');
const NAME = { reach: { up: 1.7, down: 1.7, side: 1.7 }, seconds: 0.9, rank: 1, spare: true };
const NOTES = { count: 2, climb: 4, base: 392, gap: 0.07, look: { seconds: 0.16, type: 'triangle', volume: 0.12 } };
function playNotes({ sound }) {
for (let i = 0; i < NOTES.count; i += 1) {
sound.tone(sound.note(i * NOTES.climb, NOTES.base), { ...NOTES.look, delay: i * NOTES.gap });
}
}
const hasBoss = ({ foes }) => foes.some(({ boss }) => boss);
function playUse(scene, { name }, { title, at }) {
const { say, layer: { room } } = scene;
const { hero } = room;
if (!hasBoss(room)) say(at ?? [hero.x, hero.y], { text: title, ...NAME, colour: powerColour(name) });
playNotes(scene);
}
},
'src/powers/view/twin.js': ($out, $need, $part, $here) => {
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { stroke, traceLine } = $need('src/view/room/trace.js');
const { TWIN_CUT } = $need('src/powers/twin.js');
const { playUse } = $need('src/powers/view/use.js');
const AIM = { width: 0.1, dash: 0.28, gap: 0.2, speed: 4 };
const GLOW = { left: 0.9 };
function aim({ ctx, time }, { preview: { power } }) {
ctx.setLineDash([AIM.dash, AIM.gap]);
ctx.lineDashOffset = -time * AIM.speed;
for (const { from, to } of power.lines) {
traceLine(ctx, from, to);
stroke(ctx, COLOURS.ink, AIM.width);
}
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function hear(scene, event) {
playUse(scene, event, TWIN_CUT.words);
const colour = powerColour(event.name);
for (const { from, to } of event.lines) scene.marks.addBeam(scene.layer.room, { ...GLOW, from, to, colour });
}
const TWIN_CUT_VIEW = { aim, hear };
Object.assign($out, { TWIN_CUT_VIEW });
},
'src/powers/twin.js': ($out, $need, $part, $here) => {
const { farPoint } = $need('src/core/geometry.js');
const { cutAll, cutPockets } = $need('src/core/room/cut.js');
const { NONE } = $need('src/core/room/powers.js');
const { aimPaths } = $need('src/core/room/way.js');
const { pocketsAtLanding } = $need('src/powers/at-landing.js');
const { wordsOf } = $need('src/powers/words.js');
function mirrorLine(room, path) {
const [left, top] = farPoint(room.rim.shape, [room.hero.x, room.hero.y]);
return aimPaths({ ...room, twin: { x: left, y: top } }, path.to)?.[1];
}
function hasWork(line, pockets) {
const { kept } = cutPockets(pockets, line);
return pockets.some((pocket) => !kept.includes(pocket));
}
function landing(room, paths, { lines }) {
const line = mirrorLine(room, paths[0]);
if (!line || !hasWork(line, cutAll(pocketsAtLanding(room, paths), [...paths, ...lines]).kept)) return null;
const [left, top] = paths[0].to;
return { lines: [line], foes: [], x: left, y: top };
}
const TWIN_CUT = {
...NONE, sleeps: (room) => Boolean(room.twin), landing,
words: wordsOf('TWIN CUT', 'A DASH CUTS TWICE'),
};
Object.assign($out, { TWIN_CUT });
},
'src/powers/words.js': ($out, $need, $part, $here) => {
const ONCE = 'ONCE A LAYER';
const MANNER = `AUTOMATIC, ${ONCE}`;
const wordsOf = (title, does) => ({ title, does, line: `${ONCE} ${does}` });
Object.assign($out, { ONCE, MANNER, wordsOf });
},
'src/powers/at-landing.js': ($out, $need, $part, $here) => {
Object.assign($out, { foesAtLanding, pocketsAtLanding });
const { livePockets, radiusOf } = $need('src/core/room/rules.js');
const { closestPass } = $need('src/core/room/way.js');
const isOnWay = (room, paths, foe) => paths.some((path) => closestPass(room, path, foe) < radiusOf(foe));
function fallenOn(room, paths) {
const sliced = room.foes.filter((foe) => (
room.twist.slices(room, foe) && room.twist.fells(room, foe) && isOnWay(room, paths, foe)));
return room.foes.filter((foe) => sliced.some((one) => one === foe || room.twist.links(room, one, foe)));
}
function foesAtLanding(room, paths) {
const fallen = fallenOn(room, paths);
return room.foes.filter((foe) => !foe.doomed && !room.taken.includes(foe.id) && !fallen.includes(foe));
}
function pocketsAtLanding(room, paths) {
const stay = foesAtLanding(room, paths);
return livePockets(room)
.map(({ shape, foes }) => ({ shape, foes: foes.filter((foe) => stay.includes(foe)) }))
.filter(({ foes }) => foes.length);
}
},
'src/powers/view/pair.js': ($out, $need, $part, $here) => {
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { PAIR } = $need('src/powers/pair.js');
const { boltBetween, drawBolt } = $need('src/powers/view/bolt.js');
const { playUse } = $need('src/powers/view/use.js');
const GLOW = { left: 0.45, most: 0.16 };
const boltsOf = ({ foes }, use) => foes
.filter(({ id }) => use.foes.includes(id))
.map((foe) => boltBetween([use.x, use.y], [foe.x, foe.y]));
function strike({ marks, layer: { room } }, corners, colour) {
corners.slice(1).forEach((to, i) => marks.addBeam(room, { ...GLOW, from: corners[i], to, colour }));
}
const PAIR_VIEW = {
aim({ ctx }, { room, preview: { power } }) {
for (const corners of boltsOf(room, power)) drawBolt(ctx, corners, COLOURS.ink);
},
hear(scene, event) {
playUse(scene, event, PAIR.words);
for (const corners of boltsOf(scene.layer.room, event)) strike(scene, corners, powerColour(event.name));
},
};
Object.assign($out, { PAIR_VIEW });
},
'src/powers/view/bolt.js': ($out, $need, $part, $here) => {
Object.assign($out, { boltBetween, drawBolt });
const { stroke } = $need('src/view/room/trace.js');
const BOLT = { step: 0.8, least: 3, swing: 0.32, width: 0.13 };
const sideOf = (i, last) => (i % last === 0 ? 0 : (-1) ** i * BOLT.swing);
function boltBetween(from, to) {
const [across, down] = [to[0] - from[0], to[1] - from[1]];
const far = Math.hypot(across, down) || 1;
const last = Math.max(BOLT.least, Math.round(far / BOLT.step));
return Array.from({ length: last + 1 }, (_, i) => {
const [part, side] = [i / last, sideOf(i, last) / far];
return [from[0] + across * part - down * side, from[1] + down * part + across * side];
});
}
function drawBolt(ctx, corners, colour) {
ctx.beginPath();
ctx.moveTo(...corners[0]);
for (const corner of corners.slice(1)) ctx.lineTo(...corner);
stroke(ctx, colour, BOLT.width);
}
},
'src/powers/pair.js': ($out, $need, $part, $here) => {
const { NONE } = $need('src/core/room/powers.js');
const { wordsOf } = $need('src/powers/words.js');
function distanceIn(places, first, foe) {
const [from, to] = [first, foe].map((one) => places.get(one.id) ?? one);
return Math.hypot(to.x - from.x, to.y - from.y);
}
const canFall = (room, first) => (foe) => foe !== first && !foe.boss && !foe.doomed && !room.taken.includes(foe.id);
function partners(room, first, places) {
const farAway = (foe) => distanceIn(places, first, foe);
const near = room.foes.filter(canFall(room, first)).sort((one, other) => farAway(one) - farAway(other));
return near.slice(0, 1);
}
const PAIR = {
...NONE, sleeps: () => false, partners, words: wordsOf('PAIR', 'A BURST TAKES TWO'),
};
Object.assign($out, { PAIR });
},
'src/powers/view/halve.js': ($out, $need, $part, $here) => {
const { centerOf } = $need('src/core/geometry.js');
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { line, paint, traceShape } = $need('src/view/room/trace.js');
const { HALVE } = $need('src/powers/halve.js');
const { playUse } = $need('src/powers/view/use.js');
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
const HALVE_VIEW = {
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
Object.assign($out, { HALVE_VIEW });
},
'src/powers/halve.js': ($out, $need, $part, $here) => {
const { areaOf } = $need('src/core/geometry.js');
const { cutAll, cutPockets } = $need('src/core/room/cut.js');
const { NONE } = $need('src/core/room/powers.js');
const { foeIsOpen, pressureIn } = $need('src/core/room/rules.js');
const { foesAtLanding, pocketsAtLanding } = $need('src/powers/at-landing.js');
const { wordsOf } = $need('src/powers/words.js');
const SIDES = 2;
function sidesOf(room, paths) {
const cuts = pocketsAtLanding(room, paths).map((pocket) => cutPockets([pocket], paths[0]).kept);
return cuts.find((sides) => sides.length === SIDES) ?? [];
}
const fewerFirst = (one, other) => one.foes.length - other.foes.length || areaOf(one.shape) - areaOf(other.shape);
const hasBoss = ({ foes }) => foes.some((foe) => foe.boss);
const fallingSide = (room, paths) => sidesOf(room, paths).filter((side) => !hasBoss(side)).sort(fewerFirst)[0];
const burstsAlone = (room, side, lines) => cutAll([side], lines).kept.every(({ shape, foes }) => (
foes.every((foe) => foeIsOpen(room, foe)) && pressureIn(room, shape, foes.length) >= 1));
const fallingWith = (room, side) => room.foes.filter((foe) => (
side.foes.some((one) => one === foe || room.twist.links(room, one, foe))));
function landing(room, paths, { lines, patch }) {
const side = fallingSide(room, paths);
const landed = { ...room, ...patch, foes: foesAtLanding(room, paths) };
if (!side || burstsAlone(landed, side, [...paths.slice(1), ...lines])) return null;
const falls = fallingWith(room, side);
return { lines: [], foes: falls.map(({ id }) => id), x: falls[0].x, y: falls[0].y };
}
const HALVE = {
...NONE, sleeps: () => false, landing, words: wordsOf('HALVE', 'CUT BETWEEN GHOSTS. THE SMALL GROUP FALLS'),
};
Object.assign($out, { HALVE });
},
'src/powers/view/express.js': ($out, $need, $part, $here) => {
const { reach, segmentDistance } = $need('src/core/geometry.js');
const { isSeen } = $need('src/core/room/aside.js');
const { radiusOf } = $need('src/core/room/rules.js');
const { drawBlade } = $need('src/view/room/blade.js');
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { stroke, traceLine } = $need('src/view/room/trace.js');
const { EXPRESS } = $need('src/powers/express.js');
const { playUse } = $need('src/powers/view/use.js');
const BLADE = { most: 0.3, seconds: 1 };
const SLASH = { beyond: 0.55, lean: 0.45, width: 0.16 };
const BEAM = { left: 1, most: 0.9 };
const LAYERS = 2;
const OFF_WALL = 0.001;
const nearestPath = (paths, foe) => paths.reduce((best, path) => (
segmentDistance([foe.x, foe.y], path) < segmentDistance([foe.x, foe.y], best) ? path : best));
function drawSlash(ctx, foe, [across, down]) {
const long = radiusOf(foe) + SLASH.beyond;
const [dx, dy] = [(SLASH.lean * across - down) * long, (SLASH.lean * down + across) * long];
traceLine(ctx, [foe.x - dx, foe.y - dy], [foe.x + dx, foe.y + dy]);
stroke(ctx, COLOURS.ink, SLASH.width);
}
function flightTo(paths, foe) {
const { from, dir } = nearestPath(paths, foe);
return (foe.x - from[0]) * dir[0] + (foe.y - from[1]) * dir[1];
}
function cutOnWay(room, { paths, slices, hits }) {
const end = Math.min(...hits.map((foe) => flightTo(paths, foe)));
return slices.filter((foe) => isSeen(room, foe) && flightTo(paths, foe) < end);
}
function drawBlades(ctx, paths) {
if (!paths.size) return;
ctx.save();
for (const path of paths) {
drawBlade(ctx, { ...path, left: BLADE.seconds, seconds: BLADE.seconds }, { cool: COLOURS.ink, most: BLADE.most });
}
ctx.restore();
}
function drawAim({ ctx }, { room, preview }) {
const { paths, power, hits } = preview;
const cut = cutOnWay(room, preview);
const taken = hits.length ? [] : cut.filter(({ id }) => power.foes.includes(id));
drawBlades(ctx, new Set(taken.map((foe) => nearestPath(paths, foe))));
for (const foe of cut) drawSlash(ctx, foe, nearestPath(paths, foe).dir);
}
function lineBehind({ shape, hero }, { x: left, y: top }) {
const far = Math.hypot(left - hero.x, top - hero.y) || 1;
const way = [(left - hero.x) / far, (top - hero.y) / far];
const long = reach(shape, [hero.x + way[0] * OFF_WALL, hero.y + way[1] * OFF_WALL], way);
return { from: [hero.x, hero.y], to: [hero.x + way[0] * long, hero.y + way[1] * long] };
}
const EXPRESS_VIEW = {
aim: drawAim,
hear(scene, event) {
const { marks, layer: { room } } = scene;
const at = room.dash ? room.dash.paths[0].to : [room.hero.x, room.hero.y];
playUse(scene, event, { ...EXPRESS.words, at });
const line = room.dash ? nearestPath(room.dash.paths, event) : lineBehind(room, event);
const beam = { ...BEAM, from: line.from, to: line.to, colour: powerColour(event.name) };
for (let i = 0; i < LAYERS; i += 1) marks.addBeam(room, beam);
},
};
Object.assign($out, { EXPRESS_VIEW });
},
'src/powers/express.js': ($out, $need, $part, $here) => {
const { NONE } = $need('src/core/room/powers.js');
const { wordsOf } = $need('src/powers/words.js');
const EXPRESS = {
...NONE, sleeps: () => false, slices: (room, foe) => !foe.boss, words: wordsOf('EXPRESS', 'DASH THROUGH GHOSTS'),
};
Object.assign($out, { EXPRESS });
},
'src/powers/view/card.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPowerCard });
const { BOARD, BOARD_FRAME } = $need('src/core/board.js');
const { powerOf } = $need('src/core/room/powers.js');
const { hold, smooth } = $need('src/view/cast/springs.js');
const { BUTTON_ROW, TOP_LINE, wordScale } = $need('src/view/layout.js');
const { COLOURS, powerColour } = $need('src/view/palette.js');
const { traceCrown } = $need('src/view/room/trace.js');
const { boxOf, clamp, line, outline, paint, write } = $need('src/view/scene/pen.js');
const { MANNER, ONCE } = $need('src/powers/words.js');
const { createDemo, fillBox } = $need('src/powers/view/demo.js');
const PLATE = { colour: COLOURS.bg, alpha: 0.98, cut: 9, line: 1.5, lineAlpha: 0.8, pad: 12, share: 0.085 };
const COLUMN = { edge: 16, above: 12, words: 90, least: 180, most: 300, tall: 300, low: 144 };
const STRIP = { least: 280, most: 420, edge: 8, high: 124, low: 84, gap: 8, clear: 4, top: 8 };
const PICTURE = { shape: 1.29, share: 0.46, less: 0.08, tries: 3, gap: 10 };
const TEXT = { label: 17, title: 44, manner: 17, does: 21, letter: 0.4, least: 15, step: 0.05, steps: 10, fine: 3, slack: 0.01 };
const ABOVE = { title: 1, manner: 5, does: 2, next: 0, beside: 8 };
const LABELS = { won: 'NEW POWER', told: 'YOU WEAR' };
const LABEL_COLOURS = { won: COLOURS.ink, told: COLOURS.pale };
const CROWN = { half: 0.3, low: 0.26, gap: 0.3 };
const MOTION = { comes: 0.2, goes: 0.12, rise: 10, light: 0.6, glow: 0.3, halo: 6, haloAlpha: 0.5 };
const widthOf = (text, size) => text.length * TEXT.letter * size;
const crownRoom = (size) => (2 * CROWN.half + CROWN.gap) * size;
const rowWidth = ({ text, size, crown }) => widthOf(text, size) + (crown ? crownRoom(size) : 0);
const rowsWithin = (text, letters) => text.split(' ').reduce((rows, word) => {
const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
const fits = rows.length && longer.length <= letters;
return fits ? [...rows.slice(0, -1), longer] : [...rows, word];
}, []);
function wrapped(text, size, wide) {
let letters = Math.max(1, Math.floor(wide / (TEXT.letter * size)));
const { length } = rowsWithin(text, letters);
while (letters > 1 && rowsWithin(text, letters - 1).length === length) letters -= 1;
return rowsWithin(text, letters);
}
const labelOf = ({ kind }, sizes) => ({ text: LABELS[kind], size: sizes.label, colour: LABEL_COLOURS[kind], crown: kind === 'won' });
const apartRows = (manner) => ({ card, sizes }, wide) => {
const { title, does } = powerOf(card.name).words;
const sentences = does.split('. ').flatMap((sentence) => wrapped(sentence, sizes.does, wide));
return [
{ ...labelOf(card, sizes), above: 0 },
{ text: title, size: sizes.title, colour: powerColour(card.name), above: ABOVE.title },
{ text: manner, size: sizes.manner, colour: COLOURS.pale, above: ABOVE.manner },
...sentences.map((text, index) => ({ text, size: sizes.does, colour: COLOURS.ink, above: index ? ABOVE.next : ABOVE.does })),
];
};
function ruleRows({ manner, does }, size, wide) {
const [whole, alone] = [`${manner} ${does}`, does].map((text) => wrapped(text, size, wide));
const [first, ...more] = alone.length < whole.length ? [manner, ...alone] : whole;
const row = (text, index) => ({ text: text.replace(/\.$/, ''), size, colour: COLOURS.ink, above: index ? ABOVE.next : ABOVE.does });
const pale = { ...row(manner, 0), colour: COLOURS.pale };
const rest = first.slice(manner.length + 1);
const beside = rest ? [{ ...row(rest, 0), beside: pale, left: widthOf(`${manner} `, size), gap: 0 }] : [];
return { rows: [first.startsWith(manner) ? pale : row(first, 0), ...more.map((text) => row(text, 1))], beside };
}
const closeRows = (manner) => ({ card, sizes }, wide) => {
const { title, does } = powerOf(card.name).words;
const label = labelOf(card, sizes);
const name = { text: title, size: sizes.title, colour: powerColour(card.name), above: 0 };
const { rows, beside } = ruleRows({ manner, does }, sizes.does, wide);
return [name, ...rows, { ...label, beside: name, left: wide - rowWidth(label), gap: ABOVE.beside }, ...beside];
};
function stacked(rows, share) {
let high = 0;
const placed = [];
for (const row of rows.filter(({ beside }) => !beside)) {
high += row.above * share + row.size;
placed.push({ left: 0, ...row, down: high - row.size / 2 });
}
const downOf = (row) => placed[rows.indexOf(row.beside)].down;
const all = [...placed, ...rows.filter(({ beside }) => beside).map((row) => ({ ...row, down: downOf(row) }))];
return { rows: all, high, wide: Math.max(...all.map((row) => row.left + rowWidth(row))) };
}
function fitsOn(block, ground) {
const clear = block.rows.every((row) => !row.beside || row.left >= rowWidth(row.beside) + row.gap);
return clear && block.high <= ground.high && block.wide <= ground.wide + TEXT.slack;
}
function blockAt(words, wide, { rowsOf, step }) {
const share = 1 - step * TEXT.step;
const sized = (size) => Math.max(TEXT.least / words.scale, Math.floor(size * share));
const sizes = { label: sized(TEXT.label), title: sized(TEXT.title), manner: sized(TEXT.manner), does: sized(TEXT.does) };
return { ...stacked(rowsOf({ ...words, sizes }, wide), share), step, name: sizes.title };
}
function blockIn(words, ground, rowsOf) {
for (let step = 0; step < TEXT.steps; step += 1) {
const block = blockAt(words, ground.wide, { rowsOf, step });
if (fitsOn(block, ground)) return block;
}
return null;
}
function largestIn(words, ground, kind) {
const full = blockIn(words, ground, kind(MANNER));
return full && full.step <= TEXT.fine ? full : blockIn(words, ground, kind(ONCE));
}
function wordsOn(words, ground) {
const [apart, close] = [apartRows, closeRows].map((kind) => largestIn(words, ground, kind));
if (apart && (apart.step <= TEXT.fine || !close || apart.name >= close.name)) return apart;
return close ?? { ...blockAt(words, ground.wide, { rowsOf: apartRows(ONCE), step: TEXT.steps - 1 }), tight: true };
}
const padOf = (high) => Math.min(PLATE.pad, high * PLATE.share);
function besideAt(plate, words, share) {
const pad = padOf(plate.high);
const inner = { wide: plate.wide - 2 * pad, high: plate.high - 2 * pad };
const high = Math.min(inner.high, (inner.wide * share) / PICTURE.shape);
const picture = { left: plate.left + pad, top: plate.top + (plate.high - high) / 2, wide: high * PICTURE.shape, high };
const block = wordsOn(words, { wide: inner.wide - picture.wide - pad, high: inner.high });
const at = [picture.left + picture.wide + pad, plate.top + (plate.high - block.high) / 2];
return { plate, picture, block, at };
}
function besideIn(plate, words) {
const places = Array.from({ length: PICTURE.tries }, (_, index) => besideAt(plate, words, PICTURE.share - index * PICTURE.less));
return places.find(({ block }) => !block.tight) ?? places.at(-1);
}
function overIn({ left, top, wide, free }, words) {
const pad = PLATE.pad;
const picture = { left: left + pad, top: top + pad, wide: wide - 2 * pad, high: (wide - 2 * pad) / PICTURE.shape };
const used = picture.high + PICTURE.gap + 2 * pad;
const block = wordsOn(words, { wide: picture.wide, high: free - used });
return { plate: { left, top, wide, high: used + block.high }, picture, block, at: [picture.left, picture.top + picture.high + PICTURE.gap] };
}
function columnPlace({ edges, map, rowTop }, words) {
const room = map.left - edges.left - 2 * COLUMN.edge;
if (room < COLUMN.least) return null;
const [left, top] = [edges.left + COLUMN.edge, edges.top + TOP_LINE + COLUMN.above];
const free = rowTop - COLUMN.words - top;
const wide = Math.min(room, COLUMN.most);
if (free >= COLUMN.tall) return overIn({ left, top, wide, free }, words);
return besideIn({ left, top, wide: room, high: hold(free, STRIP.low, COLUMN.low) }, words);
}
function stripPlace({ edges, map }, words) {
const [least, most] = [edges.left + STRIP.edge, edges.right - STRIP.edge];
const under = map.top - STRIP.gap - STRIP.high;
if (under < edges.top + TOP_LINE + STRIP.clear) {
const top = edges.top + STRIP.top;
return besideIn({ left: least, top, wide: most - least, high: hold(map.top - STRIP.gap - top, STRIP.low, STRIP.high) }, words);
}
const wide = Math.min(most - least, STRIP.most, Math.max(STRIP.least, map.right - map.left));
const left = hold((map.left + map.right - wide) / 2, least, most - wide);
return besideIn({ left, top: under, wide, high: STRIP.high }, words);
}
function groundOf({ stage, edges }) {
const scale = wordScale(stage.size);
const shrunk = (box) => Object.fromEntries(Object.entries(box).map(([side, at]) => [side, at / scale]));
const ground = { scale, edges: shrunk(edges), map: shrunk(boxOf(stage, BOARD_FRAME, BOARD)) };
return { ...ground, rowTop: ground.edges.bottom - BUTTON_ROW / scale };
}
function placeOf(pen, card) {
const ground = groundOf(pen);
const words = { card, scale: ground.scale };
return { ...(columnPlace(ground, words) ?? stripPlace(ground, words)), scale: ground.scale };
}
function tracePlate(ctx, { left, top, wide, high }, cut) {
const [right, bottom] = [left + wide, top + high];
outline(ctx, [
[left + cut, top], [right - cut, top], [right, top + cut], [right, bottom - cut],
[right - cut, bottom], [left + cut, bottom], [left, bottom - cut], [left, top + cut],
]);
}
function drawPlate(ctx, { plate }, { colour, shown, light }) {
const cut = Math.min(PLATE.cut, plate.high / 2);
tracePlate(ctx, plate, cut);
paint(ctx, PLATE.colour, PLATE.alpha * shown);
paint(ctx, colour, MOTION.glow * light * shown);
line(ctx, { colour, width: MOTION.halo, alpha: MOTION.haloAlpha * light * shown });
line(ctx, { colour, width: PLATE.line, alpha: PLATE.lineAlpha * shown });
}
function drawCrown(ctx, [left, middle], { size, colour }) {
const half = CROWN.half * size;
traceCrown(ctx, [left + half, middle + CROWN.low * size], half);
paint(ctx, colour, ctx.globalAlpha);
}
function drawWords(ctx, { block, at: [left, top] }, { colour, shown }) {
for (const row of block.rows) {
const at = [left + row.left, top + row.down];
ctx.globalAlpha = shown;
if (row.crown) drawCrown(ctx, at, { size: row.size, colour });
ctx.globalAlpha = shown;
write(ctx, row.text, { at: [at[0] + (row.crown ? crownRoom(row.size) : 0), at[1]], size: row.size, colour: row.colour });
}
ctx.globalAlpha = 1;
}
function drawPicture({ ctx, stage }, { picture, scale }, { demo, rise, shown }) {
const box = {
left: picture.left * scale, top: (picture.top + rise) * scale, width: picture.wide * scale, height: picture.high * scale,
};
demo.draw(box);
stage.usePixels();
if (shown < 1) fillBox(ctx, box, 1 - shown);
}
function drawCard(pen, place, look) {
const { ctx } = pen;
ctx.save();
ctx.scale(place.scale, place.scale);
ctx.translate(0, look.rise);
drawPlate(ctx, place, look);
drawWords(ctx, place, look);
ctx.restore();
drawPicture(pen, place, look);
}
const cardOf = ({ mode, board }) => (mode === 'board' ? board.card ?? null : null);
function stepCard(held, seconds, state) {
const card = cardOf(state);
if (card && card !== held.card) {
Object.assign(held, { card, age: 0, place: null });
held.demo.show(card.name);
}
const change = card ? seconds / MOTION.comes : -seconds / MOTION.goes;
held.shown = held.calm ? Number(Boolean(card)) : clamp(held.shown + change);
held.age += seconds;
if (held.shown > 0) held.demo.step(seconds);
}
function placeNow(held, pen) {
if (pen.state.mode !== 'board') return held.place;
const { size: { width, height }, camera } = pen.stage;
const key = [width, height, camera.x, camera.y, camera.s].join(' ');
if (!held.place || held.key !== key) Object.assign(held, { key, place: placeOf(pen, held.card) });
return held.place;
}
function paintCard(held, pen) {
if (!held.card || held.shown <= 0) return;
const place = placeNow(held, pen);
if (!place) return;
const shown = smooth(held.shown);
const light = held.calm ? 0 : clamp(1 - held.age / MOTION.light);
drawCard(pen, place, { colour: powerColour(held.card.name), shown, light, rise: (1 - shown) * MOTION.rise, demo: held.demo });
}
function createPowerCard(kit, makeDemo = createDemo) {
const held = { calm: kit.calm, demo: makeDemo(kit), card: null, age: 0, shown: 0, place: null, key: '' };
return {
step: (seconds, state) => stepCard(held, seconds, state),
draw: (pen) => paintCard(held, pen),
};
}
},
'src/powers/view/demo.js': ($out, $need, $part, $here) => {
Object.assign($out, { fillBox, createDemo });
const { createRoom, previewAim, startDash, stepRoom } = $need('src/core/room.js');
const { POWER_NAMES } = $need('src/core/room/powers.js');
const { createEffects } = $need('src/view/effects.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { createRoomView } = $need('src/view/room-view.js');
const { createSound } = $need('src/view/sound.js');
const { cameraOn } = $need('src/view/stage.js');
const { SHAPE, TAKES } = $need('src/powers/view/takes.js');
const MARGIN = 0.4;
const FADE = 0.06;
const TICKS = 60;
const TICK = 1 / TICKS;
const HEART = { size: 0.045, left: 0.09, top: 0.09, gap: 0.12 };
const [[LEFT, TOP], , [RIGHT, BOTTOM]] = SHAPE;
function sceneOf({ kit, stage, quiet }, name) {
const take = TAKES[name];
const room = createRoom(take.spec);
const effects = createEffects(kit.calm);
const view = createRoomView({ stage, effects, sound: createSound(quiet), calm: kit.calm, win: quiet });
const layer = {
index: 0, last: true, spec: take.spec, frame: { x: 0, y: 0, k: 1 }, room, hole: null, grow: 1, wait: 0, since: 0,
losses: 0, presses: 0, idle: 0, note: null,
};
const sector = POWER_NAMES.indexOf(name);
const run = { id: take.spec.id, sector, kernel: false, won: sector + 1, worn: name, layers: [layer] };
return { take, effects, view, layer, state: { mode: 'room', run, aim: null, flight: null }, clock: 0, shot: 0 };
}
function direct(scene) {
const { take: { targets, times }, layer: { room }, state, clock, shot } = scene;
if (shot >= targets.length || clock < times.dashes[shot] - times.aim) return;
if (clock < times.dashes[shot]) {
state.aim ??= { preview: previewAim(room, targets[shot]), cancel: false };
return;
}
state.aim = null;
startDash(room, targets[shot]);
scene.shot += 1;
}
function advance(scene, seconds) {
const { effects, view, layer, state } = scene;
scene.clock += seconds;
direct(scene);
const simulated = effects.step(seconds);
const events = stepRoom(layer.room, simulated);
for (const event of events) view.hear({ type: 'room', layer: layer.index, event }, state);
view.step(simulated, state);
view.animate(simulated, state);
return events;
}
function sceneAtAim(maker, name) {
const scene = sceneOf(maker, name);
const { aim, dashes: [dash] } = scene.take.times;
while (scene.clock < dash - aim / 2) advance(scene, TICK);
return scene;
}
function frame(stage, box) {
const { width, height } = stage.size;
stage.camera.s = Math.min(box.width / (RIGHT - LEFT + 2 * MARGIN), box.height / (BOTTOM - TOP + 2 * MARGIN));
Object.assign(stage.shift, { x: box.left + (box.width - width) / 2, y: box.top + (box.height - height) / 2 });
}
function fillBox(ctx, box, alpha) {
ctx.globalAlpha = alpha;
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(box.left, box.top, box.width, box.height);
ctx.globalAlpha = 1;
}
function drawRoom(stage, scene) {
const { effects, view, layer, state, clock } = scene;
stage.useFrame(layer.frame);
const behindHero = () => {
stage.ctx.save();
effects.draw(stage);
stage.ctx.restore();
};
view.draw(layer, {
colour: sectorColour(state.run.sector), live: true, behindHero, flying: false, aim: state.aim, lock: false, time: clock,
});
}
function drawHeart(ctx, [left, top], size) {
ctx.beginPath();
ctx.moveTo(left, top + size);
ctx.bezierCurveTo(left - 2 * size, top - size / 2, left - size / 2, top - 2 * size, left, top - size / 2);
ctx.bezierCurveTo(left + size / 2, top - 2 * size, left + 2 * size, top - size / 2, left, top + size);
ctx.fillStyle = COLOURS.red;
ctx.fill();
}
function drawHearts(ctx, box, count) {
for (let index = 0; index < count; index += 1) {
const at = [box.left + box.height * (HEART.left + index * HEART.gap), box.top + box.height * HEART.top];
drawHeart(ctx, at, box.height * HEART.size);
}
}
function darkness({ clock, take }) {
return Math.max(0, 1 - Math.min(clock, take.times.end - clock) / FADE);
}
function paint(stage, scene, box) {
const { ctx } = stage;
ctx.save();
stage.usePixels();
ctx.beginPath();
ctx.rect(box.left, box.top, box.width, box.height);
ctx.clip();
fillBox(ctx, box, 1);
frame(stage, box);
drawRoom(stage, scene);
stage.usePixels();
if (scene.state.run.worn === 'undo') drawHearts(ctx, box, scene.layer.room.hearts);
fillBox(ctx, box, darkness(scene));
ctx.restore();
}
function createDemo(kit) {
const maker = {
kit,
stage: cameraOn(kit.stage.ctx, kit.stage.size),
quiet: { Path2D: kit.win.Path2D },
};
let scene = null;
return {
show(name) {
scene = (kit.calm ? sceneAtAim : sceneOf)(maker, name);
},
step(seconds) {
if (!scene || kit.calm) return [];
if (scene.clock >= scene.take.times.end) scene = sceneOf(maker, scene.state.run.worn);
return advance(scene, seconds);
},
draw(box) {
if (scene) paint(maker.stage, scene, box);
},
};
}
},
'src/powers/view/takes.js': ($out, $need, $part, $here) => {
const { box } = $need('src/core/geometry.js');
const WIDE = 7.2;
const HIGH = 5.4;
const SHAPE = box(WIDE, HIGH);
const WALL = HIGH / 2;
const AT = { dash: 1.25, again: 2.5, end: 2.85, endAgain: 3.55, aim: 0.9 };
const ONE_DASH = { aim: AT.aim, dashes: Object.freeze([AT.dash]), end: AT.end };
const TWO_DASHES = { aim: AT.aim, dashes: Object.freeze([AT.dash, AT.again]), end: AT.endAgain };
const ghost = (place) => ({ ...place, vx: 0, vy: 0 });
const upFrom = ({ x: across }) => ({ start: [across, WALL], targets: [[across, -WALL]] });
function takeOf(power, { start, targets, foes, need, times = ONE_DASH }) {
const spec = {
id: 'lc217', index: 0, shape: SHAPE, start, twin: false, dark: false, band: null, spiders: [], foes: foes.map(ghost), need, power,
};
return { spec, targets, times };
}
const PAIR_ROOM = { ...upFrom({ x: 1.2 }), foes: [{ x: 2.4, y: -0.3 }, { x: -1.6, y: 0.2 }], need: 0.36 };
const TWIN_ROOM = { ...upFrom({ x: -1.6 }), foes: [{ x: 0, y: 0 }], need: 0.32 };
const BESIDE = { x: 1.5 };
const SHIELD_ROOM = {
...upFrom({ x: 0 }), targets: [[0, -WALL], [BESIDE.x, -WALL]], foes: [{ x: 0, y: -0.3 }], need: 0.05, times: TWO_DASHES,
};
const HALVE_ROOM = { ...upFrom({ x: 0 }), foes: [{ x: -2.2, y: -0.9 }, { x: -1.5, y: 1 }, { x: 1.8, y: 0 }], need: 0.1 };
const EXPRESS_ROOM = { ...upFrom({ x: 0 }), foes: [{ x: 0, y: 0.7 }, { x: 0, y: -1.1 }], need: 0.05 };
const ROOMS = { pair: PAIR_ROOM, twin: TWIN_ROOM, undo: SHIELD_ROOM, halve: HALVE_ROOM, express: EXPRESS_ROOM };
const TAKES = Object.fromEntries(Object.entries(ROOMS).map(([power, parts]) => [power, takeOf(power, parts)]));
Object.assign($out, { SHAPE, TAKES });
},
'src/powers/view/at-landing.js': ($out, $need, $part, $here) => {
const { isSeen } = $need('src/core/room/aside.js');
const namedBy = (power) => ({ id, x: left, y: top }) => power.foes.includes(id) || (left === power.x && top === power.y);
const willLand = ({ hits }) => !hits.length;
const isInSight = (room, power) => room.foes.filter(namedBy(power)).every((foe) => isSeen(room, foe));
const atLanding = (view) => ({
...view,
aim(pen, scene) {
const { room, preview } = scene;
if (willLand(preview) && isInSight(room, preview.power)) view.aim(pen, scene);
},
});
Object.assign($out, { atLanding });
},
'src/powers/undo.js': ($out, $need, $part, $here) => {
const { NONE } = $need('src/core/room/powers.js');
const { wordsOf } = $need('src/powers/words.js');
const SHIELD = {
...NONE, sleeps: () => false, guards: () => true, words: wordsOf('SHIELD', 'A HIT COSTS NO LIFE'),
};
Object.assign($out, { SHIELD });
},
'src/twists/view/signs.js': ($out, $need, $part, $here) => {
Object.assign($out, { rimmed, drawDashes, drawArrow, chevronAt, boxAlong, drawPlate, swingIn, createMemory });
const { onlyInside } = $need('src/view/cast/ink.js');
const { hold } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { line, paint, traceLine, traceShape } = $need('src/view/room/trace.js');
const RIM = 0.08;
const DASH = { long: 0.28, gap: 0.2, speed: 4 };
const HEAD = { back: 0.42, half: 0.3 };
const CHEVRON = { back: 0.5 };
const SWING = { past: 1.4, ease: 3 };
const wayOf = ([left, top], [toLeft, toTop]) => {
const far = Math.hypot(toLeft - left, toTop - top);
return { far, way: [(toLeft - left) / far, (toTop - top) / far] };
};
const beside = ([left, top], [dx, dy], { along = 0, aside = 0 }) => [left + dx * along - dy * aside, top + dy * along + dx * aside];
function rimmed(ctx, look) {
line(ctx, { ...look, colour: COLOURS.bg, width: look.width + 2 * RIM });
line(ctx, look);
}
function drawDashes(ctx, { from, to }, { flow = 0, ...look }) {
ctx.setLineDash([DASH.long, DASH.gap]);
ctx.lineDashOffset = -flow * DASH.speed;
traceLine(ctx, from, to);
line(ctx, look);
ctx.setLineDash([]);
ctx.lineDashOffset = 0;
}
function drawShaft(ctx, { from, to }, look) {
if (look.flow !== undefined) return drawDashes(ctx, { from, to }, look);
traceLine(ctx, from, to);
line(ctx, look);
}
function drawArrow(ctx, { from, to }, { size = 1, ...look }) {
const { far, way } = wayOf(from, to);
if (!far) return;
const back = HEAD.back * size;
if (far > back) drawShaft(ctx, { from, to: beside(to, way, { along: -back }) }, look);
const wings = [1, -1].map((side) => beside(to, way, { along: -back, aside: side * HEAD.half * size }));
traceShape(ctx, [wings[0], to, wings[1]]);
paint(ctx, look.colour, look.alpha);
}
function chevronAt(at, way, high) {
const wing = (side) => beside(at, way, { along: -high * CHEVRON.back, aside: (side * high) / 2 });
return [wing(1), at, wing(-1)];
}
function boxAlong(at, way, { long, deep }) {
const [ahead, aside] = [long / 2, deep / 2];
return [[-ahead, -aside], [ahead, -aside], [ahead, aside], [-ahead, aside]]
.map(([along, across]) => beside(at, way, { along, aside: across }));
}
function drawPlate(ctx, corners, { face, edge, width, alpha = 1 }) {
traceShape(ctx, corners);
line(ctx, { colour: COLOURS.bg, width: width + 2 * RIM, alpha });
paint(ctx, face, alpha);
line(ctx, { colour: edge, width, alpha });
}

function swingIn(done) {
const left = 1 - hold(done, 0, 1);
return 1 - left ** SWING.ease * (1 + SWING.past) + SWING.past * left ** (SWING.ease - 1);
}
function createMemory(make) {
const kept = new WeakMap();
return (room) => {
if (!kept.has(room)) kept.set(room, make(room));
return kept.get(room);
};
}
Object.assign($out, { drawInside: onlyInside });
},
'src/twists/pace.js': ($out, $need, $part, $here) => {
Object.assign($out, { setFree });
function setFree(room, foe) {
const { pace } = room.spec.foes[foe.id];
if (pace === undefined) delete foe.pace;
else foe.pace = pace;
}
},
'src/twists/flight.js': ($out, $need, $part, $here) => {
Object.assign($out, { callTo, keepOff });
const { centerOf, distance, holds, rimOf, rimPoint, rimPosition } = $need('src/core/geometry.js');
const { radiusOf } = $need('src/core/room/rules.js');
const { gapTo, wallsOf } = $need('src/core/walls.js');
const CALL = { pace: 1.5, parked: 0.15, turn: 4, near: 0.9, inward: 0.8 };
const ROOM_TO_PARK = 0.25;
const FIT = 0.85;
const TURN_OFF = 3.2;
const clamp = (value, most) => Math.max(-most, Math.min(most, value));
const between = ([left, top], [toX, toY], part) => [left + (toX - left) * part, top + (toY - top) * part];
function insideNear(shape, point) {
const rim = rimOf(shape);
const edge = rimPoint(rim, rimPosition(rim, point)).slice(0, 2);
const middle = centerOf(shape);
const length = distance(edge, middle);
return between(edge, middle, Math.min(CALL.inward, length) / (length || 1));
}
function placeOf(foe, point) {
const { shape } = foe.pocket;
const near = holds(shape, point) ? point : insideNear(shape, point);
const walls = wallsOf(shape);
const clear = Math.min(radiusOf(foe) + ROOM_TO_PARK, ...walls.map((wall) => wall.depth * FIT));
const inward = walls.map((wall) => {
const gap = gapTo(wall, near);
return gap < clear ? (clear - gap) / (wall.depth - gap) : 0;
});
return between(near, centerOf(shape), Math.max(...inward));
}
function paceTo(room, foe, gap) {
if (gap <= CALL.near) return CALL.parked;
const tight = (CALL.turn * gap) / (2 * room.heat * foe.speed);
return Math.max(CALL.parked, Math.min(CALL.pace, tight));
}
function turnTo(foe, [across, down], most) {
const now = Math.atan2(foe.dy, foe.dx);
const want = Math.atan2(down, across);
const angle = now + clamp(Math.atan2(Math.sin(want - now), Math.cos(want - now)), most);
Object.assign(foe, { dx: Math.cos(angle), dy: Math.sin(angle) });
}
function callTo(room, foe, { point, seconds }) {
const [left, top] = placeOf(foe, point);
turnTo(foe, [left - foe.x, top - foe.y], CALL.turn * seconds);
foe.pace = paceTo(room, foe, distance([foe.x, foe.y], [left, top]));
}
function keepOff(foe, point, { far, seconds }) {
const gap = distance([foe.x, foe.y], point);
if (gap > 0 && gap < far) turnTo(foe, [foe.x - point[0], foe.y - point[1]], TURN_OFF * seconds);
}
},
'src/twists/view/strike.js': ($out, $need, $part, $here) => {
Object.assign($out, { withStrike });
const { halfOf } = $need('src/core/geometry.js');
const { mix } = $need('src/view/cast/springs.js');
const { COLOURS } = $need('src/view/palette.js');
const { line, paint, traceCircle, traceLine } = $need('src/view/room/trace.js');
const { partAt, strikeOf } = $need('src/twists/strike.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { createMemory, rimmed } = $need('src/twists/view/signs.js');
const FLOOR = { base: 0.16, fill: 0.3 };
const FLASH = { base: 0.5, edge: 0.24, seconds: 0.25 };
const FRONT = 0.12;
const EDGE = { width: 0.1 };
const ON_FRONT = 0.001;
const BLINK = { seconds: 0.2, beat: 0.05 };
const AFTER = { white: 0.06, fade: 0.25, thing: 0.42, still: 0.5, whiteAlpha: 0.45, redAlpha: 0.5 };
const LANDS = { radius: 0.5, edge: 0.1 };
const RISE = { steps: 4, from: 180, to: 520, volume: 0.05, louder: 0.35, type: 'triangle' };
const CRASH = { seconds: 0.22, volume: 0.42, highpass: 60, lowpass: 3200, to: 200 };
const THUMP = { from: 120, to: 40, seconds: 0.32, type: 'square', volume: 0.16 };
const KICK = 5;
const LEAVE = { text: 'LEAVE THE RED', reach: { up: 1.6, down: 1.6, side: 1 }, rank: Infinity };
const dot = ([left, top], [dx, dy]) => left * dx + top * dy;
const asideOf = ([dx, dy]) => [-dy, dx];
const at = (way, along, across = 0) => [way[0] * along - way[1] * across, way[1] * along + way[0] * across];
function spanOf(shape, way) {
const places = shape.map((corner) => dot(corner, way));
return [Math.min(...places), Math.max(...places)];
}
function traceAll(ctx, shapes) {
ctx.beginPath();
for (const corners of shapes) {
corners.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
ctx.closePath();
}
}
function filledOf({ shape, way, open }, done) {
const front = mix(...spanOf(shape, way), done);
const from = at(way, front);
const across = { from, to: [from[0] + way[1], from[1] - way[0]] };
return { front, filled: open.map((piece) => halfOf(piece, across, -1)).filter((piece) => piece.length > 2) };
}
function drawFront(ctx, way, { front, piece }) {
const ends = piece.filter((corner) => Math.abs(dot(corner, way) - front) < ON_FRONT);
if (ends.length < 2) return;
const [low, high] = spanOf(ends, asideOf(way));
traceLine(ctx, at(way, front, low), at(way, front, high));
line(ctx, { colour: COLOURS.red, width: FRONT });
}
const blinksAt = (left) => left < BLINK.seconds && Math.floor(left / BLINK.beat) % 2 === 1;
function drawFilled(ctx, part, done) {
const { front, filled } = filledOf(part, done);
traceAll(ctx, filled);
paint(ctx, COLOURS.red, FLOOR.fill);
for (const piece of filled) drawFront(ctx, part.way, { front, piece });
}
function drawLight({ ctx, calm }, part, { left, seconds }) {
const flash = calm ? 0 : Math.max(0, 1 - (seconds - left) / FLASH.seconds);
traceAll(ctx, part.open);
paint(ctx, COLOURS.red, mix(FLOOR.base, FLASH.base, flash));
drawFilled(ctx, part, 1 - left / seconds);
traceAll(ctx, part.open);
rimmed(ctx, { colour: !calm && blinksAt(left) ? COLOURS.ink : COLOURS.red, width: mix(EDGE.width, FLASH.edge, flash) });
}
function drawThrough(pen, { shape, way, open }, { done, drawThing }) {
const { ctx } = pen;
const [start, end] = spanOf(shape, way);
const [low, high] = spanOf(shape, asideOf(way));
ctx.save();
traceAll(ctx, open);
ctx.clip();
ctx.translate(...at(way, start, (low + high) / 2));
ctx.rotate(Math.atan2(way[1], way[0]));
drawThing(pen, { deep: end - start, half: (high - low) / 2, way, done });
ctx.restore();
}
function drawBlow(pen, { parts, since }, drawThing) {
const { ctx } = pen;
const isWhite = !pen.calm && since < AFTER.white;
const fade = Math.max(0, 1 - Math.max(0, since - AFTER.white) / AFTER.fade);
const done = pen.calm ? AFTER.still : since / AFTER.thing;
for (const part of parts) {
traceAll(ctx, part.open);
paint(ctx, isWhite ? COLOURS.ink : COLOURS.red, isWhite ? AFTER.whiteAlpha : AFTER.redAlpha * fade);
if (since < AFTER.thing) drawThrough(pen, part, { done, drawThing });
}
}
function drawAim(ctx, { room, preview }) {
const light = strikeOf({ ...room, pockets: preview.left });
for (const { to } of preview.paths) {
if (!light || !partAt(light.parts, to)) continue;
traceCircle(ctx, to, LANDS.radius);
line(ctx, { colour: COLOURS.bg, width: 2 * LANDS.edge });
paint(ctx, COLOURS.red);
}
}
function soundWarn(sound, seconds) {
const { steps, from, to, volume, louder, type } = RISE;
const pitch = (step) => from * (to / from) ** (step / steps);
const long = seconds / steps;
for (let i = 0; i < steps; i += 1) {
sound.tone(pitch(i), { to: pitch(i + 1), seconds: long, type, delay: i * long, volume: volume * (1 + i * louder) });
}
}
function soundBlow({ sound, effects }, [{ way }]) {
sound.noise(CRASH);
const { from, ...look } = THUMP;
sound.tone(from, look);
effects.kick(way, KICK);
}
function drawStrike(pen, room, { blow, drawThing }) {
const light = strikeOf(room);
for (const part of light?.parts ?? []) drawLight(pen, part, light);
if (blow && blow.since < Math.max(AFTER.thing, AFTER.white + AFTER.fade)) drawBlow(pen, blow, drawThing);
}
function moveBlow({ blow }, seconds) {
if (blow) blow.since += seconds;
}
function hearWarn(scene, { seconds }, now) {
soundWarn(scene.sound, seconds);
const { index, room: { hero } } = scene.layer;
if (index || now.isTold) return;
now.isTold = true;
scene.say([hero.x, hero.y], { ...LEAVE, seconds });
}
function hearStrike(scene, event, memory) {
const now = memory(scene.layer.room);
if (event.type === 'warn') hearWarn(scene, event, now);
if (event.type !== 'strike') return;
now.blow = { parts: event.parts, since: 0 };
soundBlow(scene, event.parts);
}
function withStrike(view, { drawThing }) {
const memory = createMemory(() => ({ blow: null, isTold: false }));
const ground = { floor: (pen, { room }) => drawStrike(pen, room, { blow: memory(room).blow, drawThing }) };
return inTurn(ground, view, {
step: (room, seconds) => moveBlow(memory(room), seconds),
aim: (pen, scene) => drawAim(pen.ctx, scene),
hear: (scene, event) => hearStrike(scene, event, memory),
});
}
},
'src/twists/view/in-turn.js': ($out, $need, $part, $here) => {
const HOOKS = ['step', 'floor', 'aim', 'over', 'hear'];
const inTurn = (...views) => Object.fromEntries(HOOKS.map((hook) => [hook, (...args) => {
for (const view of views) view[hook]?.(...args);
}]));
Object.assign($out, { inTurn });
},
'src/twists/strike.js': ($out, $need, $part, $here) => {
Object.assign($out, { createStrike, strikeOf, windOf, stepStrike, stripOf, beyondOf });
const { halfOf, holds } = $need('src/core/geometry.js');
const { hurt } = $need('src/core/room/hurt.js');
const { wallsOf } = $need('src/core/walls.js');
const PLAN = { first: 2.5, every: 6, warn: 1 };
const LEAST_WARN = 0.7;
const ROUNDING = 1e-9;
const CORNERS = 3;
function planOf({ spec }) {
const plan = { ...PLAN, ...spec.plan?.strike };
return { ...plan, warn: Math.max(LEAST_WARN, plan.warn) };
}
function createStrike(room) {
return { wait: planOf(room).first, parts: null, left: 0, seconds: 0, past: Infinity };
}
const isShape = (shape) => shape.length >= CORNERS;
const overlapOf = (shape, other) => wallsOf(other)
.reduce((part, { from, normal }) => beyondOf({ shape: part }, { at: from, into: normal }), shape);
const onOpenGround = ({ pockets }, parts) => parts
.map((part) => ({ ...part, open: pockets.map((pocket) => overlapOf(part.shape, pocket.shape)).filter(isShape) }));
function strikeOf(room) {
const { parts, left, seconds } = room.own?.strike ?? {};
return parts && !room.over ? { parts: onOpenGround(room, parts), left, seconds } : null;
}
function windOf(room) {
const { parts, left, seconds, past = Infinity } = room.own?.strike ?? {};
return { wind: parts ? 1 - left / seconds : 0, past };
}
const partAt = (parts, point) => parts.find(({ open }) => open.some((piece) => holds(piece, point)));
function blow(room, parts) {
room.events.push({ type: 'strike', parts });
if (room.dash || room.grace > 0) return;
for (const who of ['hero', 'twin']) {
const body = room[who];
const part = body && partAt(parts, [body.x, body.y]);
if (!part) continue;
hurt(room, { by: 'strike', who, x: body.x - part.way[0], y: body.y - part.way[1] });
return;
}
}
const without = (now) => ({ ...now, parts: null, left: 0 });
const openParts = (room, parts) => onOpenGround(room, parts).filter(({ open }) => open.length);
function burn(room, now, seconds) {
const left = now.left - seconds;
if (room.hearts < now.hearts) return without(now);
if (left > ROUNDING) return { ...now, left };
const parts = openParts(room, now.parts);
if (!parts.length) return without(now);
blow(room, parts);
return { ...without(now), past: 0 };
}
function light(room, now, partsOf) {
const { every, warn } = planOf(room);
const parts = openParts(room, partsOf(room).filter(({ shape }) => isShape(shape)));
if (!parts.length) return { ...now, wait: every };
room.events.push({ type: 'warn', parts, seconds: warn });
return { ...now, wait: every, parts, left: warn, seconds: warn, hearts: room.hearts };
}
function stepStrike(room, seconds, partsOf) {
const was = room.own.strike;
const isFree = !room.dash && room.grace <= 0;
const now = { ...was, wait: isFree ? was.wait - seconds : was.wait, past: was.past + seconds };
let next = now;
if (was.parts) next = burn(room, now, seconds);
else if (isFree && now.wait <= ROUNDING) next = light(room, now, partsOf);
room.own = { ...room.own, strike: next };
}
function stripOf({ shape }, { at, way, width }) {
const lineAt = (aside) => {
const from = [at[0] - way[1] * aside, at[1] + way[0] * aside];
return { from, to: [from[0] + way[0], from[1] + way[1]] };
};
return halfOf(halfOf(shape, lineAt(-width / 2), 1), lineAt(width / 2), -1);
}
function beyondOf({ shape }, { at, into }) {
return halfOf(shape, { from: at, to: [at[0] + into[1], at[1] - into[0]] }, 1);
}
Object.assign($out, { partAt });
},
'src/twists/view/boss.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawPart, bossLook, bodySpring, bossShown, withBoss });
const { loadAgain } = $need('src/again.js');
const { sizeOf } = $need('src/core/room.js');
const { createSpring, follow } = $need('src/view/cast/springs.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const { TURN, paint, traceShape, line } = $need('src/view/room/trace.js');
const { bossIn } = $need('src/twists/boss/boss.js');
const { numberLists, numbers } = $need('src/twists/numbers.js');
const { inTurn } = $need('src/twists/view/in-turn.js');
const { createMemory } = $need('src/twists/view/signs.js');
const FOLDER = new URL('../../../assets/bosses/', $here);
const HIGH = 2.9;
const SPIDER_WIDE = 4.2;
const PAD = 14;
const FIRM = 0.82;
const BREATH = { deep: 0.022, rate: 2.4 };
const EYE = { dim: '#5a1c2a', bright: '#ff7a7a', halo: 0.2, haloAlpha: 0.45, core: 0.42 };
const DISC_STEPS = 12;
const mirrorOf = (points, wide) => points.map(([left, top]) => [wide - left, top]).reverse();
const bothSides = (points, wide) => [...points, ...mirrorOf(points, wide)];
const discOf = (text) => {
const [left, top, radius] = numbers(text);
return Array.from({ length: DISC_STEPS }, (_, i) => {
const angle = (i / DISC_STEPS) * TURN;
return [left + Math.cos(angle) * radius, top + Math.sin(angle) * radius];
});
};
const boxOf = (text) => {
const [left, top, right, low] = numbers(text);
return [[left, top], [right, top], [right, low], [left, low]];
};
const PICTURES = {
keeper: {
sector: 0, size: numbers('232 320'),
side: numberLists('116 1, 170 14, 214 85, 231 125, 231 170, 212 232, 170 295, 130 319'),
eyes: (wide) => {
const left = discOf('63 147 18');
return [left, mirrorOf(left, wide)];
},
},
jaws: {
sector: 1, size: numbers('254 320'), halves: 2,
side: numberLists('165 1, 232 58, 254 170, 232 250, 165 318'),
eyes: (wide) => {
const left = numberLists('62 137, 86 147, 85 154, 71 156, 63 148');
return [left, mirrorOf(left, wide)];
},
},
tower: {
sector: 2, size: numbers('220 320'),
side: numberLists('110 1, 195 22, 214 190, 195 295, 110 319'),
eyes: (wide) => {
const left = numberLists('36 135, 85 144, 83 149, 41 141');
return [left, mirrorOf(left, wide)];
},
},
moth: {
sector: 3, size: numbers('320 307'),
side: numberLists('160 30, 215 1, 318 1, 285 140, 265 192, 290 236, 225 306, 160 285'),
eyes: (wide) => {
const left = numberLists('72 132, 86 140, 101 147, 116 146, 130 150, 128 153, 112 152, 96 153, 83 147');
return [left, mirrorOf(left, wide)];
},
},
train: {
sector: 4, size: numbers('222 320'),
side: numberLists('111 1, 175 30, 215 65, 218 245, 190 292, 111 319'),
eyes: () => ['32 77 45 99', '59 77 78 99', '84 77 104 99', '118 77 138 99', '144 77 164 99', '177 77 190 99'].map(boxOf),
},
spider: {
sector: 5, size: numbers('320 249'), firm: 0.55,
side: numberLists('160 80, 280 1, 319 130, 295 245, 240 165, 160 175'),
eyes: () => [discOf('160 101 18')],
},
};
function measure(name) {
const { size: [wide, tall], side, eyes, sector, firm = FIRM, halves = 1 } = PICTURES[name];
const unit = name === 'spider' ? SPIDER_WIDE / wide : HIGH / tall;
const place = ([left, top]) => [(left - wide / 2) * unit, (top - tall / 2) * unit];
return {
firm, unit, colour: sectorColour(sector), high: (tall + 2 * PAD) * unit, wide: (wide + 2 * PAD * halves) * unit,
outline: bothSides(side, wide).map(place), eyes: eyes(wide).map((eye) => eye.map(place)),
};
}
function inPicture(ctx, rig, draw) {
const unit = 1 / sizeOf(rig.foe);
const breath = rig.calm ? 0 : BREATH.deep * Math.sin(rig.time * BREATH.rate);
ctx.save();
ctx.scale(unit * (1 - breath), unit * (1 + breath));
draw();
ctx.restore();
}
const towards = (points, share) => {
const middle = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
return points.map((point) => point.map((value, axis) => middle[axis] + (value - middle[axis]) * share));
};
function drawBright(ctx, eye, alpha) {
traceShape(ctx, eye);
line(ctx, { colour: COLOURS.red, width: EYE.halo, alpha: alpha * EYE.haloAlpha });
paint(ctx, EYE.bright, alpha);
traceShape(ctx, towards(eye, EYE.core));
paint(ctx, COLOURS.ink, alpha);
}
function drawDim(ctx, eye, alpha) {
traceShape(ctx, eye);
paint(ctx, EYE.dim, alpha);
}
const isHidden = ({ room, foe }) => room.spec.dark && foe.seen <= 0;
function showEyes(ctx, rig, eyes) {
const alpha = ctx.globalAlpha;
const drawEye = rig.states.shielded && !isHidden(rig) ? drawDim : drawBright;
inPicture(ctx, rig, () => {
for (const eye of eyes) drawEye(ctx, eye, alpha);
});
ctx.globalAlpha = alpha;
}
async function fetchPicture(name, place) {
const answer = await fetch(place(new URL(`${name}.webp`, FOLDER)));
if (!answer.ok) throw new Error(`The boss ${name} did not load: ${answer.status}`);
return createImageBitmap(await answer.blob());
}
const plainPicture = (ctx, { image, wide, high }) => ctx.drawImage(image, -wide / 2, -high / 2, wide, high);
function drawPart(ctx, { image, unit, wide, high }, [left, top, width, height]) {
ctx.drawImage(image, left, top, width, height, left * unit - wide / 2, top * unit - high / 2, width * unit, height * unit);
}
function createPicture(name) {
const kept = { image: null, asked: false };
const use = (image) => { Object.assign(kept, { image, asked: true }); };
const load = async () => {
if (kept.asked || !globalThis.createImageBitmap) return;
kept.asked = true;
try {
use(await loadAgain((place) => fetchPicture(name, place)));
} catch (error) {
kept.asked = false;
console.warn(error);
}
};
return { kept, use, load };
}
function outlineOf(rig, { outline, firm }) {
const unit = firm / sizeOf(rig.foe);
return outline.map(([left, top]) => [left * unit, top * unit]);
}
const traceBody = (ctx, rig, { outline }) => inPicture(ctx, rig, () => traceShape(ctx, outline));
function flash(ctx, rig, shapes) {
traceBody(ctx, rig, shapes);
ctx.fill();
}
const sameEyes = (rig, eyes) => eyes;
function bossLook(name, { draw = plainPicture, eyes = sameEyes } = {}) {
const shapes = measure(name);
const picture = createPicture(name);
const { high, wide, unit, colour } = shapes;
return {
name, colour, load: picture.load, use: picture.use, ready: () => picture.kept.image !== null,
trace: (ctx, rig) => traceBody(ctx, rig, shapes),
outline: (rig) => outlineOf(rig, shapes),
wear: (ctx, rig) => inPicture(ctx, rig, () => draw(ctx, { image: picture.kept.image, rig, unit, wide, high })),
flash: (ctx, rig) => flash(ctx, rig, shapes),
face: {
top: shapes.eyes[0][0][1] / HIGH, size: 1, hole: false,
eyes: (ctx, rig) => showEyes(ctx, rig, eyes(rig, shapes.eyes)),
},
};
}
function bodySpring(goalOf, motion) {
const memoryOf = createMemory((rig) => ({ time: rig.time, spring: createSpring(goalOf(rig)) }));
return (rig) => {
const { spring, time } = memoryOf(rig);
memoryOf(rig).time = rig.time;
const goal = goalOf(rig);
if (rig.calm) return Object.assign(spring, { value: goal, speed: 0 }).value;
return follow(spring, goal, { ...motion, seconds: rig.time - time });
};
}
function bossShown({ bodies }, room) {
const body = bodies.foes.get(bossIn(room));
return !body || body.arriving() ? null : body.pose().shown;
}
const LANDING = { seconds: 0.35, low: 1.2, flat: 0.36, from: 1.2, grow: 1.6, width: 0.1 };
function drawLanding(pen, foe) {
const done = pen.bodies.foes.get(foe).landed() / LANDING.seconds;
if (done < 0 || done >= 1) return;
const radius = LANDING.from + LANDING.grow * (1 - (1 - done) ** 2);
pen.ctx.beginPath();
pen.ctx.ellipse(foe.x, foe.y + LANDING.low, radius, radius * LANDING.flat, 0, 0, TURN);
line(pen.ctx, { colour: COLOURS.ink, width: LANDING.width, alpha: 1 - done });
}
function drawArrival(pen, room) {
if (pen.calm) return;
for (const foe of room.foes) if (foe.boss) drawLanding(pen, foe);
}
const NOTE = { from: 98, to: 49, seconds: 0.7, type: 'triangle', volume: 0.22, delay: 0.7 };
const END = {
stop: 0.05, stops: numbers('0.07 0.15'), kick: 9, quiet: 0.15, size: 1.1,
ring: { radius: 4, seconds: 0.45, colour: COLOURS.ink, width: 0.12 },
sparks: { count: 28, speed: 18, life: 0.6, size: 0.18 },
glints: { count: 8, speed: 11, colour: COLOURS.ink },
boom: { seconds: 0.9, volume: 0.6, highpass: 40, lowpass: 3000, to: 90 },
toll: { seconds: 0.9, type: 'sawtooth', volume: 0.14, to: 41 },
low: 110,
reach: { up: 2.4, down: 2.4, side: 2.4 },
};
const ENDS = { one: { flees: 'FLEES', down: 'IS DOWN' }, many: { flees: 'FLEE', down: 'ARE DOWN' } };
function sayDown({ scene, at }, { title, many }) {
const { flees, down } = many ? ENDS.many : ENDS.one;
scene.say(at, { text: `${title} ${scene.layer.last ? down : flees}`, size: END.size, reach: END.reach, rank: Infinity });
}
function startEnd(scene, { x, y }, words) {
const { effects, sound, colour } = scene;
const down = { scene, at: [x, y], age: 0, quiet: 0, stopped: 0, told: false };
effects.freeze(END.stop);
effects.kick([0, 1], END.kick);
effects.burst(down.at, END.sparks.count, { ...END.sparks, colour });
effects.burst(down.at, END.glints.count, END.glints);
effects.ring(down.at, END.ring);
sound.noise(END.boom);
sound.tone(END.low, END.toll);
sayDown(down, words);
return down;
}
function stopAgain(down) {
const next = END.stops[down.stopped];
if (next === undefined || down.age < next) return;
down.stopped += 1;
if (!down.scene.calm) down.scene.effects.freeze(END.stop);
}
function stepEnd({ down }, room, { seconds, words }) {
if (!down) return;
down.age += seconds;
down.quiet += seconds;
stopAgain(down);
if (down.told || room.foes.length || down.quiet < END.quiet) return;
down.told = true;
sayDown(down, words);
}
function hearBoss(memory, scene, { event, words }) {
if (event.type === 'enter') scene.sound.tone(NOTE.from, NOTE);
if (event.type !== 'burst') return;
if (event.boss) memory.down = startEnd(scene, event, words);
else if (memory.down) memory.down.quiet = 0;
}
function withBoss(view, words) {
const memoryOf = createMemory(() => ({ down: null }));
return inTurn(view, {
step: (room, seconds) => stepEnd(memoryOf(room), room, { seconds, words }),
floor: (pen, { room }) => drawArrival(pen, room),
hear: (scene, event) => hearBoss(memoryOf(scene.layer.room), scene, { event, words }),
});
}
},
'src/twists/numbers.js': ($out, $need, $part, $here) => {
const numbers = (text) => text.split(' ').map(Number);
const numberLists = (text) => text.split(', ').map((part) => numbers(part));
Object.assign($out, { numbers, numberLists });
},
'src/twists/boss/boss.js': ($out, $need, $part, $here) => {
Object.assign($out, { bossOf });
const { keepOff } = $need('src/twists/flight.js');
const { createStrike, partAt, stepStrike, strikeOf, stripOf } = $need('src/twists/strike.js');
const LANE = 2.6;
const KEEPS_OFF = 2.4;
const OPEN_NOW = { one: 'IT IS OPEN. SQUEEZE IT.', many: 'THEY ARE OPEN. SQUEEZE THEM.' };
const LEAVE = 'LEAVE THE RED GROUND';
const nothing = () => {};
const never = () => false;
const bossIn = ({ foes }) => foes.find((foe) => foe.boss);
const heroAt = ({ hero }) => [hero.x, hero.y];
const laneOf = (room, way) => [{ shape: stripOf(room, { at: heroAt(room), way, width: LANE }), way }];
const isInRed = (room) => Boolean(partAt(strikeOf(room)?.parts ?? [], heroAt(room)));
function enter(room) {
if (room.own.entered) return;
room.own = { ...room.own, entered: true };
room.events.push({ type: 'enter' });
}
function leaveBodies(room, seconds) {
const boss = bossIn(room);
if (!boss || room.dash) return;
for (const body of [room.hero, room.twin]) if (body) keepOff(boss, [body.x, body.y], { far: KEEPS_OFF, seconds });
}
function bossOf(twist, bossRule) {
const { name, words, partsOf, opens = () => true, state = nothing, step = nothing, advice = nothing, isDriven = never, ...hooks } = bossRule;
const isOpen = (room, foe) => twist.opens(room, foe) && (!foe.boss || opens(room, foe));
const openNow = (room) => (bossIn(room) && isOpen(room, bossIn(room)) ? OPEN_NOW[room.twist.words.many ? 'many' : 'one'] : null);
return {
...twist, ...hooks, name, words,
advice: (room) => (isInRed(room) ? LEAVE : advice(room) ?? openNow(room)),
create: (room) => ({ ...twist.create(room), ...state(room), strike: createStrike(room), entered: false }),
step(room, seconds) {
enter(room);
twist.step(room, seconds);
if (!isDriven(room)) leaveBodies(room, seconds);
step(room, seconds);
if (bossIn(room)) stepStrike(room, seconds, partsOf);
else room.own = { ...room.own, strike: createStrike(room) };
},
opens: isOpen,
};
}
Object.assign($out, { bossIn, heroAt, laneOf });
},
'src/twists/turn.js': ($out, $need, $part, $here) => {
const turnRuns = ({ dash, fuse }) => Boolean(dash) || fuse > 0;
Object.assign($out, { turnRuns });
},
};
