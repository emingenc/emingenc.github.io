import { distance, holds, rimPoint, rimPosition } from '../core/geometry.js';
const FINGER = 0.6;
export const pressedOn = (isOn, out) => (room, press) => {
const place = rimPoint(room.rim, rimPosition(room.rim, press)).slice(0, 2);
const isNear = distance(place, press) <= FINGER + (holds(room.shape, press) ? 0 : out);
return isNear && isOn(room, place) ? place : null;
};
