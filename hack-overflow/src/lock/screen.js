import { createCardPage } from './card-page.js';
import { enterScreen, leaveScreen } from './screen/motion.js';
import { createSkillPage } from './skill-page.js';
import { createWorkPage } from './work-page.js';
const PAGES = { lock: createWorkPage, echo: createWorkPage, card: createCardPage, skill: createSkillPage };
const GUARD_MS = 350;
const paintSound = ({ page, isMuted }) => page.root.querySelector('[data-act="sound"]').setAttribute('aria-pressed', String(!isMuted));
function mute(session, isMuted) {
session.isMuted = isMuted;
paintSound(session);
}
const BAR = {
map: ({ page }) => page.leave(),
sound(session) {
mute(session, !session.isMuted);
session.calls.sound(!session.isMuted);
},
};
function press({ host, session }, act) {
if (!session?.isReady) return;
host.sound?.wake();
if (BAR[act]) BAR[act](session);
else session.page.press(act);
}
function listen(screen, { root }) {
const isHere = () => screen.session?.page.root === root;
root.addEventListener('click', ({ target }) => {
const node = target.closest('[data-act]');
if (node && !node.disabled && isHere()) press(screen, node.dataset.act);
});
root.addEventListener('keydown', ({ key, repeat }) => {
if (key === 'Backspace' && !repeat && isHere()) press(screen, 'undo');
});
}
function shutRest({ root }, page) {
for (const node of root.children) {
if (node !== page) node.setAttribute('inert', '');
}
}
const wakeRest = ({ root }) => [...root.children].forEach((node) => node.removeAttribute('inert'));
function show(screen, visit) {
const { host, session } = screen;
session.page?.stop();
session.page?.root.remove();
const go = (next) => show(screen, { ...visit, isAgain: false, ...next });
session.page = PAGES[visit.kind]({ host, visit, calls: session.calls, go });
listen(screen, session.page);
paintSound(session);
host.root.append(session.page.root);
shutRest(host, session.page.root);
session.page.enter();
}
function close(screen) {
const { host, session } = screen;
if (!session) return;
screen.session = null;
host.win.clearTimeout(session.guard);
session.page.stop();
wakeRest(host);
screen.dropLast = leaveScreen(session.page.root, host);
host.root.querySelector('canvas')?.focus();
}
function open(screen, visit, calls) {
const { host } = screen;
close(screen);
screen.dropLast();
const session = { calls, isMuted: visit.isMuted, isReady: false, page: null };
session.guard = host.win.setTimeout(() => { session.isReady = true; }, GUARD_MS);
screen.session = session;
show(screen, visit);
enterScreen(session.page.root, host);
}
export function createScreen(host) {
const screen = { host, session: null, dropLast: () => {} };
return {
open: (visit, calls) => open(screen, visit, calls),
close: () => close(screen),
isOpen: () => screen.session !== null,
leave: () => screen.session?.page.leave(),
setMuted: (isMuted) => { if (screen.session) mute(screen.session, isMuted); },
};
}
