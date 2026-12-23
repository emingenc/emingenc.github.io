import { SECTORS } from '../../core/levels.js';
import { foeIsOpen } from '../../core/room.js';
import { FIRST_ROOM, LESSON_SECONDS } from './numbers.js';
const LESSONS = {
aim: { title: 'HOLD TO AIM', line: 'LET GO TO DASH' },
danger: { title: 'DO NOT DASH INTO A GHOST', line: 'A HIT COSTS ONE OF YOUR 3 LIVES' },
link: { title: 'LINKED GHOSTS', line: 'BURST ONE AND ALL OF THEM BURST' },
twin: { title: 'YOUR TWIN', line: 'IT CUTS WITH YOU, THE OTHER WAY' },
shield: { title: 'NUMBERED GHOSTS', line: 'ONLY THE LOWEST NUMBER CAN BURST' },
dark: { title: 'THE LIGHT IS OUT', line: 'EACH CUT SHOWS WHERE THEY HIDE' },
band: { title: 'THE SLOW WINDOW', line: 'GHOSTS MOVE SLOWLY INSIDE IT' },
spider: { title: 'THE SPIDER', line: 'THE RED DOTS ARE ITS WAY. CUT ITS WALL AWAY.' },
last: { title: 'THE LAST RUN', line: 'FIVE LAYERS WITH ALL THE RULES' },
};
const SUBJECTS = {
link: ({ foes }) => foes.some((foe) => foe.key !== undefined),
shield: (room) => room.foes.some((foe) => !foeIsOpen(room, foe)),
spider: ({ spiders }) => spiders.some((spider) => !(spider.away > 0)),
};
function rulesHere({ id, kernel }, { index, rules }) {
if (kernel && !index) return ['last', ...rules];
return id === FIRST_ROOM && index ? ['aim', 'danger', ...rules] : rules;
}
const keyOf = ({ id, rule }, name) => (name === rule ? id : `${id}:${name}`);
export function lessonsOf(run, spec, told) {
if (run.replay) return [];
const sector = SECTORS[run.sector];
return rulesHere(run, spec)
.map((rule) => ({ key: keyOf(sector, rule), rule, words: { ...LESSONS[rule], colour: sector.colour } }))
.filter(({ key }) => !told.includes(key));
}
const rulesNow = ({ lessons, room }) => lessons.filter(({ rule }) => SUBJECTS[rule]?.(room) ?? true);
export function lessonNow(layer) {
if (layer.room.over) return null;
const here = rulesNow(layer);
const lesson = here[Math.min(here.length - 1, Math.floor(layer.taught / LESSON_SECONDS))];
return lesson && lesson.rule !== layer.read ? lesson.words : null;
}
export function retireRule(layer) {
const here = rulesNow(layer);
if (here.length && layer.taught >= here.length * LESSON_SECONDS) layer.read = here.at(-1).rule;
}
