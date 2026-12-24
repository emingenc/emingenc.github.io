import { ROOMS } from './levels.js';
import { POWER_NAMES } from './room/powers.js';
const BOSS_ROOMS = ROOMS.filter(({ boss }) => boss).map(({ id }) => id);
export const giftOf = (id) => POWER_NAMES[BOSS_ROOMS.indexOf(id)];
export const wonPowers = ({ locks }) => BOSS_ROOMS.filter((id) => locks[id]?.clears > 0).map(giftOf);
export function wornPower(record) {
const won = wonPowers(record);
return won.includes(record.worn) ? record.worn : won.at(-1) ?? null;
}
export const growthOf = (record) => ({ won: wonPowers(record).length, worn: wornPower(record) });
export function nextPower(record) {
const won = wonPowers(record);
return won[(won.indexOf(wornPower(record)) + 1) % won.length];
}
