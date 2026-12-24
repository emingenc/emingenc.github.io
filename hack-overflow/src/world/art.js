const FOLDER = new URL('../../assets/world/', import.meta.url);
const COMING = 0.5;
const AGAIN = 12;
async function fetchFile(win, name) {
const answer = await win.fetch(new URL(`${name}.webp`, FOLDER));
if (!answer.ok) throw new Error(`The painting ${name} did not load: ${answer.status}`);
return answer.blob();
}
async function load({ painter, win, known, files }, name, entry) {
try {
const file = (await files.get(name)) ?? (await fetchFile(win, name));
const picture = await win.createImageBitmap(file);
if (known.get(name) === entry) painter.add(name, picture);
picture.close?.();
entry.age = 0;
} catch (error) {
console.warn(error);
entry.again = AGAIN;
}
}
function fetchEarly({ win, known, files }, name) {
if (!known.has(name) && !files.has(name)) files.set(name, fetchFile(win, name).catch(() => null));
}
function pass(known, seconds) {
for (const [name, entry] of known) {
if (entry.age !== null) entry.age += seconds;
if (entry.again !== null) entry.again -= seconds;
if (entry.again < 0) known.delete(name);
}
}
export function createArt(painter, win) {
const known = new Map();
const store = { painter, win, known, files: new Map() };
return {
bring: (name) => fetchEarly(store, name),
ask(name) {
if (known.has(name)) return;
known.set(name, { age: null, again: null });
load(store, name, known.get(name));
},
drop(name) {
if (known.delete(name)) painter.remove(name);
},
step: (seconds) => pass(known, seconds),
shown: (name) => Math.min(1, (known.get(name)?.age ?? 0) / COMING),
};
}
