const FOLDER = new URL('../../assets/world/', import.meta.url);
const COMING = 0.5;
const AGAIN = 12;
async function fetchPicture(win, name) {
const answer = await win.fetch(new URL(`${name}.webp`, FOLDER));
if (!answer.ok) throw new Error(`The painting ${name} did not load: ${answer.status}`);
return win.createImageBitmap(await answer.blob());
}
async function load({ painter, win, known }, name, entry) {
try {
const picture = await fetchPicture(win, name);
if (known.get(name) === entry) painter.add(name, picture);
picture.close?.();
entry.age = 0;
} catch (error) {
console.warn(error);
entry.again = AGAIN;
}
}
export function createArt(painter, win) {
const known = new Map();
return {
ask(name) {
if (known.has(name)) return;
known.set(name, { age: null, again: null });
load({ painter, win, known }, name, known.get(name));
},
drop(name) {
if (known.delete(name)) painter.remove(name);
},
step(seconds) {
for (const [name, entry] of known) {
if (entry.age !== null) entry.age += seconds;
if (entry.again !== null) entry.again -= seconds;
if (entry.again < 0) known.delete(name);
}
},
shown: (name) => Math.min(1, (known.get(name)?.age ?? 0) / COMING),
};
}
