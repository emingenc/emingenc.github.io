import { box } from '../../core/geometry.js';
const WIDE = 7.2;
const HIGH = 5.4;
export const SHAPE = box(WIDE, HIGH);
const WALL = HIGH / 2;
const AT = { dash: 1.25, again: 2.5, end: 2.85, endAgain: 3.55, aim: 0.9 };
const ONE_DASH = { aim: AT.aim, dashes: Object.freeze([AT.dash]), end: AT.end };
const TWO_DASHES = { aim: AT.aim, dashes: Object.freeze([AT.dash, AT.again]), end: AT.endAgain };
const ghost = (place) => ({ ...place, vx: 0, vy: 0 });
const upFrom = ({ x: across }) => ({ start: [across, WALL], targets: [[across, -WALL]] });
function takeOf(power, { start, targets, foes, need, times = ONE_DASH }) {
const spec = {
id: 'lc217', index: 0, shape: SHAPE, start, twin: false, dark: false, band: null, spiders: [], foes: foes.map(ghost), need, power,
};
return { spec, targets, times };
}
const PAIR_ROOM = { ...upFrom({ x: 1.2 }), foes: [{ x: 2.4, y: -0.3 }, { x: -1.6, y: 0.2 }], need: 0.36 };
const TWIN_ROOM = { ...upFrom({ x: -1.6 }), foes: [{ x: 0, y: 0 }], need: 0.32 };
const BESIDE = { x: 1.5 };
const UNDO_ROOM = {
...upFrom({ x: 0 }), targets: [[0, -WALL], [BESIDE.x, -WALL]], foes: [{ x: 0, y: -0.3 }], need: 0.05, times: TWO_DASHES,
};
const HALVE_ROOM = { ...upFrom({ x: 0 }), foes: [{ x: -2.2, y: -0.9 }, { x: -1.5, y: 1 }, { x: 1.8, y: 0 }], need: 0.1 };
const EXPRESS_ROOM = { ...upFrom({ x: 0 }), foes: [{ x: 0, y: 0.7 }, { x: 0, y: -1.1 }], need: 0.05 };
const ROOMS = { pair: PAIR_ROOM, twin: TWIN_ROOM, undo: UNDO_ROOM, halve: HALVE_ROOM, express: EXPRESS_ROOM };
export const TAKES = Object.fromEntries(Object.entries(ROOMS).map(([power, parts]) => [power, takeOf(power, parts)]));
