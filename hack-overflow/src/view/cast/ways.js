
export const wayTo = (from, to) => [to[0] - from[0], to[1] - from[1]];

export const moved = (point, way, far) => [point[0] + way[0] * far, point[1] + way[1] * far];

export const angleOf = ([dx, dy]) => Math.atan2(dy, dx);

export function turnWay([dx, dy], angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [dx * cos - dy * sin, dx * sin + dy * cos];
}

export const along = (way, axis) => way[0] * axis[0] + way[1] * axis[1];

export function unitOf(way, other = [1, 0]) {
  const length = Math.hypot(...way);
  return length > 0 ? [way[0] / length, way[1] / length] : other;
}
