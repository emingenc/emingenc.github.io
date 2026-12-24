import { powerColour } from '../../view/palette.js';
const NAME = { reach: { up: 1.7, down: 1.7, side: 1.7 }, seconds: 0.9, rank: 1, spare: true };
const NOTES = { count: 2, climb: 4, base: 392, gap: 0.07, look: { seconds: 0.16, type: 'triangle', volume: 0.12 } };
export function playNotes({ sound }) {
for (let i = 0; i < NOTES.count; i += 1) {
sound.tone(sound.note(i * NOTES.climb, NOTES.base), { ...NOTES.look, delay: i * NOTES.gap });
}
}
const hasBoss = ({ foes }) => foes.some(({ boss }) => boss);
export function playUse(scene, { name }, { title, at }) {
const { say, layer: { room } } = scene;
const { hero } = room;
if (!hasBoss(room)) say(at ?? [hero.x, hero.y], { text: title, ...NAME, colour: powerColour(name) });
playNotes(scene);
}
