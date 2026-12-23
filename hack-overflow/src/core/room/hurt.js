import { RULES } from './rules.js';

export function hurt(room, blow) {
  room.hearts -= 1;
  room.chain = 0;
  room.grace = RULES.grace;
  room.events.push({ type: 'hit', ...blow, paths: room.dash?.paths ?? null });
  room.dash = null;
  room.landed = room.time;
  room.queued = null;
  if (room.hearts <= 0) {
    room.over = 'lost';
    room.events.push({ type: 'lost' });
  }
}
