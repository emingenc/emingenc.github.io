import { createViews } from './views.js';
const views = createViews('aim', 'hear');
export const usePowerViews = views.use;
export const powerViewOf = ({ name }) => views.of(name);
const card = { make: () => null };
export const usePowerCard = (make) => { card.make = make; };
export function powerCardOf(kit) {
let made = null;
return () => (made ??= card.make(kit));
}
