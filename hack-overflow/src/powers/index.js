import { usePowers } from '../core/room/powers.js';
import { usePowerCard, usePowerViews } from '../view/room/power-views.js';
import { EXPRESS } from './express.js';
import { HALVE } from './halve.js';
import { PAIR } from './pair.js';
import { TWIN_CUT } from './twin.js';
import { UNDO } from './undo.js';
import { atLanding } from './view/at-landing.js';
import { createPowerCard } from './view/card.js';
import { EXPRESS_VIEW } from './view/express.js';
import { HALVE_VIEW } from './view/halve.js';
import { PAIR_VIEW } from './view/pair.js';
import { TWIN_CUT_VIEW } from './view/twin.js';
import { UNDO_VIEW } from './view/undo.js';
export function bootPowers() {
usePowers({ pair: PAIR, twin: TWIN_CUT, undo: UNDO, halve: HALVE, express: EXPRESS });
usePowerViews({
pair: atLanding(PAIR_VIEW), twin: atLanding(TWIN_CUT_VIEW), undo: UNDO_VIEW, halve: atLanding(HALVE_VIEW), express: EXPRESS_VIEW,
});
usePowerCard(createPowerCard);
}
