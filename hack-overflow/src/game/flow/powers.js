import { giftOf, growthOf, nextPower, wonPowers, wornPower } from '../../core/growth.js';
import { POWER_NAMES, hasPower } from '../../core/room/powers.js';
import { recordChanged, sectorOf, sectorSolved } from './board-state.js';
import { notePower } from './notes.js';
import { GIFT_WAIT, POWER_SECONDS, SETTLED } from './numbers.js';
const POWERS_TOLD = 'powers';
export function powerIn({ kernel, worn }, index) {
const name = kernel ? POWER_NAMES[index] : worn;
return hasPower(name) ? name : undefined;
}
export const growthOnMap = ({ board, record }) => board.gift?.before ?? growthOf(record);
const layerNow = ({ run }) => run.layers.at(-1);
const isInRoom = ({ mode, flight }) => mode === 'room' || ['dive', 'deeper'].includes(flight?.kind);
const isAway = ({ mode, flight }) => ['lock', 'ending'].includes(mode) || flight?.kind === 'lock';
function layerPower(state) {
const { spec, room } = layerNow(state);
return spec.power && !room.power.sleeps(room) ? { name: spec.power, ready: room.charge > 0 } : null;
}
export function buttonPower(state) {
if (isAway(state)) return null;
if (isInRoom(state)) return layerPower(state);
const { worn } = growthOnMap(state);
return hasPower(worn) ? { name: worn, ready: true } : null;
}
function showCard(board, name, kind) {
board.card = { name, kind, left: POWER_SECONDS.card };
}
export function takeGift(record, id) {
const name = giftOf(id);
if (!name) return null;
const before = growthOf(record);
record.worn = name;
return { name, before };
}
export function bringGift(board, { solved, gift }) {
if (!gift) return;
const before = board.gift?.before ?? gift.before;
board.gift = { name: gift.name, before, at: sectorSolved(board, sectorOf(solved)) ? GIFT_WAIT.place : GIFT_WAIT.padlock };
}
export function bringOldGifts(flow) {
const { board, record } = flow.state;
const name = wornPower(record);
if (!name || record.told.includes(POWERS_TOLD)) return;
board.gift = { name, before: { won: 0, worn: null }, at: SETTLED + GIFT_WAIT.start };
}
const giftWaits = ({ gift }) => hasPower(gift?.name);
function tellPowers(flow) {
const { told } = flow.state.record;
if (told.includes(POWERS_TOLD)) return;
told.push(POWERS_TOLD);
recordChanged(flow);
}
export function giveGift(flow) {
const { board } = flow.state;
if (!giftWaits(board)) return false;
const { name } = board.gift;
board.gift = null;
showCard(board, name, 'won');
tellPowers(flow);
flow.send('power-won', { name });
return true;
}
export function stepGift(flow) {
const { mode, board: { gift, arrived } } = flow.state;
if (mode === 'board' && arrived >= gift?.at) giveGift(flow);
}
function pressOnMap(flow) {
if (flow.goal || giveGift(flow)) return;
const { board, record } = flow.state;
const hasChoice = wonPowers(record).length > 1;
if (hasChoice) {
record.worn = nextPower(record);
recordChanged(flow);
}
const name = wornPower(record);
showCard(board, name, 'told');
flow.send(hasChoice ? 'worn' : 'power-told', { name });
}
const pressInRoom = ({ state }) => notePower(layerNow(state), state.power.name);
const PRESSES = { board: pressOnMap, room: pressInRoom };
export function pressPower(flow) {
if (flow.state.power) PRESSES[flow.state.mode]?.(flow);
}
