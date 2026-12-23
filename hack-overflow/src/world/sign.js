const SIZE = { most: 118, fills: 86, letter: 0.4 };
const SPACE = { wide: 0.12, close: 0.03 };
const LOOKS = {
sign: {
position: 'fixed', left: '0', right: '0', top: 'calc(34% - 64px)', padding: '64px 0 56px', textAlign: 'center', whiteSpace: 'nowrap',
pointerEvents: 'none', opacity: '0', color: '#ffffff', textShadow: '0 0 10px #04080f, 0 3px 0 #04080f',
background: 'linear-gradient(#04080f00, #04080fc4 32% 72%, #04080f00)',
},
name: { margin: '0', lineHeight: '0.9', fontWeight: '400' },
state: { margin: '0', fontSize: 'min(9vw, 52px)', lineHeight: '1.2', fontWeight: '400' },
};
function add(win, parent, look) {
const node = win.document.createElement('p');
Object.assign(node.style, look);
parent.append(node);
return node;
}
const sizeOf = ({ length }) => `min(${SIZE.fills / (length * (SIZE.letter + SPACE.wide))}vw, ${SIZE.most}px)`;
function clear({ box, name, line }) {
box.style.opacity = '0';
name.textContent = line.textContent = '';
}
function write({ name, line }, text, state) {
name.textContent = text;
line.textContent = state;
name.style.fontSize = sizeOf(text);
}
function show(sign, part) {
const { box, name } = sign;
if (box.style.opacity === String(part)) return;
box.style.opacity = String(part);
name.style.letterSpacing = `${SPACE.close + (SPACE.wide - SPACE.close) * (1 - part)}em`;
if (!part) clear(sign);
}
export function createSign(win, parent) {
const box = win.document.createElement('div');
box.setAttribute('role', 'status');
Object.assign(box.style, LOOKS.sign);
const sign = { box, name: add(win, box, LOOKS.name), line: add(win, box, LOOKS.state) };
parent.append(box);
return {
write: (text, state) => write(sign, text, state),
show: (part) => show(sign, part),
clear: () => clear(sign),
stop: () => box.remove(),
};
}
