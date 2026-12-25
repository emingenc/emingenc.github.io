export default {
'src/music/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { bootMusic });
const { moodOf } = $need('src/music/mood.js');
const { createPolish } = $need('src/music/polish.js');
const { openStage, playStage } = $need('src/music/stage.js');
const ZONE_FADE_SECONDS = 0.4;
const OFF_FADE_SECONDS = 0.15;
const GAP_SECONDS = 0.5;
const DUCK = Object.freeze({ heart: 9, boss: 6, won: 4, chain: 3, none: 0 });
const CHAIN = 2;
const POLISH_SEED = 1;
const unshaped = (look) => look;
const DEPTH_OF = {
hit: ({ saved }) => (saved ? DUCK.none : DUCK.heart),
lost: () => DUCK.heart,
car: () => DUCK.boss,
won: () => DUCK.won,
burst: ({ boss, chain }) => {
if (boss) return DUCK.boss;
return chain >= CHAIN ? DUCK.chain : DUCK.none;
},
};
const shapeEffects = ({ sound }, shape) => sound.shapeWith?.(shape);
function closeStage(music) {
music.stage?.rig.close();
music.stage = null;
}
function leave(stage, seconds, now) {
stage.rig.fade(0, seconds);
stage.endsAt = now + seconds;
}
function hush(music, now) {
const { stage } = music;
shapeEffects(music, unshaped);
if (!stage) return;
if (!stage.isHushed) {
stage.isHushed = true;
leave(stage, OFF_FADE_SECONDS, now);
} else if (now >= stage.endsAt) closeStage(music);
}
function changeZone(music, zone, now) {
const { stage } = music;
if (!stage) return;
if (stage.zone === zone) {
if (stage.endsAt !== null) stage.rig.fade(1, OFF_FADE_SECONDS);
stage.endsAt = null;
return;
}
if (stage.endsAt === null) leave(stage, ZONE_FADE_SECONDS, now);
else if (now >= stage.endsAt) closeStage(music);
}
function playOn(music, state, { audio, isGap }) {
const now = audio.context.currentTime;
const mood = moodOf(state);
const isSoft = isGap && Boolean(music.stage);
if (isGap || music.stage?.isHushed) closeStage(music);
changeZone(music, mood.zone, now);
music.stage ??= openStage(audio, { zone: mood.zone, players: music.players, isSoft });
if (music.stage.endsAt === null) playStage(music.stage, mood, now);
music.polish.follow(mood);
shapeEffects(music, music.polish.shape);
}
function step(music, state) {
const audio = !music.isStopped && music.sound.rig();
if (!audio) return;
const now = audio.context.currentTime;
const isGap = music.lastNow !== null && now - music.lastNow > GAP_SECONDS;
music.lastNow = now;
if (music.sound.isMuted()) hush(music, now);
else playOn(music, state, { audio, isGap });
}
function hear(music, { type, event }) {
if (type !== 'room') return;
const depth = DEPTH_OF[event.type]?.(event);
if (depth) music.stage?.rig.duck(depth);
}
function bootMusic({ sound }) {
const polish = createPolish({ clock: () => sound.rig().context.currentTime, seed: POLISH_SEED });
const music = { sound, polish, stage: null, players: new Map(), lastNow: null, isStopped: false };
return {
step: (state) => step(music, state),
hear: (event) => hear(music, event),
stop() {
music.isStopped = true;
shapeEffects(music, unshaped);
closeStage(music);
},
};
}
},
'src/music/stage.js': ($out, $need, $part, $here) => {
Object.assign($out, { openStage, playStage });
const { layersOf, levelsOf } = $need('src/music/mood.js');
const { createPlayer } = $need('src/music/player.js');
const { createRig } = $need('src/music/rig.js');
const { THEMES } = $need('src/music/themes/index.js');
const AHEAD = 0.2;
const SECONDS_PER_MINUTE = 60;
const ECHO = { beats: 0.75, shortest: 0.25, longest: 0.6 };
const SILENCE_SECONDS = 0.003;
const FADE_IN_SECONDS = 0.4;
const HEARD = Object.freeze(['scene', 'awake', 'danger', 'isLast', 'hasBoss', 'depth', 'over']);
const echoOf = ({ tempo }) => Math.min(ECHO.longest, Math.max(ECHO.shortest, (SECONDS_PER_MINUTE / tempo) * ECHO.beats));
function playerOf(players, zone) {
if (!players.has(zone)) players.set(zone, createPlayer(THEMES[zone], `zone ${zone}`));
return players.get(zone);
}
function openStage(audio, { zone, players, isSoft }) {
const player = playerOf(players, zone);
player.restart();
const rig = createRig(audio);
rig.setEcho(echoOf(THEMES[zone]));
if (isSoft) rig.fade(0, 0);
const risesAt = isSoft ? audio.context.currentTime + SILENCE_SECONDS : null;
const ask = { now: 0, until: 0, layers: null, depth: 1 };
return { zone, rig, player, ask, risesAt, heard: null, levels: null, endsAt: null, isHushed: false };
}
function isNews(heard, mood) {
if (!heard) return true;
for (const name of HEARD) if (heard[name] !== mood[name]) return true;
return false;
}
function follow(stage, mood) {
if (!isNews(stage.heard, mood)) return;
stage.heard = mood;
stage.levels = levelsOf(mood);
Object.assign(stage.ask, { layers: layersOf(mood), depth: mood.depth });
stage.rig.setLevels(stage.levels);
}
function planNotes({ rig, player, ask, levels }, now) {
Object.assign(ask, { now, until: now + AHEAD });
for (const note of player.plan(ask)) if (levels[note.strip] > 0) rig.play(note);
}
function playStage(stage, mood, now) {
if (stage.risesAt !== null) {
if (now < stage.risesAt) return;
stage.risesAt = null;
stage.rig.fade(1, FADE_IN_SECONDS);
}
follow(stage, mood);
planNotes(stage, now);
}
},
'src/music/themes/index.js': ($out, $need, $part, $here) => {
const { THEME: ARCHIVE } = $need('src/music/themes/archive.js');
const { THEME: HARBOUR } = $need('src/music/themes/harbour.js');
const { THEME: KERNEL } = $need('src/music/themes/kernel.js');
const { THEME: NARROWS } = $need('src/music/themes/narrows.js');
const { THEME: NIGHT_LINE } = $need('src/music/themes/night-line.js');
const { THEME: STEPWELL } = $need('src/music/themes/stepwell.js');
const THEMES = Object.freeze([ARCHIVE, NARROWS, HARBOUR, STEPWELL, NIGHT_LINE, KERNEL]);
Object.assign($out, { THEMES });
},
'src/music/themes/stepwell.js': ($out, $need, $part, $here) => {
const { chordsOf, lineOf, numbersOf } = $need('src/music/score.js');
const BAR = 16;
const LANDING = 30;
const LOWEST = -1;
const MIDDLE = 7;
const OCTAVE = 7;
const RING_FLOOR = 8;
const JUMPS = numbersOf('4 2 1');
const TARGETS = numbersOf('0 2 4 6 10 14');
const COLOUR = 8;
const COLOUR_SHARE = 0.25;
const PLACES = [...TARGETS, COLOUR].sort((left, right) => left - right);
const PROBES = '1:16 1:8 1:4 1:2';
const PROBE_GAINS = numbersOf('0.75 0.65 0.8 0.9');
const RINGS = ['1:8', '1:2 1:6', '1:4 1:4', '1:3 1:3 1:2'];
const RING_GAINS = numbersOf('1 0.7 0.55');
const COLOUR_RINGS = ['1:2', '1 1'];
const ANSWER = { step: 48, line: '11:4 10:4 9:6', gains: numbersOf('0.85 0.75 1') };
const PICKUP = { step: 46, steps: 2, degree: 12, patch: 'bell', gain: 0.65 };
const PICKUP_SHARE = 0.25;
const pickOf = (items, random) => items[Math.floor(random() * items.length)];
function searchOf(target) {
let place = MIDDLE;
const places = [place];
for (const jump of JUMPS) {
place += Math.sign(target - place) * jump;
places.push(place);
}
return places.map((probe) => probe - LOWEST);
}
function ringDegree(found) {
let degree = found + OCTAVE;
while (degree < RING_FLOOR) degree += OCTAVE;
return degree;
}
function ring(text, degree) {
const strikes = lineOf(text, { patch: 'bell', step: LANDING });
return strikes.map((note, index) => ({ ...note, degree, gain: RING_GAINS[index] }));
}
const targetOf = (random) => (random() < COLOUR_SHARE ? COLOUR : pickOf(TARGETS, random));
function freshTargetOf(random, before) {
const drawn = targetOf(random);
if (!before || drawn !== targetOf(before)) return drawn;
return PLACES[(PLACES.indexOf(drawn) + 1) % PLACES.length];
}
function answer(random) {
const fall = lineOf(ANSWER.line, { patch: 'bell', step: ANSWER.step }).map((note, index) => ({ ...note, gain: ANSWER.gains[index] }));
return random() < PICKUP_SHARE ? [PICKUP, ...fall] : fall;
}
function motif(random, depth, before) {
const target = freshTargetOf(random, before);
const degrees = searchOf(target);
const probes = lineOf(PROBES, { patch: 'pluck' }).map((note, index) => ({ ...note, degree: degrees[index], gain: PROBE_GAINS[index] }));
const shape = pickOf(target === COLOUR ? COLOUR_RINGS : RINGS, random);
return [...probes, ...ring(shape, ringDegree(degrees.at(-1))), ...answer(random)];
}
const [SECOND] = chordsOf('2');
const DRONE = { root: 1, degrees: numbersOf('1 5') };
const BELOW = { root: 0, degrees: numbersOf('0 4') };
const THEME = Object.freeze({
tempo: 72,
bar: BAR,
beat: 4,
key: { tonic: 164.81, mode: 'phrygian' },
phrase: 4,
chords: [DRONE, BELOW, DRONE, SECOND],
bass: '1:8 1:6 1:2',
beats: { kick: '0 4 8 12', snare: '4 12', hat: '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15' },
colour: null,
levels: { all: 1.6, drive: -1, crown: -1 },
tune: '1 5 8 5 4 3 7 8',
motif,
});
Object.assign($out, { THEME });
},
'src/music/score.js': ($out, $need, $part, $here) => {
Object.assign($out, { numbersOf, lineOf, chordsOf });
const REST = '.';
const THIRD = 2;
const FIFTH = 4;
function numbersOf(text) {
return text.split(' ').filter(Boolean).map(Number);
}
function wordOf(word) {
const [pitch, length = '1'] = word.split(':');
const steps = Number(length);
const degree = pitch === REST ? null : Number(pitch);
const isNote = Number.isInteger(steps) && steps > 0 && (degree === null || (pitch !== '' && Number.isInteger(degree)));
if (!isNote) throw new Error(`no note: ${word}`);
return { steps, degree };
}
function lineOf(text, look = {}) {
const notes = [];
let step = look.step ?? 0;
for (const { steps, degree } of text.split(' ').filter(Boolean).map(wordOf)) {
if (degree !== null) notes.push({ ...look, step, steps, degree });
step += steps;
}
return notes;
}
function chordsOf(text) {
return numbersOf(text).map((root) => ({ root, degrees: [root, root + THIRD, root + FIFTH] }));
}
},
'src/music/themes/night-line.js': ($out, $need, $part, $here) => {
const { chordsOf, numbersOf } = $need('src/music/score.js');
const BAR = 16;
const BLOCK = 4;
const WIDTH = 5;
const LONG = 6;
const SHORT = 2;
const WIDE_HOLD = 4;
const APART = 2;
const OCTAVE = 7;
const FIFTH = 5;
const SUSPENDED = { root: 0, degrees: numbersOf('0 3 4') };
const CHORDS = [...chordsOf('1 1 1 1 -1 -1 -1 -1 3 3 3 3'), ...Array(BLOCK).fill(SUSPENDED)];
const LADDER = numbersOf('1 3 4 5 7');
const ACCENTS = numbersOf('0.85 0.55 0.65 0.7 0.75');
const BELL = 0.95;
const WAYS = [
'0 1 2 3 4 5 6 5 4 5 6 5 4 3 2 1',
'0 1 2 3 2 3 4 5 6 5 4 3 4 3 2 1',
'0 1 2 1 2 3 4 3 4 5 6 5 4 3 2 1',
'0 1 2 3 4 3 2 3 4 5 6 5 4 3 2 1',
].map(numbersOf);
const degreeOf = (place) => LADDER[place % LADDER.length] + OCTAVE * Math.floor(place / LADDER.length);
const isSharp = (degree) => ((degree - 1) % OCTAVE) + 1 === FIFTH;
function windowOf({ start, width, way }, bar) {
const first = way > 0 ? start : start + width - 1;
return Array.from({ length: width }, (_, index) => {
const note = { step: bar * BAR + index * APART, degree: degreeOf(first + way * index) };
if (index < width - 1) return { ...note, steps: 1, patch: 'reed', gain: ACCENTS[index] };
const hold = width > WIDTH ? WIDE_HOLD : LONG;
const steps = isSharp(note.degree) ? SHORT : hold;
return { ...note, steps, patch: 'bell', gain: BELL };
});
}
function wideBars(random) {
return Array.from({ length: CHORDS.length / BLOCK }, (_, block) => block * BLOCK + 1 + Math.floor(random() * (BLOCK - 1)));
}
function motif(random) {
const way = WAYS[Math.floor(random() * WAYS.length)];
const wide = wideBars(random);
const next = [...way.slice(1), 0];
const viewOf = (start, bar) => ({ start, width: wide.includes(bar) ? WIDTH + 1 : WIDTH, way: Math.sign(next[bar] - start) });
return way.flatMap((start, bar) => windowOf(viewOf(start, bar), bar));
}
const THEME = Object.freeze({
tempo: 132,
bar: BAR,
beat: 4,
key: { tonic: 246.94, mode: 'minor' },
phrase: CHORDS.length,
chords: CHORDS,
bass: '1:3 1 5:4 1:3 1 5:4',
beats: { kick: '0 8', snare: '4 12', hat: '0 2 3 4 6 7 8 10 11 12 14 15' },
colour: { name: 'rail', steps: '6 14' },
levels: { all: 0.8, pulse: 5, drive: 1 },
tune: '1 3 4 7 3 4 7 8 4 7 8 10 8',
motif,
});
Object.assign($out, { THEME });
},
'src/music/themes/narrows.js': ($out, $need, $part, $here) => {
const { semitonesOf } = $need('src/music/pitch.js');
const { chordsOf, numbersOf } = $need('src/music/score.js');
const BAR = 16;
const SLOT = 2;
const PAIR = 2 * BAR;
const REST_SLOTS = 2;
const BEAT = 4;
const HELD = 3;
const CALL = 'LRLR';
const OPEN_SLOTS = 8;
const MOVES_EACH = 6;
const WALK = 7;
const MODE = 'dorian';
const CHORDS = chordsOf('1 1 4 4 1 1 7 7');
const MEETINGS = numbersOf('8 11 8 7');
const LEFT = { patch: 'reed', ear: -0.8, way: 1 };
const RIGHT = { patch: 'harp', ear: 0.8, way: -1 };
const VOICES = { L: LEFT, R: RIGHT };
const SEMITONES = 12;
const SOFT = 0.55;
const OFF_BEAT = 0.7;
const ON_BEAT = 0.85;
function wordOf(number) {
return CALL + number.toString(2).padStart(OPEN_SLOTS, '0').replaceAll('0', 'L').replaceAll('1', 'R');
}
const isFair = (word) => word.split('L').length - 1 === MOVES_EACH && !/LLL|RRR/.test(word);
const WORDS = Array.from({ length: 2 ** OPEN_SLOTS }, (_, number) => wordOf(number)).filter(isFair);
const pick = (words, random) => words[Math.floor(random() * words.length)];
function ordersOf(random) {
const first = pick(WORDS.filter((word) => word[CALL.length] === 'L'), random);
const third = pick(WORDS.filter((word) => word[CALL.length] === 'R'), random);
const second = pick(WORDS.filter((word) => word !== first && word !== third), random);
return [first, second, third];
}
const CLOSE = [...CALL, ...Array(WALK - 1 - CALL.length / 2).fill('LR')];
const classOf = (degree) => semitonesOf(MODE, degree) % SEMITONES;
function rubs(degree, chord) {
return chord.degrees.some((other) => [1, SEMITONES - 1].includes((classOf(degree) - classOf(other) + SEMITONES) % SEMITONES));
}
function noteOf({ patch, ear, way }, { place, slot }, pair) {
const degree = MEETINGS[pair] - way * (WALK - place);
const isPassing = rubs(degree, CHORDS[pair * 2]);
const step = slot * SLOT;
const accent = step % BEAT === 0 ? ON_BEAT : OFF_BEAT;
return { step, steps: isPassing ? 1 : SLOT, degree, patch, gain: isPassing ? SOFT : accent, pan: ear * (1 - place / WALK) };
}
const meetingNote = ([patch, gain], pair) => ({ steps: HELD, degree: MEETINGS[pair], patch, gain, pan: 0 });
const UNISON = [['reed', ON_BEAT], ['harp', 1], ['bell', ON_BEAT]];
function approach(slots, pair) {
const places = { L: 0, R: 0 };
const moveOf = (side, slot) => {
places[side] += 1;
return noteOf(VOICES[side], { place: places[side], slot }, pair);
};
const moves = slots.flatMap((sides, index) => [...sides].map((side) => moveOf(side, index + 1)));
const start = { place: 0, slot: 0 };
const meeting = UNISON.map((voice) => ({ ...meetingNote(voice, pair), step: (slots.length + REST_SLOTS) * SLOT }));
const notes = [noteOf(LEFT, start, pair), noteOf(RIGHT, start, pair), ...moves, ...meeting];
return notes.map((note) => ({ ...note, step: pair * PAIR + note.step }));
}
function motif(random) {
const ways = [...ordersOf(random).map((word) => [...word]), CLOSE];
return ways.flatMap((slots, pair) => approach(slots, pair));
}
const THEME = Object.freeze({
tempo: 104,
bar: BAR,
beat: BEAT,
key: { tonic: 164.81, mode: MODE },
phrase: 8,
chords: CHORDS,
bass: '1:8 5:2 1:6',
beats: { kick: '0 4 8 12', snare: '4 12', hat: '0 2 4 6 8 10 12 14' },
colour: null,
levels: { all: 0.8, drive: 3, crown: -2 },
tune: '1 15 3 14 4 12 5 11 7 10 8',
motif,
});
Object.assign($out, { THEME });
},
'src/music/pitch.js': ($out, $need, $part, $here) => {
Object.assign($out, { semitonesOf, frequencyOf });
const { numbersOf } = $need('src/music/score.js');
const DEGREES = 7;
const OCTAVE = 12;
const MODES = Object.freeze({
minor: Object.freeze(numbersOf('0 2 3 5 7 8 10')),
dorian: Object.freeze(numbersOf('0 2 3 5 7 9 10')),
phrygian: Object.freeze(numbersOf('0 1 3 5 7 8 10')),
});
function scaleOf(mode) {
const scale = MODES[mode] ?? mode;
if (!Array.isArray(scale)) throw new Error(`no such mode: ${mode}`);
return scale;
}
function semitonesOf(mode, degree) {
const place = degree - 1;
const octave = Math.floor(place / DEGREES);
return scaleOf(mode)[place - octave * DEGREES] + octave * OCTAVE;
}
function frequencyOf({ tonic, mode }, degree) {
return tonic * 2 ** (semitonesOf(mode, degree) / OCTAVE);
}
Object.assign($out, { MODES });
},
'src/music/themes/kernel.js': ($out, $need, $part, $here) => {
const { lineOf, numbersOf } = $need('src/music/score.js');
const BAR = 16;
const HALF = 8;
const BEAT = 4;
const SLOT = 2;
const OCTAVE = 7;
const LEAN = 0.3;
const LADDER = numbersOf('0 2 3 4 6');
const pick = (items, random) => items[Math.floor(random() * items.length)];
const accented = (notes, gains) => notes.map((note, index) => ({ ...note, gain: gains[index % gains.length] }));
function rung(place) {
const octave = Math.floor(place / LADDER.length);
return 1 + OCTAVE * octave + LADDER[place - octave * LADDER.length];
}
function shuffled(items, random) {
const order = [...items];
for (let last = order.length - 1; last > 0; last -= 1) {
const other = Math.floor(random() * (last + 1));
[order[last], order[other]] = [order[other], order[last]];
}
return order;
}
const PAIRS = [
{ key: '15:2 17:2 19:2', value: '21:2 19:3' },
{ key: '19:2 18:2 17:2', value: '15:2 17:3' },
{ key: '14:2 15:2 18:2', value: '19:2 18:3' },
{ key: '17:2 19:2 21:2', value: '22:5' },
];
const KEY_GAINS = numbersOf('0.75 0.6 0.9');
const VALUE_GAINS = numbersOf('1 0.7');
function ask(song, step) {
const { key, value } = song.asked[song.asks];
song.asks += 1;
const answer = lineOf(value, { patch: 'bell', step: step + HALF });
return [...accented(lineOf(key, { patch: 'bell', step }), KEY_GAINS), ...accented(answer, VALUE_GAINS)];
}
const MOVES = 8;
const MIDDLE = 8;
const MEET = 12;
const WIDE = 0.8;
const NARROWER = 0.15;
const SOFT = 0.6;
const LOUDER = 0.08;
const MEET_GAINS = numbersOf('1 0.85');
const SIDES = [
{ ladder: numbersOf('1 3 4 5 7'), patch: 'reed', side: -1 },
{ ladder: numbersOf('15 14 12 11 10'), patch: 'harp', side: 1 },
];
const ORDERS = Array.from({ length: 2 ** MOVES }, (_, bits) => bits.toString(2).padStart(MOVES, '0'))
.filter((order) => order.replaceAll('0', '').length === MOVES / 2 && !/000|111/.test(order));
function approach({ ladder, patch, side }, slots, step) {
return slots.map((slot, index) => ({
step: step + slot * SLOT,
steps: slot === 0 ? SLOT : 1,
degree: ladder[index],
patch,
pan: side * (WIDE - index * NARROWER),
gain: SOFT + index * LOUDER,
}));
}
function close(song, step) {
const order = [...pick(ORDERS, song.random)];
return SIDES.flatMap((voice, bit) => {
const slots = [0, ...order.flatMap((move, index) => (Number(move) === bit ? [index + 1] : []))];
return approach(voice, slots, step);
});
}
function meet(song, step) {
const both = SIDES.map(({ patch }) => ({ step: step + MEET, steps: BEAT, degree: MIDDLE, patch, pan: 0 }));
return accented(both, MEET_GAINS);
}
const PILES = ['1 3 5 7', '1 4 5 8', '1 3 4 7'].map((pile) => numbersOf(pile));
const POP_GAINS = numbersOf('1 0.85 0.7 0.6');
const OLD = 0.6;
const NEW = 0.85;
const harp = (degree, look) => ({ degree, patch: 'harp', pan: -LEAN, ...look });
function pushes(pile, step) {
const isNewest = (index) => index === pile.length - 1;
return pile.map((degree, index) => harp(degree, { step: step + index * SLOT, steps: isNewest(index) ? SLOT : 1, gain: isNewest(index) ? NEW : OLD }));
}
function push(song, step) {
song.pushed += 1;
const notes = pushes(song.pile.slice(0, song.pushed), step);
return [...notes.slice(0, -1), { ...notes.at(-1), steps: BEAT }];
}
function pop(song, step) {
song.pushed = 0;
const down = [...song.pile].reverse().map((degree, index) => harp(degree, { step: step + HALF + index, steps: 1 }));
return [...pushes(song.pile, step), ...accented(down, POP_GAINS)];
}
const CENTRE = 7;
const FAR = 4;
const LOWEST = -5;
const HIGH = 10;
const LAND = 14;
const TARGETS = numbersOf('0 2 4 6 8 10 12 14');
const PROBES = lineOf('0:5 .:3 0:3 . 0');
const PROBE_GAINS = numbersOf('0.9 0.75 0.65');
function probesOf(target) {
const places = [CENTRE];
for (let jump = FAR; jump >= 1; jump /= 2) places.push(places.at(-1) + (target < places.at(-1) ? -jump : jump));
return places;
}
function seek(song, step) {
const places = probesOf(pick(TARGETS, song.random));
const probes = PROBES.map((probe, index) => ({ ...probe, step: step + probe.step, degree: rung(places[index] + LOWEST), patch: 'pluck', pan: LEAN }));
const target = rung((places.at(-1) % LADDER.length) + HIGH);
return [...accented(probes, PROBE_GAINS), { step: step + LAND, steps: 1, degree: target, patch: 'bell', pan: LEAN, gain: 1 }];
}
const LOWS = numbersOf('3 4 5');
const SWING = numbersOf('0 1 2 3 2 1');
const WINDOW_GAINS = numbersOf('0.55 0.6 0.65 0.7 0.9');
const WINDOW_PAN = 0.4;
function windowAt(song, step) {
const low = song.low + SWING[song.slides % SWING.length];
song.slides += 1;
const isNewest = (index) => index === WINDOW_GAINS.length - 1;
return WINDOW_GAINS.map((gain, index) => ({ step: step + index, steps: isNewest(index) ? SLOT : 1, degree: rung(low + index), patch: 'reed', pan: WINDOW_PAN, gain }));
}
const slide = (song, step) => [...windowAt(song, step), ...windowAt(song, step + HALF)];
const FLOOR_GAIN = 0.8;
const TOP_GAIN = 0.9;
const land = (song, step) => [
{ step: step + HALF, steps: HALF, degree: rung(LOWEST), patch: 'pluck', pan: LEAN, gain: FLOOR_GAIN },
{ step: step + HALF, steps: HALF, degree: rung(HIGH), patch: 'bell', pan: -LEAN, gain: TOP_GAIN },
];
const CELLS = { ask, close, meet, push, pop, seek, slide, land };
const LAYERS = [
'ask | ask | ask | ask | ask | ask | ask |',
'ask | ask | close | meet | ask | ask | close | meet',
'ask push | ask push | ask push | pop | close | meet ask | close | meet',
'ask push seek | ask push seek | ask push seek | pop seek | close seek | meet ask seek | ask seek | seek',
'ask slide | seek slide | pop seek | ask slide | seek slide | ask slide | close seek | meet pop land',
].map((layer) => layer.split('|').map((bar) => bar.split(' ').filter(Boolean)));
const RETURNS = numbersOf('0 1 2');
const drawnOf = (random) => ({ others: shuffled(PAIRS.slice(1), random), returns: shuffled(RETURNS, random) });
function keysOf(random, before) {
const { others, returns } = drawnOf(random);
const isSame = before && JSON.stringify({ others, returns }) === JSON.stringify(drawnOf(before));
const order = [PAIRS[0], ...(isSame ? [...others.slice(1), others[0]] : others)];
return [...order, ...returns.map((place) => order[place])];
}
function songOf(random, before) {
return { random, asked: keysOf(random, before), asks: 0, pile: pick(PILES, random), pushed: 0, low: pick(LOWS, random), slides: 0 };
}
function motif(random, depth = 1, before = null) {
const song = songOf(random, before);
const layer = LAYERS[Math.min(Math.max(Math.round(depth), 1), LAYERS.length) - 1];
return layer.flatMap((cells, bar) => cells.flatMap((cell) => CELLS[cell](song, bar * BAR)));
}
const THEME = Object.freeze({
tempo: 120,
bar: BAR,
beat: BEAT,
key: { tonic: 164.81, mode: 'minor' },
phrase: 8,
chords: ['1 3 5', '1 3 5', '3 5 7', '3 5 7', '4 8 10', '4 8 10', '7 8 11', '7 8 11']
.map((chord) => numbersOf(chord))
.map((degrees) => ({ root: degrees[0], degrees })),
bass: '1:6 1:2 5:4 1:4',
beats: { kick: '0 8 12', snare: '4 12', hat: '0 2 4 6 8 10 12 14' },
colour: null,
levels: { all: 0.9, motif: -0.5, drive: 2 },
tune: '8 10 12 14 12 11 10 12 15',
motif,
});
Object.assign($out, { THEME });
},
'src/music/themes/harbour.js': ($out, $need, $part, $here) => {
const { chordsOf, numbersOf } = $need('src/music/score.js');
const BAR = 6;
const SECTION = 6;
const HEIGHTS = numbersOf('3 4 5');
const PILES = ['1 3 4 5 7', '-1 0 1 3 4', '4 6 7 8 10', '5 7 8 9 11'].map(numbersOf);
const PUSH_GAINS = numbersOf('0.8 0.6 0.65 0.75');
const POP_GAINS = numbersOf('0.9 0.7 0.6 0.75 0.65');
function push(pile, bar) {
const top = pile.length - 1;
return pile.map((degree, index) => {
const look = index === top ? { steps: BAR - 1 - top, gain: 1 } : { steps: 1, gain: PUSH_GAINS[index] };
return { step: bar * BAR + index, degree, patch: 'harp', ...look };
});
}
const pop = (pile, bar) => [...pile].reverse()
.map((degree, index) => ({ step: bar * BAR + index, steps: 1, degree, patch: 'bell', gain: POP_GAINS[index] }));
function section(pile, first) {
const grown = pile.flatMap((_, count) => push(pile.slice(0, count + 1), first + count));
return [...grown, ...pop(pile, first + pile.length)];
}
function heightsOf(random) {
let last = null;
return PILES.map(() => {
const choices = HEIGHTS.filter((height) => height !== last);
last = choices[Math.floor(random() * choices.length)];
return last;
});
}
function motif(random, depth, before) {
const drawn = heightsOf(random);
const isSame = before && drawn.join() === heightsOf(before).join();
const heights = isSame ? drawn.reverse() : drawn;
return PILES.flatMap((pile, number) => section(pile.slice(0, heights[number]), number * SECTION));
}
const THEME = Object.freeze({
tempo: 56,
bar: BAR,
beat: 3,
key: { tonic: 220, mode: 'minor' },
phrase: PILES.length * SECTION,
chords: chordsOf('1 1 1 1 1 1 -1 -1 -1 -1 -1 -1 4 4 4 4 4 4 5 5 5 5 5 5'),
bass: '1:3 3:3',
beats: { kick: '0 3', snare: '3', hat: '0 1 2 3 4 5' },
colour: { name: 'sea', steps: '0:6', underMotif: 0.4 },
levels: { all: 1.3, motif: 1.5, drive: 1.2, crown: -2, colour: 6 },
tune: '3 4 5 7 8 7 4 1',
motif,
});
Object.assign($out, { THEME });
},
'src/music/themes/archive.js': ($out, $need, $part, $here) => {
const { chordsOf, lineOf, numbersOf } = $need('src/music/score.js');
const BAR = 16;
const ANSWER = 8;
const CRASH = { right: 3, values: 6 };
const LAST = 7;
const SIDE = 0.5;
const PAIRS = [
{ key: '8:2 10:2 11:4', value: '17:2 15:6' },
{ key: '14:4 11:2 10:2', value: '15:2 18:6' },
{ key: '4:3 7:3 8:2', value: '18:4 17:4' },
{ key: '10:2 14:4 11:2', value: '15:8' },
];
const OTHERS = numbersOf('1 2 3');
function shuffled(items, random) {
const order = [...items];
for (let last = order.length - 1; last > 0; last -= 1) {
const pick = Math.floor(random() * (last + 1));
[order[last], order[pick]] = [order[pick], order[last]];
}
return order;
}
function ask({ key, value }, bar) {
const step = bar * BAR;
return [...lineOf(key, { patch: 'harp', step }), ...lineOf(value, { patch: 'bell', gain: 0.8, step: step + ANSWER })];
}
const fast = (text, look) => lineOf(text, look).map((note, index) => ({ ...note, step: look.step + index, steps: 1 }));
function collide({ key, value }, pan) {
const first = LAST * BAR;
const keys = fast(key, { patch: 'harp', gain: 0.8, pan, step: first + (pan > 0 ? CRASH.right : 0) });
return [...keys, ...fast(value, { patch: 'bell', gain: 0.6, pan, step: first + CRASH.values })];
}
function orderOf(random, before) {
const drawn = shuffled(OTHERS, random);
const isSame = before && drawn.join() === shuffled(OTHERS, before).join();
const others = isSame ? [...drawn.slice(1), drawn[0]] : drawn;
return [0, ...others].map((number) => PAIRS[number]);
}
function motif(random, depth, before) {
const order = orderOf(random, before);
const asked = [...order, ...order.slice(0, -1).reverse()];
return [...asked.flatMap((pair, bar) => ask(pair, bar)), ...collide(order.at(-1), -SIDE), ...collide(order[0], SIDE)];
}
const THEME = Object.freeze({
tempo: 84,
bar: BAR,
beat: 4,
key: { tonic: 164.81, mode: 'minor' },
phrase: 8,
chords: chordsOf('1 1 6 6 3 3 4 4'),
bass: '1:6 1:2 1:8',
beats: { kick: '0 4 8 12', snare: '4 12', hat: '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15' },
colour: null,
tune: '8 10 11 10 8 10 14 11 15',
motif,
levels: { all: 0.6 },
});
Object.assign($out, { THEME });
},
'src/music/rig.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRig });
const { PATCHES, createRamp, decibels, linearAt, playNote } = $need('src/music/patches.js');
const STRIPS = Object.freeze({
ground: { level: -12, send: 0.1 },
motif: { level: -9, send: 0.3 },
pulse: { level: -15, send: 0 },
drive: { level: -9, send: 0 },
crown: { level: -18, send: 0.15 },
colour: { level: -20, send: 0.2 },
hold: { level: -12, send: 0.4 },
});
const TRIM = -5.3;
const SHELF = { type: 'lowshelf', frequency: 160, gain: -2 };
const stripGain = (level) => decibels(level + TRIM);
const ECHO = { longest: 1, seconds: 0.38, feedback: 0.35, lowpass: 2000 };
const OPEN_CUTOFF = 3500;
const SMOOTH = 0.02;
const DUCK = { down: 0.003, hold: 0.08, up: 0.4 };
const LEAN = { depth: 3, lead: 0.03, down: 0.008, hold: 0.08, up: 0.4 };
const MOST_VOICES = 16;
const CHOKE = 0.008;
const CLOSE_SECONDS = 0.05;
const SHORTEST_FADE = 0.003;
const PAN_STEPS = 10;
const FOLLOW_STEP = Math.SQRT2;
const VIBRATO = { hertz: 5, cents: 6 };
function keep(rig, node, target) {
rig.fixed.push(node);
if (target) node.connect(target);
return node;
}
function gainNode(rig, value, target) {
const node = keep(rig, rig.context.createGain(), target);
node.gain.value = value;
return node;
}
function filterNode(rig, { type, frequency, q }, target) {
const node = keep(rig, rig.context.createBiquadFilter(), target);
node.type = type;
node.frequency.value = frequency;
node.Q.value = q;
return node;
}
function openBuses(rig, out) {
const fade = gainNode(rig, 1, out);
const duck = gainNode(rig, 1, fade);
const music = filterNode(rig, { type: 'lowpass', frequency: OPEN_CUTOFF, q: 0 }, duck);
const shelf = filterNode(rig, { ...SHELF, q: 0 }, music);
shelf.gain.value = SHELF.gain;
return { fade: createRamp(fade.gain, 1), duck: createRamp(duck.gain, 1), music, shelf };
}
function openEcho(rig, music) {
const delay = keep(rig, rig.context.createDelay(ECHO.longest));
delay.delayTime.value = ECHO.seconds;
rig.echo = delay;
const dull = filterNode(rig, { type: 'lowpass', frequency: ECHO.lowpass, q: 0 }, music);
delay.connect(dull);
dull.connect(gainNode(rig, ECHO.feedback, delay));
return delay;
}
function openStrips(rig, music, echo) {
const entries = Object.entries(STRIPS).map(([name, { level, send }]) => {
const strip = gainNode(rig, stripGain(level), music);
if (send) strip.connect(gainNode(rig, send, echo));
return [name, strip];
});
return Object.fromEntries(entries);
}
function stepBack(rig, at) {
const { gain } = rig.lean;
const start = Math.max(rig.context.currentTime, at - LEAN.lead);
gain.cancelScheduledValues(start);
gain.setTargetAtTime(decibels(-LEAN.depth), start, LEAN.down);
gain.setTargetAtTime(1, at + LEAN.hold, LEAN.up);
}
function panNode(rig, pan, target) {
const node = keep(rig, rig.context.createStereoPanner(), target);
node.pan.value = pan;
return node;
}
function cutoffOf(filter, pitch) {
if (!filter?.follow || !pitch) return filter?.frequency;
const open = FOLLOW_STEP ** Math.round(Math.log(pitch * filter.follow) / Math.log(FOLLOW_STEP));
return Math.max(filter.frequency, open);
}
function inletOf(rig, { strip, patch, pan = 0, frequency }) {
const place = rig.context.createStereoPanner ? Math.round(pan * PAN_STEPS) / PAN_STEPS : 0;
const { filter } = PATCHES[patch];
const cutoff = cutoffOf(filter, frequency);
const key = `${strip} ${patch} ${place} ${cutoff}`;
if (!rig.inlets.has(key)) {
const door = strip === 'ground' ? rig.lean : rig.strips[strip];
const side = place ? panNode(rig, place, door) : door;
rig.inlets.set(key, filter ? filterNode(rig, { ...filter, frequency: cutoff }, side) : side);
}
return rig.inlets.get(key);
}
function vibratoOf(rig) {
if (!rig.vibrato) {
const wave = keep(rig, rig.context.createOscillator());
wave.frequency.value = VIBRATO.hertz;
const depth = gainNode(rig, VIBRATO.cents);
wave.connect(depth);
wave.start();
rig.vibrato = { wave, depth };
}
return rig.vibrato.depth;
}
function noiseOf(rig) {
if (!rig.buffer) {
const { context } = rig;
rig.buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
const data = rig.buffer.getChannelData(0);
for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
}
return rig.buffer;
}
function release(voice) {
voice.untie?.();
voice.nodes.forEach((node) => node.disconnect());
}
function stopAt(voice, time) {
voice.end = time;
voice.sources.forEach((source) => source.stop(time));
}
function sweep(rig) {
const now = rig.context.currentTime;
rig.voices.filter((voice) => voice.end <= now).forEach(release);
rig.voices = rig.voices.filter((voice) => voice.end > now);
}
function makeRoom(rig, time) {
const sounding = rig.voices.filter((voice) => !voice.isDropped && voice.at <= time && voice.end > time);
if (sounding.length < MOST_VOICES) return;
const oldest = sounding.find((voice) => voice.patch === 'harp') ?? sounding[0];
oldest.isDropped = true;
oldest.ramp.turn(time, [linearAt(time + CHOKE, 0)]);
stopAt(oldest, time + CHOKE);
}
function play(rig, note) {
const { at, gain = 1 } = note;
if (rig.isClosed || at < rig.context.currentTime || gain <= 0) return;
sweep(rig);
makeRoom(rig, at);
if (note.strip === 'motif') stepBack(rig, at);
rig.voices.push(playNote(rig.kit, { ...note, gain }, inletOf(rig, note)));
}
function aim(rig, param, { name, target }) {
if (rig.targets[name] === target) return;
rig.targets[name] = target;
param.setTargetAtTime(target, rig.context.currentTime, SMOOTH);
}
function setLevels(rig, levels) {
for (const [name, { level }] of Object.entries(STRIPS)) {
aim(rig, rig.strips[name].gain, { name, target: stripGain(level) * levels[name] });
}
aim(rig, rig.buses.music.frequency, { name: 'cutoff', target: levels.cutoff });
}
function duck(rig, depth) {
const now = rig.context.currentTime;
const floor = decibels(-depth);
const last = rig.lastDuck;
const isLighter = depth < last.depth && (now < last.holdEnd || rig.buses.duck.levelAt(now) <= floor);
if (isLighter) return;
const holdEnd = now + DUCK.down + DUCK.hold;
rig.lastDuck = { depth, holdEnd };
rig.buses.duck.turn(now, [linearAt(now + DUCK.down, floor), linearAt(holdEnd, floor), linearAt(holdEnd + DUCK.up, 1)]);
}
function fade(rig, level, seconds) {
const now = rig.context.currentTime;
rig.buses.fade.turn(now, [linearAt(now + Math.max(seconds, SHORTEST_FADE), level)]);
}
function disconnectAll(rig) {
rig.voices.forEach(release);
rig.voices = [];
rig.fixed.forEach((node) => node.disconnect());
}
function whenClockReaches(rig, time, done) {
const timer = rig.context.createBufferSource();
timer.buffer = noiseOf(rig);
timer.onended = done;
timer.start();
timer.stop(time);
}
function close(rig) {
if (rig.isClosed) return;
rig.isClosed = true;
const end = rig.context.currentTime + CLOSE_SECONDS;
fade(rig, 0, CLOSE_SECONDS);
rig.voices.forEach((voice) => stopAt(voice, Math.min(voice.end, end)));
rig.vibrato?.wave.stop(end);
whenClockReaches(rig, end, () => disconnectAll(rig));
}
function openRig(context, out) {
const rig = { context, fixed: [], voices: [], inlets: new Map(), targets: {}, lastDuck: { depth: 0, holdEnd: 0 }, isClosed: false };
rig.buses = openBuses(rig, out);
rig.strips = openStrips(rig, rig.buses.shelf, openEcho(rig, rig.buses.shelf));
rig.lean = gainNode(rig, 1, rig.strips.ground);
rig.kit = { context, noise: () => noiseOf(rig), vibrato: () => vibratoOf(rig) };
return rig;
}
function createRig({ context, out }) {
const rig = openRig(context, out);
return {
play: (note) => play(rig, note),
setLevels: (levels) => setLevels(rig, levels),
duck: (depth) => duck(rig, depth),
fade: (level, seconds) => fade(rig, level, seconds),
setEcho: (seconds) => { rig.echo.delayTime.value = seconds; },
close: () => close(rig),
};
}
Object.assign($out, { STRIPS });
},
'src/music/patches.js': ($out, $need, $part, $here) => {
Object.assign($out, { createRamp, playNote });
const FLOOR = 0.0005;
const SET = 'setValueAtTime';
const LINEAR = 'linearRampToValueAtTime';
const EXPONENTIAL = 'exponentialRampToValueAtTime';
const setAt = (time, value) => ({ time, value, curve: SET });
const linearAt = (time, value) => ({ time, value, curve: LINEAR });
const exponentialAt = (time, value) => ({ time, value, curve: EXPONENTIAL });
const DECIBEL = { base: 10, perTenfold: 20 };
const decibels = (level) => DECIBEL.base ** (level / DECIBEL.perTenfold);
function between(from, to, time) {
const part = (time - from.time) / (to.time - from.time);
if (to.curve === EXPONENTIAL) return from.value * (to.value / from.value) ** part;
return from.value + (to.value - from.value) * part;
}
function levelOn(points, initial, time) {
const index = points.findIndex((point) => point.time > time);
if (index < 0) return points.at(-1)?.value ?? initial;
return index === 0 ? initial : between(points[index - 1], points[index], time);
}
const applyTo = (param, points) => points.forEach(({ time, value, curve }) => param[curve](value, time));
function holdAt(param, points, { time, value }) {
const next = points.find((point) => point.time >= time);
const curve = next && time > points[0].time ? next.curve : SET;
param.cancelScheduledValues(time);
applyTo(param, [{ time, value, curve }]);
return { time, value, curve };
}
function createRamp(param, initial) {
let points = [];
const levelAt = (time) => levelOn(points, initial, time);
return {
levelAt,
run(list) {
points = list;
applyTo(param, list);
},
turn(time, list) {
points = [holdAt(param, points, { time, value: levelAt(time) }), ...list];
applyTo(param, list);
},
};
}
const struck = ({ at }, peak, { attack, decay }) => [
setAt(at, 0),
linearAt(at + attack, peak),
exponentialAt(at + attack + decay, FLOOR),
];
function held({ at, seconds }, peak, { attack, release }) {
const full = at + Math.min(attack, seconds);
const end = Math.max(at + seconds, full);
return [setAt(at, 0), linearAt(full, peak), linearAt(end, peak), exponentialAt(end + release, FLOOR)];
}
function plucked(note, peak, times) {
const { at, seconds } = note;
const { attack, decay, rest, release } = times;
if (seconds <= decay) return struck(note, peak, times);
const end = at + seconds;
const resting = [exponentialAt(at + decay, peak * rest), linearAt(end, peak * rest)];
return [setAt(at, 0), linearAt(at + attack, peak), ...resting, exponentialAt(end + release, FLOOR)];
}
function swell({ at, seconds }, peak) {
return [setAt(at, 0), linearAt(at + seconds / 2, peak), exponentialAt(at + seconds, FLOOR)];
}
function oscillator({ context }, type, frequency) {
const node = context.createOscillator();
node.type = type;
node.frequency.value = frequency;
return node;
}
function gainOf({ context }, value) {
const node = context.createGain();
node.gain.value = value;
return node;
}
const plain = (source) => ({ sources: [source], feeds: [source], nodes: [source] });
const HARP_OCTAVE = 0.3;
function harp(kit, { frequency }) {
const body = oscillator(kit, 'triangle', frequency);
const shine = oscillator(kit, 'sine', frequency * 2);
const soft = gainOf(kit, HARP_OCTAVE);
shine.connect(soft);
return { sources: [body, shine], feeds: [body, soft], nodes: [body, shine, soft] };
}
const BELL = { ratio: 3.5, swing: 4600, least: 1, most: 1.4, seconds: 0.3 };
function bell(kit, { at, frequency }) {
const carrier = oscillator(kit, 'sine', frequency);
const modulator = oscillator(kit, 'sine', frequency * BELL.ratio);
const depth = gainOf(kit, 0);
const index = Math.min(BELL.most, Math.max(BELL.least, BELL.swing / (frequency * BELL.ratio)));
depth.gain.setValueAtTime(index * frequency * BELL.ratio, at);
depth.gain.linearRampToValueAtTime(0, at + BELL.seconds);
modulator.connect(depth);
depth.connect(carrier.frequency);
return { sources: [carrier, modulator], feeds: [carrier], nodes: [carrier, modulator, depth] };
}
function reed(kit, { frequency }) {
const pipe = oscillator(kit, 'square', frequency);
const vibrato = kit.vibrato();
vibrato.connect(pipe.detune);
return { ...plain(pipe), untie: () => vibrato.disconnect(pipe.detune) };
}
const PAD_CENTS = 7;
function pad(kit, { frequency }) {
const pair = [-PAD_CENTS, PAD_CENTS].map((cents) => {
const saw = oscillator(kit, 'sawtooth', frequency);
saw.detune.value = cents;
return saw;
});
return { sources: pair, feeds: pair, nodes: pair };
}
const bass = (kit, { frequency }) => plain(oscillator(kit, 'sawtooth', frequency));
const KICK = { from: 240, to: 45, seconds: 0.12 };
function kick(kit, { at }) {
const skin = oscillator(kit, 'sine', KICK.from);
skin.frequency.setValueAtTime(KICK.from, at);
skin.frequency.exponentialRampToValueAtTime(KICK.to, at + KICK.seconds);
return plain(skin);
}
function noise(kit) {
const source = kit.context.createBufferSource();
source.buffer = kit.noise();
source.loop = true;
return { ...plain(source), offset: Math.random() * source.buffer.length / source.buffer.sampleRate };
}
const SOUNDS = {
harp: { level: -8, filter: { type: 'lowpass', frequency: 3200, q: 0 }, attack: 0.003, decay: 1.1 },
bell: { level: -12, filter: null, attack: 0.002, decay: 1.4 },
reed: { level: -14, filter: { type: 'lowpass', frequency: 1600, q: 2 }, attack: 0.02, release: 0.08 },
pluck: { level: -8, filter: { type: 'lowpass', frequency: 800, q: 0, follow: 4 }, attack: 0.004, decay: 0.6, rest: 0.5, release: 0.08 },
pad: { level: -16, filter: { type: 'lowpass', frequency: 1200, q: 0 }, attack: 0.6, release: 1.2 },
kick: { level: -6, filter: null, attack: 0.002, decay: 0.14 },
hat: { level: -4.5, filter: { type: 'bandpass', frequency: 6000, q: 1.5 }, attack: 0.001, decay: 0.1 },
snare: { level: -10, filter: { type: 'bandpass', frequency: 1800, q: 1 }, attack: 0.001, decay: 0.15 },
rail: { level: -10, filter: { type: 'bandpass', frequency: 1800, q: 1 }, attack: 0.001, decay: 0.06 },
sea: { level: -10, filter: { type: 'lowpass', frequency: 4000, q: 0 } },
};
const VOICES = {
harp: { make: harp, shape: struck },
bell: { make: bell, shape: struck },
reed: { make: reed, shape: held },
pluck: { make: bass, shape: plucked },
pad: { make: pad, shape: held },
kick: { make: kick, shape: struck },
hat: { make: noise, shape: struck },
snare: { make: noise, shape: struck },
rail: { make: noise, shape: struck },
sea: { make: noise, shape: swell },
};
const PATCHES = Object.freeze(
Object.fromEntries(Object.entries(SOUNDS).map(([name, sound]) => [name, Object.freeze({ ...sound, ...VOICES[name] })])),
);
function playNote(kit, note, inlet) {
const sound = PATCHES[note.patch];
const { make, shape } = sound;
const points = shape(note, decibels(sound.level) * note.gain, sound);
const { sources, feeds, nodes, offset, untie } = make(kit, note);
const envelope = gainOf(kit, 0);
const ramp = createRamp(envelope.gain, 0);
ramp.run(points);
feeds.forEach((feed) => feed.connect(envelope));
envelope.connect(inlet);
const end = points.at(-1).time;
for (const source of sources) {
source.start(note.at, offset);
source.stop(end);
}
return { patch: note.patch, at: note.at, end, ramp, sources, nodes: [...nodes, envelope], untie };
}
Object.assign($out, { linearAt, decibels, PATCHES });
},
'src/music/player.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPlayer });
const { hashText, seeded } = $need('src/core/random.js');
const { decibels } = $need('src/music/patches.js');
const { frequencyOf } = $need('src/music/pitch.js');
const { lineOf } = $need('src/music/score.js');
const SECONDS_PER_MINUTE = 60;
const OCTAVE = 7;
const HOLD_DEGREE = 15;
const LATE_SECONDS = 0.05;
const MOST_IN_SECOND = 13.5;
const isDouble = (note) => note.strip === 'crown' && note.patch === 'reed';
const SPARE = [
(note, heard) => isDouble(note) && heard.ownReed.has(note.step),
(note, heard) => note.patch === 'hat' && heard.ownReed.has(note.step),
isDouble,
(note, heard) => note.patch === 'hat' && heard.motif.has(note.step),
(note, heard) => note.patch === 'hat' && heard.noise.has(note.step),
(note) => note.patch === 'hat',
];
const lower = (degree) => degree - OCTAVE;
function pitched(theme, strip, note) {
const { step, steps, degree, patch, gain = 1, pan = 0 } = note;
return { step, steps, frequency: frequencyOf(theme.key, degree), patch, strip, gain, pan };
}
const noises = (text, patch, strip) => text.split(' ').filter(Boolean).map((word) => {
const [step, steps = 1] = word.split(':').map(Number);
return { step, steps, patch, strip, gain: 1, pan: 0 };
});
function colour(theme, bar) {
if (!theme.colour) return [];
const { name, steps, underMotif = 1 } = theme.colour;
const gain = bar.motif.length ? underMotif : 1;
return noises(steps, name, 'colour').map((note) => ({ ...note, gain }));
}
function ground(theme, bar) {
if (bar.number < bar.song.chordEnd) return [];
let count = 1;
while (bar.index + count < theme.phrase && bar.chordAt(bar.index + count).root === bar.chord.root) count += 1;
bar.song.chordEnd = bar.number + count;
const held = { step: 0, steps: count * theme.bar };
const pad = bar.chord.degrees.map((degree) => pitched(theme, 'ground', { ...held, degree, patch: 'pad' }));
return [...pad, pitched(theme, 'ground', { ...held, degree: lower(bar.chord.root), patch: 'pluck' })];
}
function pulse(theme, bar) {
const bass = lineOf(theme.bass, { patch: 'pluck' })
.map((note) => pitched(theme, 'pulse', { ...note, degree: lower(bar.chord.root + note.degree - 1) }));
return [...bass, ...noises(theme.beats.kick, 'kick', 'pulse')];
}
function crown(theme, bar) {
const doubled = bar.motif.map((note) => pitched(theme, 'crown', { ...note, degree: lower(note.degree), patch: 'reed' }));
return [...noises(theme.beats.snare, 'snare', 'crown'), ...doubled];
}
const LAYERS = {
ground,
motif: (theme, bar) => bar.motif.map((note) => pitched(theme, 'motif', note)),
pulse,
drive: (theme) => noises(theme.beats.hat, 'hat', 'drive'),
crown,
colour,
hold: (theme) => [pitched(theme, 'hold', { step: 0, steps: theme.bar, degree: HOLD_DEGREE, patch: 'bell' })],
};
function phraseNotes(theme, song, depth) {
const phrase = Math.floor(song.number / theme.phrase);
const name = `${phrase} ${depth}`;
if (song.phrase?.name !== name) {
const randomOf = (number) => seeded(hashText(`${song.seedText}:${number}`));
song.phrase = { name, notes: theme.motif(randomOf(phrase), depth, randomOf(phrase - 1)) };
}
return song.phrase.notes;
}
function barOf(theme, song, depth) {
const index = song.number % theme.phrase;
const chordAt = (position) => theme.chords[position % theme.chords.length];
const first = index * theme.bar;
const motif = phraseNotes(theme, song, depth)
.filter((note) => note.step >= first && note.step < first + theme.bar)
.map((note) => ({ ...note, step: note.step - first }));
return { song, number: song.number, index, chord: chordAt(index), chordAt, motif };
}
const stepsOf = (notes) => new Set(notes.map((note) => note.step));
function thinned(notes, most) {
const motif = notes.filter((note) => note.strip === 'motif');
const ownReed = stepsOf(motif.filter((note) => note.patch === 'reed'));
const noise = stepsOf(notes.filter((note) => note.strip === 'colour' || note.patch === 'snare'));
const heard = { motif: stepsOf(motif), ownReed, noise };
const rankOf = (note) => SPARE.findIndex((isSpare) => isSpare(note, heard));
const spare = notes.filter((note) => rankOf(note) >= 0).sort((left, right) => rankOf(left) - rankOf(right));
const dropped = new Set(spare.slice(0, Math.max(0, notes.length - most)));
return notes.filter((note) => !dropped.has(note));
}
const levelOf = ({ levels = {} }, strip) => decibels((levels.all ?? 0) + (levels[strip] ?? 0));
function timed(theme, song, { step, steps, gain, ...note }) {
const at = song.barAt + step * song.stepSeconds;
return { at, seconds: steps * song.stepSeconds, ...note, gain: gain * levelOf(theme, note.strip) };
}
function addBar(theme, song, { layers, depth }) {
const bar = barOf(theme, song, depth);
if (!layers.includes('ground')) song.chordEnd = 0;
const most = Math.floor(MOST_IN_SECOND * theme.bar * song.stepSeconds);
const notes = thinned(layers.flatMap((layer) => LAYERS[layer](theme, bar)), most);
song.queue.push(...notes.map((note) => timed(theme, song, note)).sort((left, right) => left.at - right.at));
song.barAt += theme.bar * song.stepSeconds;
song.number += 1;
}
function skipGap(song, now) {
const oldest = now - LATE_SECONDS;
song.queue = song.queue.filter((note) => note.at >= oldest);
if (song.barAt < oldest) song.barAt = now;
}
function createPlayer(theme, seedText) {
const stepSeconds = SECONDS_PER_MINUTE / theme.tempo / theme.beat;
const song = { seedText, stepSeconds, number: 0, barAt: null, queue: [], chordEnd: 0, phrase: null };
return {
restart: () => Object.assign(song, { barAt: null, queue: [], chordEnd: 0 }),
plan({ now, until, layers, depth }) {
song.barAt ??= now;
skipGap(song, now);
while (song.barAt < until) addBar(theme, song, { layers, depth });
const later = song.queue.findIndex((note) => note.at >= until);
const due = song.queue.splice(0, later < 0 ? song.queue.length : later);
return due.map((note) => ({ ...note, at: Math.max(note.at, now) }));
},
};
}
},
'src/music/mood.js': ($out, $need, $part, $here) => {
Object.assign($out, { moodOf, levelsOf });
const { ROOMS, SECTORS, roomById } = $need('src/core/levels.js');
const { foeIsOpen, pressureOf } = $need('src/core/room.js');
const LAYERS = ['ground', 'motif', 'pulse', 'drive', 'crown', 'colour', 'hold'];
const ROOM_LAYERS = ['ground', 'motif', 'pulse', 'colour', 'drive'];
const LOCKS = SECTORS.map(({ id }, zone) => {
const rooms = id === 'kernel' ? ROOMS : ROOMS.filter((room) => room.sector === zone);
return rooms.map((room) => room.id);
});
function dangerOf(room) {
if (room.over) return 0;
let most = 0;
for (const foe of room.foes) if (foeIsOpen(room, foe)) most = Math.max(most, pressureOf(room, foe));
return Math.min(1, most);
}
const isLastIn = ({ foes, stock, over }) => !over && foes.length === 1 && !stock.length && !foes[0].boss;
const QUIET = { danger: 0, isLast: false, hasBoss: false, depth: 1, over: null };
function roomMood({ mode, run }) {
const layer = run.layers.at(-1);
const { room } = layer;
return {
danger: mode === 'room' ? dangerOf(room) : 0,
isLast: isLastIn(room),
hasBoss: room.foes.some((foe) => foe.boss),
depth: run.kernel ? layer.index + 1 : 1,
over: room.over,
};
}
function awakeOf({ solved }, zone) {
const locks = LOCKS[zone];
return locks.filter((id) => solved.includes(id)).length / locks.length;
}
const SCENE_OF_MODE = { board: 'map', room: 'room', lock: 'lock', ending: 'ending' };
const SCENE_OF_TARGET = { board: 'map', layer: 'room', spot: 'lock' };
function moodOf(state) {
const { mode, run, board, flight, ending } = state;
const place = mode === 'flight' ? SCENE_OF_TARGET[flight.to.view] : SCENE_OF_MODE[mode];
const scene = ending ? 'ending' : place;
const zone = run?.sector ?? roomById(board.here).sector;
const inPlay = scene === 'room' ? roomMood(state) : QUIET;
return { zone, scene, ...inPlay, awake: awakeOf(board, zone) };
}
function mapLayers({ awake }) {
if (awake >= 1) return ['ground', 'motif', 'colour', 'pulse'];
return awake > 0 ? ['ground', 'motif'] : ['ground'];
}
function roomLayers({ over, isLast, hasBoss }) {
if (over === 'lost') return ['ground'];
if (isLast) return ['ground', 'hold'];
return hasBoss ? [...ROOM_LAYERS, 'crown'] : ROOM_LAYERS;
}
const LAYERS_OF = {
map: mapLayers,
room: roomLayers,
lock: () => ['ground', 'motif'],
ending: () => ['ground', 'motif', 'colour'],
};
const layersOf = (mood) => LAYERS_OF[mood.scene](mood);
const CUTOFF = { asleep: 700, lock: 800, lost: 400, map: 3500, room: 4500, rush: 9000 };
const CUTOFF_OF = {
map: ({ awake }) => (awake > 0 ? CUTOFF.map : CUTOFF.asleep),
room: ({ over, danger }) => (over === 'lost' ? CUTOFF.lost : CUTOFF.room + (CUTOFF.rush - CUTOFF.room) * danger),
lock: () => CUTOFF.lock,
ending: () => CUTOFF.map,
};
const DRIVE_FROM = 0.4;
const CALM = 0.8;
const SOFT = { map: 0.68, lock: 0.42, ending: CALM };
const gainOf = ({ scene, danger }) => (scene === 'room' ? CALM + (1 - CALM) * danger : SOFT[scene]);
function levelsOf(mood) {
const playing = layersOf(mood);
const full = gainOf(mood);
const levels = Object.fromEntries(LAYERS.map((name) => [name, playing.includes(name) ? full : 0]));
levels.drive = playing.includes('drive') ? Math.max(0, (mood.danger - DRIVE_FROM) / (1 - DRIVE_FROM)) : 0;
return { ...levels, cutoff: CUTOFF_OF[mood.scene](mood) };
}
Object.assign($out, { layersOf });
},
'src/music/polish.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPolish });
const { seeded } = $need('src/core/random.js');
const { levelsOf } = $need('src/music/mood.js');
const { frequencyOf } = $need('src/music/pitch.js');
const { numbersOf } = $need('src/music/score.js');
const { THEMES } = $need('src/music/themes/index.js');
const BOUNCES_IN_SECOND = 8;
const PLAIN_VOLUME = { tone: 0.18, noise: 0.2 };
const SPREAD = { bounce: 2, other: 1.5 };
const MIDDLE = 0.5;
const DECIBELS = 20;
const DECIMAL = 10;
const OCTAVE = 2;
function hasRoom(polish) {
const now = polish.clock();
polish.bounces = polish.bounces.filter((at) => now - at < 1);
if (polish.bounces.length >= BOUNCES_IN_SECOND) return false;
polish.bounces.push(now);
return true;
}
function tuned(polish, look) {
const { key, tune } = THEMES[polish.mood.zone];
const degrees = numbersOf(tune);
const frequency = frequencyOf(key, degrees[polish.burst++ % degrees.length]);
return { ...look, frequency, to: frequency * OCTAVE };
}
function swayed(polish, look) {
const volume = look.volume ?? (look.frequency ? PLAIN_VOLUME.tone : PLAIN_VOLUME.noise);
const decibels = (polish.random() - MIDDLE) * (SPREAD[look.kind] ?? SPREAD.other);
return { ...look, volume: volume * DECIMAL ** (decibels / DECIBELS) };
}
function shape(polish, look) {
if (look.kind === 'pulse' && levelsOf(polish.mood).drive > 0) return null;
if (look.kind === 'bounce' && !hasRoom(polish)) return null;
return swayed(polish, look.kind === 'burst' ? tuned(polish, look) : look);
}
function createPolish({ clock, seed }) {
const polish = { clock, random: seeded(seed), bounces: [], burst: 0, mood: null };
return {
shape: (look) => shape(polish, look),
follow(mood) {
polish.mood = mood;
},
};
}
},
};
