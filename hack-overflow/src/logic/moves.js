const lineWith = ({ lines }, plate) => lines.find((line) => line.plate === plate);
export function movesOf(before, after) {
const goes = before.lines.filter(({ plate }) => plate && !lineWith(after, plate));
const comes = after.lines.filter(({ id, plate }) => plate && lineWith(before, plate)?.id !== id);
return [
...goes.map(({ id, plate, text }) => ({ from: id, to: plate, text })),
...comes.map(({ id, plate, text }) => ({ from: lineWith(before, plate)?.id ?? plate, to: id, text })),
];
}
