const SPACES = 4;
const PHONE_STEP = 2;
const FEWEST = 24;

function rowsOf(depth, text) {
  return text.split('\n').map((row) => {
    const letters = row.trimStart().length;
    return { steps: depth + (row.length - letters) / SPACES, letters };
  });
}

const longest = (rows, step) => Math.max(...rows.map(({ steps, letters }) => steps * step + letters));

export function widthsOf({ slots, params }, lines) {
  const own = slots.flatMap(([depth, right, ...alikes]) => [right, ...alikes.map(([text]) => text)].flatMap((text) => rowsOf(depth, text)));
  const standing = lines.flatMap(({ depth, text }) => rowsOf(depth, text ?? ''));
  const rows = [...rowsOf(0, `def solve(${params.join(', ')}):`), ...own, ...standing];
  return { '--phone': Math.max(FEWEST, longest(rows, PHONE_STEP)), '--desk': Math.max(FEWEST, longest(rows, SPACES)) };
}

export function plateWidth({ slots }) {
  const texts = slots.flatMap(([, right, ...alikes]) => [right, ...alikes.map(([text]) => text)]);
  return Math.max(...texts.flatMap((text) => text.split('\n')).map((row) => row.length));
}
