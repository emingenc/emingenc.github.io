
const FULL_TURN = Math.PI * 2;
const SMOOTH = 3;

export const hold = (value, least, most) => Math.max(least, Math.min(most, value));

export const mix = (from, to, done) => from + (to - from) * done;

export const mixPoint = (from, to, done) => [mix(from[0], to[0], done), mix(from[1], to[1], done)];

export function smooth(done) {
  const part = hold(done, 0, 1);
  return part * part * (SMOOTH - 2 * part);
}

export const nearestTurn = (angle, goal) => goal + Math.round((angle - goal) / FULL_TURN) * FULL_TURN;

export const createSpring = (value = 0) => ({ value, speed: 0 });

function settle({ gap, speed }, rate, seconds) {
  const push = speed + rate * gap;
  const fade = Math.exp(-rate * seconds);
  return { gap: (gap + push * seconds) * fade, speed: (speed - rate * push * seconds) * fade };
}

function swing({ gap, speed }, { rate, damping }, seconds) {
  const beat = rate * Math.sqrt(1 - damping * damping);
  const push = (speed + damping * rate * gap) / beat;
  const fade = Math.exp(-damping * rate * seconds);
  const [cos, sin] = [Math.cos(beat * seconds), Math.sin(beat * seconds)];
  const next = (gap * cos + push * sin) * fade;
  return { gap: next, speed: fade * beat * (push * cos - gap * sin) - damping * rate * next };
}

export function follow(spring, goal, { rate, damping = 1, seconds }) {
  const now = { gap: spring.value - goal, speed: spring.speed };
  const next = damping < 1 ? swing(now, { rate, damping }, seconds) : settle(now, rate, seconds);
  spring.value = goal + next.gap;
  spring.speed = next.speed;
  return spring.value;
}
