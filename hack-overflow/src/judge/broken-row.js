const depthOf = (row) => row.length - row.trimStart().length;
const isOpener = (row) => row.trimEnd().endsWith(':');
export function brokenRow(source, line) {
const rows = source.split('\n');
const [above, row] = [rows[line - 2] ?? '', rows[line - 1] ?? ''];
if (isOpener(above) && depthOf(row) <= depthOf(above)) return { row: above.trim(), rule: 'below' };
if (row.trim() === '') return { row: above.trim(), rule: null };
if (/^(else|elif)\b/.test(row.trim())) return { row: row.trim(), rule: 'if' };
const isTooDeep = depthOf(row) > depthOf(above) && !isOpener(above);
return { row: row.trim(), rule: isTooDeep ? 'above' : null };
}
