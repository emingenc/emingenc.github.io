import { JAWS } from '../boss/jaws.js';
import { KEEPER } from '../boss/keeper.js';
import { MOTH } from '../boss/moth.js';
import { TOWER } from '../boss/tower.js';
import { TRAIN } from '../boss/train.js';
import { guardLook, guardShow } from '../view/bosses/guard.js';
import { JAWS_LOOK, jawsView } from '../view/bosses/jaws.js';
import { KEEPER_LOOK, keeperView } from '../view/bosses/keeper.js';
import { MOTH_LOOK, mothView } from '../view/bosses/moth.js';
import { TOWER_LOOK, towerView } from '../view/bosses/tower.js';
import { TRAIN_LOOK, trainView } from '../view/bosses/train.js';
import { inTurn } from '../view/in-turn.js';
const GUARD = { title: 'THE LAST GUARD' };
const RULES = [
[KEEPER, keeperView, KEEPER_LOOK], [JAWS, jawsView, JAWS_LOOK], [TOWER, towerView, TOWER_LOOK], [MOTH, mothView, MOTH_LOOK],
[TRAIN, trainView, TRAIN_LOOK],
];
const nameOf = (boss) => `guard-${boss.name}`;
const guards = (valueOf) => Object.fromEntries(RULES.map(([boss, view, mask]) => [nameOf(boss), valueOf(boss, view, mask)]));
const guardOf = (boss) => ({ ...boss, name: nameOf(boss), words: { ...GUARD, line: boss.words.line } });
export const PLAY = {
twists: guards(guardOf),
views: guards((boss, view) => inTurn(view(GUARD), guardShow())),
looks: guards((boss, view, mask) => guardLook(mask)),
};
