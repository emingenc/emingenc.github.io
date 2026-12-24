import { COLOURS, powerColour } from '../../view/palette.js';
import { PAIR } from '../pair.js';
import { boltBetween, drawBolt } from './bolt.js';
import { playUse } from './use.js';
const GLOW = { left: 0.45, most: 0.16 };
const boltsOf = ({ foes }, use) => foes
.filter(({ id }) => use.foes.includes(id))
.map((foe) => boltBetween([use.x, use.y], [foe.x, foe.y]));
function strike({ marks, layer: { room } }, corners, colour) {
corners.slice(1).forEach((to, i) => marks.addBeam(room, { ...GLOW, from: corners[i], to, colour }));
}
export const PAIR_VIEW = {
aim({ ctx }, { room, preview: { power } }) {
for (const corners of boltsOf(room, power)) drawBolt(ctx, corners, COLOURS.ink);
},
hear(scene, event) {
playUse(scene, event, PAIR.words);
for (const corners of boltsOf(scene.layer.room, event)) strike(scene, corners, powerColour(event.name));
},
};
