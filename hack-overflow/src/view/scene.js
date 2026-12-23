import { BOARD_FRAME } from '../core/board.js';
import { COLOURS } from './palette.js';
import { createRoomView } from './room-view.js';
import { drawBoard } from './scene/board.js';
import { hearEvent } from './scene/hear.js';
import { drawHud } from './scene/hud.js';
import { dimBoard, drawLayers } from './scene/layers.js';
import { boxOf } from './scene/pen.js';
import { cameraOf, createSafeAreas, zoomOf } from './scene/screen.js';
import { createTraces } from './scene/traces.js';
import { drawBanner, drawGhostLine, drawHint } from './scene/words.js';

const BOARD_OUT = 3;

function step(scene, seconds, state) {
  const simulated = scene.kit.effects.step(seconds);
  scene.view.step(simulated, state);
  scene.time += seconds;
  scene.kernel.age += seconds;
  if (scene.refused) scene.refused.age += seconds;
  if (state.flight) scene.landing = state.flight.to;
  return simulated;
}

function edgesOf(scene) {
  const safe = scene.safe();
  const { width, height } = scene.kit.stage.size;
  const [left, right] = [safe.left, width - safe.right];
  return { left, right, top: safe.top, bottom: height - safe.bottom, middle: (left + right) / 2 };
}

function penOf(scene, state) {
  const { stage, sprites, calm } = scene.kit;
  return {
    stage, sprites, calm, state, ctx: stage.ctx, view: scene.view,
    time: calm ? 0 : scene.time, refused: scene.refused, kernel: scene.kernel,
    zoom: zoomOf(scene), edges: edgesOf(scene), roomBox: null,
  };
}

function clear({ stage, ctx }) {
  stage.usePixels();
  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(0, 0, stage.size.width, stage.size.height);
}

const isSecret = (state) => state.newcomer && state.mode !== 'board' && state.flight?.kind !== 'out';

function showsBoard({ stage, state }) {
  if (isSecret(state)) return false;
  if (!state.run) return true;
  return stage.camera.s * state.run.layers[0].frame.k < stage.size.width / BOARD_OUT;
}

function roomBoxOf({ stage, state }) {
  if (state.mode !== 'room') return null;
  const { frame, room } = state.run.layers.at(-1);
  return boxOf(stage, frame, room.shape);
}

function draw(scene, state) {
  const { stage, effects } = scene.kit;
  stage.camera = cameraOf(scene, state);
  stage.shift = effects.shift();
  const pen = penOf(scene, state);
  clear(pen);
  if (showsBoard(pen)) {
    stage.useFrame(BOARD_FRAME);
    scene.traces(pen);
    drawBoard(pen);
    dimBoard(pen);
  }
  drawLayers(pen);
  effects.draw(stage);
  pen.roomBox = roomBoxOf(pen);
  drawGhostLine(pen);
  drawHud(pen);
  if (!drawBanner(pen)) drawHint(pen);
}

export function createScene(kit) {
  const scene = {
    kit, view: createRoomView(kit), safe: createSafeAreas(kit), traces: createTraces(kit.win),
    time: 0, landing: null, cleared: null, refused: null, kernel: { hidden: false, age: Infinity },
  };
  return {
    step: (seconds, state) => step(scene, seconds, state),
    hear: (event, state) => hearEvent(scene, event, state),
    draw: (state) => draw(scene, state),
    pointAt: (pixel, state) => kit.stage.pointIn(state.inputFrame, pixel),
  };
}
