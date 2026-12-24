const nothing = () => {};
const PLAIN = { step: nothing, floor: nothing, aim: nothing, over: nothing, hear: nothing };
const known = {};
export function useTwistViews(table) {
for (const [name, view] of Object.entries(table)) known[name] = { ...PLAIN, ...view };
}
export const twistViewOf = ({ spec }) => known[spec.twist] ?? PLAIN;
