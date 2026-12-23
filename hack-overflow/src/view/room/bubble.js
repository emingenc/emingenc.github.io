import { nearWalls } from '../cast/foe/press.js';
import { mix } from '../cast/springs.js';
import { TURN } from './trace.js';

const SOFT = { near: 1.6, firm: 8 };
const STEPS = 48;
const TOP = -TURN / 2 / 2;

export const bubbleOf = (foe, radius) => ({ at: [foe.x, foe.y], radius, walls: nearWalls(foe, radius * SOFT.near) });

export function reachOf({ radius, walls }, [dx, dy]) {
  let press = 1;
  for (const { normal, free } of walls) {
    const toward = -dx * normal[0] - dy * normal[1];
    if (toward > 0) press += ((toward * radius) / free) ** SOFT.firm;
  }
  return radius * press ** (-1 / SOFT.firm);
}

export function pointOf(bubble, turn) {
  const angle = TOP + turn * TURN;
  const way = [Math.cos(angle), Math.sin(angle)];
  const far = reachOf(bubble, way);
  return [bubble.at[0] + way[0] * far, bubble.at[1] + way[1] * far];
}

export function traceBubble(ctx, bubble, { from = 0, to = 1 } = {}) {
  const { at, radius, walls } = bubble;
  ctx.beginPath();
  if (!walls.length) {
    ctx.arc(at[0], at[1], radius, TOP + from * TURN, TOP + to * TURN);
    return;
  }
  const steps = Math.max(1, Math.ceil((to - from) * STEPS));
  for (let i = 0; i <= steps; i++) {
    const [left, top] = pointOf(bubble, mix(from, to, i / steps));
    if (i) ctx.lineTo(left, top);
    else ctx.moveTo(left, top);
  }
  if (to - from >= 1) ctx.closePath();
}
