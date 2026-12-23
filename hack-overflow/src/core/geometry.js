
const PARALLEL = 1e-9;
const EDGE_SLACK = 1e-6;
const SHORT_EDGE = 1e-6;
const WALL_SLACK = 0.02;
const NO_SPAN = 1e-9;
const UNREACHED = 1e9;
const FAR_NUDGE = 0.01;
const FULL_TURN = Math.PI * 2;
const TOP = -Math.PI / 2;

export const edgesOf = (shape) => shape.map((from, i) => [from, shape[(i + 1) % shape.length]]);
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const between = (from, to, part) => [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];

export function ngon(sides, radii, turn = TOP) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = turn + (i / sides) * FULL_TURN;
    return [Math.cos(angle) * radii[0], Math.sin(angle) * radii[1]];
  });
}

export function box(width, height) {
  const [right, bottom] = [width / 2, height / 2];
  return [[-right, -bottom], [right, -bottom], [right, bottom], [-right, bottom]];
}

export function areaOf(shape) {
  let twice = 0;
  for (const [from, to] of edgesOf(shape)) twice += from[0] * to[1] - to[0] * from[1];
  return Math.abs(twice) / 2;
}

export function centerOf(shape) {
  const sum = [0, 0];
  for (const corner of shape) {
    sum[0] += corner[0];
    sum[1] += corner[1];
  }
  return [sum[0] / shape.length, sum[1] / shape.length];
}

export function distance(first, second) {
  return Math.hypot(second[0] - first[0], second[1] - first[1]);
}

export function sideOf({ from, to }, point) {
  return (to[0] - from[0]) * (point[1] - from[1]) - (to[1] - from[1]) * (point[0] - from[0]);
}

export function halfOf(shape, line, sign) {
  const part = [];
  for (const [from, to] of edgesOf(shape)) {
    const here = sideOf(line, from) * sign;
    const next = sideOf(line, to) * sign;
    if (here >= 0) part.push(from);
    const crosses = (here > 0 && next < 0) || (here < 0 && next > 0);
    if (crosses) part.push(between(from, to, here / (here - next)));
  }
  return part;
}

function hitDistance(origin, direction, [from, to]) {
  const [ex, ey] = [to[0] - from[0], to[1] - from[1]];
  const spread = direction[0] * ey - direction[1] * ex;
  if (Math.abs(spread) < PARALLEL) return 0;
  const [ox, oy] = [from[0] - origin[0], from[1] - origin[1]];
  const onEdge = (ox * direction[1] - oy * direction[0]) / spread;
  const within = onEdge >= -EDGE_SLACK && onEdge <= 1 + EDGE_SLACK;
  return within ? (ox * ey - oy * ex) / spread : 0;
}

export function reach(shape, origin, direction) {
  let best = 0;
  for (const edge of edgesOf(shape)) {
    const found = hitDistance(origin, direction, edge);
    if (found > best) best = found;
  }
  return best;
}

export function holds(shape, point) {
  const center = centerOf(shape);
  return edgesOf(shape).every(([from, to]) => {
    const length = distance(from, to);
    if (length <= SHORT_EDGE) return true;
    const line = { from, to };
    return sideOf(line, point) * Math.sign(sideOf(line, center)) >= -WALL_SLACK * length;
  });
}

function footOn(point, from, to) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const span = dx * dx + dy * dy || NO_SPAN;
  const part = clamp01(((point[0] - from[0]) * dx + (point[1] - from[1]) * dy) / span);
  return { part, gap: Math.hypot(point[0] - from[0] - dx * part, point[1] - from[1] - dy * part) };
}

export function segmentDistance(point, line) {
  return footOn(point, line.from, line.to).gap;
}

export function rimOf(shape) {
  let length = 0;
  const marks = [0];
  for (const [from, to] of edgesOf(shape)) {
    length += distance(from, to);
    marks.push(length);
  }
  return { shape, marks, length };
}

export function rimPoint({ shape, marks, length }, along) {
  const wrapped = ((along % length) + length) % length;
  let i = 0;
  while (marks[i + 1] < wrapped) i += 1;
  const [from, to] = [shape[i], shape[(i + 1) % shape.length]];
  const point = between(from, to, (wrapped - marks[i]) / (marks[i + 1] - marks[i]));
  return [...point, Math.atan2(to[1] - from[1], to[0] - from[0])];
}

export function rimPosition({ shape, marks }, point) {
  let best = UNREACHED;
  let along = 0;
  edgesOf(shape).forEach(([from, to], i) => {
    const { part, gap } = footOn(point, from, to);
    if (gap < best) {
      best = gap;
      along = marks[i] + distance(from, to) * part;
    }
  });
  return along;
}

export function farPoint(shape, point) {
  const center = centerOf(shape);
  const length = distance(point, center);
  const way = [(center[0] - point[0]) / length, (center[1] - point[1]) / length];
  const inside = [point[0] + way[0] * FAR_NUDGE, point[1] + way[1] * FAR_NUDGE];
  const span = reach(shape, inside, way) + FAR_NUDGE;
  return [point[0] + way[0] * span, point[1] + way[1] * span];
}
