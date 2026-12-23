import { isFullPass } from './judge-view.js';

const NO_STARS = 0;
const ONE_STAR = 1;
const TWO_STARS = 2;
const THREE_STARS = 3;
const MAX_STARS_PER_LOCK = THREE_STARS;
const FEW_FAILS_CEILING = 2;

const FIRST_TRY_OPEN = 'open';
const FIRST_TRY_WON = 'won';
const FIRST_TRY_LOST = 'lost';

function countFailedSubmits(submitted) {
return submitted.filter((entry) => !isFullPass(entry.outcomes)).length;
}
function firstTryFor(submitted) {
if (submitted.length === 0) return FIRST_TRY_OPEN;
return isFullPass(submitted[0].outcomes) ? FIRST_TRY_WON :FIRST_TRY_LOST;
}
function starsFor(submitted,revealed) {
if (revealed) return NO_STARS;
if (firstTryFor(submitted) === FIRST_TRY_WON) return THREE_STARS;
const failed = countFailedSubmits(submitted);
return failed <= FEW_FAILS_CEILING ? TWO_STARS :ONE_STAR;
}

export { MAX_STARS_PER_LOCK, starsFor, firstTryFor };
