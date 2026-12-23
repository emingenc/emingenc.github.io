import { segmentDistance } from '../../core/geometry.js';
const GHOST = { robe: 0.43, least: 0.1 };
export function widestLine({ foes }, from, to) {
const gaps = foes.map((foe) => segmentDistance([foe.x, foe.y], { from, to }));
return Math.max(GHOST.least, 2 * (Math.min(...gaps) - GHOST.robe));
}
