import { centerOf, distance } from '../../core/geometry.js';
import { previewAim } from '../../core/room.js';
import { liveLayer } from './layers.js';
import { CANCEL_RADIUS, KEY_AIM } from './numbers.js';

export const isCancel = (room, point) => distance(point, [room.hero.x, room.hero.y]) < CANCEL_RADIUS;

function aimOf(room, target, before) {
  const near = isCancel(room, target);
  const cancel = near && Boolean(before?.preview || before?.cancel);
  const blind = near || room.dash || room.over;
  return { target, cancel, preview: blind ? null : previewAim(room, target) };
}

export function aimAt(state, point) {
  state.aim = point && state.mode === 'room' ? aimOf(liveLayer(state.run).room, point, state.aim) : null;
}

export function refreshAim(state) {
  if (state.aim) aimAt(state, state.aim.target);
}

export function turnAim({ state }, [wayX, wayY]) {
  const { room } = liveLayer(state.run);
  if (!state.aim) {
    aimAt(state, centerOf(room.shape));
    return;
  }
  const { x: heroX, y: heroY } = room.hero;
  const [targetX, targetY] = state.aim.target;
  const angle = Math.atan2(targetY - heroY, targetX - heroX) + (wayX + wayY) * KEY_AIM.turn;
  aimAt(state, [heroX + Math.cos(angle) * KEY_AIM.reach, heroY + Math.sin(angle) * KEY_AIM.reach]);
}
