import { areaOf, rimPoint } from '../../core/geometry.js';
import { closestPass, previewAim } from '../../core/room.js';
import { GHOST_IDLE, GHOST_LINE } from './numbers.js';

const clearanceOf = (room, path) => Math.min(...room.foes.map((foe) => closestPass(room, path, foe)));

const pointOf = ({ from, dir, length }) => [
  from[0] + dir[0] * length * GHOST_LINE.reach, from[1] + dir[1] * length * GHOST_LINE.reach,
];

function rate(room, goal) {
  const preview = previewAim(room, goal);
  if (!preview) return null;
  const [path] = preview.paths;
  const gain = preview.gains.reduce((sum, shape) => sum + areaOf(shape), 0) / room.total;
  const short = Math.min(0, clearanceOf(room, path) - GHOST_LINE.clear);
  return { path, target: pointOf(path), score: short || preview.bursts.length + gain };
}

function bestCut(room) {
  const { length } = room.rim;
  const goals = Array.from({ length: GHOST_LINE.goals }, (_, i) => rimPoint(room.rim, (i / GHOST_LINE.goals) * length));
  const cuts = goals.map((goal) => rate(room, goal)).filter(Boolean);
  return cuts.reduce((best, cut) => (best && best.score >= cut.score ? best : cut), null);
}

export function stepGhost(layer) {
  const { room } = layer;
  if (room.over || (layer.presses > 0 && layer.idle <= GHOST_IDLE)) {
    layer.ghost = null;
  } else if (!layer.ghost || clearanceOf(room, layer.ghost.path) < GHOST_LINE.held) {
    layer.ghost = bestCut(room);
  }
}
