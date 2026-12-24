import { roomById } from '../../core/levels.js';
import { LOCK_COAST, boardCamera, flightCamera, inSafeArea, targetCamera, viewSize } from '../camera.js';
import { clamp } from './pen.js';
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
if (scene.flight) return scene.flight.to;
const room = roomById(state.board.here);
return { view: 'spot', frame: { x: room.x, y: room.y, k: room.k }, at: [0, 0] };
}
function lockCamera(scene, state, size) {
const { flight, rest } = scene;
const coasts = !scene.kit.calm && flight?.kind === 'lock' && rest < LOCK_COAST;
if (coasts) return flightCamera({ ...flight, elapsed: flight.seconds + rest }, size);
return targetCamera(lockTarget(scene, state), size);
}
const viewOf = (layer) => (
layer ? { view: 'layer', frame: layer.frame, shape: layer.room.shape, ground: layer.room.twist.ground } : { view: 'board' });
const CAMERAS = {
room: (_, { run }, size) => targetCamera(viewOf(run.layers.at(-1)), size),
flight: (scene, { flight }, size) => (scene.kit.calm ? targetCamera(flight.to, size) : flightCamera(flight, size)),
lock: lockCamera,
};
export function cameraOf(scene, state) {
const safe = scene.safe();
const size = viewSize(scene.kit.stage.size, safe);
const camera = CAMERAS[state.mode]?.(scene, state, size) ?? boardCamera(size);
return inSafeArea(camera, safe);
}
export function restOf(scene, layer) {
const safe = scene.safe();
return inSafeArea(targetCamera(viewOf(layer), viewSize(scene.kit.stage.size, safe)), safe);
}
export function zoomOf(scene) {
const { stage } = scene.kit;
return stage.camera.s / boardCamera(viewSize(stage.size, scene.safe())).s;
}
export function passedOf(scene, outer, inner) {
const { stage } = scene.kit;
const size = viewSize(stage.size, scene.safe());
const [from, to] = [outer, inner].map((layer) => targetCamera(viewOf(layer), size).s);
return clamp(Math.log(stage.camera.s / from) / Math.log(to / from));
}
