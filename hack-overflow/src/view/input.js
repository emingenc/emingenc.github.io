const KEY_NAMES = {
ArrowLeft: 'left',
ArrowRight: 'right',
ArrowUp: 'up',
ArrowDown: 'down',
' ': 'confirm',
Enter: 'confirm',
Escape: 'map',
m: 'sound',
M: 'sound',
p: 'power',
P: 'power',
};
const REPEATABLE = new Set(['left', 'right', 'up', 'down']);
const CONTROLS = new Set(['BUTTON', 'INPUT', 'A']);
export function bindInput({ canvas, win }, handlers) {
canvas.style.touchAction = 'none';
const removers = [
...Object.entries(pointerListeners(canvas, handlers)).map((entry) => listen(canvas, entry)),
listen(win, ['keydown', (event) => pressKey(event, handlers)]),
listen(win, ['pointerdown', () => handlers.keys?.(false)]),
];
return () => removers.forEach((remove) => remove());
}
function listen(node, [type, listener]) {
node.addEventListener(type, listener);
return () => node.removeEventListener(type, listener);
}
function pointerListeners(canvas, handlers) {
const hand = { canvas, ...handlers, held: null };
return {
pointerdown: (event) => press(hand, event),
pointermove: (event) => move(hand, event),
pointerup: (event) => release(hand, event, true),
pointercancel: (event) => release(hand, event, false),
pointerleave: (event) => {
if (event.pointerType === 'mouse') hand.aim(null);
},
contextmenu: (event) => event.preventDefault(),
};
}
function pixelIn(canvas, event) {
const { left, top } = canvas.getBoundingClientRect();
return [event.clientX - left, event.clientY - top];
}
function press(hand, event) {
if (event.pointerType === 'mouse') {
if (event.button === 0) hand.fire(pixelIn(hand.canvas, event));
return;
}
event.preventDefault();
hand.held = event.pointerId;
hand.aim(pixelIn(hand.canvas, event));
}
function move(hand, event) {
if (event.pointerType === 'mouse' || event.pointerId === hand.held) hand.aim(pixelIn(hand.canvas, event));
}
function release(hand, event, fires) {
if (event.pointerId !== hand.held) return;
hand.held = null;
if (fires) hand.fire(pixelIn(hand.canvas, event));
hand.aim(null);
}
function gameKey({ key, target, ctrlKey, altKey, metaKey }) {
if (ctrlKey || altKey || metaKey || !Object.hasOwn(KEY_NAMES, key)) return undefined;
const name = KEY_NAMES[key];
return name === 'confirm' && CONTROLS.has(target?.tagName) ? undefined : name;
}
function pressKey(event, { key, keys }) {
if (!event.ctrlKey && !event.altKey && !event.metaKey) keys?.(true);
const name = gameKey(event);
if (!name) return;
const acts = !event.repeat || REPEATABLE.has(name);
if (acts && key(name) === false) return;
event.preventDefault();
}
