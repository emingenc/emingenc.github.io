const nothing = () => {};
export function createViews(...hooks) {
const plain = Object.fromEntries(hooks.map((hook) => [hook, nothing]));
const known = {};
return {
use(table) {
for (const [name, view] of Object.entries(table)) known[name] = { ...plain, ...view };
},
of: (name) => known[name] ?? plain,
};
}
