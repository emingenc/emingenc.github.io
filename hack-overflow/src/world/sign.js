const LETTERS = { most: 118, least: 28, width: 0.4, row: 0.9, fills: 0.9 };
const SPACE = { wide: 0.12, close: 0.03 };
const LOOKS = {
sign: {
position: 'fixed', display: 'flex', justifyContent: 'center', textAlign: 'center', whiteSpace: 'nowrap', pointerEvents: 'none',
opacity: '0', color: '#ffffff', textShadow: '0 0 10px #04080f, 0 3px 0 #04080f',
},
part: { margin: '0', fontWeight: '400' },
};
const KINDS = {
name: {
alignItems: 'center', columnGap: '.4em', lineHeight: String(LETTERS.row),
background: '#04080fa0', borderRadius: '12px', boxShadow: '0 0 14px 14px #04080fa0',
},
caption: {
left: '0', right: '0', flexWrap: 'wrap', columnGap: '.5em', padding: '16px 0 22px', lineHeight: '1',
fontSize: 'min(11vw, max(40px, 5.5vh))', background: 'linear-gradient(#04080f00, #04080fe0 32% 72%, #04080f00)',
},
};
const SETS = [
{ rowsOf: ([name, state]) => [`${name} ${state}`], flexDirection: 'row', whiteSpace: 'nowrap' },
{ rowsOf: (words) => words, flexDirection: 'column', whiteSpace: 'nowrap' },
{ rowsOf: ([name, state]) => [...name.split(' '), state], flexDirection: 'column', whiteSpace: 'normal' },
];
const px = (value) => `${Math.round(value)}px`;
function add(win, parent) {
const node = win.document.createElement('p');
Object.assign(node.style, LOOKS.part);
parent.append(node);
return node;
}
function clear({ box, name, line }) {
box.style.opacity = '0';
name.textContent = line.textContent = '';
}
function write(sign, words, { kind, colour }) {
Object.assign(sign.box.style, KINDS[kind]);
sign.name.style.color = colour ?? '';
sign.words = words;
[sign.name.textContent, sign.line.textContent] = words;
}
function settingIn(ground, words, set) {
const rows = set.rowsOf(words);
const long = Math.max(...rows.map(({ length }) => length)) * (LETTERS.width + SPACE.close);
const high = rows.length * LETTERS.row;
const size = Math.min(LETTERS.most, (ground.width * LETTERS.fills) / long, (ground.height * LETTERS.fills) / high);
return { set, ground, size, width: size * long, height: size * high };
}
const largestIn = (grounds, words) => grounds.flatMap((ground) => SETS.map((set) => settingIn(ground, words, set)))
.reduce((best, other) => (other.size > best.size ? other : best));
function change({ style }, look) {
for (const [name, value] of Object.entries(look)) if (style[name] !== value) style[name] = value;
}
function fill({ box, name, words }, { free, last }) {
const best = largestIn(free, words);
const { set, ground, size, width, height } = best.size < LETTERS.least ? largestIn([last], words) : best;
const [left, top] = [ground.left + (ground.width - width) / 2, ground.top + (ground.height - height) / 2];
change(box, {
left: px(left), top: px(top), width: px(width), height: px(height), fontSize: px(size), flexDirection: set.flexDirection,
});
change(name, { width: 'min-content', whiteSpace: set.whiteSpace });
}
function show(sign, part) {
const { box, name, line } = sign;
if (box.style.opacity === String(part)) return;
box.style.opacity = String(part);
const space = `${SPACE.close + (SPACE.wide - SPACE.close) * (1 - part)}em`;
name.style.letterSpacing = line.style.letterSpacing = space;
if (!part) clear(sign);
}
export function createSign(win, canvas) {
const box = win.document.createElement('div');
box.setAttribute('role', 'status');
Object.assign(box.style, LOOKS.sign);
const sign = { box, name: add(win, box), line: add(win, box), words: [] };
canvas.after(box);
return {
write: (words, look) => write(sign, words, look),
stand: (pixel) => change(box, { top: px(pixel) }),
fill: (margins) => fill(sign, margins),
show: (part) => show(sign, part),
clear: () => clear(sign),
stop: () => box.remove(),
};
}
