import { JAWS } from '../boss/jaws.js';
import { GATES } from '../gates.js';
import { JAWS_LOOK, jawsView } from '../view/bosses/jaws.js';
import { GATES_VIEW } from '../view/gates.js';
export const PLAY = {
twists: { gates: GATES, jaws: JAWS },
views: { gates: GATES_VIEW, jaws: jawsView(JAWS.words) },
looks: { jaws: JAWS_LOOK },
};
