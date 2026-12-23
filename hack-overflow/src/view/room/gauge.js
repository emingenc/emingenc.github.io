import { pressureOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { bubbleOf, traceBubble } from './bubble.js';
import { stroke } from './trace.js';

export const RING_RADIUS = 0.74;
const TRACK = { width: 0.08, colour: 'rgba(232,255,248,.34)' };
const BAR = { width: 0.17, open: 0.82 };
const TIP = { width: 0.22, turn: 0.022 };
const WILL = { width: 0.16, alpha: 0.55, fullAlpha: 0.75, swing: 0.25, rate: 18 };

export const willBurst = (preview, foe) => Boolean(preview && !preview.hits.length && preview.bursts.includes(foe));

const turnOf = (pressure, bursts) => (bursts ? 1 : Math.min(1, pressure) * BAR.open);

function willOf(preview, foe) {
  if (!preview || preview.hits.length) return 0;
  return turnOf(preview.pressure.get(foe), willBurst(preview, foe));
}

function barTurn({ marks }, room, foe) {
  const shown = marks.barOf(foe);
  return turnOf(shown, shown >= 1 && pressureOf(room, foe) >= 1);
}

function drawWill({ ctx, time }, bubble, { now, will }) {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * (will >= 1 ? WILL.fullAlpha + WILL.swing * Math.sin(time * WILL.rate) : WILL.alpha);
  traceBubble(ctx, bubble, { from: now, to: will });
  stroke(ctx, COLOURS.ink, WILL.width);
  ctx.globalAlpha = alpha;
}

function drawBar(ctx, bubble, { now, colour }) {
  traceBubble(ctx, bubble, { to: now });
  stroke(ctx, colour, BAR.width);
  if (now >= 1) return;
  traceBubble(ctx, bubble, { from: Math.max(0, now - TIP.turn), to: now });
  stroke(ctx, COLOURS.ink, TIP.width);
}

export function drawGauge(pen, { room, preview }, { foe, colour }) {
  const { ctx } = pen;
  const bubble = bubbleOf(foe, RING_RADIUS);
  const [now, will] = [barTurn(pen, room, foe), willOf(preview, foe)];
  traceBubble(ctx, bubble);
  stroke(ctx, TRACK.colour, TRACK.width);
  if (will > now) drawWill(pen, bubble, { now, will });
  if (now > 0) drawBar(ctx, bubble, { now, colour });
}
