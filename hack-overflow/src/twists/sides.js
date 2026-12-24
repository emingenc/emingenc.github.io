export function sidesOf({ shape }) {
const across = shape.map(([left]) => left);
return [Math.min(...across), Math.max(...across)];
}
