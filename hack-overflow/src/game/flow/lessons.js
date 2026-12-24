import { SECTORS } from '../../core/levels.js';
import { canCutAway, foeIsOpen } from '../../core/room.js';
import { twistOf } from '../../core/room/twists.js';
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
last: { title: 'THE LAST GUARD', line: 'IT KNOWS THE RULES OF ALL FIVE BOSSES' },
};
const SUBJECTS = {
link: (room) => room.foes.some((first) => room.foes.some((foe) => foe !== first && room.twist.links(room, first, foe))),
shield: (room) => room.foes.some((foe) => foe.order !== undefined && !foeIsOpen(room, foe)),
spider: ({ spiders }) => spiders.some((spider) => !(spider.away > 0)),
};
const LINES = {
spider: (room) => (room.spiders.every((spider) => canCutAway(room, spider)) ? null : 'THE RED DOTS ARE ITS WAY. KEEP AWAY.'),
};
function rulesHere({ id, kernel }, { index, rules }) {
if (kernel) return index ? rules.slice(0, 1) : ['last', rules[0]];
return id === FIRST_ROOM && index ? ['aim', 'danger', ...rules] : rules;
}
const wordsOf = (rule) => LESSONS[rule] ?? twistOf(rule).words;
const keyOf = ({ id, rule }, name) => (name === rule ? id : `${id}:${name}`);
const isTold = (told, name) => SECTORS.some((sector) => told.includes(keyOf(sector, name)));
export function lessonsOf(run, spec, told) {
if (run.replay) return [];
const sector = SECTORS[run.sector];
return rulesHere(run, spec)
.map((rule) => ({ key: keyOf(sector, rule), rule, words: wordsOf(rule) }))
.filter(({ rule, words }) => words && !isTold(told, rule))
.map((lesson) => ({ ...lesson, words: { ...lesson.words, colour: sector.colour } }));
}
const rulesNow = ({ lessons, room }) => lessons.filter(({ rule }) => SUBJECTS[rule]?.(room) ?? true);
function lessonAt({ taught, spec }, here) {
return here[Math.floor(taught / LESSON_SECONDS)] ?? here.find(({ rule }) => rule === spec.twist) ?? here.at(-1);
}
const adviceOf = ({ room, spec }, { rule }) => (rule === spec.twist ? room.twist.advice(room) : null);
const lineOf = (layer, { rule, words }) => adviceOf(layer, { rule }) ?? LINES[rule]?.(layer.room) ?? words.line;
function shownLesson(layer) {
if (layer.room.over) return null;
const lesson = lessonAt(layer, rulesNow(layer));
return lesson && lesson.rule !== layer.read ? lesson : null;
}
export function lessonNow(layer) {
const lesson = shownLesson(layer);
return lesson && { ...lesson.words, line: lineOf(layer, lesson) };
}
export const teachesTwist = (layer) => Boolean(layer.spec.twist) && shownLesson(layer)?.rule === layer.spec.twist;
export function retireRule(layer) {
const here = rulesNow(layer);
if (!here.length || layer.taught < here.length * LESSON_SECONDS) return;
const stays = lessonAt(layer, here);
if (!adviceOf(layer, stays)) layer.read = stays.rule;
}
