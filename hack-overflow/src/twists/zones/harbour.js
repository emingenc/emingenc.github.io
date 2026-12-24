import { TOWER } from '../boss/tower.js';
import { CRANE } from '../crane.js';
import { TOWER_LOOK, towerView } from '../view/bosses/tower.js';
import { CRANE_VIEW } from '../view/crane.js';
export const PLAY = {
twists: { crane: CRANE, tower: TOWER },
views: { crane: CRANE_VIEW, tower: towerView(TOWER.words) },
looks: { tower: TOWER_LOOK },
};
