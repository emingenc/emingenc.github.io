import { TRAIN } from '../boss/train.js';
import { WINDOW } from '../window.js';
import { TRAIN_LOOK, trainView } from '../view/bosses/train.js';
import { WINDOW_VIEW } from '../view/window.js';
export const PLAY = {
twists: { window: WINDOW, train: TRAIN },
views: { window: WINDOW_VIEW, train: trainView(TRAIN.words) },
looks: { train: TRAIN_LOOK },
};
