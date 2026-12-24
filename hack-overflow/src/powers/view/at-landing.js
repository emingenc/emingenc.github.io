import { isSeen } from '../../core/room/aside.js';
const namedBy = (power) => ({ id, x: left, y: top }) => power.foes.includes(id) || (left === power.x && top === power.y);
const willLand = ({ hits }) => !hits.length;
const isInSight = (room, power) => room.foes.filter(namedBy(power)).every((foe) => isSeen(room, foe));
export const atLanding = (view) => ({
...view,
aim(pen, scene) {
const { room, preview } = scene;
if (willLand(preview) && isInSight(room, preview.power)) view.aim(pen, scene);
},
});
