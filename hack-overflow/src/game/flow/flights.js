import { BOARD_FRAME } from '../../core/board.js';
import { CALM_FLIGHT, FLIGHT_SECONDS, PASS_SECONDS } from './numbers.js';
export const boardTarget = () => ({ view: 'board' });
export const layerTarget = ({ frame, room }) => ({ view: 'layer', frame, shape: room.shape, ground: room.twist.ground });
export const spotTarget = (frame, at) => ({ view: 'spot', frame, at });
const frameOf = (target) => target.frame ?? BOARD_FRAME;
export function startFlight(flow, { kind, from, to, passed = 0 }, arrive) {
const { state } = flow;
const full = FLIGHT_SECONDS[kind] + passed * PASS_SECONDS;
const seconds = flow.calm ? Math.min(full, CALM_FLIGHT) : full;
state.mode = 'flight';
state.flight = { kind, seconds, elapsed: 0, from, to };
state.aim = null;
state.lock = null;
Object.assign(state.board, { news: [], selected: null, refused: null, next: null, tip: null, earned: null });
flow.arrive = arrive;
flow.send('flight', { kind, from: frameOf(from), to: frameOf(to) });
}
export function stepFlight(flow, seconds) {
const { flight } = flow.state;
flight.elapsed += seconds;
if (flight.elapsed < flight.seconds) return;
flow.state.flight = null;
flow.send('arrive', { kind: flight.kind });
flow.arrive(flow);
}
