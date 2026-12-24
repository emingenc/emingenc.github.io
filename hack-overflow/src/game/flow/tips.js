import { wonPowers } from '../../core/growth.js';
import { countStars } from '../../core/skill.js';
import { recordChanged } from './board-state.js';
import { newsOf } from './hints.js';
const ALL_STARS = 3;
const KEYS = { echo: 'tip:echo', powers: 'tip:powers', stars: 'tip:stars' };
const missesStars = ({ locks }, earned) => Boolean(earned) && countStars(locks[earned.id].best) < ALL_STARS;
export function giveTip(flow, earned) {
const { state } = flow;
const { board, record } = state;
if (newsOf(state) || board.gift || board.next !== null) return;
const fits = {
echo: board.echo === 'new',
powers: state.power !== null && wonPowers(record).length > 1,
stars: missesStars(record, earned),
};
const tip = Object.keys(KEYS).find((name) => fits[name] && !record.told.includes(KEYS[name]));
if (!tip) return;
board.tip = tip;
record.told.push(KEYS[tip]);
recordChanged(flow);
}
