import { hashText, seeded } from '../core/random.js';
import { newLook, RUNG } from '../core/skill.js';

export function workSetup({ id, record, isAgain = false }, { problems }) {
  const problem = problems[id];
  if (isAgain) {
    const random = seeded(hashText(`${id}:${record.locks[id].clears}`));
    return { problem, look: newLook(RUNG.allLines), random, isSaved: false };
  }
  return { problem, look: record.looks[id], open: record.open[id], random: seeded(hashText(id)), isSaved: true };
}
