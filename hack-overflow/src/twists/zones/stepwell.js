import { MOTH } from '../boss/moth.js';
import { HALVE } from '../halve.js';
import { MOTH_LOOK, mothView } from '../view/bosses/moth.js';
import { HALVE_VIEW } from '../view/halve.js';
export const PLAY = {
twists: { halve: HALVE, moth: MOTH },
views: { halve: HALVE_VIEW, moth: mothView(MOTH.words) },
looks: { moth: MOTH_LOOK },
};
