export const keeperWithin = (reach) => (left, top) => {
const part = Math.min(1, reach / Math.hypot(left, top));
return [left * part, top * part];
};
