import { KERNEL } from '../core/levels.js';
import { useKinds } from '../view/cast/foe/kinds.js';
import { mix } from '../view/cast/springs.js';
import { createActs } from './acts.js';
import { createArt } from './art.js';
import { frameOf, wonShare, zoneOf, zonesInSight } from './frame.js';
import { createPainter } from './gl.js';
import { KINDS } from './kinds/index.js';
import { createPace } from './pace.js';
import { ZONES } from './zones.js';
const CHANGE = 0.6;
const FOLLOW = { hero: 9, won: 3 };
const LEAN = { hero: 0.03, sway: 0.007, across: 0.21, down: 0.16 };
const STILL = 3;
const DIMMED = 0.2;
const HIDDEN = 0.6;
function place(own, canvas) {
Object.assign(own.style, { position: 'fixed', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none' });
own.setAttribute('aria-hidden', 'true');
canvas.parentNode.insertBefore(own, canvas);
}
function fit(own, { width, height }, ratio) {
const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
if (own.width !== across || own.height !== down) Object.assign(own, { width: across, height: down });
}
function changePlace(world, seconds, zone) {
const { moods } = world;
if (moods.at(-1)?.zone !== zone) moods.push({ zone, alpha: world.calm || !moods.length ? 1 : 0 });
const newest = moods.at(-1);
newest.alpha = Math.min(1, newest.alpha + seconds / CHANGE);
if (newest.alpha === 1) moods.splice(0, moods.length - 1);
}
function heroOf({ state, stage }) {
if (state.mode === 'board' || !state.run) return null;
const { room, frame } = state.run.layers.at(-1);
return stage.pixelOf(frame, [room.hero.x, room.hero.y]);
}
function followHero(world, seconds, target) {
const { hero } = world;
if (!target || !hero) {
world.hero = target;
return;
}
const share = world.calm ? 1 : Math.min(1, seconds * FOLLOW.hero);
world.hero = hero.map((from, axis) => mix(from, target[axis], share));
}
function followGround(world, seconds, state) {
world.won = mix(world.won, wonShare(state), world.calm ? 1 : Math.min(1, seconds * FOLLOW.won));
}
function leanOf({ hero, calm, time }, { width, height }) {
if (calm) return [0, 0];
const [left, top] = hero ? [hero[0] / width - 1 / 2, hero[1] / height - 1 / 2] : [0, 0];
return [
left * LEAN.hero + Math.sin(time * LEAN.across) * LEAN.sway, top * LEAN.hero + Math.cos(time * LEAN.down) * LEAN.sway,
];
}
function keepArt({ art, moods }, state) {
const isHere = (place) => moods.some(({ zone }) => ZONES[zone] === place);
for (const place of ZONES) if (place.asleep && !isHere(place)) art.drop(place.asleep);
for (const { zone } of moods) art.ask(ZONES[zone].asleep ?? ZONES[zone].awake);
for (const { awake, asleep } of zonesInSight(state).map((zone) => ZONES[zone])) {
art.ask(awake);
if (asleep) art.bring(asleep);
}
}
function draw(world, pen) {
const { own, painter, art, pace } = world;
const { state, stage, calm } = pen;
if (world.hidden > HIDDEN) return;
changePlace(world, world.passed, zoneOf(state));
followHero(world, world.passed, heroOf(pen));
followGround(world, world.passed, state);
keepArt(world, state);
world.passed = 0;
fit(own, stage.size, pace.ratio());
const { width, height } = stage.size;
const shownOf = (zone) => {
const { awake, asleep } = ZONES[zone];
return { awake: art.shown(awake), asleep: asleep ? art.shown(asleep) : art.shown(awake) * DIMMED };
};
world.acts.stand(pen);
const { hero, moods, won, shown: { veil } } = world;
const view = { ...pen, timeOf: pen.view.timeOf, hero, moods, won, act: world.acts.look(), veil };
painter.draw(frameOf(view), {
time: calm ? STILL : world.time, lean: leanOf(world, stage.size), screen: [width, height], shownOf,
});
}
function step(world, seconds, state) {
world.time += seconds;
world.passed += seconds;
world.hidden = state.mode === 'lock' ? world.hidden + seconds : 0;
world.art.step(seconds);
world.pace.step(seconds);
world.shown = world.acts.step(seconds, state.mode);
return world.shown;
}
function hear(world, { type, sector }, { board }) {
if (world.calm) return;
if (type === 'sector-complete') world.acts.award(sector, board.here);
if (type === 'ending') world.acts.award(KERNEL.sector, KERNEL.id);
if (type === 'power-won') world.acts.yieldAward();
}
function stop({ own, acts }) {
own.remove();
acts.stop();
}
function worldOn({ own, painter, canvas }, { win, calm }) {
const art = createArt(painter, win);
const ready = (zone) => [ZONES[zone].awake, ZONES[zone].asleep].every((name) => !name || art.shown(name) > 0);
return {
own, painter, calm, art, acts: createActs({ win, canvas, ready }), pace: createPace(win), moods: [], hero: null,
won: 0, time: 0, passed: 0, hidden: 0, shown: { veil: 1, holds: false },
};
}
export async function createWorld({ win, calm, canvas, lost }) {
useKinds(KINDS);
const own = win.document.createElement('canvas');
let world = null;
own.addEventListener('webglcontextlost', () => {
if (world) stop(world);
lost();
}, { once: true });
const painter = await createPainter(own, win);
if (!painter) return null;
place(own, canvas);
world = worldOn({ own, painter, canvas }, { win, calm });
return {
step: (seconds, state) => step(world, seconds, state),
draw: (pen) => draw(world, pen),
open: world.acts.open,
hear: (event, state) => hear(world, event, state),
skip: world.acts.skip,
speaks: world.acts.speaks,
stop: () => stop(world),
};
}
