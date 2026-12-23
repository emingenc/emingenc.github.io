import { KERNEL, ROOMS, SECTORS } from '../core/levels.js';
const WEATHER = { cards: 1, rain: 2, dust: 3 };
const REST = { shape: 0.565, view: 0.5, light: 1 };
const EYE = 0.012;
const EVEN = { calm: 0.74, fresh: 0 };
const EVEN_SKY = { calm: 0.82, fresh: 0.45 };
const EVEN_MORE = { calm: 0.92, fresh: 0.6 };
const PLACES = [
{
awake: 'archive', asleep: 'archive-asleep', shape: 1, crop: { x: 0.5, y: 0.55 }, view: { x: 0.6, y: 0.45 },
spots: [{ x: 0.62, y: 0.45 }, { x: 0.36, y: 0.55 }, { x: 0.68, y: 0.62 }, { x: 0.45, y: 0.38 }],
night: '#04161c', glow: '#ffd48a', tint: '#79ffe2', ground: '#0f5551', eye: { x: 0.593, y: 0.543, reach: EYE },
lamps: [
{ x: 0.601, y: 0.311, reach: 0.07 }, { x: 0.681, y: 0.413, reach: 0.07 }, { x: 0.658, y: 0.507, reach: 0.07 },
{ x: 0.377, y: 0.246, reach: 0.05 }, { x: 0.354, y: 0.485, reach: 0.05 }, { x: 0.87, y: 0.41, reach: 0.05 },
{ x: 0.849, y: 0.582, reach: 0.05 }, { x: 0.485, y: 0.755, reach: 0.05 },
],
weather: { kind: WEATHER.cards, cells: 7, speed: 0.05, size: 0.1 },
},
{
awake: 'narrows', asleep: 'narrows-asleep', shape: 0.745, crop: { x: 0.5, y: 0.35 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.49, y: 0.5 }, { x: 0.4, y: 0.7 }, { x: 0.62, y: 0.36 }, { x: 0.5, y: 0.76 }],
night: '#050f22', glow: '#ffe0a0', tint: '#84c8ff', ground: '#16436f', even: EVEN_SKY, eye: { x: 0.683, y: 0.583, reach: EYE },
restLight: 1.4,
lamps: [{ x: 0.436, y: 0.451, reach: 0.06 }, { x: 0.526, y: 0.451, reach: 0.06 }],
water: { top: 0.655, bottom: 1, half: 0.5, strength: 1 },
weather: { kind: WEATHER.rain, cells: 34, speed: 1.5, size: 0.03 },
},
{
awake: 'harbour', asleep: 'harbour-asleep', shape: 1, crop: { x: 0.5, y: 0.35 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.6, y: 0.42 }, { x: 0.42, y: 0.58 }, { x: 0.68, y: 0.32 }, { x: 0.35, y: 0.36 }],
night: '#1a0718', glow: '#ffe3a3', tint: '#ff91b0', ground: '#43245e', even: EVEN_MORE, eye: { x: 0.648, y: 0.611, reach: EYE },
lamps: [{ x: 0.702, y: 0.077, reach: 0.05 }, { x: 0.67, y: 0.21, reach: 0.05 }],
sway: { x: 0.617, top: 0.215, bottom: 0.325, reach: 0.012 },
weather: { kind: WEATHER.dust, cells: 16, speed: 0.03, size: 0.05 },
},
{
awake: 'stepwell', asleep: 'stepwell-asleep', shape: 1, crop: { x: 0.62, y: 0.5 }, view: { x: 0.55, y: 0.55 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.45, y: 0.68 }, { x: 0.34, y: 0.45 }, { x: 0.66, y: 0.7 }],
night: '#160d04', glow: '#fff3c8', tint: '#ffba49', ground: '#5c4418', eye: { x: 0.648, y: 0.612, reach: EYE },
lamps: [{ x: 0.692, y: 0.481, reach: 0.05 }],
water: { top: 0.795, bottom: 0.919, half: 0.115, strength: 0.9 },
beam: { x: 0.875, y: 0, toX: 0.279, toY: 0.919 },
weather: { kind: WEATHER.dust, cells: 24, speed: 0.02, size: 0.05 },
},
{
awake: 'night-line', asleep: 'night-line-asleep', shape: 1, crop: { x: 0.7, y: 0.3 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.42, y: 0.62 }, { x: 0.32, y: 0.46 }, { x: 0.6, y: 0.68 }],
night: '#04150d', glow: '#ffe6a0', tint: '#acff8d', ground: '#235c38', eye: { x: 0.634, y: 0.592, reach: EYE },
lamps: [{ x: 0.753, y: 0.397, reach: 0.05 }],
train: { rail: 0.414, high: 0.03, seconds: 9, runs: 1 }, sky: { bottom: 0.318, strength: 1 },
weather: { kind: WEATHER.dust, cells: 18, speed: 0.03, size: 0.05 },
},
{
awake: 'heart', asleep: null, shape: 1, restShape: 1, crop: { x: 0.5, y: 0.5 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.5, y: 0.66 }, { x: 0.34, y: 0.42 }, { x: 0.66, y: 0.42 }, { x: 0.5, y: 0.3 }, { x: 0.5, y: 0.5 }],
night: '#07070e', glow: '#fff4da', tint: '#fff4e3', ground: '#42414f',
lamps: [
{ x: 0.5, y: 0.5, reach: 0.2 }, { x: 0.121, y: 0.311, reach: 0.05 }, { x: 0.88, y: 0.311, reach: 0.05 },
{ x: 0.049, y: 0.66, reach: 0.05 }, { x: 0.953, y: 0.66, reach: 0.05 }, { x: 0.5, y: 0.898, reach: 0.05 },
],
weather: { kind: WEATHER.dust, cells: 20, speed: 0.05, size: 0.05 },
},
];
const POINT = ['x', 'y'];
const LIGHT = [...POINT, 'reach'];
const PARTS = {
crop: POINT, view: POINT, eye: LIGHT, water: ['top', 'bottom', 'half', 'strength'], train: ['rail', 'high', 'seconds', 'runs'],
sky: ['bottom', 'strength'], sway: ['x', 'top', 'bottom', 'reach'], beam: [...POINT, 'toX', 'toY'],
weather: ['kind', 'cells', 'speed', 'size'],
};
const HEX = 16;
const FULL = 255;
const CHANNELS = [1, 1 + 2, 1 + 2 * 2];
const numbersOf = (part, names) => names.map((name) => part?.[name] ?? 0);
const lightOf = (hex) => CHANNELS.map((at) => Number.parseInt(hex.slice(at, at + 2), HEX) / FULL);
function zoneOf(place, sector) {
const parts = Object.entries(PARTS).map(([name, names]) => [name, numbersOf(place[name], names)]);
const { calm, fresh } = place.even ?? EVEN;
return {
name: SECTORS[sector].place, restShape: REST.shape, restView: REST.view, restLight: REST.light, ...place, ...Object.fromEntries(parts),
spots: place.spots.map((spot) => numbersOf(spot, POINT)), lamps: place.lamps.map((lamp) => numbersOf(lamp, LIGHT)),
night: lightOf(place.night), glow: lightOf(place.glow), tint: lightOf(place.tint),
ground: [...lightOf(place.ground), calm], fresh,
};
}
export const ZONES = PLACES.map(zoneOf);
export function spotOf(zone, id, layer) {
const { spots } = ZONES[zone];
return spots[(layer + roomsOf(zone).indexOf(id)) % spots.length];
}
export const roomsOf = (zone) => [...ROOMS, KERNEL].filter((room) => room.sector === zone).map((room) => room.id);
export function isAwake(zone, { board, record, ending }) {
return zone === KERNEL.sector ? Boolean(ending || record.ended) : roomsOf(zone).every((id) => board.solved.includes(id));
}
