import { roomById } from '../../core/levels.js';
import { pickRoom, pressBoard } from './board-input.js';
import { openEcho } from './lock.js';
const GOALS = {
press: (flow, { point }) => pressBoard(flow, point),
room: (flow, { id }) => pickRoom(flow, roomById(id)),
echo: openEcho,
};
export function goOn(flow, seconds) {
const { state, goal } = flow;
if (!goal || state.flight) return;
goal.wait -= seconds;
if (goal.wait > 0) return;
flow.goal = null;
if (state.mode === 'board') GOALS[goal.kind](flow, goal);
}
