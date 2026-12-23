import { edgesOf, rimPoint, rimPosition } from '../../core/geometry.js';
import { unitOf } from './ways.js';

const LAPS = [-1, 0, 1];

function sideOf(shape) {
  let twice = 0;
  for (const [from, to] of edgesOf(shape)) twice += from[0] * to[1] - to[0] * from[1];
  return twice > 0 ? 1 : -1;
}

const inFirstLap = (along, length) => ((along % length) + length) % length;

function cornersBetween({ marks, length }, from, to) {
  const all = LAPS.flatMap((lap) => marks.slice(1).map((mark) => mark + lap * length));
  return all.filter((mark) => mark > from && mark < to);
}

function placesRound(rim, along, reach) {
  const place = inFirstLap(along, rim.length);
  const [from, to] = [place - reach, place + reach];
  return [from, ...cornersBetween(rim, from, to), to];
}

export function createWall(rim) {
  const side = sideOf(rim.shape);
  const pointAt = (along) => rimPoint(rim, along).slice(0, 2);
  return {
    length: rim.length,
    pointAt,
    placeOf: (point) => rimPosition(rim, point),
    stretch: (along, reach) => placesRound(rim, along, reach).map(pointAt),
    between(from, to) {
      const gap = inFirstLap(to - from, rim.length);
      return gap > rim.length / 2 ? gap - rim.length : gap;
    },
    standAt(along, half) {
      const [back, front] = [pointAt(along - half), pointAt(along + half)];
      const way = unitOf([front[0] - back[0], front[1] - back[1]]);
      const at = [(back[0] + front[0]) / 2, (back[1] + front[1]) / 2];
      return { at, way, up: [-way[1] * side, way[0] * side] };
    },
  };
}

export const placeOn = ({ at, way, up }, [along, high]) => [
  at[0] + way[0] * along + up[0] * high, at[1] + way[1] * along + up[1] * high,
];

export function seenFrom({ at, way, up }, point) {
  const [dx, dy] = [point[0] - at[0], point[1] - at[1]];
  return [dx * way[0] + dy * way[1], dx * up[0] + dy * up[1]];
}
