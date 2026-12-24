import { createRoom, previewAim, startDash, stepRoom } from '../../core/room.js';
import { POWER_NAMES } from '../../core/room/powers.js';
import { createEffects } from '../../view/effects.js';
import { COLOURS, sectorColour } from '../../view/palette.js';
import { createRoomView } from '../../view/room-view.js';
import { createSound } from '../../view/sound.js';
import { cameraOn } from '../../view/stage.js';
import { SHAPE, TAKES } from './takes.js';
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
export function fillBox(ctx, box, alpha) {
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
export function createDemo(kit) {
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
