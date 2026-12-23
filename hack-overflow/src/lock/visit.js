import { hashText, seeded } from '../core/random.js';
import { newLook, RUNG } from '../core/skill.js';
export function workSetup({ id, record, isAgain = false }, { problems }) {
const problem = problems[id];
const mixedBy = (...parts) => seeded(hashText([id, record.mix, ...parts].join(':')));
if (isAgain) return { problem, look: newLook(RUNG.allLines), random: mixedBy(record.locks[id].clears), isSaved: false };
return { problem, look: record.looks[id], open: record.open[id], random: mixedBy(), isSaved: true };
}
