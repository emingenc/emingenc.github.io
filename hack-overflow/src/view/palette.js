import { POWER_NAMES } from '../core/room/powers.js';
export const COLOURS = {
bg: '#070b14',
ink: '#e8fff8',
teal: '#19f0c4',
blue: '#4cc2ff',
pink: '#ff4f9b',
amber: '#ffc14d',
green: '#9dff8a',
ice: '#a6e3ff',
violet: '#9b7bff',
red: '#ff3b52',
wall: '#0c1526',
edge: '#1d3350',
floor: '#0a1120',
dim: '#4a6485',
pale: '#8ea3bf',
};
export const KEY_COLOURS = [COLOURS.amber, COLOURS.blue, COLOURS.pink, COLOURS.green];
export function foeColour(key) {
return key === undefined ? COLOURS.red : KEY_COLOURS[key];
}
const SECTOR_COLOURS = [COLOURS.teal, COLOURS.blue, COLOURS.pink, COLOURS.amber, COLOURS.green, COLOURS.ink];
export function sectorColour(sector) {
return SECTOR_COLOURS[sector];
}
export const powerColour = (name) => sectorColour(POWER_NAMES.indexOf(name));
export const FONT = 'VT323, ui-monospace, monospace';
