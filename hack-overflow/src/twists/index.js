import { roomById } from '../core/levels.js';
import { useTwists } from '../core/room/twists.js';
import { bootPowers } from '../powers/index.js';
import { useSpider } from '../view/cast/actors.js';
import { useBosses } from '../view/cast/foe/kinds.js';
import { createSpider } from '../view/cast/spider/index.js';
import { useTwistViews } from '../view/room/twist-views.js';
const ZONES = [
() => import('./zones/archive.js'),
() => import('./zones/narrows.js'),
() => import('./zones/harbour.js'),
() => import('./zones/stepwell.js'),
() => import('./zones/night-line.js'),
() => import('./zones/kernel.js'),
];
export function usePlay({ twists, views, looks = {} }) {
useTwists(twists);
useTwistViews(views);
useBosses(looks);
for (const look of Object.values(looks)) look.load();
}
async function openZone(sector) {
try {
const { PLAY } = await ZONES[sector]();
usePlay(PLAY);
} catch (error) {
console.error('The play of a zone did not load.', error);
}
}
export function bootTwists() {
useSpider(createSpider);
bootPowers();
return {
openZones: (ids) => Promise.all([...new Set(ids.map((id) => roomById(id).sector))].map(openZone)),
};
}
