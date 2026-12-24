import { KEEPER } from '../boss/keeper.js';
import { DRAWERS } from '../drawers.js';
import { KEEPER_LOOK, keeperView } from '../view/bosses/keeper.js';
import { DRAWERS_VIEW } from '../view/drawers.js';
export const PLAY = {
twists: { drawers: DRAWERS, keeper: KEEPER },
views: { drawers: DRAWERS_VIEW, keeper: keeperView(KEEPER.words) },
looks: { keeper: KEEPER_LOOK },
};
