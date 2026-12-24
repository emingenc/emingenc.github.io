import { createCloth } from '../cloth.js';
import { placeOn } from '../wall.js';
const FASTEST = 16;
const SCARF = [
{ links: 5, length: 1.1, root: 24, tip: 9, damping: 0.42, fastest: FASTEST, wave: 0, drop: 0 },
{ links: 4, length: 0.78, root: 28, tip: 12, damping: 0.46, fastest: FASTEST, wave: 1.7, drop: 0 },
];
const MORE = [
{ from: 1, links: 3, length: 0.52, root: 30, tip: 13, damping: 0.48, fastest: FASTEST, wave: 3.3, drop: 0.3 },
{ from: 3, links: 3, length: 0.64, root: 26, tip: 11, damping: 0.44, fastest: FASTEST, wave: 4.6, drop: -0.24 },
];
const GROWTH = { step: 0.2, most: 5, fly: 0.12, lift: 0.35, higher: 0.1, swing: 0.15 };
const HANGS = { fly: 1, sink: 1, swing: 1 };
const TAIL = { back: 0.12, high: 0.03, ahead: 0.86, down: 0.42, front: 0.5, size: 0.11, rate: 3.4, lag: 0.9 };
const COAT = { links: 3, length: 0.36, root: 30, tip: 15, damping: 0.5, fastest: FASTEST };
const HEM = { high: 0.1, side: 0.15, front: 0.19, flare: 0.13, size: 0.034, rate: 2.3 };
export const grownBy = (won) => Math.max(0, Math.min(GROWTH.most, Math.round(won)));
function tailsOf(steps) {
if (!steps) return SCARF.map((look) => ({ ...look, ...HANGS }));
const flown = {
fly: 1 + GROWTH.fly * steps, sink: 1 - GROWTH.lift - GROWTH.higher * (steps - 1), swing: 1 + GROWTH.swing * steps,
};
const looks = [...SCARF, ...MORE.filter(({ from }) => steps >= from)];
return looks.map((look) => ({ ...look, ...flown, length: look.length * (1 + GROWTH.step * steps) }));
}
const wideOf = ({ side, front }, { ahead, open }) => Math.hypot(side * ahead, front * open);
const restOf = (look, frame, pointAt) => (
Array.from({ length: look.links + 1 }, (_, i) => placeOn(frame, pointAt(i / look.links)))
);
function tailRest(look, { trunk, ahead, open, time, neck }) {
const back = TAIL.ahead * ahead * look.fly;
const down = (TAIL.down + TAIL.front * open) * look.sink + look.drop;
const share = look.length / (Math.hypot(back, down) || 1);
return restOf(look, { ...trunk, at: neck }, (part) => {
const wave = TAIL.size * look.swing * part * Math.sin(time * TAIL.rate - part / TAIL.lag * Math.PI + look.wave);
return [-TAIL.back * ahead - back * share * part, TAIL.high - down * share * part + wave];
});
}
function coatRest(side, { trunk, ahead, open, time }) {
const wide = wideOf(HEM, { ahead, open });
const sway = HEM.size * Math.sin(time * HEM.rate + side);
return restOf(COAT, trunk, (part) => [side * (wide + HEM.flare * part) + sway * part, HEM.high - COAT.length * part]);
}
export function createHeroCloth(steps = 0) {
const tails = tailsOf(steps).map((look) => ({ cloth: createCloth(look), restIn: (body) => tailRest(look, body) }));
const sides = [-1, 1].map((side) => ({ cloth: createCloth(COAT), restIn: (body) => coatRest(side, body) }));
const all = [...tails, ...sides];
return {
tails: tails.map(({ cloth }) => cloth.points),
coat: sides.map(({ cloth }) => cloth.points),
lay(body) {
for (const { cloth, restIn } of all) cloth.lay(restIn(body));
},
step(seconds, body, ground) {
for (const { cloth, restIn } of all) cloth.step(seconds, restIn(body), ground);
},
};
}
