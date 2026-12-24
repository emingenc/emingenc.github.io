import { foeColour } from '../../palette.js';
import { burstPoseOf, drawBurst, showsBurst, stepBurst } from './burst.js';
import { clothsOf, drawFoeBody, drawFoeEyes, drawIcon, drawSign } from './draw.js';
import { createRig, landedOf, poseOf, stepRig } from './rig.js';
import { breakingOf, hearStates } from './states.js';
const isGone = ({ room, foe, burst }) => burst !== null || !room.foes.includes(foe);
function step(rig, seconds, sight) {
if (!isGone(rig)) stepRig(rig, seconds, sight);
else if (rig.burst === null || showsBurst(rig)) stepBurst(rig, seconds, sight);
}
function pose(rig) {
if (rig.burst === null) return poseOf(rig);
return showsBurst(rig) ? burstPoseOf(rig) : null;
}
export function createFoe(room, foe) {
const rig = createRig(room, foe);
const rim = foeColour(foe.key);
const ink = { rim, clothAt: clothsOf(rim) };
return {
hear: (event) => hearStates(rig, event),
step: (seconds, sight) => step(rig, seconds, sight),
pose: () => pose(rig),
draw: ({ ctx }) => (rig.burst === null ? drawFoeBody(ctx, rig, ink) : drawBurst(ctx, rig, ink)),
drawEyes: ({ ctx }) => drawFoeEyes(ctx, rig),
isBurst: () => showsBurst(rig),
lunge: () => rig.states.lunge,
breaking: () => breakingOf(rig),
arriving: () => rig.drop > 0,
landed: () => landedOf(rig),
};
}
export function drawFoeIcon(ctx, look) {
drawIcon(ctx, look);
}
export function drawFoeSign(ctx, look) {
drawSign(ctx, look);
}
