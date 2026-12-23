import { BOARD_FRAME } from '../core/board.js';
import { wordsFor } from './device.js';
import { COLOURS } from './palette.js';
import { createRoomView } from './room-view.js';
import { createGroup, createStill } from './scene/board-blend.js';
import { createBoard } from './scene/board.js';
import { hearEvent } from './scene/hear.js';
import { createHud } from './scene/hud.js';
import { darken, dimBoard, drawLayers } from './scene/layers.js';
import { createLegend } from './scene/legend.js';
import { boxOf } from './scene/pen.js';
import { cameraOf, createSafeAreas, passedOf, restOf, zoomOf } from './scene/screen.js';
import { createWords, drawGhostLine } from './scene/words.js';
const BOARD_OUT = 3;
function step(scene, seconds, state) {
const simulated = scene.kit.effects.step(seconds);
scene.view.step(simulated, state);
scene.board.step(seconds, state);
scene.hud.step(seconds, state);
scene.legend.step(seconds, state);
scene.words.step(seconds);
scene.time += seconds;
scene.kernel.age += seconds;
if (scene.refused) scene.refused.age += seconds;
if (state.flight) scene.flight = state.flight;
scene.rest = state.mode === 'lock' ? scene.rest + seconds : 0;
return simulated;
}
function edgesOf(scene) {
const safe = scene.safe();
const { width, height } = scene.kit.stage.size;
const [left, right] = [safe.left, width - safe.right];
return { left, right, top: safe.top, bottom: height - safe.bottom, middle: (left + right) / 2 };
}
function penOf(scene, state) {
const { stage, calm } = scene.kit;
return {
stage, calm, state, ctx: stage.ctx, view: scene.view, say: scene.say,
time: calm ? 0 : scene.time, refused: scene.refused, kernel: scene.kernel, group: scene.group,
zoom: zoomOf(scene), passed: (outer, inner) => passedOf(scene, outer, inner), edges: edgesOf(scene), roomBox: null,
restOf: (layer) => restOf(scene, layer), lightOf: (id) => scene.board.lightOf(id, state),
};
}
function clear({ stage, ctx }) {
stage.usePixels();
if (stage.world) {
ctx.clearRect(0, 0, stage.size.width, stage.size.height);
return;
}
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(0, 0, stage.size.width, stage.size.height);
}
function isSecret({ newcomer, run, flight }) {
return newcomer && Boolean(run) && ![flight?.from.view, flight?.to.view].includes('board');
}
function showsBoard({ stage, state, passed }) {
if (isSecret(state)) return false;
if (!state.run) return true;
if (stage.world && passed(null, state.run.layers[0]) >= 1) return false;
return stage.camera.s * state.run.layers[0].frame.k < stage.size.width / BOARD_OUT;
}
function roomBoxOf({ stage, state }) {
if (state.mode !== 'room') return null;
const { frame, room } = state.run.layers.at(-1);
return boxOf(stage, frame, room.shape);
}
function settled(state) {
const { flight } = state;
return Object.create(state, { flight: { value: { ...flight, elapsed: flight.seconds } } });
}
function paintBoard(scene, pen) {
pen.showsBoard = showsBoard(pen);
if (!pen.showsBoard) return;
pen.stage.useFrame(BOARD_FRAME);
pen.solved = scene.board.solvedIn(pen.state);
scene.board.draw(pen);
dimBoard(pen);
}
function paintVeil(scene, pen) {
const { veil } = pen.stage;
if (veil === 1) return;
darken(pen, 1 - veil);
scene.hud.drawTitle(pen);
}
function paintFrame(scene, state) {
const { stage, effects } = scene.kit;
stage.camera = cameraOf(scene, state);
stage.shift = effects.shift();
const pen = penOf(scene, state);
clear(pen);
paintBoard(scene, pen);
drawLayers(pen);
effects.draw(stage);
pen.roomBox = roomBoxOf(pen);
drawGhostLine(pen);
scene.hud.draw(pen);
scene.legend.draw(pen);
scene.words.draw(pen);
effects.drawLight(stage);
paintVeil(scene, pen);
stage.world?.draw(pen);
}
function draw(scene, state) {
const fading = scene.kit.calm ? state.flight : null;
scene.still.keep(fading);
paintFrame(scene, fading ? settled(state) : state);
scene.still.lay(fading);
}
export function createScene(kit) {
const scene = {
kit, view: createRoomView(kit), safe: createSafeAreas(kit), board: createBoard(kit.calm), hud: createHud(kit.calm),
legend: createLegend(kit.calm), say: wordsFor(kit.win),
group: createGroup(kit), still: createStill(kit), words: createWords(kit.calm),
time: 0, flight: null, rest: 0, cleared: null, refused: null, kernel: { hidden: false, age: Infinity },
};
return {
step: (seconds, state) => step(scene, seconds, state),
animate: (seconds, state) => scene.view.animate(seconds, state),
hear: (event, state) => hearEvent(scene, event, state),
draw: (state) => draw(scene, state),
bodiesOf: scene.view.bodiesOf,
pointAt: (pixel, state) => kit.stage.pointIn(state.inputFrame, pixel),
};
}
