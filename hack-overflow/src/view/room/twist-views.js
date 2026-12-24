import { createViews } from './views.js';
const views = createViews('step', 'floor', 'aim', 'over', 'hear');
export const useTwistViews = views.use;
export const twistViewOf = ({ spec }) => views.of(spec.twist);
