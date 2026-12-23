
export const TURN = Math.PI * 2;

export function traceShape(ctx, shape, offset = [0, 0]) {
  ctx.beginPath();
  shape.forEach((corner, i) => {
    const place = [corner[0] + offset[0], corner[1] + offset[1]];
    if (i) ctx.lineTo(...place);
    else ctx.moveTo(...place);
  });
  ctx.closePath();
}

export function traceLine(ctx, from, to) {
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
}

export function traceCircle(ctx, at, radius) {
  ctx.beginPath();
  ctx.arc(at[0], at[1], radius, 0, TURN);
}

export function traceCross(ctx, at, reach) {
  ctx.beginPath();
  ctx.moveTo(at[0] - reach, at[1] - reach);
  ctx.lineTo(at[0] + reach, at[1] + reach);
  ctx.moveTo(at[0] + reach, at[1] - reach);
  ctx.lineTo(at[0] - reach, at[1] + reach);
}

export function fill(ctx, colour, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.fill();
}

export function stroke(ctx, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
}
