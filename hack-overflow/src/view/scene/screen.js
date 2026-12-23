import { roomById } from '../../core/levels.js';
import { boardCamera, flightCamera, inSafeArea, targetCamera, viewSize } from '../camera.js';

const SIDES = ['top', 'right', 'bottom', 'left'];

function readSafe({ win, root }) {
  const style = win.getComputedStyle(root);
  const inset = (side) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
  return Object.fromEntries(SIDES.map((side) => [side, inset(side)]));
}

export function createSafeAreas(kit) {
  const held = { key: '', safe: null };
  return () => {
    const { width, height } = kit.stage.size;
    const key = `${width}x${height}`;
    if (key !== held.key) Object.assign(held, { key, safe: readSafe(kit) });
    return held.safe;
  };
}

function lockTarget(scene, state) {
  if (scene.landing) return scene.landing;
  const room = roomById(state.board.here);
  return { view: 'spot', frame: { x: room.x, y: room.y, k: room.k }, at: [0, 0] };
}

function roomTarget({ run }) {
  const { frame, room } = run.layers.at(-1);
  return { view: 'layer', frame, shape: room.shape };
}

const CAMERAS = {
  room: (_, state, size) => targetCamera(roomTarget(state), size),
  flight: (_, state, size) => flightCamera(state.flight, size),
  lock: (scene, state, size) => targetCamera(lockTarget(scene, state), size),
};

export function cameraOf(scene, state) {
  const safe = scene.safe();
  const size = viewSize(scene.kit.stage.size, safe);
  const camera = CAMERAS[state.mode]?.(scene, state, size) ?? boardCamera(size);
  return inSafeArea(camera, safe);
}

export function zoomOf(scene) {
  const { stage } = scene.kit;
  return stage.camera.s / boardCamera(viewSize(stage.size, scene.safe())).s;
}
