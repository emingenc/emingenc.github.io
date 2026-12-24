export const NONE = {
sleeps: () => true,
landing: () => null,
slices: () => false,
partners: () => [],
guards: () => false,
};
export const POWER_NAMES = ['pair', 'twin', 'undo', 'halve', 'express'];
const known = {};
export const usePowers = (table) => Object.assign(known, table);
export const hasPower = (name) => Object.hasOwn(known, name ?? '');
export const powerOf = (name) => (hasPower(name) ? known[name] : NONE);
export const useOf = ({ spec }, { x: left, y: top, lines = [], foes = [] }) => (
{ type: 'power', name: spec.power, x: left, y: top, lines, foes }
);
export function spend(room, work) {
room.charge = 0;
room.events.push(useOf(room, work));
}
export function landingOf(room, paths) {
const { lines, patch, mark } = room.twist.landing(room, paths);
const work = room.charge > 0 ? room.power.landing(room, paths, { lines, patch }) : null;
if (!work) return { lines, patch, mark, power: null };
const change = { ...patch, charge: 0, taken: work.foes };
return { lines: [...lines, ...work.lines], patch: change, mark, power: useOf(room, work) };
}
export const isOpened = (room, foe) => (room.charge > 0 || Boolean(room.dash?.opened)) && room.power.slices(room, foe);
export const isPassed = (room, foe) => room.twist.slices(room, foe) || isOpened(room, foe);
export function openLine(room, { id, x: left, y: top }) {
if (room.dash.opened) return;
room.dash.opened = true;
spend(room, { x: left, y: top, foes: [id] });
}
