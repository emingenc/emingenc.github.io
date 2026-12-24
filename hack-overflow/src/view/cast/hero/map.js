import { box, rimOf, rimPosition } from '../../../core/geometry.js';
import { createRoom } from '../../../core/room.js';
import { createWall, placeOn } from '../wall.js';
import { createHero } from './index.js';
export const STANCE = 0.35;
const FLOOR = { width: 6, height: 4 };
const FLAT = { shape: box(FLOOR.width, FLOOR.height), feet: [0, FLOOR.height / 2] };
const LOOK = { aside: 4, high: 4.6, rate: 0.6 };
const CHEER_SECONDS = 1.6;
const NO_AIM = { preview: null, cancel: false };
const BUILT = { steps: 30, rate: 60 };
function createLedge({ shape, feet }) {
const wall = createWall(rimOf(shape));
const stand = wall.standAt(rimPosition(rimOf(shape), feet), STANCE);
const lookAt = (aside) => placeOn(stand, [aside, LOOK.high]);
const [left, top] = lookAt(LOOK.aside);
const foe = { x: left, y: top, vx: 1, vy: 0 };
return { room: createRoom({ shape, start: feet, foes: [foe] }), lookAt };
}
function drawAt(body, feet, { ctx, at, size }) {
ctx.save();
ctx.translate(...at);
ctx.scale(size, size);
ctx.translate(-feet[0], -feet[1]);
body.draw({ ctx });
ctx.restore();
}
function createMood(calm, { room: { foes: [seen] }, lookAt }) {
const clock = { time: 0, cheer: 0 };
const sight = { calm, waits: false, aim: NO_AIM, hole: null, scarf: null, cheers: false };
return {
sight,
pass(seconds) {
if (!calm) clock.time += seconds;
clock.cheer -= seconds;
sight.cheers = clock.cheer > 0;
[seen.x, seen.y] = lookAt(LOOK.aside * Math.cos(clock.time * LOOK.rate));
},
cheer() {
clock.cheer = CHEER_SECONDS;
},
};
}
export function createMapHero(calm, ground = FLAT) {
const ledge = createLedge(ground);
const body = createHero(ledge.room, 'hero');
const { sight, pass, cheer } = createMood(calm, ledge);
const step = (seconds) => {
pass(seconds);
body.step(seconds, sight);
};
for (let i = 0; i < BUILT.steps; i += 1) step(1 / BUILT.rate);
return {
step,
wear(scarf) {
sight.scarf = scarf;
body.step(0, sight);
},
cheer,
pose: body.pose,
draw: (ctx, { at, size }) => drawAt(body, ground.feet, { ctx, at, size }),
};
}
